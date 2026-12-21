# Build 42

## Image adjustment workspace
- Added two-finger panning while pinching: the midpoint movement of two fingers now moves the zoomed image while their distance changes the zoom level.
- Expanded the adjustment workspace to use more of the available display area. The left and right adjustment controls now keep a 20 pt horizontal margin from the screen edge.
- Increased the image preview height to use more vertical space.
- Corrected the normalized pan-offset update threshold so small two-finger translations are reflected in SwiftUI state and persisted by Save.
- Fixed the initial gesture activation race in `WKWebView`: the coordinator now caches the latest image adjustments and enables/applies them again when the HTML document finishes loading. Pinch and pan are therefore available immediately on first entry, without first moving a slider.

## Validation
- Swift syntax parsing, extracted image-viewer JavaScript syntax checking, property-list/project-file validation, and ZIP integrity checks passed.
- An Xcode build and iPad device test were not available in this environment.
