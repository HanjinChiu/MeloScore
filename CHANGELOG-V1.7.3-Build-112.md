# MeloScore V1.7.3 Build 112

## Changes

- Added an explicit `scorePageLayoutInvalidated` message from the MSCZ renderer before it rerenders after a page-layout change.
- When that message arrives, the native viewer retains the last valid page rectangles in `previousScorePageRects` and clears the active rectangles so stale geometry cannot be used to position live annotation canvases.
- The retained rectangles are used as a fallback when saving outgoing page drawings and their canvas metrics while the new layout is not yet available.
- Kept the previous rectangles for persistence only; live annotation canvases must use the newly published renderer geometry.
- Clears the retained previous-layout rectangles after the new layout has been processed, and carries them across bridge replacement when necessary.
- Applied the page-specific fallback to personal and shared annotation persistence, including the secondary/right-hand page.

## Scope

- Focuses on MSCZ page-layout invalidation and coordinate handling during one-page/two-page transitions.
- Preserves the existing per-page canvas-size tracking and spread-layout readiness checks from the preceding builds.

## Validation

- Xcode project build number updated to `112`.
- ZIP archive integrity checked.
- The user subsequently confirmed that the previously reported even-page one-page-to-two-page alignment issue was resolved in this build.
- A full Xcode/iPadOS build and broader on-device regression testing should still be performed in Xcode.
