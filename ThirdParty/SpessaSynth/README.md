# SpessaSynth third-party component notes

The app uses the browser playback wrapper `spessasynth_lib` 4.4.12 and its
dependency `spessasynth_core` 4.4.15. Both are Apache License 2.0.

The source archives supplied for this integration are retained here for
reference. The Xcode build script installs the exact published npm package
versions and bundles them into the app's local `MSCZViewer/vendor` resources.

Runtime packages pinned by `Scripts/build-spessasynth.sh`:

- spessasynth_lib 4.4.12 (Apache-2.0)
- spessasynth_core 4.4.15 (Apache-2.0)
- fflate 0.8.3 (MIT)
- stb-vorbis 0.0.8 (Apache-2.0)
- esbuild 0.28.2 (MIT; build-time bundler only)

The full applicable upstream license files are copied into the app bundle
during the build, under `MSCZViewer/vendor/ThirdPartyLicenses/`.
