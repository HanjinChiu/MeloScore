# Build 48 — 2026-12-06

## File Browser
- Prevented the red Trash action from showing through rows during selection/opening by using an opaque row base and a separate translucent selection overlay.
- The top Trash drop target now closes immediately when the root browser drop target reports that the drag session has ended or left the browser.
- Increased vertical spacing between List View items.
- Replaced the generic `doc.text.image` row symbol with file-specific icons: music note for MSCZ/MSCX, rich text document for PDF, and photo for image files.

## Reader and Image Adjustment
- Restored fully edge-to-edge reader and image adjustment layouts; the Status Bar remains visible, but its safe-area inset is no longer reserved by the reader content.
- Added a master Reset button between the rotation controls and Save. It resets rotation, brightness, contrast, zoom and pan/crop position.
- Lowered the image zoom minimum from 100% to 90%.
- Two-finger translation now remains enabled at all zoom levels, including 90% and the 100% fit size.
