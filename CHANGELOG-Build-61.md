# Build 61 — MSCZ WebView Gestures Restored

- Fixed cached Setlist MSCZ WebViews remaining non-interactive after preloading.
- Re-enabled interaction when attaching a cached WebView to the active reader.
- Kept the preload container non-interactive while leaving its WebView children gesture-capable.
- Restores the MSCZ horizontal swipe page-turn handlers and tap-to-toggle-controls recognizer.

Version: 1.4.0 (61)
