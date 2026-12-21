# MeloScore V1.7.3 Build 117

## Changes

- Changed the PDF annotation page-will-change timing so the outgoing annotation canvas is saved and cleared when a valid page turn is committed, alongside the PDF transition setup.
- Removed the early clear from the generic transition-begin path, which can be reached as soon as a user's finger touches the screen, before a swipe is known to be a page turn.
- Added a per-transition guard so the outgoing annotation is saved/cleared only once for a committed transition.
- Preserved annotations when a short or cancelled swipe does not result in a page change.
- Added the corresponding notification for PDFKit-driven page changes, which do not pass through the custom animated page-turn path.
- Reset the notification guard when a transition completes, settles, or is cancelled.

## Scope

- Based on Build 112.
- Changes are limited to PDF page-turn annotation timing.
- MSCZ annotation handling, MSCZ page-layout logic, and Shared Notes behavior are otherwise unchanged from Build 112.

## Validation

- Xcode project build number updated to `117`.
- ZIP archive integrity checked.
- The user tested the build and confirmed that PDF page-turn transition and clearing of the outgoing handwriting began together as intended.
- A full Xcode/iPadOS build and broader on-device regression testing should still be performed in Xcode.
