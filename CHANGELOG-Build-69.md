# Build 69 — Match MSCZ page-turn timing to PDF

- Matched all four MSCZ page-turn animations (incoming/outgoing, forward/backward) to the PDF viewer's 300 ms ease-out transition.
- Replaced the faster custom CSS easing curve with the CSS equivalent of UIKit's `.curveEaseOut` (`cubic-bezier(0, 0, 0.58, 1)`).
- Removed the MSCZ-only `prefers-reduced-motion` override that forced page-turn animations to 1 ms while the PDF viewer continued to use its 300 ms transition. This prevents the two document viewers from having visibly different transition speeds.
- Preserved the existing two-page transition stage, direction handling, page sizing/padding, Saved Key rendering, and setlist persistence changes from Build 68.

Version: 1.4.0 (69)

## Follow-up timing adjustment (same Build 69)

- Slowed the PDF viewer's page transition from 300 ms to 400 ms (an additional 0.10 s) in both directions, keeping the existing `.curveEaseOut` easing.
- Left the MSCZ viewer at 300 ms so its transition timing and easing remain unchanged.
- Kept the project version and build number unchanged: 1.4.0 (69).
