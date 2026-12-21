# MeloScore V1.7.3 Build 102

## Fixed

### Handwriting alignment when switching page layouts
- Personal and shared PencilKit drawings are now remapped between the page-local canvas dimensions used by single-page and two-page layouts.
- Before an orientation/layout change, visible page drawings are saved using the outgoing canvas size; after the change, the active drawings are scaled into the incoming page canvas.
- Per-page canvas metrics are saved alongside personal handwriting and reused when the drawing is loaded, so reopening a score in a different layout preserves the annotation position.
- Shared handwriting uses the same page-local canvas metrics and current canvas dimensions for its editable and portable representations.
- Existing annotation files without canvas metrics remain readable and are migrated as they are next saved.

## Validation
- Swift source parsing and project-file lint are checked separately where the local toolchain permits.
- A full Xcode/iPadOS build and on-device verification are still required to confirm runtime behaviour.
