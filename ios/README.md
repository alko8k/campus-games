# Campus Controller for iPhone

Open `CampusController.xcodeproj` in Xcode with an iOS 17 or newer SDK. Select your development team and a unique bundle identifier for an actual phone. The checked-in project runs without a generation step. If the source list changes, run `xcodegen generate` here.

1. Host Campus Games over HTTPS with the native event listener in `phone.js`. Open the laptop screen.
2. Scan its QR code, or paste the full HTTPS link ending in # plus five room characters. Camera scanning requires a VisionKit-compatible device. Enter the final page address directly, as the app rejects navigation away from that address.
3. Check the host and room before tapping Join. Turn off wrist motion for touch play. A session uses temporary web storage.
4. Enter your name on the hosted controller. The existing web controller manages the connection to the laptop, calibration, gestures, and the touch pad. Leave game closes the page and stops motion updates.

## Web integration

The app sets `window.campusNative = true` before the main page starts. The web controller must skip its browser motion permission request in this case. Listen for `campusorientation` on window, passing `event.detail` to the same handler as browser orientation events. The payload contains alpha, beta and gamma in degrees, with equivalent top and face vectors for the calibration algorithm in motion.js. If motion is disabled or unavailable, the existing no-motion timeout selects touch controls.

The app samples Core Motion at up to 60 Hz while the controller is visible and active. Motion is available to the selected web page, so only join a trusted deployment. No camera images are sent to it. The app has no server, signing credentials or account requirement.

## Checks

Run from this directory.

    swiftc Controller/Join.swift Checks/main.swift -o /tmp/controller-check
    /tmp/controller-check
    xcodebuild -project CampusController.xcodeproj -scheme CampusController -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build

On hardware check camera denial, joining by paste, touch-only mode, calibration, right and up aiming, flicks, and returning from the lock screen. A simulator build cannot verify physical sensors.
