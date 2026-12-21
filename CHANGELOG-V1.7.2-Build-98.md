# MeloScore V1.7.2 Build 98

## Fixes

1. **Keep the Score Library folder tree top-aligned**
   - When the folder tree does not overflow and scrolling is disabled, its content now remains anchored to the top of the visible panel instead of appearing vertically centered.
   - When horizontal scrolling is enabled by a long folder name, the tree remains top-aligned.
2. **Keep the Setlist Library folder tree top-aligned**
   - The same top-alignment fix applies independently to the lower Setlist Library panel.
3. **Preserve conditional scrolling**
   - Intrinsic content height is still measured before the viewport-height minimum is applied. Vertical scrolling therefore remains enabled only when the actual folder tree exceeds the visible height.
   - Horizontal overflow detection and adaptive row widths are unchanged.

## Validation

- All Swift source files passed `swiftc -parse`.
- Xcode project version/build settings and plist syntax were checked.
- Static checks confirmed both folder-tree panels have a top-leading viewport-height minimum while preserving the intrinsic-height preference measurement.
- Archive integrity was checked with `unzip -t`.
- A full Xcode/iPadOS build and real-device interaction test were not available in this environment.
