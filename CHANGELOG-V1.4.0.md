# V1.4.0 — Setlist Library and Continuous Setlist Reader (Builds 56–69)

## Independent Setlist Library
- Added a separate Setlist Library with its own folders and Trash, independent of the MeloScore score library.
- Added named Setlist documents with a composer for selecting scores, ordering tracks, and removing score references without modifying the original files.
- Added drag-and-drop between the score and Setlist libraries while preserving the distinction between original scores and Setlist references.

## Continuous Setlist reader
- Added a continuous reader that moves between scores when the user reaches the end or beginning of a track.
- Added per-Setlist, per-track transposition and handwriting storage, so repeated entries for the same score can retain independent keys and annotations.
- Supported MSCZ, PDF, multi-page TIFF, and single-page image documents in the Setlist reader.
- Added score preloading and retained MSCZ renderers during a Setlist session to reduce delays when switching tracks.
- Added directional transitions between tracks and restored the correct page when navigating back to a previous score.

## Reliability and data compatibility
- Made score transposition failures non-fatal when individual notes fall outside the supported MIDI pitch range; the score continues to render without changing the original file.
- Applied Saved Key after the original score has completed its initial rendering, avoiding failures during score loading.
- Added stable library-relative score references and automatic migration of older absolute paths, preserving references through file moves, renames, Trash, and recovery.
- Kept unresolved score references visible instead of silently removing them from Setlists.

## UI
- Consolidated Setlist browser, picker, and reader interface refinements.