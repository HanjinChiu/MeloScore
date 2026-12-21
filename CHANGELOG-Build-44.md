# Build 44 — V1.3.0

- Centered the image-adjustment button horizontally at the bottom of image preview screens, separate from the handwriting control.
- Added the MSCZ-style right-side playback menu to PDF and image previews.
- For PDF and image documents, only Metronome and Tempo remain enabled; transpose, playback, go-to-bar, and stop controls remain visible but disabled in gray.
- Added a native AVAudioEngine metronome for PDF and image documents, with tempo controlled by the existing tempo popover (60–180 BPM, default 120 BPM).
- MSCZ playback behavior continues to use the existing WebView playback engine.
