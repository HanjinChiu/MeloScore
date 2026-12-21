# MeloScore V1.7.3 — Build 122

## MSCZ Web Audio startup and context lifecycle

- Changed MSCZ score playback and the metronome to use one shared Web Audio `AudioContext` instead of creating a separate context for each feature.
- Stopping the metronome or stopping score playback now releases its timers, oscillators, and synthesizer resources without closing the shared audio context.
- The shared context is closed when the notation viewer itself is destroyed.
- Added a temporary in-WebView **「點一下以啟用聲音」** user-gesture prompt when needed. When a native SwiftUI button starts playback but iOS keeps Web Audio suspended, the pending start waits for a real WebView tap to resume the same context, then continues initialization.
- Reused the same unlock flow when resuming paused playback or starting the metronome, including after iOS suspends the audio context.
- Cancelling a pending start removes the unlock prompt and prevents the cancelled playback/metronome request from continuing.

## Existing behavior retained

- Marketing version remains **1.7.3**; build number is **122**.
- StoreKit 2 purchase, entitlement, unfinished-transaction and Apple Offer Code support from Build 119 remains unchanged.
- The Build 121 Promise-safe `ViewerBridge.run(_:)` JavaScript bridge remains unchanged.
- SpessaSynth remains pinned to `spessasynth_lib 4.4.12` / `spessasynth_core 4.4.15`; MS Basic SF3 and its build script are unchanged. No dependency upgrade is included in this diagnostic fix.
- MIDI event rendering, SoundFont loading, sample prewarm, mixer, tempo, transposition, PDF, handwriting, and library behavior are otherwise unchanged.

## Validation

- Confirmed both Debug and Release Xcode build-number settings are 122 and the marketing version remains 1.7.3.
- Checked JavaScript syntax and verified that score playback and metronome now instantiate only the shared AudioContext; the context is closed only when the notation viewer is destroyed.
- Confirmed the SpessaSynth build script and pinned dependency versions are unchanged from Build 121.
- ZIP integrity and SHA-256 checksum are checked after packaging.
- A macOS Xcode build/archive and real-iPad audio test are still required. The in-WebView unlock flow and actual sound output have not been device-tested in this environment.
