# Build 67 — Restore Setlist MSCZ preload completion

- Fixed the Build 66 regression that could leave the Setlist on “Rendering MSCZ scores”. The native viewport fitter referenced a page-selection helper scoped inside a different function; after the initial SVG fit, its later callback could throw a `ReferenceError` before sending `pageRendered` to Native.
- Added a page-selection helper in the native viewer scope, preferring the incoming SVG during transitions and falling back to the current direct-child SVG.
- Made viewport fitting fail-safe so an optional sizing error cannot suppress the `pageRendered` notification required by Setlist preloading.
- Corrected requestAnimationFrame calls to invoke the fitter without passing the animation timestamp as an SVG target.
- Preserved Build 65 Saved Key post-render processing, the two-page MSCZ transitions, and Build 66 immediate padding-aware page sizing.

Version: 1.4.0 (67)
