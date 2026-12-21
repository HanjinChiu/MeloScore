/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/gtp/gpmastertracks.h
 */
export var GPMasterTracksAutomationType;
(function (GPMasterTracksAutomationType) {
    GPMasterTracksAutomationType[GPMasterTracksAutomationType["tempo"] = 0] = "tempo";
    GPMasterTracksAutomationType[GPMasterTracksAutomationType["volume"] = 1] = "volume";
    GPMasterTracksAutomationType[GPMasterTracksAutomationType["pan"] = 2] = "pan";
})(GPMasterTracksAutomationType || (GPMasterTracksAutomationType = {}));
export class GPMasterTracksAutomation {
    bar = 0;
    type = GPMasterTracksAutomationType.tempo;
    position = 0;
    linear = false;
    value = 0;
    tempoUnit = 0;
    text = '';
}
export class GPMasterTracks {
    _tempoMap = [];
    _tracksCount = 0;
    setTempoMap(tM) { this._tempoMap = tM; }
    tempoMap() { return this._tempoMap; }
    setTracksCount(tc) { this._tracksCount = tc; }
    tracksCount() { return this._tracksCount; }
}
