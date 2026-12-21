/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/stafflines.h/.cpp
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { Shape } from '../infrastructure/shape.js';
import { ElementType } from '../types/types.js';
import { EngravingItem } from './engravingitem.js';
export class StaffLines extends EngravingItem {
    m_lw = 0.0;
    m_lines = [];
    constructor(parent) {
        super(ElementType.STAFF_LINES, parent);
        this.setSelectable(false);
    }
    pagePos() {
        const system = this.measure().system();
        return new PointF(this.measure().x() + system.x(), system.staff(this.staffIdx()).y() + system.y());
    }
    canvasPos() {
        const p = this.pagePos();
        let e = this.parentItem();
        while (e) {
            if (e.type() === ElementType.PAGE) {
                p.add(e.pos());
                break;
            }
            e = e.parentItem();
        }
        return p;
    }
    lines() { return this.m_lines; }
    setLines(l) { this.m_lines = l; }
    measure() { return this.explicitParent(); }
    lw() { return this.m_lw; }
    setLw(w) { this.m_lw = w; }
    hitBBox() {
        const clickablePadding = this.spatium();
        if (this.m_lines.length <= 1) {
            return this.ldata().bbox().adjusted(0.0, -clickablePadding, 0.0, clickablePadding);
        }
        return this.ldata().bbox();
    }
    hitShape() {
        return new Shape(this.hitBBox(), this);
    }
    collectForDrawing() {
        const idx = this.staffIdx();
        return super.collectForDrawing() && (this.measure().visible(idx) || this.measure().isCutawayClef(idx))
            && this.score().staff(idx).show();
    }
    y1() {
        const system = this.measure().system();
        return system.staff(this.staffIdx()).y() + this.ldata().posY();
    }
}
