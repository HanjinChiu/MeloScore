# MeloScore V1.5.0 — Build 76

Based on the V1.5.0 Build 75 project.

## Changes

- Replaced the delayed Shared Handwriting reveal with a synchronized transition. Shared handwriting is prepared before the incoming score is inserted and rendered inside the same `ScoreViewerScreen`, using the same 0.32-second horizontal Setlist track transition. For internal MSCZ page turns, the overlay follows the renderer page-turn start event and mirrors the 0.30-second slide; PDF page turns prepare the incoming layer before starting the 0.35-second PDFKit slide.
- Added editable Shared Handwriting. Recipients can switch between **My Notes** and **Shared Notes** and use the existing PencilKit pen/highlighter, whole-stroke eraser, and area eraser tools on the shared layer. Clearing or editing the shared layer affects only the local imported copy; private handwriting remains separate.
- Upgraded `.MSSET` to schema v2 while retaining schema-v1 import compatibility. Each editable page includes a platform-neutral Stroke JSON file and PNG preview; iPad exports also include the native PencilKit `.drawing` file.
- Made the native PencilKit file optional in schema v2. A future Android exporter can create a portable-only editable layer without fabricating an Apple-specific file.
- Added optional `backgroundFilePath`/`backgroundSHA256` data so legacy PNG-only shared layers can remain below new editable strokes without being flattened into the portable vector data.
- Portable Stroke JSON stores canvas dimensions, normalized point locations and sizes, brush name, RGBA color, Unix-epoch stroke creation time, affine transforms, time offsets, pressure/force, tilt/azimuth/altitude, and clipping-mask path commands used by erasing.
- Normalized portable data to the receiving iPad's canvas size; preserve native `.drawing` in the bundle as an optional Apple-native representation.
- Improved page discovery for portable-only `page-N.strokes.json` layers and cached shared score checksum validation by score file version to avoid hashing the same score on each track transition.
- Kept the Build 75 `.MSSET` UTI policy: dedicated custom type plus generic ZIP as Alternate only; no broad public.archive/data/content registrations.

## Compatibility and preservation

- Existing schema-v1 PNG-only `.MSSET` files remain importable and display as read-only shared overlays.
- Build 76-generated v2 bundles contain editable portable Stroke data where available. PNG remains the visual fallback for clients that do not yet support the portable editor.
- Original local private notes, score files, Setlist identities, and local imported shared-note copies are not overwritten by export.
- Existing MSCZ internal page-turn timing remains 0.30 seconds; Setlist track transition remains 0.32 seconds. PDF page transition remains 0.35 seconds. Shared Handwriting follows those same page transitions rather than using a separate reveal delay.

## Validation

- Swift syntax parsing performed for app source files.
- Bundle schema v2 and import/export references inspected for portable-only and native-plus-portable payloads; legacy schema-v1 read path retained.
- Xcode project build number checked as 76 and marketing version as 1.5.0.
- Full Xcode build and physical-device animation/editing tests require macOS/Xcode and were not available in this environment.
