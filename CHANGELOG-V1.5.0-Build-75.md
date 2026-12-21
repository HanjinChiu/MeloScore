# MeloScore V1.5.0 — Build 75

Based on the user-tested V1.5.0 Build 74 project.

## Changes

- Simplified the `.MSSET` document type declaration. The app's exported Setlist Bundle UTI now conforms only to `public.zip-archive`; the app keeps ownership of its `.MSSET` type and accepts generic ZIP archives only as an Alternate document handler. Removed broad `public.archive`, `public.data`, `public.content`, and duplicate ZIP UTI entries from the generic document-opening list.
- Corrected the timing of imported Leader Shared Handwriting during Setlist track transitions. The shared PNG overlay is now held until the Setlist's 0.32-second horizontal track transition has completed, with a small frame allowance, then fades in briefly.
- Private PencilKit handwriting is unchanged. Native MSCZ page-turn annotations still appear after the existing `pageRendered` callback; the added delay applies only to the incoming Setlist track's shared-image overlay.
- Reset the shared-note reveal delay when a different Setlist reader session starts.

## Compatibility and preservation

- Existing `.MSSET` files and legacy `.scorebundle` files remain supported.
- Existing Setlist IDs, Score IDs, file paths, private handwriting, and shared annotation files are not migrated or deleted by these changes.
- The ZIP fallback is registered as `Alternate`, not `Default`, so MeloScore does not claim ownership of ordinary ZIP files.

## Validation

- Swift syntax parsing performed for all app Swift source files.
- Info.plist parsed and checked for the intended custom UTI and Alternate ZIP handler.
- Xcode project version checked as 1.5.0 (75).
- Full Xcode build and physical-device timing tests require macOS/Xcode and were not available in this environment.
