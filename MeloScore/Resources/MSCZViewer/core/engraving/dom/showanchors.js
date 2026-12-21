/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of ShowAnchors of src/engraving/dom/score.h (a module of its own: score.ts and anchors.ts use it)
 */
import { Fraction } from '../types/fraction.js';
import { nidx } from '../types/types.js';
/** C++ ShowAnchors (score.h): the region of the time tick anchors shown while an element is edited or dragged */
export class ShowAnchors {
    voiceIdx = nidx;
    staffIdx = nidx;
    endStaffIdx = nidx;
    startTickMainRegion = new Fraction(-1, 1);
    endTickMainRegion = new Fraction(-1, 1);
    startTickExtendedRegion = new Fraction(-1, 1);
    endTickExtendedRegion = new Fraction(-1, 1);
    static create(vIdx, stfIdx, sTickMain, eTickMain, sTickExt, eTickExt, endStfIdx = stfIdx + 1) {
        const a = new ShowAnchors();
        a.voiceIdx = vIdx;
        a.staffIdx = stfIdx;
        a.endStaffIdx = endStfIdx;
        a.startTickMainRegion = sTickMain;
        a.endTickMainRegion = eTickMain;
        a.startTickExtendedRegion = sTickExt;
        a.endTickExtendedRegion = eTickExt;
        return a;
    }
    reset() {
        this.voiceIdx = nidx;
        this.staffIdx = nidx;
        this.startTickMainRegion = new Fraction(-1, 1);
        this.endTickMainRegion = new Fraction(-1, 1);
        this.startTickExtendedRegion = new Fraction(-1, 1);
        this.endTickExtendedRegion = new Fraction(-1, 1);
    }
}
