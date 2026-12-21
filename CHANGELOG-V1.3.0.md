# V1.3.0 — Builds 39–40

## Build 39 — Imported file thumbnails and initial image adjustments

- Generate actual thumbnails for imported MSCZ, PDF, PNG, JPG, JPEG, GIF, HEIC, TIF and TIFF files.
- MSCZ uses its embedded MuseScore thumbnail; PDF uses its first page; raster formats use ImageIO thumbnails.
- Keep PNG, JPG, JPEG, GIF and HEIC in the WKWebView image viewer, using a custom HTML image surface.
- Add the initial image-adjustment controls for pinch zoom, rotation (-5° to +5°), brightness (-100% to +100%), and contrast (-100% to +100%).
- Adjustments are presentation-only and never rewrite source image files.

## Build 40 — Dedicated adjustment workspace and persistent crop settings

- Open image adjustment in a dedicated full-screen mode. Hide the back button, handwriting tools and all other viewer functions while adjusting.
- Show the image inside a central clipped preview region. Two-finger pinch zoom and one-finger repositioning are confined to this region.
- Add an individual Reset button to rotation, brightness and contrast sliders. Remove visible text from the left/right controls.
- Add Save at the top-right. Persist rotation, brightness, contrast, zoom and normalized pan/crop position per image.
- Apply the saved presentation settings when returning to the image viewer and restore them when the same image is opened again.


## Build 41 — 圖片調整版面微調

- 旋轉 Reset 移至右旋轉圖示之後。
- Save 按鈕縮小並與旋轉 Slider 同高、同一水平列。
- 圖片預覽及調整控制整組垂直置中。

## Build 44
- Centered image adjustment button.
- Added PDF/image side menu with metronome and tempo enabled, remaining MSCZ playback actions disabled.
- Added native metronome for PDF and image documents.
