/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/gtp/gprhythm.h
 */
export var GPRhythmRhytmType;
(function (GPRhythmRhytmType) {
    GPRhythmRhytmType[GPRhythmRhytmType["SixtyFourth"] = 0] = "SixtyFourth";
    GPRhythmRhytmType[GPRhythmRhytmType["ThirtySecond"] = 1] = "ThirtySecond";
    GPRhythmRhytmType[GPRhythmRhytmType["Sixteenth"] = 2] = "Sixteenth";
    GPRhythmRhytmType[GPRhythmRhytmType["Eighth"] = 3] = "Eighth";
    GPRhythmRhytmType[GPRhythmRhytmType["Quarter"] = 4] = "Quarter";
    GPRhythmRhytmType[GPRhythmRhytmType["Half"] = 5] = "Half";
    GPRhythmRhytmType[GPRhythmRhytmType["Whole"] = 6] = "Whole";
})(GPRhythmRhytmType || (GPRhythmRhytmType = {}));
export class GPRhythm {
    _rhythm = GPRhythmRhytmType.Whole;
    _tuplet = { num: -1, denom: -1 };
    _dotCount = 0;
    setRhytm(t) { this._rhythm = t; }
    /** [dotCount, rhythm type] */
    length() { return [this._dotCount, this._rhythm]; }
    type() { return this._rhythm; }
    setTuplet(t) { this._tuplet = { ...t }; }
    tuplet() { return { ...this._tuplet }; }
    setDotCount(c) { this._dotCount = c; }
    dotCount() { return this._dotCount; }
}
