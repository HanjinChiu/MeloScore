> Current format: see [Setlist Bundle Schema v2](Setlist-Bundle-Schema-v2.md). This document describes the legacy schema-v1 format, which Build 76 continues to import.

# MeloScore Setlist Bundle — Schema v1

A `.MSSET` is a standard ZIP archive using UTF-8 filenames. Build 70 and later write ZIP entries with the Stored method (no ZIP-level compression); score files such as `.mscz` remain unchanged inside the archive.

## Archive layout

```text
SetlistName.MSSET
├── manifest.json
├── Scores/
│   ├── 001-<score-id-prefix>.mscz
│   └── 002-<score-id-prefix>.pdf
└── Annotations/                 # only when leader handwriting is included
    └── <score-id>/page-1.png
```

The archive does not contain absolute paths, app container paths, or references to the sender's local library. MeloScore exports and imports the `.MSSET` extension using this Setlist Bundle format.

## Manifest

```json
{
  "format": "com.app.cch.meloscore.setlistbundle",
  "schemaVersion": 1,
  "sourceSetlistID": "UUID",
  "setlistName": "Sunday Service",
  "revisionID": "UUID",
  "createdAt": "2026-12-10T12:00:00Z",
  "includesLeaderAnnotations": true,
  "tracks": [
    {
      "scoreID": "UUID",
      "sequence": 0,
      "displayName": "Song 01",
      "filePath": "Scores/001-<score-id-prefix>.mscz",
      "fileType": "mscz",
      "sha256": "lowercase SHA-256 hex digest",
      "originalKeySignature": 0,
      "savedTranspositionSemitones": 2,
      "displaySettings": {
        "rotationDegrees": 0,
        "brightness": 0,
        "contrast": 0,
        "zoomScale": 1,
        "panX": 0,
        "panY": 0
      }
    }
  ],
  "annotations": [
    {
      "scoreID": "UUID",
      "page": 1,
      "filePath": "Annotations/<score-id>/page-1.png",
      "mimeType": "image/png",
      "sha256": "lowercase SHA-256 hex digest",
      "scoreSHA256": "SHA-256 of the exact score file in Scores/"
    }
  ]
}
```

The values above are illustrative. Each `scoreID` is a permanent UUID for a track and is retained when a Setlist is reordered or shared again. `sequence` is zero-based and defines playback/display order. `originalKeySignature` stores the MuseScore concert-key signature value in the -7…+7 key-signature range (or `null` when the score format has no readable key metadata). `savedTranspositionSemitones` is the Saved Key offset from the original key, limited to -11 through +11 semitones. Optional `displaySettings` carries the existing image adjustment values (rotation, brightness, contrast, zoom and pan) when they have been saved for that Setlist track. Build 70 reads Build 69 path-keyed settings as a fallback and copies them to the new Score ID key without deleting the older settings file.

Leader annotations are exported as transparent PNG page overlays. This is intentionally platform-neutral and read-only for recipients; the sender's editable PencilKit drawings and the recipient's private PencilKit drawings are never placed in the same storage area. `scoreSHA256` binds each overlay to the exact score content. If the local score content later differs, the app will not draw that overlay over the changed score; the received PNG remains stored until the recipient deletes it.

## Import and safety

- The importer validates the format identifier, schema version, UUIDs, sequence, supported file types, relative archive paths, expected annotation paths, and SHA-256 checksums.
- ZIP path traversal, absolute paths, backslashes, drive separators, duplicate entries, encrypted entries, unsupported compression, and ZIP64 archives are rejected.
- Extraction is in memory; imported files are then written only into a newly-created staging folder under `Documents/MeloScore/Shared Setlists/`.
- The importer creates a new local Setlist ID and local Setlist document. It does not overwrite an existing Setlist or score file. Re-importing creates another independent local copy.
- Imported leader PNGs are stored under `Application Support/LeaderSharedAnnotations/<local-setlist-id>/`; private notes remain under `Application Support/ScoreAnnotations/`.
- If an import fails during file creation, staged and newly moved import directories are removed.

Build 70 does not currently include an `Assets/` directory because the current viewer's required notation assets and default fonts are packaged with the app. User-uploaded custom fonts are not included in a bundle. No other Setlist-specific display settings are defined by the current Build 69 data model.
