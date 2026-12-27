# V0.0.0 — Pre-release development (Builds 2–20)

## File Library
- Added the native file browser with list and thumbnail views, folder navigation, rename, multi-select, and file management.
- Added a recoverable Trash with restore, conflict-safe renaming, and permanent deletion through Empty Trash.
- Added filename validation and Unicode-aware collision handling to prevent accidental overwrites.
- Added consistent file and folder context actions.

## Score Viewer and playback
- Integrated the MuseScore-based MSCZ/MSCX reader into the native app using WKWebView and bundled local rendering resources.
- Added native score navigation and playback controls, including transpose, metronome, tempo adjustment, Play/Pause, Stop, and Go to Bar.
- Synchronized the current playback bar with Go to Bar and disabled pinch zoom on the fixed-page score viewer.
- Added audio-engine state reporting for native playback controls.

## Font management
- Added Settings for default score text fonts and user-uploaded TTF/OTF fonts.
- Added Edwin and jf open Pinky Round as bundled fallback font choices, with persistent storage and deletion for uploaded fonts.
- Connected uploaded fonts to the local score-rendering environment while preserving music-notation fonts and chord symbols.

## Native archive handling
- Added native ZIP extraction for MSCZ files using system zlib, with CRC validation and archive-entry safety checks.
- Kept MSCX parsing, engraving, and SVG rendering in the existing JavaScript engine.

## UI
- Consolidated the early File Browser, Settings, and reader interface refinements.