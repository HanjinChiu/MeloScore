# MeloScore V1.7.3 Build 109

## Changes

- Added page- and layer-specific identities to the MSCZ PencilKit canvases for both My Notes and Shared Notes.
- Canvas identity now includes the page number and the renderer-measured page rectangle's position and size.
- When the measured page geometry changes, SwiftUI recreates the corresponding PencilKit view and reapplies the existing page drawing in the new canvas geometry.
- The change does not intentionally transform or rewrite the stored stroke coordinates; it refreshes the canvas view when its page frame changes.

## Scope

- Applies to primary and secondary page canvases in one-page and two-page MSCZ layouts.
- Covers both personal annotations and Shared Notes.

## Validation

- Xcode project build number updated to `109`.
- ZIP archive integrity checked.
- A full Xcode/iPadOS build and on-device PencilKit verification are not claimed by this changelog and should be performed in Xcode.
