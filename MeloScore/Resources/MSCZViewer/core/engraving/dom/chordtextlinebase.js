/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/chordtextlinebase.h/.cpp
 */
import { ElementFlag } from './engravingitem.js';
import { TextLineBase } from './textlinebase.js';
import { track2staff } from '../types/types.js';
export class ChordTextLineBase extends TextLineBase {
    constructor(type, parent, f = ElementFlag.NOTHING) {
        super(type, parent, f);
    }
    doComputeEndElement() {
        this.setEndElement(this.score().findChordRestEndingBeforeTickInStaff(this.tick2(), track2staff(this.track2())));
    }
}
