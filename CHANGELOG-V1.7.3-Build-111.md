# MeloScore V1.7.3 Build 111

## Changes

- Added a guard to MSCZ page-layout updates so spread-mode annotations are not activated until the renderer has published rectangles for both visible pages.
- The expected secondary page is checked explicitly before applying the new spread layout.
- If the secondary page rectangle has not arrived yet, the layout update is deferred; the subsequent page-rectangle update can retry the operation.
- This prevents a stale single-page rectangle for an even-numbered page from being treated as the new right-hand page geometry during a one-page-to-two-page transition.

## Scope

- Applies to MSCZ two-page spread layout changes, including the secondary/right-hand page.
- Does not change PDF or Picture Viewer rendering behavior.

## Validation

- Xcode project build number updated to `111`.
- ZIP archive integrity checked.
- A full Xcode/iPadOS build and on-device PencilKit verification are not claimed by this changelog and should be performed in Xcode.
