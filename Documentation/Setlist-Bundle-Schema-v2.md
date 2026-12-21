# MeloScore Setlist Bundle — Schema v2

Schema v2 extends the offline `.MSSET` ZIP format with editable handwriting. Schema-v1 bundles (PNG-only annotations from Build 70–75) remain importable. All file references are relative paths; the archive contains no sender device paths or app-container paths.

## Archive layout

```text
Setlist Title.MSSET
├── manifest.json
├── Scores/
│   └── 001-<score-id-prefix>.mscz
└── Annotations/
    └── <score-id>/
        ├── page-1.png                 # platform-neutral visual fallback
        ├── page-1.strokes.json        # portable editable Stroke data (required for v2 editable layer)
        └── page-1.drawing             # optional Apple PencilKit native representation
```

`page-N.drawing` is optional. An Android exporter can write only `page-N.strokes.json` and the PNG preview; it does not need to create an Apple PencilKit file. The iPad exporter writes all three when an editable PencilKit layer is available.

## Manifest additions

Schema v2 sets `schemaVersion` to `2` and adds `editableAnnotations`:

```json
{
  "editableAnnotations": [
    {
      "scoreID": "UUID",
      "page": 1,
      "nativeFilePath": "Annotations/<score-id>/page-1.drawing",
      "nativeSHA256": "SHA-256 of native drawing bytes",
      "portableFilePath": "Annotations/<score-id>/page-1.strokes.json",
      "portableSHA256": "SHA-256 of portable Stroke JSON bytes",
      "scoreSHA256": "SHA-256 of the exact score file in Scores/"
    }
  ]
}
```

`nativeFilePath` and `nativeSHA256` are an optional pair. If present, they must both be valid. `portableFilePath` and `portableSHA256` are required for each editable entry. `backgroundFilePath` and `backgroundSHA256` are another optional pair; they preserve any older raster-only layer behind new editable strokes. Each editable entry must have a matching PNG annotation entry for safe preview fallback. All entries are bound to the exact score content by `scoreSHA256`.

## Portable Stroke JSON

The portable file uses the format identifier `com.app.cch.meloscore.handwriting-strokes`, currently at `schemaVersion: 1`:

- `coordinateSpace.x` and `.y` are the source canvas width and height in points.
- Stroke locations, point sizes, and clipping-mask paths are normalized to the source canvas so the receiver can scale them to its own viewport.
- Each stroke contains a stable-in-document identifier, brush name, RGBA color, `creationTimeUnixSeconds` (Unix epoch seconds), affine transform, and ordered points.
- Each point carries normalized location, time offset, width and height, opacity, force/pressure, azimuth, and altitude.
- `clippingMask` stores move/line/quadratic/cubic/close path commands used to preserve clipped portions after erasure.

The data model is platform-neutral JSON, not a serialized PencilKit object. iPadOS reconstructs an editable `PKDrawing`; a future Android client can map the same values to Jetpack Ink strokes and its geometry/eraser model. The PNG is for preview and fallback only; it is not the editable source of truth when portable Stroke JSON exists.

The native PencilKit `.drawing` file is retained as an optional same-platform fidelity representation. On iPadOS it is preferred when present; the portable JSON is used when the native file is absent or invalid. It is not required to read or write the portable data. Current Android support is a format-design target only; this project contains no Android application implementation.

## Transition behavior

For Setlist track changes, the receiving score's shared handwriting payload is loaded before the incoming `ScoreViewerScreen` is inserted. The Shared Handwriting PencilKit canvas is a child of that same score view, so it participates in the same 0.32-second horizontal track transition instead of appearing after an independent delay. For internal MSCZ page turns, the native overlay follows the renderer's page-turn start event and mirrors its 0.30-second cubic-bezier slide. PDF page turns prepare the incoming handwriting layer before starting the 0.35-second PDFKit slide, then start both animations on the same main-loop turn. Existing transition durations are preserved.

## Compatibility and validation

- Import accepts schema v1 and v2. V1 remains PNG-only. V2 validates portable JSON, SHA-256 checksums, score identity, page number, path structure, and optional native drawing data.
- A portable-only v2 entry is valid, which permits future non-Apple exporters.
- ZIP path traversal, absolute paths, duplicate/unreferenced entries, unsafe paths, malformed Stroke data, and checksum mismatches are rejected.
- Imported editable handwriting is stored separately under `Application Support/LeaderSharedAnnotations/<local-setlist-id>/`; private notes stay under `Application Support/ScoreAnnotations/`.
- A separate `.background.png` is displayed below editable strokes when present. It is not loaded as the editable layer. The standard `.png` remains the complete merged preview for clients that do not support Stroke editing.
- Editing the shared layer on the receiver updates only that device's local shared copy. Re-export writes the edited portable JSON, optional PencilKit file, and PNG preview.
