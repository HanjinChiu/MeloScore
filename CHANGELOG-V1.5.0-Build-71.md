# V1.5.0 Build 71

## Setlist Sharing fixes
- Imported score filenames now retain the original display title without exposing sequence numbers or Score UUIDs. Duplicate titles receive a simple numbered suffix.
- Existing Build 70 imported filenames have their sequence and trailing Score UUID hidden in the UI; no user files or Setlist references are renamed.
- Exported Setlist bundles now use the `.MSSET` extension. The app registers the type for iPadOS document opening and continues to accept legacy `.scorebundle` files. Incoming files opened from Files or another sharing app are copied into app-managed temporary storage and shown in the import confirmation alert.
- Replaced the import confirmation dialog with an alert containing explicit Import and Cancel actions.
- Renamed the sharing option to “Include Handwriting”.
- Constrained the received handwritten PNG overlay to the reader layout so its intrinsic image size cannot expand the viewer layout and hide reader controls.
- Renamed the bundled test score resources to proper UTF-8 Chinese filenames so the copied-in test scores display correctly.

## Compatibility
- Marketing version remains 1.5.0; build number is 71.
- Minimum iPadOS deployment target remains 17.0.
- MSCZ transition remains 0.30 seconds and PDF transition remains 0.35 seconds.
- Existing Setlist documents, private handwriting files and image adjustment files are retained.
