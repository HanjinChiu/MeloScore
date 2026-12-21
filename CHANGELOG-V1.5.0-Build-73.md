# MeloScore V1.5.0 Build 73

## Fixes

- Registered the app as an alternate handler for the system ZIP archive content type, while retaining the app-owned `.MSSET` / legacy `.scorebundle` document type. Incoming `.zip` file URLs are routed to the same validated Setlist Bundle preview/import flow; the manifest validator still rejects unrelated ZIP archives.
- Disabled multiple simultaneous iPad scenes so repeatedly opening a Setlist Bundle reuses the existing app window instead of creating a second window that can leave the import request in another scene.
- Optimised Setlist reading by resolving the Setlist document, permanent Setlist ID, Score IDs, available score URLs and saved transpositions in one snapshot rather than repeatedly decoding the same `.setlist` JSON for each track and every body recomputation.
- Changed MSCZ preparation so the first visible MSCZ is prepared before presenting the reader, while remaining MSCZ tracks are prepared sequentially in the background. Background preparation is cancelled when the Setlist closes, and a preloaded WebView will never replace a WebView already opened by the user.
- Kept the existing score rendering engine, saved-key behaviour, page transitions, and per-page handwriting identity unchanged.

## Validation

- Swift source syntax parse and project/plist structural checks passed in the available environment.
- Full Xcode/iPadOS build and device testing still require macOS with Xcode.
