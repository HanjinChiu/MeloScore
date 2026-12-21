# Build 16

- Disabled two-finger pinch zoom in the native WKWebView scroll view.
- Set the viewer page viewport to `maximum-scale=1` and `user-scalable=no`, with an additional multi-touch zoom guard.
- The JavaScript score engine now reports playback state whenever the current measure changes, not only when play/pause status changes.
- The native Go to Bar popover now opens with the current playback bar instead of always starting at bar 1.
- While the bar field is being edited, playback updates do not overwrite the user's input; the field catches up to the current bar when editing ends.
- Preserved the Build 15 tempo controls, Play/Pause state icon, score viewer, file browser, Trash/Recover flow, and bundled test scores.

Minimum deployment target remains iPadOS 17.0. App version remains 0.0.0; build number is 16.
