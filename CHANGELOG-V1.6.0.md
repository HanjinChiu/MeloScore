# V1.6.0 — Instrument Mixer and External Document Opening (Builds 82–89)

## Instrument Mixer
- Added a per-instrument and per-voice Mixer with Solo, Mute, and Volume controls.
- Grouped articulation and channel routes by staff/voice and corrected MIDI routing so separate staves do not unintentionally share a channel.
- Preserved score-authored volume automation while applying Mixer volume and mute settings.
- Added Play/Pause, bar navigation, and Stop controls to the Mixer.

## Document integration
- Registered supported score and document formats so they can be opened from Files and other iPadOS apps.
- Incoming documents are copied into the MeloScore library through file coordination before being opened; the source file is not modified.
- Retained the existing in-app Setlist import/export workflow.

## UI
- Consolidated Mixer layout and control refinements.