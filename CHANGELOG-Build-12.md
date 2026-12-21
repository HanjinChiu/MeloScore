# Build 12 — Merge the score reader into Build 11

## Added

- Added the previously working native `ScoreViewerScreen` using WKWebView.
- Added a full-screen presentation from the existing `selectedEntryURL` state. Tapping a supported `.mscz` or `.mscx` file now opens the score reader.
- Added the complete local `MSCZViewer` resource folder from the previous working reader build, including MuseScore JavaScript modules, CSS, fonts, local vendor dependencies, and related assets.
- Added `ScoreViewerScreen.swift` to the app target and `MSCZViewer` as a copied folder resource in the Xcode project.
- Added the top-left native Back to MeloScore control and bottom-right native Score Tools menu.

## Preserved

- Build 11 File Browser, Sidebar, setlist, list/thumbnail layouts, Trash/Recover and naming-conflict flows.
- All three bundled test scores and their current file names.
- iPadOS 17.0 minimum deployment target.
- The previously working JavaScript Promise bridge wrapper, local resource scheme handler, and error reporting.
- Proportional full-page fit and `padding: 0px 10px 20px`.

## UI language

- Translated native reader toolbar, loading, and error labels to English to match the File Browser.

## Validation

- All 7 Swift files passed Swift frontend syntax parsing.
- All 577 bundled JavaScript files passed Node module syntax checking.
- 4,318 static local JS module references checked; no missing local targets and no external module URL references found.
- Xcode project file and Info.plist passed `plutil -lint`.
- Confirmed that the resource-folder reference, source build entry, full-screen cover, and file-selection binding are present.
- Full iOS Build / Simulator run was not available in this environment because macOS and Xcode are not installed here.
