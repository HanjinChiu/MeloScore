# V1.6.0 Build 89

- Registered MSCZ, MSCX, PDF, PNG, JPG/JPEG, GIF and HEIC as document types that MeloScore can open from other iPadOS apps.
- Set the app's document role to Viewer and handler rank to Alternate, so the app is offered as an available opener without claiming default ownership.
- Added external document hand-off handling for all supported formats. Incoming files are copied into the app's MeloScore library using file coordination, then opened in the appropriate viewer. The source document in the originating app/provider is not modified.
- Removed `.scorebundle` and generic `.zip` from the app's external document-opening registrations and URL hand-off handler.
- Retained the custom Setlist Bundle type and the existing in-app Setlist import/export workflow.
- No file-count restriction or In-App Purchase logic has been added in this build.
- Preserved existing file sorting, Setlist sorting, rendering, playback, Mixer and handwriting behavior.

Version: 1.6.0 (89).
