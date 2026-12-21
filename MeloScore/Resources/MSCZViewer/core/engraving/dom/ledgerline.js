/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/ledgerline.h/.cpp
 */
import { ElementType } from '../types/types.js';
import { EngravingItem, ElementFlag, LayoutData } from './engravingitem.js';
import { chordFactories } from './chord.js';
export class LedgerLineLayoutData extends LayoutData {
    lineWidth = 0.0;
}
export class LedgerLine extends EngravingItem {
    m_len = 0.0;
    m_vertical = false;
    constructor(parent) {
        super(ElementType.LEDGER_LINE, parent, ElementFlag.ON_STAFF);
        this.setSelectable(false);
    }
    createLayoutData() { return new LedgerLineLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    chord() { return this.explicitParent(); }
    len() { return this.m_len; }
    setLen(v) { this.m_len = v; }
    setVertical(v) { this.m_vertical = v; }
    vertical() { return this.m_vertical; }
    spatiumChanged(oldValue, newValue) {
        this.m_len = (this.m_len / oldValue) * newValue;
    }
}
// C++ creates ledger lines with score()->dummy() as parent; the layout reparents them
chordFactories.createLedgerLine = (chord) => new LedgerLine(chord);
