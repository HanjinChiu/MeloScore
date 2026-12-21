# Build 13 — Reader controls and touch behavior

## Changed

- Added a single-tap gesture on the score surface to fade the native reader controls out and back in.
- The top controls (Back to MeloScore and page indicator) and bottom-right Score Tools menu fade together using a short ease-in/ease-out animation.
- The tap recognizer allows simultaneous recognition and does not cancel WKWebView touches.
- Removed the extra collapsible chevron beside the Back to MeloScore button. The back button remains.
- Removed Previous Page, Next Page, and Export / Print PDF from Score Tools.
- Kept playback, metronome, tempo, bar navigation, and transpose controls.

## Preserved

- Build 12 File Browser and all file management features.
- MuseScore local engine and bundled assets.
- Full-page proportional sizing with `padding: 0px 10px 20px`.
- iPadOS 17.0 minimum deployment target.
- App version `0.0.0`.

## Validation

- All 7 Swift source files passed Swift frontend syntax parsing.
- Xcode project and Info.plist passed plist validation.
- Confirmed Score Tools no longer contains Previous Page, Next Page, or Export / Print PDF actions.
- Confirmed only the back arrow remains in the top-left control (no collapse/expand chevron state).
- Confirmed the complete local MSCZViewer resource directory and all three test scores remain in the project archive.
- Full iOS build and on-device gesture testing still require Xcode on macOS.
