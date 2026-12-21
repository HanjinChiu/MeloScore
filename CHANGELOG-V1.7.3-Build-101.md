# MeloScore V1.7.3 Build 101

## Added

### Score browser: MSCZ Key and BPM
- MSCZ items in List View and Thumbnail View now display Key and BPM beneath the filename.
- Metadata is read from the embedded MSCX score XML. The MSCZ reader extracts only MSCX members rather than decompressing score images and sound assets.
- Uses the same `concertKey` and tempo parsing conventions as Setlist summaries. Scores without an explicit key/tempo value display `—` rather than guessing.

### Landscape two-page score viewing
- Multi-page MSCZ/MSCX scores display facing pages in landscape and a single page in portrait.
- PDF and multi-page TIFF documents switch between PDFKit `.twoUp` and `.singlePage` according to orientation.
- Page navigation advances by a full spread in landscape and by one page in portrait. Page indicators show both page numbers for a spread.
- Standalone image documents remain a single image; single-page documents remain single-page.
- The same behaviour applies when a score is opened directly or as an item in a Setlist. Each Setlist score keeps its own page spread; pages from different tracks are never paired together.
- Personal and shared handwriting overlays are split into page-specific canvases in landscape, with independent page drawings and undo state.

## Validation
- All 14 Swift source files pass `swiftc -parse`.
- MSCZ viewer JavaScript passes `node --check`.
- `MeloScore.xcodeproj/project.pbxproj` and `Info.plist` pass `plutil -lint`.
- Bundled MSCZ sample files were inspected to verify embedded MSCX metadata values and the Key/BPM parsing conventions.
- ZIP archive integrity checked with `unzip -t`.

A full Xcode/iOS SDK build and physical iPad runtime test were not available in this environment. Swift parsing is not a substitute for a full Xcode build.
