# MeloScore V1.7.0 Build 91 — Fix 1

## Shared Setlist (.MSSET) import fixes

- Registered `com.app.cch.meloscore.setlistbundle` in `CFBundleDocumentTypes` as a supported document type.
- Added `msset` to the incoming document router's supported extensions.
- Routed a `.MSSET` opened from Files into Setlist Library instead of the score import path.
- Kept the external open request pending until Setlist Browser copies and previews the bundle.
- Replaced the nested SwiftUI Setlist `.fileImporter` with a UIKit `UIDocumentPickerViewController` presenter to avoid competing document-picker presentations.
- Included ZIP as a fallback content type; imported content is still validated by the Setlist bundle preview before confirmation.
- Coordinated reads from Files/iCloud/File Provider URLs with `NSFileCoordinator` before copying to a temporary local file.
- Preserved the existing preview and explicit Import confirmation workflow.

## Validation

- Swift syntax parsing and project/Info.plist structural checks performed.
- Full Xcode build and iPadOS 26.7.3 device test still required on macOS/Xcode.
