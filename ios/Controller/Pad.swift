import SwiftUI
import WebKit
import CoreMotion

struct Pad: UIViewRepresentable {
    let room: Room
    let active: Bool
    let failed: () -> Void

    func makeCoordinator() -> Bridge { Bridge(room: room, failed: failed) }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let script = WKUserScript(source: "window.campusNative = true;",
                                  injectionTime: .atDocumentStart, forMainFrameOnly: true)
        config.userContentController.addUserScript(script)
        let web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = context.coordinator
        web.load(URLRequest(url: room.url))
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {
        context.coordinator.active = active
        context.coordinator.sync(web)
    }

    static func dismantleUIView(_ web: WKWebView, coordinator: Bridge) {
        coordinator.active = false
        coordinator.sync(web)
        web.stopLoading()
        web.navigationDelegate = nil
    }

    @MainActor
    final class Bridge: NSObject, WKNavigationDelegate {
        let room: Room
        let failed: () -> Void
        let manager = CMMotionManager()
        var active = false
        var loaded = false
        var sending = false

        init(room: Room, failed: @escaping () -> Void) {
            self.room = room
            self.failed = failed
        }

        func webView(_ web: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
            guard action.targetFrame?.isMainFrame == true, action.request.url == room.url else { return .cancel }
            return .allow
        }

        func webView(_ web: WKWebView, didFinish navigation: WKNavigation!) {
            guard web.url == room.url else { failed(); return }
            loaded = true
            sync(web)
        }

        func webView(_ web: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            failed()
        }

        func webView(_ web: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            failed()
        }

        func webViewWebContentProcessDidTerminate(_ web: WKWebView) { failed() }

        func sync(_ web: WKWebView) {
            guard active, loaded, web.url == room.url, manager.isDeviceMotionAvailable else {
                manager.stopDeviceMotionUpdates()
                return
            }
            guard !manager.isDeviceMotionActive else { return }
            manager.deviceMotionUpdateInterval = 1.0 / 60
            manager.startDeviceMotionUpdates(using: .xArbitraryZVertical, to: .main) { [weak self, weak web] motion, _ in
                guard let self, let web, let matrix = motion?.attitude.rotationMatrix,
                      self.active, !self.sending, web.url == self.room.url else { return }
                let d = Orientation(topX: matrix.m21, topY: matrix.m22, topZ: matrix.m23,
                                    rightZ: matrix.m13, faceZ: matrix.m33)
                // Drop stale samples instead of building a queue behind a busy web view.
                self.sending = true
                web.callAsyncJavaScript("""
                    window.dispatchEvent(new CustomEvent('campusorientation', { detail: {alpha, beta, gamma} }));
                    """, arguments: ["alpha": d.alpha, "beta": d.beta, "gamma": d.gamma],
                    in: nil, in: .page) { [weak self] _ in self?.sending = false }
            }
        }
    }
}
