# Third-Party Software, Fonts, and Assets — MeloScore V1.7.3 (Build 125)

This document inventories the third-party software, notation engine, fonts, and bundled sound assets in the MeloScore V1.7.3 Build 125 source snapshot. Build 125 does not add or remove third-party packages, fonts, or bundled sound assets compared with Build 124. It is an attribution and license-location guide; it does not replace the license text shipped with each component.

**Important:** The root `LICENSE` applies to MeloScore's own project code under GNU GPL-3.0. It does not automatically relicense separately licensed third-party fonts, libraries, or assets. Keep each component's copyright and license notices with it.

## 1. MuseScore-derived notation engine

| Component | License | Copyright / source | Notice in this repository |
|---|---|---|---|
| MuseEncore engraving engine (adapted TypeScript port used by MeloScore's MSCZ Viewer) | GNU GPL-3.0 | Philipp Staender and contributors; based on MuseScore Studio, MuseScore Limited and contributors | `MeloScore/Resources/MSCZViewer/LICENSE`; upstream: https://github.com/pstaender/muse-encore |
| MuseScore-derived engraving data and resources (including style files, chord definitions, figured-bass/tab definitions, and harmony mapping) | Distributed as part of the GPL-3.0 MSCZ Viewer/MuseScore-derived source, except where an individual resource carries a separate notice | MuseScore Studio and contributors | `MeloScore/Resources/MSCZViewer/LICENSE`; individual font notices are listed below |

MeloScore's MSCZ Viewer JavaScript/TypeScript engraving code is derived from MuseEncore, an independent TypeScript port of the MuseScore Studio engraving engine by Philipp Staender and contributors. MuseEncore's upstream repository and LICENSE identify it as GNU GPL-3.0 and state that it is based on MuseScore Studio. MeloScore has adapted that code for its iPadOS viewer; retain the upstream attribution and GPL-3.0 terms. The full GPL-3.0 notice is included at `MeloScore/Resources/MSCZViewer/LICENSE`. Upstream sources: https://github.com/pstaender/muse-encore and https://github.com/musescore/MuseScore/blob/master/LICENSE.txt

## 2. Music and text fonts

Font files retain their own licenses; they are **not all covered by the app's root GPL-3.0 license**.

| Font(s) included | Copyright holder / source | License | Local notice |
|---|---|---|---|
| Bravura, Bravura Text | Steinberg Media Technologies GmbH | SIL Open Font License 1.1 (OFL-1.1); reserved font name “Bravura” | `MeloScore/Resources/MSCZViewer/fonts/bravura/OFL.txt` |
| Edwin family | MuseScore Limited | SIL Open Font License 1.1 | `MeloScore/Resources/MSCZViewer/fonts/edwin/LICENSE.txt` |
| Gootville, Gootville Text | Grzegorz Pruchniakowski; font templates based on SMuFL / Bravura by Daniel Spreadbury at Steinberg | SIL Open Font License 1.1 (OFL-1.1) | `MeloScore/Resources/MSCZViewer/fonts/gootville/OFL.txt` |
| jf open 粉圓 (jf open-huninn 2.1) | justfont and contributors | SIL Open Font License 1.1 | `MeloScore/Resources/MSCZViewer/fonts/JF-OPEN-HUNINN-OFL.txt` |
| Leland, Leland Text | MuseScore Limited / Leland contributors | SIL Open Font License 1.1; reserved font name “Leland” | `MeloScore/Resources/MSCZViewer/fonts/leland/LICENSE.txt` |
| Finale Broadway family | MakeMusic, Inc. | SIL Open Font License 1.1; the supplied notice lists reserved font names | `MeloScore/Resources/MSCZViewer/fonts/finalebroadway/OFL.txt` |
| Finale Maestro family | MakeMusic, Inc. | SIL Open Font License 1.1; the supplied notice lists reserved font names | `MeloScore/Resources/MSCZViewer/fonts/finalemaestro/OFL.txt` |
| FreeSans, FreeSerif, and included FreeSerif styles | GNU FreeFont contributors | GNU GPL-3.0 with the FreeFont font exception | `MeloScore/Resources/MSCZViewer/fonts/freefont/LICENSE.txt` |
| MScore, MScore Text | MuseScore / LilyPond-derived font resources | GNU GPL-3.0-or-later WITH Font-exception-2.0 | `MeloScore/Resources/MSCZViewer/fonts/mscore/LICENSE.txt` (includes the full font exception; GPL text in `MSCZViewer/LICENSE`) |
| MScore-BC (figured-bass font) | Maurizio M. Gavioli | SIL Open Font License 1.1; reserved font name “MScoreBC” | `MeloScore/Resources/MSCZViewer/fonts/mscorebc/OFL.txt` |
| MScoreTabulature | Maurizio M. Gavioli | SIL Open Font License 1.1; reserved font name “MScoreTabulature” | `MeloScore/Resources/MSCZViewer/fonts/mscoretab/OFL.txt` |
| MuseJazz, MuseJazz Text | Torsten Hämmerle and Abraham Lee | SIL Open Font License 1.1 | `MeloScore/Resources/MSCZViewer/fonts/musejazz/OFL.txt` |
| Petaluma, Petaluma Text | Steinberg Media Technologies GmbH | SIL Open Font License 1.1; reserved font name “Petaluma” | `MeloScore/Resources/MSCZViewer/fonts/petaluma/OFL.txt` |

The SIL Open Font License permits bundling fonts with software, subject to its conditions. In particular, the font software must retain its own OFL license and copyright notice; reserved font names must not be reused for modified fonts; and font software must not be sold by itself. Do not relicense OFL fonts under GPL.

For the full OFL terms, see the license files beside the relevant fonts. The jf open-huninn project also identifies OFL-1.1 as its license: https://github.com/justfont/open-huninn-font

## 3. SoundFont

| Asset | Version / embedded identity | License | Notice in this repository |
|---|---|---|---|
| `MS Basic.sf3` | Embedded RIFF INFO metadata identifies `MuseScore_General_HQ v0.2` | MIT | `MeloScore/Resources/MSCZViewer/vendor/MS-Basic-LICENSE.txt` |

The SoundFont license file includes copyright and source acknowledgements. The app uses this SoundFont as its primary General MIDI bank. The MuseScore SoundFonts documentation identifies MuseScore General HQ as MIT-licensed: https://musescore.org/en/handbook/3/soundfonts-and-sfz-files

## 4. Audio engine and build-time packages

These packages are pinned in `Scripts/build-spessasynth.sh`. The script installs them into the local build cache, bundles the browser audio engine and matching AudioWorklet processor, and copies the package license files into the built app's `MSCZViewer/vendor/ThirdPartyLicenses/` directory.

| Package | Pinned version | License | Use |
|---|---:|---|---|
| `spessasynth_lib` | 4.4.12 | Apache-2.0 | Browser/Web Audio SoundFont synthesizer wrapper |
| `spessasynth_core` | 4.4.15 | Apache-2.0 | SoundFont parsing, decoding, and synthesis core |
| `fflate` | 0.8.3 | MIT | Compression dependency used by the audio engine |
| `stb-vorbis` | 0.0.8 | Apache-2.0 package license | Ogg Vorbis decoding for SF3 samples |
| `esbuild` | 0.28.2 | MIT | Build-time JavaScript bundler; not an app runtime component |

The SpessaSynth source archives and Apache-2.0 license texts are retained under `ThirdParty/SpessaSynth/`. The build script obtains the pinned packages and copies their license files into the app bundle. Upstream project: https://github.com/spessasus/SpessaSynth

## 5. MSCZ Viewer vendored JavaScript dependencies

The following libraries are included in, or bundled for, the MSCZ Viewer browser runtime. Their local license texts are retained under `MeloScore/Resources/MSCZViewer/vendor/` where listed.

| Package | Version recorded in project inventory | License | Local notice |
|---|---:|---|---|
| `pako` | 1.0.11 | MIT | `vendor/Pako-LICENSE.txt` |
| `fontkit` | 2.0.4 | MIT | `vendor/Fontkit-LICENSE.txt` |
| `restructure` | 3.0.2 | MIT | `vendor/restructure-LICENSE` |
| `@swc/helpers` | 0.5.17 | Apache-2.0 | `vendor/@swc-helpers-LICENSE` |
| `fast-deep-equal` | 3.1.3 | MIT | `vendor/fast-deep-equal-LICENSE` |
| `unicode-properties` | 1.4.1 | MIT | `vendor/unicode-properties-LICENSE` |
| `unicode-trie` | 2.0.0 | MIT | `vendor/unicode-trie-LICENSE` |
| `clone` | 2.1.2 | MIT | `vendor/clone-LICENSE` |
| `dfa` | 1.2.0 | MIT | `vendor/dfa-LICENSE.txt` (transitive Fontkit dependency; author: Devon Govett) |
| `tiny-inflate` | 1.0.3 | MIT | `vendor/tiny-inflate-LICENSE` |
| `brotli` | 1.3.3 | MIT (brotli.js package and Google Brotli decoder sources) | `vendor/brotli-LICENSE.txt` |
| `base64-js` | 1.5.1 | MIT | `vendor/base64-js-LICENSE.txt` (transitive Brotli dependency used by the browser dictionary decoder) |
| `tslib` | Not pinned in the checked-in project files | 0BSD (per the bundled license text) | `vendor/tslib-LICENSE.txt` |

The `fflate-local.js` and `opentype-adapter.js` files are local compatibility adapters in this repository. They call the separately listed pako and Fontkit libraries; they are not replacements for the third-party license notices.

**Brotli and base64-js license note:** `brotli` 1.3.3 and the Google Brotli decoder sources are MIT-licensed; the local notice preserves the package, Brotli Authors, and Google source attributions. Its browser dictionary decoder uses `base64-js` 1.5.1, whose MIT notice is also included locally. Preserve both notices when updating or regenerating the Fontkit bundle.

## 6. Apple platform APIs and native ZIP extraction

The Swift source imports Apple-provided SDK frameworks and system APIs including Foundation, SwiftUI, UIKit, Combine, Core Text, Core Data, Uniform Type Identifiers, CryptoKit, PencilKit, AVFoundation, WebKit, Network, PDFKit, ImageIO and Core Graphics. These are supplied by Apple's SDK / operating system and are not separately vendored third-party packages in this repository. Their use remains subject to Apple's applicable SDK, developer and platform terms.

The native MSCZ extraction path is implemented in `MeloScore/Services/NativeZIPExtractor.swift` using Swift/Foundation and the system zlib implementation. It does not bundle a third-party ZIP extraction library. See `README-Native-ZIP.md`.

The reviewed Xcode project does not declare remote Swift Package Manager dependencies, and no CocoaPods manifest/lockfile or Swift Package Manager lockfile was found in the repository tree. The separately managed Node/npm packages installed by `Scripts/build-spessasynth.sh` are listed above.

## 7. Sample scores and other user content

The cleaned source snapshot in this backup does not bundle the former `TestScores` collection or the former `MSCZViewer/Samples` score and thumbnail. Score files, sample projects, thumbnails, and other musical content added in the future are **not automatically covered by the software licenses above**. Each score or media file may have its own composer, arranger, publisher, or rights holder. Confirm redistribution permission before including such material in the repository or an app build.

## 8. Redistribution checklist

When redistributing MeloScore or a modified build:

1. Include the root GPL-3.0 license and the MSCZ Viewer/MuseScore-derived GPL-3.0 notice.
2. Preserve every third-party copyright notice and applicable license text for the corresponding library, font, and asset.
3. Do not relicense separately licensed OFL fonts under GPL; preserve their OFL terms and reserved-font-name conditions.
4. Keep the MS Basic SoundFont attribution and MIT notice with the SoundFont.
5. Include the generated `ThirdPartyLicenses` notices produced by the Xcode build script in distributed app bundles.
6. Review all sample scores and other musical content independently; software licenses do not grant rights to redistribute copyrighted score files.

This inventory is based on the files and build scripts present in this source snapshot. Package versions or asset contents may change; update this document whenever third-party components are added, removed, or upgraded. This document is for project attribution and is not legal advice.
