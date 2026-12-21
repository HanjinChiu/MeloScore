# Build 5 - Trash Context Actions and Recovery Conflicts

- Preserved the per-item ellipsis menu in the normal library and added `Move to Trash` alongside `Rename`. The action asks for confirmation before moving the item.
- Standardized the New Folder, Trash, and Import icon controls to the same 48-point outer frame and 40-point icon-label frame.
- Renamed the library root row from `All Scores` to `MeloScore`.
- In Trash, each item ellipsis menu now offers `Recover` instead of `Rename`.
- Recovery checks root names case-insensitively before moving items. If a conflict exists, the user must confirm `Recover with New Names`; conflicting files/folders are renamed with `_1`, `_2`, `_3`, etc. (file suffixes are inserted before the extension).
- App version remains `0.0.0`; build number is `5`.
