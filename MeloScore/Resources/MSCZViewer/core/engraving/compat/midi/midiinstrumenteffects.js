/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/compat/midi/midiinstrumenteffects.h
 */
export var MidiInstrumentEffect;
(function (MidiInstrumentEffect) {
    MidiInstrumentEffect[MidiInstrumentEffect["NONE"] = 0] = "NONE";
    MidiInstrumentEffect[MidiInstrumentEffect["PALM_MUTE"] = 1] = "PALM_MUTE";
    MidiInstrumentEffect[MidiInstrumentEffect["SLIDE"] = 2] = "SLIDE";
    MidiInstrumentEffect[MidiInstrumentEffect["HAMMER_PULL"] = 3] = "HAMMER_PULL";
})(MidiInstrumentEffect || (MidiInstrumentEffect = {}));
