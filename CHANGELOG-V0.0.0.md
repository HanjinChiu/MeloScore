# V0.0.0 — Pre-release Development (Builds 2–20)

## File Library
- Added the native file browser with list and thumbnail views, folder navigation, rename, multi-select, and file management.
- Added recoverable Trash, restore, conflict-safe renaming, and permanent deletion.
- Added filename validation and Unicode-aware collision handling.

## Score Viewer and Playback
- Integrated the MuseScore-based MSCZ/MSCX reader into the native app using WKWebView and bundled local rendering resources.
- Added score navigation, transpose, metronome, tempo adjustment, Play/Pause, Stop, and Go to Bar controls.
- Synchronized playback-bar navigation and disabled pinch zoom on the fixed-page score viewer.

## Font Management
- Added default score-font selection and user-uploaded TTF/OTF font management.
- Added Edwin and jf open Pinky Round as bundled fallback font choices.

## Native Archive Handling
- Added native ZIP extraction for MSCZ files using system zlib, with CRC validation and archive-entry safety checks.
- Kept MSCX parsing, engraving, and SVG rendering in the existing JavaScript engine.

## UI
- Consolidated early File Browser, Settings, and reader interface refinements.
