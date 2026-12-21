# MeloScore V1.7.3 — Build 120

## MSCZ playback bridge and audio-session fix

- Updated `ViewerBridge.run(_:)` to execute native-to-WebView commands inside a JavaScript wrapper that always returns a simple `null` value to `WKWebView.evaluateJavaScript`.
- This prevents asynchronous playback commands (including `window.nativeViewer.play()`) from exposing unsupported return values through the native JavaScript result bridge.
- Added synchronous error logging inside the wrapper while preserving the existing playback engine's own asynchronous error handling.
- Explicitly activates `AVAudioSession` with the `.playback` category and `.mixWithOthers` option before MSCZ score playback is started or resumed from the native Play controls.
- Applied the audio-session activation to both the main viewer Play button and the Mixer Play button.

## Existing behavior retained

- Marketing version remains **1.7.3**.
- Build number is **120**.
- Existing SpessaSynth playback engine, MS Basic SF3 soundfont, playback controls, mixer, metronome, tempo, transposition, Lite / Full Unlock and StoreKit 2 behavior are retained.

## Validation

- Swift source syntax parse checked where available.
- Xcode project build-number settings checked for Debug and Release.
- ZIP integrity and SHA-256 checksum checked after packaging.
- A macOS Xcode Archive and on-device audio test are still required; they cannot be executed in this environment.
