# Native MSCZ extraction

MSCZ is a ZIP container. This project parses its ZIP central directory in Swift and expands Stored/Deflate members using the system zlib implementation shipped with iOS/iPadOS. No third-party ZIP package is used by the native app file-opening path.

The native bridge returns extracted member files to the existing MuseScore JavaScript engraving engine. The JavaScript `MscReader.fromFiles()` path builds the score from those files; JavaScript does not unzip the archive in the iOS/iPadOS path. The browser/WordPress flow retains the original `loadScore()` ZIP path.

The extractor rejects encrypted entries, unsafe paths, unsupported compression methods, ZIP64 archives, and unreasonable expanded sizes. Plain MSCX files bypass ZIP extraction and are passed as a single file.
