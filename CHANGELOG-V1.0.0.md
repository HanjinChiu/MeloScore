# V1.0.0 — SoundFont playback release

- Replaced the temporary oscillator fallback with SpessaSynth `WorkletSynthesizer`.
- Pinned `spessasynth_lib` 4.4.12 and `spessasynth_core` 4.4.15, with `fflate` 0.8.3 and `stb-vorbis` 0.0.8.
- Bundled the supplied 51.3 MB `MS Basic.sf3` SoundFont (stored as `MS-Basic.sf3`). Its embedded INFO metadata identifies it as `MuseScore_General_HQ v0.2`; the preset table contains Grand Piano and Mellow Grand Piano.
- Routed all MIDI parts through the same MS Basic bank. Removed the Salamander sampled-piano route and no longer depend on Salamander samples.
- Added a local Xcode build script that bundles the SpessaSynth ESM module and matching AudioWorklet processor, plus third-party license texts. Runtime playback does not fetch code or samples from the internet.
- Switched the WKWebView asset origin to an app-owned HTTP server bound to IPv4 loopback only (`127.0.0.1`) because AudioWorklet requires a secure context; retained the no-pinch-zoom and native playback controls.
- Set marketing version to 1.0.0 and build number to 1.
- Added a third-party audio license inventory and included the SoundFont attribution notice.

## Build-time note

The SpessaSynth JavaScript package distribution files were not present in the source ZIPs supplied for this task, and this execution environment could not access npm to download/build them. Therefore, the Xcode project now generates the exact pinned bundle on the developer's Mac using Node.js/npm and network access on the first build. Once built, the installed app's playback assets are local.

## Validation

Static JavaScript/HTML/Swift parsing, property-list/project syntax, SoundFont RIFF structure, and ZIP integrity are checked. This environment cannot run Xcode, an iPad Simulator, or a physical iPad, so the actual iOS build, AudioWorklet startup, audio output, instrument program mapping, and offline playback still require verification on the user's Mac/iPad.
