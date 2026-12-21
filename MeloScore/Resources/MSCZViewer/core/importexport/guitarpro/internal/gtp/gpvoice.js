/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/gtp/gpvoice.h
 */
export class GPVoice {
    _id = -1; // imported id
    _pos = 0; // for defining correct track number
    _beats = [];
    addGPBeat(b) { this._beats.push(b); }
    setId(id) { this._id = id; }
    id() { return this._id; }
    setPosition(pos) { this._pos = pos; }
    position() { return this._pos; }
    beats() { return this._beats; }
}
