# MeloScore V1.7.3 Build 108

## Changes

- Added per-page tracking for the live in-memory PencilKit canvas size, separate from the canvas metrics persisted on disk.
- Updated the tracked size when an MSCZ annotation drawing is mapped into the current renderer-measured page frame.
- When saving or unloading a page drawing, prefer the live canvas size before falling back to the latest renderer frame or saved metrics.
- Applied the page-specific size preference when preserving the outgoing secondary page, so a right-hand page is not saved using another page's canvas dimensions.

## Scope

- This build focuses on MSCZ annotation coordinate bookkeeping during page-layout changes.
- It does not change PDF or Picture Viewer rendering behavior.

## Validation

- Xcode project build number updated to `108`.
- ZIP archive integrity checked.
- A full Xcode/iPadOS build and on-device PencilKit verification are not claimed by this changelog and should be performed in Xcode.
