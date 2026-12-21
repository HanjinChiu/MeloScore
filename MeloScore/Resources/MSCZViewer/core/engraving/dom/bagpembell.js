/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/bagpembell.h/.cpp: a dummy element of the "Bagpipe embellishments" palette, used for
 * drag and drop: dropped on a note it adds the embellishment's grace notes (Note::drop); it is never part of a score.
 */
import { SymId } from '../types/symid.js';
import { ElementType } from '../types/types.js';
import { TConv } from '../types/typesconv.js';
import { EngravingItem, LayoutData } from './engravingitem.js';
export class BagpipeEmbellishmentLayoutData extends LayoutData {
    isDrawBeam = false;
    isDrawFlag = false;
    /** spatium */
    spatium = 1.0;
    /** grace note head symbol */
    headsym = SymId.noSym;
    /** grace note flag symbol */
    flagsym = SymId.noSym;
    /** line width for stem */
    stemLineW = 0.0;
    /** note index -> data (C++ std::map: iterated in index order) */
    notesData = new Map();
    beamData = { width: 0.0, y: 0.0, x1: 0.0, x2: 0.0 };
}
export class BagpipeEmbellishment extends EngravingItem {
    /** Staff line and pitch for every bagpipe note */
    static BAGPIPE_NOTEINFO_LIST = [
        { name: 'LG', line: 6, pitch: 65 },
        { name: 'LA', line: 5, pitch: 67 },
        { name: 'B', line: 4, pitch: 69 },
        { name: 'C', line: 3, pitch: 71 }, // actually C#
        { name: 'D', line: 2, pitch: 72 },
        { name: 'E', line: 1, pitch: 74 },
        { name: 'F', line: 0, pitch: 76 }, // actually F#
        { name: 'HG', line: -1, pitch: 77 },
        { name: 'HA', line: -2, pitch: 79 },
    ];
    m_embelType = 0;
    constructor(parent) {
        super(ElementType.BAGPIPE_EMBELLISHMENT, parent);
    }
    createLayoutData() { return new BagpipeEmbellishmentLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    embelType() { return this.m_embelType; }
    setEmbelType(val) { this.m_embelType = val; }
    /** return fixed magnification */
    mag() {
        return 0.7;
    }
    /** return notes as list of indices in BAGPIPE_NOTEINFO_LIST */
    resolveNoteList() {
        const nl = [];
        const notes = TConv.embellishmentNotes(this.m_embelType);
        const list = BagpipeEmbellishment.BAGPIPE_NOTEINFO_LIST;
        for (const note of notes) {
            // search for note in BagpipeNoteInfoList
            const i = list.findIndex(info => info.name === note);
            if (i >= 0) {
                // found it, append to list
                nl.push(i);
            }
        }
        return nl;
    }
}
