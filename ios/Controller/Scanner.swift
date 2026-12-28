import SwiftUI
import VisionKit
import AVFoundation

struct Scanner: UIViewControllerRepresentable {
    let onRead: (String) -> Void
    let onFailure: () -> Void

    func makeCoordinator() -> Delegate { Delegate(scanner: self) }
    func makeUIViewController(context: Context) -> DataScannerViewController {
        let scanner = DataScannerViewController(
            recognizedDataTypes: [.barcode(symbologies: [.qr])],
            qualityLevel: .balanced, recognizesMultipleItems: false,
            isHighFrameRateTrackingEnabled: false, isHighlightingEnabled: true
        )
        scanner.delegate = context.coordinator
        Task { @MainActor in
            guard await AVCaptureDevice.requestAccess(for: .video), DataScannerViewController.isAvailable
            else { onFailure(); return }
            do { try scanner.startScanning() } catch { onFailure() }
        }
        return scanner
    }
    func updateUIViewController(_ scanner: DataScannerViewController, context: Context) {}
    static func dismantleUIViewController(_ scanner: DataScannerViewController, coordinator: Delegate) {
        scanner.stopScanning()
    }

    final class Delegate: NSObject, DataScannerViewControllerDelegate {
        let scanner: Scanner
        var received = false
        init(scanner: Scanner) { self.scanner = scanner }

        func dataScanner(_ controller: DataScannerViewController, didAdd items: [RecognizedItem], allItems: [RecognizedItem]) {
            guard !received else { return }
            for case let .barcode(code) in items {
                guard let value = code.payloadStringValue else { continue }
                received = true
                controller.stopScanning()
                scanner.onRead(value)
                return
            }
        }

        func dataScanner(_ controller: DataScannerViewController, becameUnavailableWithError error: DataScannerViewController.ScanningUnavailable) {
            scanner.onFailure()
        }
    }
}
