# Native MSCZ extraction

MSCZ is a ZIP container. This project now parses its ZIP central directory in Swift and expands Stored/Deflate members using the system zlib shipped with iOS/iPadOS. No third-party ZIP package is used.

The native bridge returns the extracted member files to the existing MuseScore JavaScript engraving engine. The JavaScript `MscReader.fromFiles()` path builds the score from those files; the JavaScript `unzipSync()` path is no longer used by the native iPad app flow. The browser/WordPress flow can continue to load MSCZ bytes through the existing `loadScore()` API.

The extractor rejects encrypted entries, unsafe paths, unsupported compression methods, ZIP64 archives, and unreasonable expanded sizes. If future MuseScore files use ZIP64 or another compression method, the reader will show an explicit error rather than silently corrupting the score.
