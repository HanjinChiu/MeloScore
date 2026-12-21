# V1.6.0 Build 85

## Mixer modal transport and layout
- Added modal footer transport controls: Play/Pause, Bar number entry with Go, and Stop.
- Play/Pause observes the same ViewerBridge playback state as the external playback button.
- Bar input follows the current playback bar when not being edited and seeks through the same native viewer API.
- Instrument sections are centered when their combined width fits the modal; overflow content starts at the leading edge for horizontal scrolling.
- Kept existing voice ordering, vertical volume sliders, Solo/Mute fade behavior, and mixer audio routing.
- Reduced Solo and Mute button width to intrinsic label width.
