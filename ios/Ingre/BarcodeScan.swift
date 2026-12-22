@preconcurrency import AVFoundation
import IngreCore
import SwiftUI

/// C.7: camera barcode scanner. Only created after the person agrees and iOS grants camera access.
struct BarcodeCameraView: UIViewControllerRepresentable {
    let onCode: (String) -> Void

    func makeUIViewController(context: Context) -> BarcodeCameraController {
        let controller = BarcodeCameraController()
        controller.onCode = onCode
        return controller
    }

    func updateUIViewController(_ controller: BarcodeCameraController, context: Context) {}
}

final class BarcodeCameraController: UIViewController, AVCaptureMetadataOutputObjectsDelegate {
    var onCode: ((String) -> Void)?
    private let session = AVCaptureSession()
    private var preview: AVCaptureVideoPreviewLayer?
    private var found = false

    override func viewDidLoad() {
        super.viewDidLoad()
        guard let device = AVCaptureDevice.default(for: .video),
              let input = try? AVCaptureDeviceInput(device: device),
              session.canAddInput(input)
        else { return }
        session.addInput(input)
        let output = AVCaptureMetadataOutput()
        guard session.canAddOutput(output) else { return }
        session.addOutput(output)
        output.setMetadataObjectsDelegate(self, queue: .main)
        output.metadataObjectTypes = [.ean8, .ean13, .upce].filter { output.availableMetadataObjectTypes.contains($0) }
        let layer = AVCaptureVideoPreviewLayer(session: session)
        layer.videoGravity = .resizeAspectFill
        layer.frame = view.bounds
        view.layer.addSublayer(layer)
        preview = layer
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        preview?.frame = view.bounds
    }

    override func viewWillAppear(_ animated: Bool) {
        super.viewWillAppear(animated)
        DispatchQueue.global(qos: .userInitiated).async { [session] in session.startRunning() }
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        session.stopRunning()
    }

    nonisolated func metadataOutput(
        _ output: AVCaptureMetadataOutput,
        didOutput metadataObjects: [AVMetadataObject],
        from connection: AVCaptureConnection
    ) {
        guard let code = (metadataObjects.first as? AVMetadataMachineReadableCodeObject)?.stringValue else { return }
        MainActor.assumeIsolated {
            guard !found else { return }
            found = true
            onCode?(code)
        }
    }
}

/// C.7: shown only with the barcode flag. Type a barcode, or scan one with the camera after agreeing.
/// The product name from Open Food Facts is shown, and added to Extra only after "Add to Extra".
struct BarcodeSection: View {
    @Binding var extras: [String]
    @State private var code = ""
    @State private var status = ""
    @State private var product: BarcodeProduct?
    @State private var askCamera = false
    @State private var scanning = false
    @State private var looking = false

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Barcode lookup").font(.title2).accessibilityAddTraits(.isHeader)
            TextField("Type a barcode", text: $code)
                .accessibilityLabel("Type a barcode")
                .keyboardType(.numberPad)
                .frame(minHeight: 44)
            AdaptiveRow {
                Button("Look up barcode") { Task { await lookup(code) } }
                    .disabled(looking)
                    .frame(minHeight: 44)
                Button("Scan with camera") { askCamera = true }
                    .frame(minHeight: 44)
            }
            if askCamera {
                Text("Use the camera to scan a barcode? The picture is read on this device; only the barcode number is looked up.")
                AdaptiveRow {
                    Button("Allow camera") {
                        askCamera = false
                        Task { await requestCamera() }
                    }
                    .frame(minHeight: 44)
                    Button("Not now") { askCamera = false }
                        .frame(minHeight: 44)
                }
            }
            if scanning {
                BarcodeCameraView { scanned in
                    scanning = false
                    code = scanned
                    Task { await lookup(scanned) }
                }
                .frame(height: 240)
                .accessibilityLabel("Camera barcode scanner")
                Button("Stop scanning") { scanning = false }
                    .frame(minHeight: 44)
            }
            if !status.isEmpty {
                Text(status)
            }
            if let product {
                Text(product.brand.map { "\(product.name) (\($0))" } ?? product.name)
                    .accessibilityIdentifier("barcode-product")
                AdaptiveRow {
                    Button("Add to Extra") {
                        extras = barcodeConfirmedExtras(existing: extras, product: product)
                        self.product = nil
                        status = "Added \(product.name)."
                    }
                    .frame(minHeight: 44)
                    Button("Don't add") {
                        self.product = nil
                        status = ""
                    }
                    .frame(minHeight: 44)
                }
            }
        }
        .announcesStatusChanges(of: status)
    }

    private func requestCamera() async {
        let granted = await AVCaptureDevice.requestAccess(for: .video)
        if granted {
            scanning = true
        } else {
            status = "Camera not allowed. You can type the barcode instead."
        }
    }

    private func lookup(_ barcode: String) async {
        looking = true
        product = nil
        status = "Looking up…"
        defer { looking = false }
        switch await BarcodeLookupClient().lookup(barcode: barcode) {
        case .found(let found):
            product = found
            status = "Please confirm."
        case .notFound:
            status = "No product found for that barcode. You can type the item in Extra instead."
        case .invalidBarcode:
            status = "A barcode is 8, 12, 13 or 14 digits."
        case .failed:
            status = "Lookup failed. Check the connection, or type the item in Extra instead."
        }
    }
}
