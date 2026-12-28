# MeloScore — V1.7.4 (Build 127)

MeloScore is a native iPadOS music score library and viewer. Organise scores into folders and setlists, view MuseScore-derived scores and documents, annotate with Apple Pencil or your finger, and share setlists with other musicians.

**Current version:** 1.7.4  
**Current build:** 126  
**Minimum deployment target:** iPadOS 17.0  
**Bundle identifier:** `com.app.cch.meloscore`

## Features

- **Score library:** Organise supported score and document files in folders, with list and thumbnail views.
- **Score viewing:** View MSCZ and MSCX scores, PDFs, and supported image formats.
- **Image adjustment:** Rotate, adjust brightness/contrast, zoom with a slider or pinch gesture, and pan; settings are saved per score or Setlist occurrence.
- **Handwritten annotations:** Write or draw with Apple Pencil or your finger. Annotation data is saved separately from the original score and uses the full viewer viewport coordinate space for image documents, so zooming the image does not move the strokes.
- **Setlists:** Create and organise setlists, arrange the order of scores, and continue reading across tracks.
- **Setlist sharing:** Share setlists with other musicians. Imported shared content is kept separate from the user's original library.
- **Score playback:** Play supported scores using the bundled SoundFont-based audio engine, with playback controls and tempo tools.
- **Import:** Import supported files, folders, and ZIP archives while preserving folder structure.
- **Reading layouts:** Use single-page or two-page viewing layouts where supported.

## Latest update — V1.7.4 Build 127

- Clear Handwriting now affects only the displayed page.
- Moved the image zoom slider to the bottom of the adjustment workspace.
- Updated the Mixer with a +12 dB maximum, 0 dB opening default, live dB labels, and clearer slider contrast.
- Mixer and Go to Bar Play controls now start playback from the entered bar.
- Added parent-folder navigation to both browsers and swapped the My Library Import/Trash toolbar positions.

See [CHANGELOG-V1.7.4.md](CHANGELOG-V1.7.4.md) for the complete release notes.

## Supported file formats

The library supports MuseScore score files and common document/image formats, including:

- MuseScore: `.mscz`, `.mscx`
- Documents: `.pdf`
- Images: `.png`, `.jpg`, `.jpeg`, `.gif`, `.heic`, `.tif`, `.tiff`

The exact features available for a file depend on its format.

## Build and run

1. Install Xcode with an iPadOS 17.0 or later SDK.
2. Install Node.js 20 or newer. npm is included with Node.js.
3. Open `MeloScore.xcodeproj` in Xcode.
4. Select your Apple development team under **Signing & Capabilities**.
5. Choose an iPad simulator or a connected iPad.
6. Build and run.

The Xcode build phase bundles the pinned SpessaSynth browser runtime and its AudioWorklet processor. The first build requires network access so the pinned packages can be installed into the local build cache. Package versions are defined in `Scripts/build-spessasynth.sh`; later builds can reuse the cache.

After the app is built and installed, score playback assets are served locally from the app bundle. Playback does not require downloading audio resources at runtime.

## Audio components and third-party notices

MeloScore uses the following audio-related components:

| Component | Version | License / notice |
|---|---:|---|
| `spessasynth_lib` | 4.4.12 | Apache-2.0 |
| `spessasynth_core` | 4.4.15 | Apache-2.0 |
| `fflate` | 0.8.3 | MIT |
| `stb-vorbis` | 0.0.8 | Apache-2.0 package; upstream source carries its own notices |
| MuseScore General HQ SoundFont | v0.2 | MIT |

See `THIRD-PARTY-LICENSES.md` for the component inventory and attribution details. Additional source archives and notices are retained under `ThirdParty/` and in the app's vendor resources.

The bundled `MS Basic.sf3` SoundFont is used as the primary General MIDI bank. The app uses SpessaSynth in its WKWebView-based playback path to decode and play the SoundFont.

## Project structure

- `MeloScore.xcodeproj/` — Xcode project and shared scheme.
- `MeloScore/` — Native iPadOS app source and resources.
- `Scripts/` — Build helper scripts.
- `ThirdParty/` — Third-party source packages and notices.
- `Documentation/` — Project documentation.
- ``CHANGELOG-Vx.x.x.md` — consolidated release history by version.

## In-app purchase

The free edition, **MeloScore Lite**, is limited to two physical score/document files in the Score Library. Only the two-file Score Library cap applies to Lite; Setlists, viewing, playback, handwriting, fonts, and the other app features remain available. A one-time non-consumable in-app purchase unlocks **MeloScore**; there are no subscriptions. The product identifier is `com.app.cch.meloscore.fullunlock`. Configure the USD 4.99 base price and enable Family Sharing in App Store Connect before release. See `IAP-SETUP.md`.

## Privacy

- `PRIVACY-POLICY.md` — user-facing privacy policy.
- `PRIVACY-REPORT.md` — source-level privacy assessment with the Build 118 baseline and incremental Build 124–126 change review, including StoreKit purchase handling.

## Licensing

The project is distributed under the **GNU General Public License v3.0 (GPL-3.0)**. See the `LICENSE` file.

Third-party components and bundled assets may have their own licenses and notices. Review `THIRD-PARTY-LICENSES.md` and the notices provided with each component before redistributing a build.

## Notes

- The current project uses a local Core Data/SQLite metadata store for library and setlist identities.
- iCloud synchronization is not currently enabled.
- Signing credentials, private keys, provisioning profiles, and personal Xcode user data should not be committed to the repository.


## Latest updates — V1.7.4 Build 127

See [CHANGELOG-V1.7.4.md](CHANGELOG-V1.7.4.md) for the complete release notes.
