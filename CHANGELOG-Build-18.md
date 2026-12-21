# Build 18 — Native ZIP C Source Build Fix

- Correct the Xcode file type for `NativeZIPInflater.c` to `sourcecode.c.c`, so Xcode compiles the C implementation used by `NativeZIPExtractor.swift`.
- Keep explicit system zlib linking (`-lz`) for `inflate` and `crc32`.
- Keep the SpessaSynth build script invocation through `/bin/bash`.
- Increment the Xcode build number to 18.
- Remove the redundant `UIDeviceFamily` Info.plist key; the target already declares iPad-only support through `TARGETED_DEVICE_FAMILY`.

## Validation

- Checked that `NativeZIPInflater.c` is in the target Compile Sources phase and uses the recognized Xcode C file type.
- Checked the project settings retain `-lz` and iPadOS 17.0 deployment.
- Full simulator/device validation still requires Xcode on macOS.
