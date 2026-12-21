# MeloScore V1.5.0 Build 74

## Changes

- Updated the Setlist loading message to `Preparing the scores...` without referring to the first score.
- Expanded the exported `.MSSET` Uniform Type Identifier conformance to standard data/content/archive/ZIP types and registered `application/zip` plus `application/x-zip-compressed`.
- Promoted the app's generic ZIP document handler from Alternate to Default so mail and messaging apps that classify `.MSSET` attachments as ZIP archives can offer MeloScore as an opening app. Ordinary ZIP files are still checked against the Setlist Bundle manifest before import.
- Changed exported bundle filenames to `<Setlist Title>.MSSET`. A unique temporary parent folder avoids overwriting another active export while keeping the user-visible filename free of IDs.
- Kept the permanent Setlist ID and Score IDs inside the bundle manifest for reliable identity and cross-device import; they are not part of the filename.
- Preserved the Build 73 single-window behavior and Files document-open flow.

## Validation

- Swift source syntax parse and plist/project structural checks are performed for this package.
- Full Xcode build and real-device WhatsApp/Gmail verification require macOS with Xcode and the target apps.
