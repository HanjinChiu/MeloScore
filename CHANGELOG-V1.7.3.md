# V1.7.3 — Score Layout, Handwriting, Playback and Image Adjustment Improvements (Builds 101–125)

## Score metadata and landscape viewing
- Added Key and BPM information beneath MSCZ/MSCX score names in List and Thumbnail views.
- Added facing-page viewing for multi-page MSCZ/MSCX, PDF, and TIFF documents in landscape, with single-page viewing in portrait.
- Updated page navigation and page indicators for single-page and two-page layouts.
- Kept each Setlist track's pages separate and maintained independent handwriting per page and track.

## Handwriting alignment and page transitions
- Improved personal and shared handwriting alignment when changing between portrait and landscape, and between single-page and two-page layouts.
- Updated MSCZ and PDF annotation canvases to use the actual rendered score-page geometry. Image handwriting uses the displayed image bounds and later a stable viewport-based coordinate system.
- Added migration for older annotation coordinate formats so existing drawings remain usable.
- Improved handling of the secondary/right-hand page and delayed layout activation until the renderer has published valid page geometry.
- Fixed PDF page-turn annotation handling so outgoing handwriting is saved and cleared only when a page turn is committed; cancelled swipes do not remove annotations.
- Preserved separate My Notes and Shared Notes data.

## MeloScore Lite and Full Unlock
- Added MeloScore Lite with a limit of two physical score/document files in the Score Library.
- Added a one-time, non-consumable StoreKit 2 Full Unlock purchase (product ID: com.app.cch.meloscore.fullunlock), plus Restore Purchases and Apple Offer Code transaction handling.
- The file limit applies to imported files, folders, ZIP archives, external documents, shared score bundles, and copies that create new physical score files. Setlists and other viewer features remain available in Lite.
- Added local entitlement caching to preserve a previously verified purchase when offline, and a local StoreKit test configuration for development.
- Added Debug-only StoreKit product lookup diagnostics; the purchase entitlement and Lite/Full access rules are unchanged.

## Playback and audio reliability
- Improved the native-to-WebView playback command bridge.
- Unified score playback and metronome around a shared Web Audio AudioContext with a consistent lifecycle.
- Added conditional audio activation: native Play attempts to resume audio first; an in-WebView Click to play fallback appears only when the audio context remains suspended or the native activation fails.
- Retained SpessaSynth and MS Basic SF3, with no SoundFont or playback-engine dependency upgrade in this version.

## Image viewer and adjustments
- Added TIFF document registration for opening files from other iPadOS apps.
- Expanded the image-adjustment workspace to the full viewer viewport and added a 90%–500% zoom control.
- Saved rotation, brightness, contrast, zoom, and pan/crop position together for each score and Setlist track.
- Changed image handwriting to use viewport-based coordinates, so zooming, panning, or rotating the image does not move the handwriting.
- Fixed an initialization race that could overwrite saved zoom and pan with the WebView's default values when reopening an image or adjustment workspace.

## Documentation and compatibility
- Updated the English and Traditional Chinese project documentation, privacy materials, and IAP setup information for the current build.
- Preserved existing StoreKit, audio, SoundFont, Setlist, and annotation data compatibility.