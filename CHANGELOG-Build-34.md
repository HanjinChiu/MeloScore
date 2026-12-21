# Build 34 — MSCZ Paging and Playback Annotation Lifecycle

- Repaired interactive MSCZ horizontal dragging by moving touch listeners to the viewer root in capture phase and disabling competing WebKit page panning on the fitted score surface.
- Added a conventional swipe fallback if WebKit cancels the touch-move stream before the interactive drag initializes.
- Routed playback-driven page changes through the same page-will-change and page-rendered callbacks as manual navigation, so the outgoing page drawing is saved/hidden and the incoming page drawing is loaded.
- Kept the existing per-page drawing persistence and flat horizontal page animation.

Marketing version: 1.2.1
Build number: 34
