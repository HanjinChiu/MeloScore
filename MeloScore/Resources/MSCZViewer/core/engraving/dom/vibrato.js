/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/vibrato.h/.cpp
 */
import { ElementType, VibratoType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag } from './engravingitem.js';
import { LineSegment, SLine } from './line.js';
import { Pid } from './property.js';
import { Trill } from './trill.js';
export class VibratoSegment extends LineSegment {
    m_symbols = [];
    constructor(sp, parent) {
        super(ElementType.VIBRATO_SEGMENT, sp, parent, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
    }
    vibrato() { return this.spanner(); }
    propertyDelegate(pid) {
        if (pid === Pid.VIBRATO_TYPE || pid === Pid.PLACEMENT) {
            return this.spanner();
        }
        return super.propertyDelegate(pid);
    }
    symbols() { return this.m_symbols; }
    setSymbols(s) { this.m_symbols = s; }
    symbolLine(start, fill, end = null) {
        const x1 = 0;
        const x2 = this.pos2().x();
        const w = x2 - x1;
        const mag = this.magS();
        const f = this.score().engravingFont();
        this.m_symbols = [];
        this.m_symbols.push(start);
        if (end === null) {
            const w1 = f.advance(start, mag);
            const w2 = f.advance(fill, mag);
            const n = Math.round((w - w1) / w2);
            for (let i = 0; i < n; ++i) {
                this.m_symbols.push(fill);
            }
        }
        else {
            const w1 = f.bbox(start, mag).width();
            const w2 = f.width(fill, mag);
            const w3 = f.width(end, mag);
            const n = Math.round((w - w1 - w3) / w2);
            for (let i = 0; i < n; ++i) {
                this.m_symbols.push(fill);
            }
            this.m_symbols.push(end);
        }
        const r = f.bboxList(this.m_symbols, mag);
        this.setbbox(r);
    }
    getPropertyStyle(pid) {
        if (pid === Pid.OFFSET) {
            return this.spanner().placeAbove() ? Sid.vibratoPosAbove : Sid.vibratoPosBelow;
        }
        return super.getPropertyStyle(pid);
    }
}
const vibratoStyle = [
    { sid: Sid.vibratoPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.vibratoPosAbove, pid: Pid.OFFSET },
];
const vibratoSegmentStyle = [
    { sid: Sid.vibratoPosAbove, pid: Pid.OFFSET },
    { sid: Sid.vibratoMinDistance, pid: Pid.MIN_DISTANCE },
];
export class Vibrato extends SLine {
    m_vibratoType = VibratoType.GUITAR_VIBRATO;
    constructor(parent) {
        super(ElementType.VIBRATO, parent);
        this.initElementStyle(vibratoStyle);
        this.m_vibratoType = VibratoType.GUITAR_VIBRATO;
    }
    createLineSegment(parent) {
        const seg = new VibratoSegment(this, parent);
        seg.setTrack(this.track());
        seg.setColor(this.lineColor());
        seg.initElementStyle(vibratoSegmentStyle);
        return seg;
    }
    linePos(grip) {
        return Trill.trillLinePos(this, grip);
    }
    setVibratoType(tt) { this.m_vibratoType = tt; }
    vibratoType() { return this.m_vibratoType; }
    getPropertyStyle(pid) {
        if (pid === Pid.OFFSET) {
            return this.placeAbove() ? Sid.vibratoPosAbove : Sid.vibratoPosBelow;
        }
        return super.getPropertyStyle(pid);
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.VIBRATO_TYPE:
                return this.vibratoType();
            default:
                break;
        }
        return super.getProperty(propertyId);
    }
    setProperty(propertyId, val) {
        switch (propertyId) {
            case Pid.VIBRATO_TYPE:
                this.setVibratoType(val);
                break;
            case Pid.COLOR:
                this.setColor(val);
                this.setLineColor(val);
                break;
            default:
                return super.setProperty(propertyId, val);
        }
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.VIBRATO_TYPE:
                return VibratoType.GUITAR_VIBRATO;
            case Pid.PLACEMENT:
                return this.style().styleV(Sid.vibratoPlacement);
            default:
                return super.propertyDefault(propertyId);
        }
    }
}
