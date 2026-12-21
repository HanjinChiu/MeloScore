# MeloScore V1.7.3 Build 110

## Changes

- Updated MSCZ layout-change persistence to use the active in-memory canvas size when it is available.
- Applied this preference when preserving the outgoing primary and secondary page drawings, rather than relying only on the last renderer rectangle.
- Used the same page-specific outgoing canvas size when saving My Notes and Shared Notes for the secondary page.
- This keeps the saved canvas metrics aligned with the coordinate space currently used by the in-memory drawing, even when renderer geometry and persisted metrics have not yet caught up.

## Scope

- Focuses on MSCZ handwriting persistence during page-layout changes.
- Does not change PDF or Picture Viewer rendering behavior.

## Validation

- Xcode project build number updated to `110`.
- ZIP archive integrity checked.
- A full Xcode/iPadOS build and on-device PencilKit verification are not claimed by this changelog and should be performed in Xcode.
