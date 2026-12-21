# V1.0.1 — Audio playback stability update

- Identified a first-use SF3 sample decode path: SpessaSynth lazily decodes Ogg/Vorbis samples inside the AudioWorklet when a note first selects a sample.
- Added a muted score-sample prewarm pass before audible playback. It walks the rendered MIDI events, collects unique channel/bank/program/note/velocity combinations, schedules short silent note triggers, waits for the worklet to process them, then restores the original channel defaults and ramps audio output up.
- Changed Web Audio `latencyHint` from `interactive` to `playback` to favour continuous music playback on mobile WebKit.
- Added an output DynamicsCompressorNode configured as a conservative peak limiter, and set the default synth output gain to -7 dB for extra headroom.
- Kept MS Basic SF3 as the only SoundFont; no Salamander piano samples were added.
- Updated marketing version to 1.0.1 and build number to 2.

## Validation

The JavaScript source, HTML inline scripts, Swift source parsing, Xcode project plist syntax, build script shell syntax, SF3 resource hash, and ZIP integrity are checked in this environment. An Xcode/iOS SDK and real-time WebKit AudioWorklet runtime are not available here, so this is not an actual device audio validation. Please test both dense passages and sustained piano chords on a physical iPad and Simulator.
