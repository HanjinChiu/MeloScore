# Build 31 — V1.2.1

## Handwriting and page synchronization
- MSCZ/MSCX annotations are hidden immediately when a page turn begins, the outgoing page drawing is saved, and the incoming page drawing is loaded only after the new score page has rendered, fitted to the viewport, and completed its page-turn animation.
- Added a restrained horizontal/3D page-turn transition for MSCZ/MSCX pages, in forward and backward directions.
- PDF/TIFF page-turn gestures now hide the previous page annotations at gesture start and restore the destination page's independent drawing after PDFKit's page transition completes.
- Added duplicate/initial PDF page-notification handling to avoid reloading the same page drawing during document setup.
- Retained single-page image annotation loading for PNG/JPG/JPEG/GIF/HEIC and other non-paged visual documents.

## Validation
- Swift frontend syntax parsing passed.
- MSCZ viewer JavaScript and inline viewer scripts passed Node.js syntax checks.
- Xcode project and Info.plist lint checks passed.
- A full Xcode/iPadOS build and Apple Pencil device test could not be run in this environment.
