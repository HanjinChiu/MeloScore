# V1.5.0 — Build 70

## Setlist Sharing (offline, first implementation)

- Added `.scorebundle`, a standard ZIP archive containing `manifest.json`, actual score files, stable Score IDs, setlist order, Original Key signature metadata, Saved Key transposition offsets, optional saved image adjustments, and source/revision metadata.
- Added setlist row actions to share a bundle with or without leader handwriting.
- Added in-app import with a bundle preview showing the Setlist name, score count, and shared annotation count.
- Added document type registration and Open In / AirDrop URL handling for `.scorebundle` files.
- Saved image rotation, brightness, contrast, zoom and pan settings are associated with each Score ID and restored for imported tracks. Imported scores are copied into a new `MeloScore/Shared Setlists` folder and a new local Setlist is created. Repeated imports do not overwrite existing content.
- Added SHA-256 validation for score and annotation files, ZIP path validation, duplicate-entry checks, archive size limits, and rollback cleanup on import failure.
- Added permanent per-track Score IDs. Existing Setlist JSON documents remain readable; missing IDs are added lazily. Score reorder preserves IDs.
- Migrated Setlist private handwriting to Score ID-based file keys while reading and migrating Build 69 path-based notes, so existing handwriting is retained.
- Leader-shared handwriting is exported as transparent PNG overlays associated with Score ID and score checksum. It is stored separately from private handwriting and can be deleted locally without affecting the sender or other recipients.
- If an imported score's content no longer matches the checksum associated with leader notes, the app does not display those notes over the changed score; the local received copy is retained.
- Updated app version to 1.5.0 (70).

## Preserved from Build 69

- Existing MSCZ rendering, audio, metronome, Saved Key behavior, PDF/image viewing, and file-library behavior were not intentionally changed.
- MSCZ page transition remains 0.30 seconds; PDF page transition remains 0.35 seconds.
- Existing Setlist paths, Saved Key offsets, and private annotations are kept backward-compatible.

## Not included in this first implementation

- Updating an already-imported shared Setlist in place and resolving update conflicts.
- Annotation hide/restore history or re-anchoring notes after score content changes.
- Android application implementation or device validation. The bundle schema is platform-neutral, but the Android app source was not part of the supplied project.
- Inclusion of user-uploaded custom fonts or other optional external resources.

## Validation status

Swift source syntax parsing and project/Info.plist structural checks were run in the available environment. A full Xcode build and on-device validation could not be run here; those still need to be checked in Xcode on macOS and on an iPad.
