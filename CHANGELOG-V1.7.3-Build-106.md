# MeloScore V1.7.3 Build 106

## Fixes

- Fixed MSCZ portrait-to-spread transitions when the selected single page is an even-numbered page. The native annotation page now follows the renderer's normalized spread anchor.
- Re-attempt loading the secondary/even-page handwriting canvas after MSCZ SVG page bounds are published. This prevents the right-hand page from remaining unavailable for Pencil input when its bounds arrive after the primary page.
- Republish the complete MSCZ SVG page layout after orientation changes and the final fit-to-viewport pass.
- Use odd/even page parity when reconstructing legacy MSCZ right-page geometry, avoiding dependence on a potentially stale annotation page during rotation.
- Picture Viewer and PDF Viewer implementation paths are unchanged from Build 105.

## Validation

- Source-level Swift and JavaScript syntax checks performed.
- Xcode build number updated to 106.
- Full Xcode/iPadOS build and on-device PencilKit verification still required.
