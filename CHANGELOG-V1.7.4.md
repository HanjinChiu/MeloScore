# V1.7.4 — Handwriting, Mixer and Browser Navigation Improvements (Builds 126–127)

## Handwriting
- Changed Clear Handwriting to clear only the currently displayed page. Handwriting saved on other pages is retained.
- Updated the clear action's label to make its page-specific scope explicit.

## Image adjustment
- Moved the image zoom slider to the bottom of the full-screen adjustment workspace, keeping rotation, reset, and save controls at the top.

## Instrument Mixer
- Improved slider track and thumb contrast for clearer volume adjustment.
- Expanded the per-instrument volume range from −60 dB to +12 dB.
- Reset every Mixer voice to 0 dB whenever the Mixer is opened; volume levels are not remembered between Mixer sessions.
- Replaced the fixed upper/lower dB labels with a live value label above each slider.
- Removed the Mixer Go button. Pressing Play now seeks to the entered bar number and starts playback; while playing, the same control continues to act as Pause.

## Playback navigation
- Replaced the Go button in the Go to Bar popover with a Play button. It seeks to the entered bar, starts playback, and closes the popover.

## Library navigation and toolbar
- Swapped the Import and Trash controls in the My Library toolbar.
- Added a parent-folder navigation button to File Browser and Setlist Browser when viewing a nested folder.

## Compatibility
- Retained the Build 125 saved image zoom/pan restoration fix, viewport-based image handwriting coordinates, Build 123 native-first audio activation, StoreKit 2 Full Unlock, and existing SoundFont/dependency versions.
- No third-party libraries, fonts, SoundFonts, or external services were added or removed.

## Validation
- Source-level checks are performed for Swift and JavaScript syntax, project version/build settings, and ZIP integrity.
- An Xcode build and physical-iPad testing are still required; this package has not been verified through Xcode Archive in this environment.


## Build 127 follow-up fixes

### Image adjustment
- Anchored the Zoom slider at the bottom of the adjustment workspace instead of vertically centring it.
- Matched the bottom inset to the top inset used by the rotation controls.

### Instrument Mixer
- Replaced the native vertical Slider and its overlapping custom track with a single custom vertical slider track, removing the duplicated grey line.
- Added a light-grey outline to the slider thumb to distinguish it from the white Mixer card.
- Added a dedicated Chord Symbols channel to the Mixer whenever the score contains chord-symbol playback events. Chord-symbol volume, mute, and solo are controlled independently from instrument voices.


## Build 128
- Reordered the mixer so all available Chord Symbols channels always appear first, at the far left, before instrument and metronome channels.
- Added the MeloScore app icon asset set, including the standard, dark, and tinted 1024 × 1024 variants, under `MeloScore/Resources/Assets.xcassets/MeloScoreIcon.appiconset`.
- Configured the Xcode target to use `MeloScoreIcon` as its app icon set.


### Build 128 Fix 1
- Fixed mixer section ordering at both the MIDI-renderer grouping layer and the native SwiftUI presentation layer so the Chord Symbols channel is always the leftmost section, regardless of score part/event order.
