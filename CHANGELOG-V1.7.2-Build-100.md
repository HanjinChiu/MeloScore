# MeloScore V1.7.2 Build 100

## UI fixes

1. Mixer playback **Go** button now has a white rounded background to match the other playback controls.
2. Shared Setlist **Create Personal Copy** destination picker now uses an identifiable sheet route containing the source URL. This removes the separate Boolean + optional URL presentation race that could present an empty white sheet.
3. Both Shared Scores and Shared Setlists destination pickers now position **Select destination** in the exact horizontal center of the modal, independent of the number or width of the left/right toolbar buttons.

## Validation

- Swift source syntax parsed with `swiftc -parse`.
- Xcode project and Info.plist format validation passed.
- Static checks confirmed the identified sheet route, centered title headers, and white Mixer Go button.
- ZIP integrity test passed.
- A full Xcode/iPadOS build and on-device UI test were not available in this environment.
