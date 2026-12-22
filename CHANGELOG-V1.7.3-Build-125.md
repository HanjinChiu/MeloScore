# MeloScore V1.7.3 — Build 125

## Fix saved image zoom and pan restoration

- Fixed a startup race in `DocumentWebView`: a newly created image WebView previously published its default `zoom = 1` and `panX/panY = 0` values before the native view had applied the saved image-adjustment settings.
- Those early default viewport messages could overwrite the loaded `@State` values. This caused rotation, brightness, and contrast to remain correct while zoom and pan appeared to reset when reopening the adjustment workspace or reopening the image from File Browser.
- The HTML viewer now keeps its initial defaults local. Image-load and resize events do not publish viewport state until native settings have been applied.
- `ScoreViewerScreen` now marks image-adjustment settings as loaded only after reading the saved record. Both the normal image viewer and adjustment workspace wait for that signal before applying settings.
- The WebView coordinator ignores viewport messages until the initial native settings application completes successfully. This prevents startup defaults from replacing the persisted zoom/pan values.
- Removed the automatic pan reset at 100% zoom or below. The existing two-finger gesture implementation supports panning throughout the 90%–500% range, so saved offsets must remain valid at those zoom levels too.

## Existing behavior retained

- Marketing version remains **1.7.3**; build number is **125**.
- Build 124 full-viewport image-adjustment workspace, zoom slider, per-score/per-Setlist settings record, and viewport-based handwriting coordinate system are retained.
- Build 123 native-first audio activation and conditional **Click to play** fallback are retained.
- StoreKit 2, Full Unlock product handling, Apple Offer Code transaction reconciliation, and the two-file Lite quota are unchanged.
- SpessaSynth remains pinned to `spessasynth_lib 4.4.12` / `spessasynth_core 4.4.15`; MS Basic SF3 and the build script are unchanged.
- No third-party libraries, fonts, SoundFonts, or external services were added or removed.

## Documentation updates

- Updated English and Traditional Chinese READMEs to Build 125.
- Updated the third-party license inventory source snapshot version; the inventory itself is unchanged.
- Updated IAP setup, privacy policy, privacy report, and in-app Privacy/About version references.

## Validation

- Parsed all 16 Swift source files with `swiftc -frontend -parse`.
- Checked the embedded image-viewer JavaScript syntax with Node.js.
- Verified the WebView startup path does not publish default zoom/pan before native settings are applied.
- Verified both DocumentWebView instances receive the same initial-settings-loaded gate.
- Verified old `ImageAdjustmentSettings` JSON decoding remains backward-compatible and that all six adjustment values remain encoded.
- Confirmed both Debug and Release use build 125 and marketing version 1.7.3.
- Confirmed Build 123 audio activation, StoreKit/IAP implementation, SpessaSynth build script, pinned dependencies, and SoundFont assets are unchanged.
- ZIP integrity and SHA-256 checksum are checked after packaging.
- An Xcode Archive and physical-iPad testing are still required. Specifically test save/reopen within the same viewer, close to File Browser and reopen, zoom-and-pan at 90%, 100%, and 200%, and Setlist track occurrences.
