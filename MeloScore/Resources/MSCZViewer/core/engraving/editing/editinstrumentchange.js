/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/editinstrumentchange.h/.cpp
 */
import { CommandType, UndoCommand } from './undo.js';
/** change instrument in an InstrumentChange element */
export class ChangeInstrument extends UndoCommand {
    is;
    instrument;
    constructor(is, instrument) {
        super();
        this.is = is;
        this.instrument = instrument;
    }
    type() { return CommandType.ChangeInstrument; }
    name() { return 'ChangeInstrument'; }
    objectItems() { return [this.is]; }
    flip(_ed) {
        const part = this.is.staff().part();
        const tickStart = this.is.segment().tick();
        const oi = this.is.instrument();
        // set instrument in both part and instrument change element
        this.is.setInstrumentPtr(this.instrument);
        part.setInstrument(this.instrument, tickStart);
        // update score
        this.is.masterScore().rebuildMidiMapping();
        this.is.masterScore().updateChannel();
        this.is.masterScore().setInstrumentsChanged(true);
        this.is.triggerLayoutAll();
        // remember original instrument
        this.instrument = oi;
    }
}
