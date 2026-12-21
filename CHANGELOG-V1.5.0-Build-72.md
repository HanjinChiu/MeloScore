# V1.5.0 — Build 72

## Shared handwriting confirmation
- Replaced the shared handwriting delete confirmation dialog with an alert titled “Clear Shared Notes?”.
- The alert message is: “This removes only the shared handwriting. Your handwriting will not be cleared.”
- The alert offers Cancel and Clear; Clear removes only locally received shared handwriting.

## Opening `.MSSET` files from other apps
- Added an application-delegate document-open handler for `.MSSET` and legacy `.scorebundle` files, in addition to the existing SwiftUI `onOpenURL` fallback.
- Added a retained incoming-bundle request so files handed to the app during cold launch are processed after the SwiftUI browser is ready.
- Added coordinated, security-scoped copying from Files and other File Provider locations into app-managed temporary storage before validation and import preview.
- Declared the exported Setlist bundle content type as a ZIP archive (application/zip) and enabled opening documents in place from external providers.
- Kept the import preview and the existing Import / Cancel confirmation workflow.

## Compatibility
- Marketing version remains 1.5.0; build number is 72.
- Minimum iPadOS deployment target remains 17.0.
- Existing `.MSSET` exports and legacy `.scorebundle` imports remain supported.
- Existing Setlist data, score files, Saved Keys, private handwriting and shared handwriting storage formats are unchanged.
- MSCZ transition remains 0.30 seconds and PDF transition remains 0.35 seconds.

## Validation status
- Swift source syntax parsing, project version checks, and `Info.plist` parsing were performed in the available environment.
- A full Xcode build and real iPad checks for cold-launch document handoff still require Xcode on macOS. Test tapping an `.MSSET` attachment from both Files and WhatsApp after installing Build 72.
