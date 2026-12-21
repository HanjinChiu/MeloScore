# V1.6.0 Build 83

## Compiler fixes
- Added `mixerSections` and `isMixerLoading` as published properties on `ViewerBridge`, fixing the missing-member errors in the Mixer modal and JavaScript message handler.
- Extracted the annotation erase-target persistence logic from the main SwiftUI modifier chain into a dedicated helper method with an explicit switch, reducing type-checking complexity around `ScoreViewerScreen.body`.
- Retained the V1.6.0 Build 82 Instrument Mixer and playback routing implementation.

## Build settings
- Marketing version: 1.6.0
- Build number: 83
- Minimum iPadOS: 17.0
