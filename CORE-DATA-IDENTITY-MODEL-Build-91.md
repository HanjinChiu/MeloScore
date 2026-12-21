# MeloScore Core Data Identity Model — Build 91

This document describes the local metadata layer introduced in V1.7.0 Build 91. It does not enable iCloud or Practice Room networking.

## Persistent store

`Library/Application Support/MeloScore/MeloScore.sqlite`

Core Data stores identifiers and relationships. Large score files and PencilKit drawings remain ordinary files in their existing folders.

## Entities

| Entity | Key fields | Purpose |
|---|---|---|
| LibraryRecord | `id`, `key`, `schemaVersion`, optional `cloudLibraryID`, `cloudSyncEnabled` | Local Library identity and future cloud-link placeholder |
| FolderRecord | `id`, `libraryID`, `domain`, `relativePath`, `parentFolderID` | Score Library and Setlist Library folder trees; `domain` separates the two trees |
| ScoreRecord | `id`, `libraryID`, `folderID`, `fileName`, `relativePath`, `contentHash` | One physical score in the local Library |
| SetlistRecord | `id`, `libraryID`, `ownerLibraryID`, `folderID`, `mode`, `sourceSetlistID`, `structureRevision` | Setlist identity, ownership, mode, and containing folder |
| TrackRecord | `id`, `libraryID`, `setlistID`, `scoreID`, `position`, `transpositionSemitones` | One occurrence of a Score inside one Setlist |
| AnnotationRecord | `id`, `libraryID`, `scoreID`, `setlistID`, `trackID`, `pageNumber`, `layer`, `relativePath` | One page/layer annotation record |

## Identity rules

- `LibraryRecord.id` is a persistent local Library ID. It is not a device identifier and does not require an iCloud account.
- `ScoreRecord.id` identifies one physical score in a Library. Renaming or moving the file through MeloScore updates its relative path while retaining the Score ID.
- `FolderRecord.id` identifies a folder. `parentFolderID` records its parent. The `domain` field indicates whether the folder belongs to the Score Library or Setlist Library.
- `SetlistRecord.id` identifies the Setlist. `ownerLibraryID` identifies the Library that owns it.
- `SetlistRecord.mode` is one of `personal`, `sharedSnapshot`, or `personalCopy`.
- `TrackRecord.id` identifies an occurrence, not a physical score. Two tracks can have different Track IDs and point to the same Score ID.
- Per-occurrence key/transposition is stored by Track ID.
- For a Setlist annotation, the logical key is `(libraryID, setlistID, trackID, pageNumber, layer)`. For a standalone score annotation, the logical key is `(libraryID, scoreID, pageNumber, layer)`.

## Repeated song example

A Setlist can contain `Amazing Grace` twice:

| Track | Library Score ID | Track ID | Transposition | Handwriting |
|---|---|---|---|---|
| First occurrence | `SCORE-001` | `TRACK-A` | +2 semitones | Annotation set A |
| Second occurrence | `SCORE-001` | `TRACK-B` | -1 semitone | Annotation set B |

Only one physical score file is needed. The two occurrences maintain separate keys, drawing files, annotation IDs, and render-cache entries.

## File storage remains unchanged

- Scores: `Documents/MeloScore/`
- Setlists: `Documents/Setlist Library/`
- Personal handwriting: `Library/Application Support/ScoreAnnotations/`
- Shared Setlist handwriting: `Library/Application Support/LeaderSharedAnnotations/`
- Image adjustment settings: `Library/Application Support/ScoreImageAdjustments/`

## Future considerations

- Build 91 remains Local-first. `cloudLibraryID` and `cloudSyncEnabled` are reserved metadata fields only; there is no CloudKit container or iCloud synchronization yet.
- The Core Data model uses optional attributes and no uniqueness constraints to reduce friction for a later CloudKit-backed evolution. A future CloudKit migration still needs model/version planning, conflict handling, and iCloud capability configuration.
- Setlist JSON remains a portable document representation and carries its Setlist ID, Track IDs, Score IDs, per-track transpositions, ownership, mode, and structure revision. Core Data is the local metadata index.
