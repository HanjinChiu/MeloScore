# Build 17 — Xcode Link and Build Metadata Fix

- Explicitly link the system zlib library (`-lz`) for the native MSCZ ZIP inflater.
- Run the SpessaSynth bundling script explicitly through `/bin/bash`.
- Synchronize the Xcode build number to 17 and use the project marketing version in `CFBundleShortVersionString`.
- Preserve the existing iPadOS 17.0 deployment target, score library, native MSCZ extraction, MuseScore viewer, and SpessaSynth playback engine.

## Validation

- Swift source syntax parsing and Xcode project / Info.plist syntax checks pass.
- A full iOS build still requires Xcode and the iOS SDK on macOS.
