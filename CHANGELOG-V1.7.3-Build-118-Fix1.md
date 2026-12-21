# MeloScore V1.7.3 — Build 118 Fix 1

## Build correction

- Fixed a Swift compile error in `SidebarView.swift`: `FolderPanel` now receives the existing `LibraryAccessController` through SwiftUI's `EnvironmentObject` so its sidebar title can display `MeloScore Lite` or `MeloScore`.
- Reuses the app-level controller instance; no duplicate StoreKit controller or entitlement state is created.
- Marketing version remains `1.7.3` and build number remains `118`.
