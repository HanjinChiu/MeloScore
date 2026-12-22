# MeloScore V1.7.3 — Build 124

## Full-viewport image adjustment workspace

- The image-adjustment preview now uses the same full edge-to-edge iPad viewer viewport as the normal image reader.
- Rotation, brightness, and contrast controls float above the preview instead of reducing the preview's width and height.
- Added a dedicated 90%–500% zoom slider. Pinch-to-zoom and drag-to-pan remain available in the preview.
- Rotation, brightness, contrast, zoom scale, and pan offsets are saved together in the existing per-score / per-Setlist-track image settings record.
- Added backward-compatible decoding defaults for older image-setting records and older Setlist bundle display settings that do not contain zoom/pan fields.
- Viewport gesture updates are applied synchronously when WebKit delivers them on the main thread, reducing the chance that tapping Save immediately after a pinch persists stale zoom/pan values.

## Image handwriting coordinate-space correction

- Image-document PencilKit canvases now span the full iPad viewer viewport, independent of the image's current rendered bounds.
- Image zoom, pan, and rotation no longer resize, translate, or remap handwriting strokes.
- Only actual viewer viewport size changes (for example, orientation or multitasking layout changes) remap the image-document handwriting canvas.
- New image handwriting metrics are marked as viewport-based, with separate personal and Shared Notes metadata so saving one layer cannot reinterpret the other layer's older strokes.
- Added migration handling for older image annotations: Build 105–123 image-relative canvases are translated into viewport coordinates; Build 102–104 full-view annotations retain their screen-relative mapping. PDF and MSCZ annotation coordinate handling is unchanged.

## Existing behavior retained

- Marketing version remains **1.7.3**; build number is **124**.
- Build 123 native-first audio activation and the conditional **Click to play** WebView fallback remain unchanged.
- StoreKit 2, Full Unlock product handling, Apple Offer Code transaction reconciliation, and the two-file Lite quota remain unchanged.
- SpessaSynth remains pinned to `spessasynth_lib 4.4.12` / `spessasynth_core 4.4.15`; MS Basic SF3 and the build script are unchanged.
- No third-party libraries, fonts, SoundFonts, or external services were added or removed.

## Documentation updates

- Updated the English and Traditional Chinese READMEs to Build 124.
- Updated the third-party license inventory's source snapshot version to Build 124; the component inventory is unchanged.
- Updated the IAP setup guide's current-build references.
- Updated the privacy policy date/version and the privacy report's Build 124 incremental review scope, distinguishing it from the Build 118 baseline review.
- Updated the in-app privacy/about copy from Build 118 to Build 124.

## Validation

- JavaScript bundle/runtime source is unchanged from Build 123.
- Parsed all 16 Swift source files with `swiftc -frontend -parse`.
- Checked both MSCZ Viewer JavaScript files with `node --check`.
- Verified backward-compatible decoding defaults and encoding/decoding of saved zoom/pan values with a standalone Swift Codable test.
- Validated `MeloScore.xcodeproj/project.pbxproj`; Debug and Release both use build 124 and marketing version 1.7.3.
- Confirmed the Build 123 playback files, IAP implementation, SpessaSynth build script, pinned dependencies, and SoundFont assets are unchanged.
- ZIP integrity and SHA-256 are checked after packaging.
- An Xcode Archive and physical-iPad testing are still required. In particular, test image fit/zoom/save/reopen, handwriting-before-zoom, zoom-before-handwriting, repeated zoom/pan after handwriting, Shared Notes, Setlist duplicate occurrences, and orientation changes.
