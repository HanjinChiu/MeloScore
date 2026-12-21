# Build 64 — MSCZ transposition no longer blocks rendering

- Fixed Setlist MSCZ scores failing to render whenever Saved Key differed from Original Key and any note fell outside the supported MIDI pitch range.
- Partial transposition is now non-fatal: in-range notes, key signatures and chord symbols retain the transposed result; individual notes outside MIDI pitch range remain at their original pitch. Layout and SVG rendering continue normally.
- Original MSCZ files are not modified.

Version: 1.4.0 (64)
