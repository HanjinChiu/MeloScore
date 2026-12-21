# Build 43

## Image adjustment workspace layout
- Restored the rotation slider panel width from Build 41 (`maxWidth: 430 pt`) and the combined rotation/Save row width (`maxWidth: 540 pt`).
- Reworked the centre preview height calculation so its frame uses the same aspect ratio as the full-screen image WebView. The available centre width accounts for both 58 pt side rails, the 12 pt rail gaps, and 20 pt left/right screen margins; height is calculated proportionally from the actual workspace dimensions.
- This scales the preview vertically and horizontally together instead of stretching only its width or relying on a fixed percentage height.

## Validation
- Swift syntax parsing, extracted image-viewer JavaScript syntax checking, project/property-list validation, and ZIP integrity checks are to be run for this package.
- An Xcode build and iPad device test are not available in this environment.
