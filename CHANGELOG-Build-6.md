# Build 6 — Recovery, Toolbar and Thumbnail Fixes

- Moved recovery name-conflict presentation to a dedicated root-level SwiftUI sheet. This avoids competing nested `.alert` presenters and gives Recover actions a visible confirmation flow.
- Kept pending recovery URLs until the user confirms or cancels; interactive sheet dismissal also clears pending state. Stale selections now show an explicit error instead of silently doing nothing.
- Normalized filename comparison using precomposed Unicode plus lowercase to detect case/normalization-equivalent collisions before moving items.
- Kept collision recovery non-destructive: conflicting items are restored with `_1`, `_2`, `_3`, etc.; an occupied name is never overwritten.
- Replaced bordered toolbar buttons with equal-sized 48pt circular tinted icon buttons without frames/borders.
- Centered thumbnail previews; increased folder symbol size and centered it in the preview area.
- Displayed original test-file names exactly, hiding only `.mscz` / `.mscx` extensions. Removed previous Chinese-to-English display-name substitutions.
- Build number: 6. App version remains 0.0.0. Minimum iPadOS remains 17.0.
