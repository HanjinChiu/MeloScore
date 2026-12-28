# V1.7.3 — Score Layout, Handwriting, Playback and Image Adjustment Improvements (Builds 101–125)

## Score layout
- Added Key and BPM metadata to score browser items.
- Added facing-page viewing for multi-page MSCZ/MSCX, PDF, and TIFF documents in landscape, with single-page viewing in portrait.
- Updated page navigation and indicators for single-page and two-page layouts.

## Handwriting
- Improved personal and shared handwriting alignment across orientation and page-layout changes.
- Updated annotation canvases to use rendered page geometry or stable viewport-based coordinates as appropriate.
- Added migration for older annotation coordinate formats.
- Fixed PDF page-turn annotation handling so outgoing handwriting is saved only when a page turn is committed.
- Preserved separate My Notes and Shared Notes data.

## MeloScore Lite and Full Unlock
- Added MeloScore Lite with a two-physical-file Score Library limit.
- Added one-time non-consumable StoreKit 2 Full Unlock, Restore Purchases, Apple Offer Code handling, and local entitlement caching.
- Kept Setlists and other viewer features available in Lite.

## Playback and audio
- Unified score playback and metronome around a shared Web Audio AudioContext.
- Added native-first audio activation with an in-WebView Click to play fallback only when required.
- Retained SpessaSynth and MS Basic SF3 without dependency upgrades.

## Image viewer
- Added TIFF document registration and a full-viewport image-adjustment workspace.
- Added 90%–500% zoom and persistence for rotation, brightness, contrast, zoom, and pan per score/Setlist track.
- Changed image handwriting to viewport-based coordinates.
- Fixed saved zoom/pan restoration when reopening images or adjustment views.
