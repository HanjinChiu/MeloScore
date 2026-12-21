/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/gtp/gpbar.h
 */
export var GPBarClefType;
(function (GPBarClefType) {
    GPBarClefType[GPBarClefType["G2"] = 0] = "G2";
    GPBarClefType[GPBarClefType["F4"] = 1] = "F4";
    GPBarClefType[GPBarClefType["C3"] = 2] = "C3";
    GPBarClefType[GPBarClefType["C4"] = 3] = "C4";
    GPBarClefType[GPBarClefType["Neutral"] = 4] = "Neutral";
})(GPBarClefType || (GPBarClefType = {}));
export var GPBarOttaviaType;
(function (GPBarOttaviaType) {
    GPBarOttaviaType[GPBarOttaviaType["ma15"] = 0] = "ma15";
    GPBarOttaviaType[GPBarOttaviaType["va8"] = 1] = "va8";
    GPBarOttaviaType[GPBarOttaviaType["Regular"] = 2] = "Regular";
    GPBarOttaviaType[GPBarOttaviaType["vb8"] = 3] = "vb8";
    GPBarOttaviaType[GPBarOttaviaType["mb15"] = 4] = "mb15";
})(GPBarOttaviaType || (GPBarOttaviaType = {}));
export var GPBarSimileMark;
(function (GPBarSimileMark) {
    GPBarSimileMark[GPBarSimileMark["None"] = 0] = "None";
    GPBarSimileMark[GPBarSimileMark["Simple"] = 1] = "Simple";
    GPBarSimileMark[GPBarSimileMark["FirstOfDouble"] = 2] = "FirstOfDouble";
    GPBarSimileMark[GPBarSimileMark["SecondOfDouble"] = 3] = "SecondOfDouble";
})(GPBarSimileMark || (GPBarSimileMark = {}));
export class GPBarClef {
    type = GPBarClefType.G2;
    ottavia = GPBarOttaviaType.Regular;
    constructor(type = GPBarClefType.G2, ottavia = GPBarOttaviaType.Regular) {
        this.type = type;
        this.ottavia = ottavia;
    }
    equals(c) { return this.type === c.type && this.ottavia === c.ottavia; }
}
export class GPBar {
    _id = -1;
    _voices = [];
    _clef = new GPBarClef();
    _simileMark = GPBarSimileMark.None;
    addGPVoice(v) { this._voices.push(v); }
    setClefType(clef) { this._clef.type = clef; }
    setOttaviaType(ottavia) { this._clef.ottavia = ottavia; }
    clef() { return new GPBarClef(this._clef.type, this._clef.ottavia); }
    setSimileMark(s) { this._simileMark = s; }
    simileMark() { return this._simileMark; }
    setId(id) { this._id = id; }
    id() { return this._id; }
    voices() { return this._voices; }
}
