# MeloScore V1.7.3 — Build 123

## Conditional Web Audio activation fallback

- The native iOS Play button now gets the first opportunity to resume the shared Web Audio `AudioContext`.
- If the context enters `running`, playback continues immediately and no WebView overlay is shown.
- If the context remains suspended after a 1,000 ms grace period, or the native resume attempt is rejected, an in-WebView fallback button appears.
- The fallback button label and accessibility label are **Click to play**.
- The fallback calls `AudioContext.resume()` synchronously inside its trusted WebView click event. Once the context is running, the waiting playback or metronome request continues automatically and the fallback button is removed.
- The delayed fallback avoids briefly flashing the blue WebView button on iPadOS versions where the native one-tap activation succeeds.
- The same conditional activation path is used by score playback and the metronome, including resume after iOS suspends the shared context.

## Existing behavior retained

- Marketing version remains **1.7.3**; build number is **123**.
- Build 122 shared AudioContext lifecycle remains in place.
- StoreKit 2 purchase, entitlement, unfinished-transaction and Apple Offer Code support remains unchanged.
- The Promise-safe `ViewerBridge.run(_:)` JavaScript bridge remains unchanged.
- SpessaSynth remains pinned to `spessasynth_lib 4.4.12` / `spessasynth_core 4.4.15`; MS Basic SF3 and the build script are unchanged.
- MIDI event rendering, SoundFont loading, sample prewarm, mixer, tempo, transposition, PDF, handwriting, and library behavior are otherwise unchanged.

## Validation

- JavaScript syntax checked with Node.js.
- Confirmed the fallback is not created immediately; it is only shown after the native resume attempt fails or remains suspended for the 1,000 ms grace period.
- Confirmed successful native resume clears the pending fallback timer and removes any fallback button.
- Confirmed both Debug and Release Xcode build-number settings are 123 and the marketing version remains 1.7.3.
- Confirmed the SpessaSynth build script and dependency pins are unchanged from Build 122.
- ZIP integrity and SHA-256 checksum are checked after packaging.
- A macOS Xcode build/archive and real-iPad testing across iPadOS 26.7.4, 27.2, and 27.3 are still required. Those device tests have not been performed in this environment.
