# MeloScore V1.7.2 Build 99

## UI refinements

1. Mixer modal now uses the grouped grey background used by the other modal views. Individual voice/channel strips use white backgrounds.
2. Removed the top and bottom horizontal dividers from Mixer.
3. Moved Mixer close (X) control to the upper-left and the all-mute / all-unmute control to the upper-right.
4. Hid the system sheet drag indicator above Mixer. The small horizontal handle in the previous screenshot was SwiftUI's presentation drag indicator, explicitly enabled with `.presentationDragIndicator(.visible)`.
5. Settings modal now uses a black close (X) button at the upper-left instead of the blue checkmark at the upper-right.
6. Removed the bottom hairline from both Shared Scores and Shared Setlists destination-picker headers. Their background remains the grouped grey background.

## Validation

- Swift source syntax parsed with `swiftc -parse`.
- Xcode project and Info.plist format validation passed.
- ZIP integrity test passed.
- A full Xcode/iPadOS build and on-device UI test were not available in this environment.
