# MeloScore V1.7.0 Build 91 — Fix 2

## Fixes

- Refresh the File Browser's `ScoreLibraryStore` after a Shared Setlist import succeeds. Imported score folders under `Documents/MeloScore/Shared Setlists/` now appear immediately in the left folder tree; the Setlist Library continues to maintain its own independent folder tree.
- Defer dismissal triggered by the SwiftUI alert presentation Binding to the next main-queue turn, avoiding a synchronous `@Published` mutation during a SwiftUI view update.
- Associate the deferred dismissal with the alert's UUID so it cannot accidentally dismiss a newer alert presented before the queued closure runs.

## Version and validation

- Marketing version remains 1.7.0; Xcode build number remains 91.
- Static validation: Swift syntax parsing and project configuration checks.
- A full Xcode/iPadOS build and device test are still required on macOS with Xcode.
