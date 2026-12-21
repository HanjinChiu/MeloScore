/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/notedot.h/.cpp
 */
import { ElementType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { EngravingItem, ElementFlag } from './engravingitem.js';
import { noteFactories } from './note.js';
import { restFactories } from './rest.js';
export class NoteDot extends EngravingItem {
    constructor(parent) {
        super(ElementType.NOTEDOT, parent);
        this.setFlag(ElementFlag.MOVABLE, false);
    }
    note() { return this.explicitParent().isNote() ? this.explicitParent() : null; }
    rest() { return this.explicitParent().isRest() ? this.explicitParent() : null; }
    elementBase() { return this.parentItem(); }
    mag() {
        return this.parentItem().mag() * this.style().styleD(Sid.dotMag);
    }
}
noteFactories.createNoteDot = (note) => new NoteDot(note);
restFactories.createNoteDot = (rest) => new NoteDot(rest);
