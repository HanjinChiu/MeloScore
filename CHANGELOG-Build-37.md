# Build 37

- Reverted MSCZ page swipes to the proven Build 32 threshold-based touch-end behavior (no finger-tracking drag).
- Kept the playback cross-page handwriting save/hide/load callbacks introduced in Build 34.
- Changed PDF page turns to the same discrete threshold model: a horizontal movement of at least 52 points commits a complete horizontal slide; the page does not track a slow finger.
- PDF page transitions use a rendered outgoing/incoming page slide, with per-page handwriting hidden during the transition and restored after it finishes.
- Kept the existing PDF fit-to-page scale lock and image/TIFF handling.
