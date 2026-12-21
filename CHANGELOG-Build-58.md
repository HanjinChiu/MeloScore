# V1.4.0 Build 58 — Setlist reader compile fixes

- Added the missing `ViewerBridge.onSetlistBoundary` callback used by the MSCZ page-boundary message handler.
- Added the Setlist transposition callback and semitone state consumed by `ScoreViewerScreen`, preserving per-Setlist Saved Key handling.
- Extracted the score-load error presentation into `ScoreViewerLoadErrorOverlay`, reducing the complexity of the main SwiftUI result-builder expression that triggered the type-check timeout.
- Kept the Build 57 Setlist reader, cross-score navigation, per-Setlist handwriting namespace, and transposition behavior intact.

## Validation

- Swift syntax parsing and project/plist validation were run on this package.
- A full Xcode/iOS compile and iPad device test require Xcode and were not available in this environment.
