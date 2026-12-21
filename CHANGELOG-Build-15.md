# Build 15

- Changed the tempo readout to a quarter-note glyph (♩) followed by the current BPM.
- Added a reset-tempo control to restore the score’s original tempo.
- The tempo slider now spans 50%–150% of the original score BPM, with integer BPM steps.
- Added playback-state messages from the JavaScript score engine to SwiftUI.
- The native playback button now shows Play while stopped/paused and Pause only while playback is active.
- Preserved the Build 14 file browser, trash/recover workflow, score viewer, and bundled resources.

Minimum deployment target remains iPadOS 17.0. App version remains 0.0.0; build number is 15.
