# MeloScore V1.7.0 Build 91

## Core Data Library Identity and Metadata

- Introduced a local Core Data metadata store backed by SQLite at `Library/Application Support/MeloScore/MeloScore.sqlite`.
- Created a persistent Library ID on first launch. It identifies the local MeloScore Library, not a physical iPad. No iCloud account is required and iCloud Sync is not enabled by this build.
- Scores receive permanent Library-wide Score IDs when discovered during import/library refresh. Score IDs remain separate from file names and paths.
- Score Library folders and Setlist Library folders receive permanent Folder IDs. Each folder record stores its domain, relative path, and parent Folder ID.
- Setlists receive permanent Setlist IDs plus Owner Library ID, Setlist Mode (`personal`, `sharedSnapshot`, or `personalCopy`), source Setlist ID, and structure revision.
- Each song occurrence inside a Setlist receives its own Track ID. The same physical Score can appear more than once while sharing one Library Score ID.
- Per-occurrence transposition is stored by Track ID, so repeated appearances can use different keys.
- Personal and shared handwriting metadata receives Annotation IDs. For Setlist annotations, identity is scoped by Setlist ID, Track ID, page, and annotation layer; repeated appearances can therefore have independent handwriting.
- Setlist reader render-cache identity now includes Setlist ID and Track ID, preventing a repeated MSCZ score from reusing another occurrence's transposition/render state.
- Setlist bundle manifests carry the source Library Score ID separately from the occurrence Track ID. On import, repeated occurrences can reference one imported physical score file while retaining independent Track IDs, keys, and annotations.
- Personal Copy creation assigns a new Setlist ID and new Track IDs while retaining references to the same Library Score IDs. Duplicate score paths are handled without constructing dictionaries that require unique file paths.
- Existing score files, Setlist JSON files, and PencilKit drawing files remain in their existing locations. Core Data stores metadata and relationships only; no score or handwriting files were moved into SQLite.
- Added migration fallback for existing standalone image-adjustment settings when their storage key changes from an absolute file path to a permanent Score ID.
- Set the Xcode build number to 91; marketing version remains 1.7.0.

## Data Storage

- Scores remain under `Documents/MeloScore/`.
- Setlist JSON documents remain under `Documents/Setlist Library/`.
- Personal handwriting remains under `Library/Application Support/ScoreAnnotations/`.
- Shared Setlist handwriting remains under `Library/Application Support/LeaderSharedAnnotations/`.
- Image adjustment JSON remains under `Library/Application Support/ScoreImageAdjustments/`.
- Core Data stores IDs, ownership, modes, folder hierarchy, track relationships, and annotation metadata. The model is kept free of uniqueness constraints and uses optional attributes to make a later CloudKit-backed evolution easier, but CloudKit integration is not part of Build 91.

## Validation

- Swift syntax parsing passed for all Swift source files.
- `Info.plist` and `MeloScore.xcodeproj/project.pbxproj` passed plist validation.
- Static project checks confirmed the Core Data source is included in the Sources build phase, CoreData.framework is linked, and both target configurations use build 91.
- Full Xcode compilation and physical iPad testing were not available in this environment and must be completed in Xcode on macOS.
