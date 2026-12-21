/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/slurtie.h/.cpp (editing is not ported)
 */
import { Color } from '../../framework/draw/types/color.js';
import { LineF, PointF } from '../../framework/draw/types/geometry.js';
import { PainterPath } from '../../framework/draw/types/painterpath.js';
import { DirectionV, SlurStyleType, SpannerSegmentType } from '../types/types.js';
import { Grip } from '../editing/editdata.js';
import { ElementFlag, LayoutData } from './engravingitem.js';
import { Pid } from './property.js';
import { Spanner, SpannerSegment } from './spanner.js';
export class UP {
    p = new PointF(); // layout position relative to pos()
    off = new PointF(); // user offset in point units
    pos() { return this.p.plus(this.off); }
}
export class CubicBezier {
    p1;
    p2;
    p3;
    p4;
    constructor(p1, p2, p3, p4) {
        this.p1 = p1;
        this.p2 = p2;
        this.p3 = p3;
        this.p4 = p4;
    }
    pointAtPercent(t) {
        const r = 1.0 - t;
        const B123 = this.p1.times(r).plus(this.p2.times(t)).times(r).plus(this.p2.times(r).plus(this.p3.times(t)).times(t));
        const B234 = this.p2.times(r).plus(this.p3.times(t)).times(r).plus(this.p3.times(r).plus(this.p4.times(t)).times(t));
        return B123.times(r).plus(B234.times(t));
    }
}
export class SlurTieSegmentLayoutData extends LayoutData {
    path = new PainterPath();
    midThickness = 0;
}
export class SlurTieSegment extends SpannerSegment {
    m_ups = [new UP(), new UP(), new UP(), new UP(), new UP(), new UP()];
    constructor(type, parent) {
        super(type, null, parent);
        this.setFlag(ElementFlag.ON_STAFF, true);
    }
    createLayoutData() { return new SlurTieSegmentLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    slurTie() { return this.spanner(); }
    move(s) {
        super.move(s);
        for (let k = 0; k < Grip.GRIPS; ++k) {
            this.m_ups[k].p.add(s);
        }
    }
    setSlurOffset(i, val) { this.m_ups[i].off = val.clone(); }
    ups(i) { return this.m_ups[i]; }
    // ---- grips (slurtie.cpp: gripsPositions, startDragGrip, endDragGrip) ----
    needStartEditingAfterSelecting() { return true; }
    gripsCount() { return Grip.GRIPS; }
    initialEditModeGrip() { return Grip.END; }
    defaultGrip() { return Grip.DRAG; }
    gripsPositions(_ed) {
        const ngrips = this.gripsCount();
        const grips = [];
        const p = this.pagePos();
        for (let i = 0; i < ngrips; ++i) {
            grips.push(this.m_ups[i].p.plus(this.m_ups[i].off).plus(p));
        }
        return grips;
    }
    startDragGrip(ed) {
        const eed = ed.getData(this);
        if (!eed) {
            return;
        }
        for (const i of [Pid.SLUR_UOFF1, Pid.SLUR_UOFF2, Pid.SLUR_UOFF3, Pid.SLUR_UOFF4, Pid.OFFSET]) {
            eed.pushProperty(i);
        }
    }
    endDragGrip(ed) {
        super.endDragGrip(ed);
        this.triggerLayout();
    }
    isUserModified() {
        return super.isUserModified() || !(this.visible() && this.autoplace()
            && this.color().equals(Color.BLACK) // configuration()->defaultColor()
            && this.offset().isNull()
            && this.ups(Grip.START).off.isNull()
            && this.ups(Grip.BEZIER1).off.isNull()
            && this.ups(Grip.BEZIER2).off.isNull()
            && this.ups(Grip.END).off.isNull());
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.SLUR_STYLE_TYPE:
            case Pid.SLUR_DIRECTION:
                return this.slurTie().getProperty(propertyId);
            case Pid.SLUR_UOFF1: return this.ups(Grip.START).off;
            case Pid.SLUR_UOFF2: return this.ups(Grip.BEZIER1).off;
            case Pid.SLUR_UOFF3: return this.ups(Grip.BEZIER2).off;
            case Pid.SLUR_UOFF4: return this.ups(Grip.END).off;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.SLUR_STYLE_TYPE:
            case Pid.SLUR_DIRECTION:
                return this.slurTie().setProperty(propertyId, v);
            case Pid.SLUR_UOFF1:
                this.ups(Grip.START).off = v.clone();
                break;
            case Pid.SLUR_UOFF2:
                this.ups(Grip.BEZIER1).off = v.clone();
                break;
            case Pid.SLUR_UOFF3:
                this.ups(Grip.BEZIER2).off = v.clone();
                break;
            case Pid.SLUR_UOFF4:
                this.ups(Grip.END).off = v.clone();
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.SLUR_STYLE_TYPE:
            case Pid.SLUR_DIRECTION:
                return this.slurTie().propertyDefault(id);
            case Pid.SLUR_UOFF1:
            case Pid.SLUR_UOFF2:
            case Pid.SLUR_UOFF3:
            case Pid.SLUR_UOFF4:
                return new PointF();
            default:
                return super.propertyDefault(id);
        }
    }
    gripAnchorLines(grip) {
        const result = [];
        const system = this.system();
        if (!system || (grip !== Grip.START && grip !== Grip.END)) {
            return result;
        }
        const sp = system.pagePos();
        const pp = this.pagePos();
        const p1 = this.ups(Grip.START).p.plus(pp);
        const p2 = this.ups(Grip.END).p.plus(pp);
        let anchorPosition;
        const gripIndex = grip;
        switch (this.spannerSegmentType()) {
            case SpannerSegmentType.SINGLE:
                anchorPosition = grip === Grip.START ? p1 : p2;
                break;
            case SpannerSegmentType.BEGIN:
                anchorPosition = grip === Grip.START ? p1 : system.pageBoundingRect().topRight();
                break;
            case SpannerSegmentType.MIDDLE:
                anchorPosition = grip === Grip.START ? sp : system.pageBoundingRect().topRight();
                break;
            case SpannerSegmentType.END:
            default:
                anchorPosition = grip === Grip.START ? sp : p2;
                break;
        }
        const p = system.page();
        const pageOffset = p ? p.pos() : new PointF();
        result.push(new LineF(anchorPosition, this.gripsPositions()[gripIndex]).translated(pageOffset));
        return result;
    }
    spatiumChanged(oldValue, newValue) {
        this.spatiumChangedItem(oldValue, newValue);
        const diff = newValue / oldValue;
        for (const u of this.m_ups) {
            u.off = u.off.times(diff);
        }
    }
}
export class SlurTie extends Spanner {
    m_up = true; // actual direction
    m_slurDirection = DirectionV.AUTO;
    m_styleType = SlurStyleType.Solid;
    constructor(type, parent) {
        super(type, parent);
    }
    up() { return this.m_up; }
    setUp(val) { this.m_up = val; }
    slurDirection() { return this.m_slurDirection; }
    setSlurDirection(d) { this.m_slurDirection = d; }
    contains() { return false; } // not selectable
    styleType() { return this.m_styleType; }
    setStyleType(type) { this.m_styleType = type; }
    subtype() { return this.m_styleType + 1; }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.SLUR_STYLE_TYPE: return this.styleType();
            case Pid.SLUR_DIRECTION: return this.slurDirection();
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.SLUR_STYLE_TYPE:
                this.setStyleType(v);
                break;
            case Pid.SLUR_DIRECTION:
                this.setSlurDirection(v);
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.SLUR_STYLE_TYPE: return SlurStyleType.Solid;
            case Pid.SLUR_DIRECTION: return DirectionV.AUTO;
            default: return super.propertyDefault(id);
        }
    }
    /** SlurTie::fixupSegments(unsigned) in C++ (renamed: TS has no overloads) */
    fixupSlurTieSegments(nsegs) {
        this.fixupSegments(nsegs, (parent) => this.newSlurTieSegment(parent));
    }
}
