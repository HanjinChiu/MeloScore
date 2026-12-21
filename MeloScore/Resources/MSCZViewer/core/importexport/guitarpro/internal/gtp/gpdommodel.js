/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/gtp/gpdommodel.h
 */
export class GPDomModel {
    _score = null;
    _masterTracks = null;
    /** C++ std::map<int, GPTrack>: kept sorted by the track index */
    _tracks = new Map();
    _masterBars = [];
    addGPScore(score) { this._score = score; }
    addGPMasterTracks(mTr) { this._masterTracks = mTr; }
    addGPTracks(tr) {
        this._tracks = new Map([...tr.entries()].sort((a, b) => a[0] - b[0]));
    }
    addGPMasterBars(mB) { this._masterBars = mB; }
    score() { return this._score; }
    masterTracks() { return this._masterTracks; }
    tracks() { return this._tracks; }
    masterBars() { return this._masterBars; }
}
