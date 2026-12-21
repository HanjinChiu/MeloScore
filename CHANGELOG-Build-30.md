# Build 30 — V1.2.1

## Fix
- Fixed the PDF viewer build error caused by calling `lockZoomToFit()` on a value typed as `PDFView`.
- The update method now safely casts to `FixedScalePDFView`, where the custom fit-to-page helper is defined.
- Keeps the existing fixed fit-to-page scale and disabled pinch zoom behavior.
