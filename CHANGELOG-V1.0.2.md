# MeloScore V1.0.2

## Native MSCZ extraction
- Replaced the iOS/iPadOS document-loading path that sent the compressed MSCZ as Base64 to WebKit with a native Swift ZIP reader.
- ZIP central-directory parsing is implemented in Swift. Deflate decompression and CRC32 validation use the system zlib library shipped with iOS/iPadOS; no third-party ZIP package is added.
- Extracted MSCX, style, audio settings, images, excerpts and other archive members are passed to the existing MuseScore JavaScript engraving core through its new `loadScoreFromFiles()` / `MscReader.fromFiles()` path. JavaScript continues to handle MSCX parsing, engraving and SVG rendering.
- Plain `.mscx` files are also passed through the native bridge without ZIP extraction.
- Audio playback code and SpessaSynth configuration are unchanged.

## Safety and compatibility
- Rejects encrypted entries, path traversal, unsupported ZIP methods, ZIP64 and archives exceeding configured extraction limits.
- Supports standard ZIP Stored (method 0) and Deflate (method 8), which are the formats expected in ordinary MSCZ archives.
- The browser/WordPress `loadScore()` path remains available; only the native iOS/iPadOS file-opening path uses native extraction.

## Validation
- JavaScript syntax checks, Swift parser checks, project plist lint and ZIP integrity checks were run.
- A full Xcode build and iPad/Simulator runtime test were not available in this environment.
