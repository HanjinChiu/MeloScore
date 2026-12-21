/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/gtp/gpmasterbar.h
 */
export var GPMasterBarRepeatType;
(function (GPMasterBarRepeatType) {
    GPMasterBarRepeatType[GPMasterBarRepeatType["None"] = 0] = "None";
    GPMasterBarRepeatType[GPMasterBarRepeatType["Start"] = 1] = "Start";
    GPMasterBarRepeatType[GPMasterBarRepeatType["End"] = 2] = "End";
    GPMasterBarRepeatType[GPMasterBarRepeatType["StartEnd"] = 3] = "StartEnd";
})(GPMasterBarRepeatType || (GPMasterBarRepeatType = {}));
export class GPMasterBarRepeat {
    type = GPMasterBarRepeatType.None;
    count = 1;
}
export var GPMasterBarKeySigAccidentals;
(function (GPMasterBarKeySigAccidentals) {
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["C_B"] = -7] = "C_B";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["G_B"] = -6] = "G_B";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["D_B"] = -5] = "D_B";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["A_B"] = -4] = "A_B";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["E_B"] = -3] = "E_B";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["B_B"] = -2] = "B_B";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["F"] = -1] = "F";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["C"] = 0] = "C";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["G"] = 1] = "G";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["D"] = 2] = "D";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["A"] = 3] = "A";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["E"] = 4] = "E";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["B"] = 5] = "B";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["F_S"] = 6] = "F_S";
    GPMasterBarKeySigAccidentals[GPMasterBarKeySigAccidentals["C_S"] = 7] = "C_S";
})(GPMasterBarKeySigAccidentals || (GPMasterBarKeySigAccidentals = {}));
export var GPMasterBarKeySigMode;
(function (GPMasterBarKeySigMode) {
    GPMasterBarKeySigMode[GPMasterBarKeySigMode["Major"] = 0] = "Major";
    GPMasterBarKeySigMode[GPMasterBarKeySigMode["Minor"] = 1] = "Minor";
})(GPMasterBarKeySigMode || (GPMasterBarKeySigMode = {}));
export class GPMasterBarKeySig {
    accidentalCount = GPMasterBarKeySigAccidentals.C;
    mode = GPMasterBarKeySigMode.Major;
}
export var GPMasterBarTripletFeelType;
(function (GPMasterBarTripletFeelType) {
    GPMasterBarTripletFeelType[GPMasterBarTripletFeelType["Triplet8th"] = 0] = "Triplet8th";
    GPMasterBarTripletFeelType[GPMasterBarTripletFeelType["Triplet16th"] = 1] = "Triplet16th";
    GPMasterBarTripletFeelType[GPMasterBarTripletFeelType["Dotted8th"] = 2] = "Dotted8th";
    GPMasterBarTripletFeelType[GPMasterBarTripletFeelType["Dotted16th"] = 3] = "Dotted16th";
    GPMasterBarTripletFeelType[GPMasterBarTripletFeelType["Scottish8th"] = 4] = "Scottish8th";
    GPMasterBarTripletFeelType[GPMasterBarTripletFeelType["Scottish16th"] = 5] = "Scottish16th";
    GPMasterBarTripletFeelType[GPMasterBarTripletFeelType["None"] = 6] = "None";
})(GPMasterBarTripletFeelType || (GPMasterBarTripletFeelType = {}));
export var GPMasterBarBarlineType;
(function (GPMasterBarBarlineType) {
    GPMasterBarBarlineType[GPMasterBarBarlineType["NORMAL"] = 0] = "NORMAL";
    GPMasterBarBarlineType[GPMasterBarBarlineType["DOUBLE"] = 1] = "DOUBLE";
})(GPMasterBarBarlineType || (GPMasterBarBarlineType = {}));
export class GPMasterBarTimeSig {
    numerator = 0;
    denominator = 0;
}
export var GPMasterBarFermataType;
(function (GPMasterBarFermataType) {
    GPMasterBarFermataType[GPMasterBarFermataType["Short"] = 0] = "Short";
    GPMasterBarFermataType[GPMasterBarFermataType["Medium"] = 1] = "Medium";
    GPMasterBarFermataType[GPMasterBarFermataType["Long"] = 2] = "Long";
})(GPMasterBarFermataType || (GPMasterBarFermataType = {}));
export class GPMasterBarFermata {
    type = GPMasterBarFermataType.Medium;
    length = 0;
    offsetNum = 0; // numerator of offset field in GP
    offsetDenom = 0; // denominator of offset field in GP
}
export var GPMasterBarDirectionType;
(function (GPMasterBarDirectionType) {
    GPMasterBarDirectionType[GPMasterBarDirectionType["Repeat"] = 0] = "Repeat";
    GPMasterBarDirectionType[GPMasterBarDirectionType["Jump"] = 1] = "Jump";
    GPMasterBarDirectionType[GPMasterBarDirectionType["Marker"] = 2] = "Marker";
})(GPMasterBarDirectionType || (GPMasterBarDirectionType = {}));
export class GPMasterBarDirection {
    type = GPMasterBarDirectionType.Repeat;
    name = '';
}
export class GPMasterBar {
    _id = -1;
    _bars = [];
    _fermatas = [];
    _directions = [];
    _timeSig = new GPMasterBarTimeSig();
    _keySig = new GPMasterBarKeySig();
    _useFlats = false;
    _repeat = new GPMasterBarRepeat();
    _alternateEndings = [];
    _tripletFeel = GPMasterBarTripletFeelType.None;
    _barlineType = GPMasterBarBarlineType.NORMAL;
    _freeTime = false;
    _section = ['', ''];
    addGPBar(b) { this._bars.push(b); }
    setTimeSig(sig) { this._timeSig = sig; }
    timeSig() { return this._timeSig; }
    useFlats() { return this._useFlats; }
    setKeySig(sig, useFlats = false) {
        this._keySig = sig;
        this._useFlats = useFlats;
    }
    keySig() { return this._keySig; }
    setFermatas(f) { this._fermatas = f; }
    fermatas() { return this._fermatas; }
    setRepeat(r) { this._repeat = r; }
    repeat() { return this._repeat; }
    setTripletFeel(t) { this._tripletFeel = t; }
    tripletFeel() { return this._tripletFeel; }
    setBarlineType(t) { this._barlineType = t; }
    barlineType() { return this._barlineType; }
    setFreeTime(freeTime) { this._freeTime = freeTime; }
    freeTime() { return this._freeTime; }
    setAlternativeEnding(r) { this._alternateEndings = r; }
    alternateEnding() { return this._alternateEndings; }
    setSection(s) { this._section = s; }
    section() { return this._section; }
    setDirections(d) { this._directions = d; }
    directions() { return this._directions; }
    setId(id) { this._id = id; }
    id() { return this._id; } // debug helper
    bars() { return this._bars; }
}
