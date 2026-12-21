/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/bsymbol.h/.cpp
 */
import { Align, AlignH, AlignV } from '../types/types.js';
import { EngravingItem, ElementFlag } from './engravingitem.js';
/** base class for Symbol and Image */
export class BSymbol extends EngravingItem {
    m_leafs = [];
    m_align = new Align(AlignH.LEFT, AlignV.BASELINE);
    constructor(type, parent, f = ElementFlag.NOTHING) {
        super(type, parent, f);
    }
    segment() { return this.explicitParent(); }
    scanElements(func) {
        func(this);
        for (const e of this.m_leafs) {
            e.scanElements(func);
        }
    }
    add(e) {
        if (e.isSymbol() || e.isImage()) {
            e.setParent(this);
            e.setTrack(this.track());
            this.m_leafs.push(e);
            e.setZ(this.z() - 1); // draw on top of parent
        }
    }
    remove(e) {
        if (e.isSymbol() || e.isImage()) {
            const i = this.m_leafs.indexOf(e);
            if (i >= 0) {
                this.m_leafs.splice(i, 1);
            }
        }
    }
    align() { return this.m_align; }
    setAlign(a) { this.m_align = a; }
    leafs() { return this.m_leafs; }
    pagePos() {
        const p = this.explicitParent();
        if (p && p.isSegment()) {
            const pos = this.pos();
            const system = this.segment().measure().system();
            if (system) {
                pos.setY(pos.y() + system.staff(this.staffIdx()).y() + system.y());
            }
            pos.setX(this.pageX());
            return pos;
        }
        return super.pagePos();
    }
    canvasPos() {
        const p = this.explicitParent();
        if (p && p.isSegment()) {
            const pos = this.pos();
            const system = this.segment().measure().system();
            if (system) {
                pos.setY(pos.y() + system.staff(this.staffIdx()).y() + system.y());
                const page = system.page();
                if (page) {
                    pos.setY(pos.y() + page.y());
                }
            }
            pos.setX(this.canvasX());
            return pos;
        }
        return super.canvasPos();
    }
    dragAnchorLines() {
        return this.genericDragAnchorLines();
    }
}
