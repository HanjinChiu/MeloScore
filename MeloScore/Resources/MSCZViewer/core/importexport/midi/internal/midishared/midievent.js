/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/midi/internal/midishared/midievent.h
 */
import { MidiCoreEvent } from '../../../../engraving/compat/midi/midicoreevent.js';
export class MidiEvent extends MidiCoreEvent {
    _edata = new Uint8Array(0);
    _len = 0;
    _metaType = 0;
    edata() { return this._edata; }
    /** C++ setEData(std::vector<uchar>&&): the values are stored as unsigned chars */
    setEData(d) { this._edata = Uint8Array.from(d, v => v & 0xff); }
    len() { return this._len; }
    setLen(l) { this._len = l; }
    metaType() { return this._metaType; }
    setMetaType(v) { this._metaType = v; }
    /** C++ copy (the data are copied) */
    clone() {
        const e = new MidiEvent(this._type, this._channel, this._a, this._b);
        e._edata = this._edata.slice();
        e._len = this._len;
        e._metaType = this._metaType;
        return e;
    }
}
