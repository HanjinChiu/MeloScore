# V1.6.0 Build 82

## Instrument Mixer
- Added a Mixer button above Play in the right-side playback toolbar.
- Added a modal Mixer with one section per score Part/instrument, horizontally scrollable when needed.
- Added per-voice Solo, Mute, and Volume controls. Solo/Mute transition over 0.3 seconds; Volume ranges from silence (−∞ dB) to 0 dB. Pan is intentionally not exposed.
- Added All On/All Off and close controls in the modal header.
- Grouped different articulation/channel routes belonging to the same Staff/Voice under one Mixer control.
- Corrected MIDI synth routing so equal voice numbers on different staves no longer collapse into the same channel.
- Preserved score-authored MIDI volume automation by multiplying it by the Mixer gain. Muted channels are still sample-prewarmed for clean unmute.

## Test scores
- Added the user-provided Mozart Symphony No. 40, Pachelbel Canon for Concert Band, and 除祢以外（四部譜） scores to the bundled TestScores folder.

## Version
- Marketing version: 1.6.0
- Build: 82
- Minimum iPadOS: 17.0
