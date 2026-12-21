# Build 20 — Font Settings and User Fonts

- Added an iPadOS-native Settings entry in the file browser toolbar.
- Added Font settings with Default Font and Upload Fonts destinations, plus an About placeholder page.
- Added two bundled fallback choices: Edwin and jf open 粉圓體.
- Added TTF/OTF import, persistent storage in Application Support, a list of uploaded font faces, and deletion from the font library.
- Extended the local viewer resource server with a sandboxed `user-fonts/` route so the WebKit score renderer can read imported fonts without exposing them outside the loopback server.
- Extended the MuseScore font database integration. For score titles, subtitles, composer, lyricist and lyrics, an exact score-specified family is used only when that family has been uploaded; otherwise the selected built-in fallback is used.
- Kept chord symbols and music-notation fonts outside the fallback override.
