# Build 47 — File browser swipe and drop refinements

- Keep the Status Bar safe area at the top while allowing the document/PDF/image view and handwriting canvas to extend to the bottom edge behind the Home Indicator area. Floating controls remain inside the safe area.
- Change List View swipe-to-trash direction: swipe left to reveal the trailing red Trash action; swipe right to close it.
- Remove the left-side drag-to-trash target. Keep only the top red drop target in List and Thumbnails layouts.
- Give list rows an opaque background so the hidden red Trash action cannot show through the row content.
- Prevent horizontal swipe gestures from also activating/opening the file; when a row is already revealed, tapping the row closes the action instead of opening it.
