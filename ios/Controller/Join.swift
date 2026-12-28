import Foundation

struct Room: Identifiable {
    let url: URL
    let host: String
    let code: String
    var id: URL { url }

    init?(_ text: String) {
        let input = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = URL(string: input, encodingInvalidCharacters: false),
              url.scheme == "https", let host = url.host(), !host.isEmpty,
              url.user == nil, url.password == nil, url.query == nil,
              let code = url.fragment, code.range(of: "^[A-Z2-9]{5}$", options: .regularExpression) != nil
        else { return nil }
        self.url = url
        self.host = host + (url.port.map { ":\($0)" } ?? "")
        self.code = code
    }
}

// Rows of the reference-to-device matrix give the device axes in world coordinates.
// These three angles reconstruct the phone's top and face in motion.js.
struct Orientation {
    let alpha, beta, gamma: Double
    init(topX: Double, topY: Double, topZ: Double, rightZ: Double, faceZ: Double) {
        let degrees = 180 / Double.pi
        alpha = atan2(-topX, topY) * degrees
        beta = atan2(topZ, hypot(topX, topY)) * degrees
        gamma = atan2(-rightZ, faceZ) * degrees
    }
}
