# Build 35 — Native MSCZ Finger-Tracking and Opaque Playback Controls

- Replaced the unreliable WKWebView DOM-touch paging path on iPad with a native UIKit `UIPanGestureRecognizer` that streams horizontal translation and velocity into the MSCZ viewer.
- MSCZ page artwork now follows the finger continuously while dragging; release commits or springs back based on drag distance and flick velocity.
- Disabled the WKWebView scroll view pan recognizer for the fixed-page score viewer and set the score surface to `touch-action: none` so WebKit cannot steal the horizontal page gesture.
- Kept the existing JavaScript DOM swipe implementation available for non-native embedding contexts.
- Added opaque white circular fills to the native score controls while preserving their circular outlines and actions.

Marketing version: 1.2.1
Build number: 35
