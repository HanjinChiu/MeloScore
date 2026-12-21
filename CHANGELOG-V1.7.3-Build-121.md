# MeloScore V1.7.3 — Build 121

## MSCZ playback audio-session regression fix

- Reverted the extra synchronous `AVAudioSession.setCategory` / `setActive` calls added specifically before MSCZ WebView playback in Build 120.
- Removed the extra activation calls from both the main viewer Play control and the Mixer Play control. MSCZ playback again uses the existing WKWebView / Web Audio audio-session behavior from Build 119.
- Kept the Build 120 `ViewerBridge.run(_:)` JavaScript wrapper, which prevents Promise return values from being passed through `WKWebView.evaluateJavaScript`'s native result bridge.
- Preserved the existing `NativeDocumentMetronome` audio-session handling; it is separate from MSCZ score playback and was not changed.

## Existing behavior retained

- Marketing version remains **1.7.3**; build number is **121**.
- Build 119 StoreKit 2 purchase, entitlement, unfinished-transaction and Offer Code support is retained.
- Existing SpessaSynth playback engine, MS Basic SF3 soundfont, mixer, playback controls, tempo, transposition, PDF handling, handwriting, and library behavior are otherwise unchanged.

## Validation

- Confirmed the only source-code change from Build 120 is the removal of the new MSCZ-specific audio-session helper and its two call sites.
- Confirmed the Build 120 JavaScript bridge wrapper is retained.
- Confirmed both Debug and Release build-number settings are updated to 121.
- ZIP integrity and SHA-256 checksum are checked after packaging.
- A macOS Xcode Archive and on-device audio test are still required; they cannot be executed in this environment.
