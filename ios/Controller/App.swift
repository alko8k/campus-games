import SwiftUI
import VisionKit

@main
struct CampusController: App {
    var body: some Scene { WindowGroup { Home() } }
}

struct Home: View {
    @State private var link = ""
    @State private var scanning = false
    @State private var room: Room?
    @State private var error = ""
    @State private var useMotion = true

    private let ink = Color(red: 0.06, green: 0.14, blue: 0.24)
    private let accent = Color(red: 1, green: 0.77, blue: 0.24)

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 22) {
                    Image(systemName: "gamecontroller.fill").font(.system(size: 68)).foregroundStyle(accent)
                    Text("Campus Games").font(.system(.largeTitle, design: .rounded, weight: .black))
                    Text("Join the game on your laptop. Hold your phone in one hand and point its top toward the screen.")
                    if DataScannerViewController.isSupported {
                        Button { error = ""; scanning = true } label: {
                            Label("Scan join code", systemImage: "qrcode.viewfinder").frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.borderedProminent).tint(accent).foregroundStyle(ink).controlSize(.large)
                    }
                    TextField("Paste the HTTPS join link", text: $link)
                        .keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                        .padding().background(.white.opacity(0.12), in: RoundedRectangle(cornerRadius: 14))
                        .onChange(of: link) { error = "" }
                    if let target = Room(link) {
                        Text(target.host).bold().textSelection(.enabled)
                        Toggle("Use wrist motion", isOn: $useMotion).tint(.green)
                        Text("Only join a site you trust. When enabled, motion is shared with this page while the controller is open. Turn it off to use touch.").font(.footnote)
                        Button("Join " + target.code) { room = target }
                            .buttonStyle(.borderedProminent).tint(accent).foregroundStyle(ink).controlSize(.large)
                    } else if !link.isEmpty {
                        Text("Use the full HTTPS address with the five-character room code.").foregroundStyle(accent)
                    }
                    if !error.isEmpty { Text(error).foregroundStyle(accent) }
                }
                .padding(26)
            }
            .background(ink.ignoresSafeArea()).foregroundStyle(.white)
            .sheet(isPresented: $scanning) {
                NavigationStack {
                    Scanner { value in
                        link = value
                        scanning = false
                    } onFailure: {
                        scanning = false
                        error = "Camera unavailable. Paste the join link instead."
                    }
                    .navigationTitle("Scan the laptop code").navigationBarTitleDisplayMode(.inline)
                    .toolbar { Button("Cancel") { scanning = false } }
                }
            }
            .fullScreenCover(item: $room) { target in
                Controller(room: target, motion: useMotion)
            }
        }
    }
}

private struct Controller: View {
    let room: Room
    let motion: Bool
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @State private var failed = false
    var body: some View {
        VStack(spacing: 0) {
            HStack {
                Text(room.code).font(.headline.monospaced())
                Spacer()
                Button("Leave game") { dismiss() }
            }.padding()
            if failed {
                ContentUnavailableView {
                    Label("Couldn’t open the game", systemImage: "wifi.exclamationmark")
                } actions: {
                    Button("Try again") { failed = false }
                }
            } else {
                Pad(room: room, active: motion && phase == .active) { failed = true }
            }
        }
    }
}
