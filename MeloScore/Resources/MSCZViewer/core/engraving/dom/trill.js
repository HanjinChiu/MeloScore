/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/trill.h/.cpp
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { ElementType, OrnamentStyle, TrillType, track2staff } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { Grip } from '../editing/editdata.js';
import { ClefInfo } from './clefinfo.js';
import { ElementFlag } from './engravingitem.js';
import { LineSegment, SLine } from './line.js';
import { Ornament } from './ornament.js';
import { Pid } from './property.js';
import { TConv } from '../types/typesconv.js';
import { linkHooks } from './engravingobject.js';
const trillStyle = [
    { sid: Sid.trillPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.trillPosAbove, pid: Pid.OFFSET },
];
const trillSegmentStyle = [
    { sid: Sid.trillPosAbove, pid: Pid.OFFSET },
    { sid: Sid.trillMinDistance, pid: Pid.MIN_DISTANCE },
];
export class TrillSegment extends LineSegment {
    m_symbols = [];
    constructor(sp, parent) {
        super(ElementType.TRILL_SEGMENT, sp, parent, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
    }
    trill() { return this.spanner(); }
    symbols() { return this.m_symbols; }
    remove(e) {
        if (this.trill().accidental() === e) {
            // accidental is part of trill
            this.trill().setAccidental(null);
        }
    }
    symbolLine(start, fill, end = null) {
        const x1 = 0.0;
        const x2 = this.pos2().x();
        const w = x2 - x1;
        const mag = this.magS();
        const f = this.score().engravingFont();
        this.m_symbols = [];
        this.m_symbols.push(start);
        const w1 = f.advance(start, mag);
        const w2 = f.advance(fill, mag);
        const w3 = end !== null ? f.advance(end, mag) : 0;
        const n = Math.round((w - w1 - w3) / w2);
        for (let i = 0; i < n; ++i) {
            this.m_symbols.push(fill);
        }
        if (end !== null) {
            this.m_symbols.push(end);
        }
        const r = f.bboxList(this.m_symbols, mag);
        this.mutldata().setBbox(r);
    }
    scanElements(func) {
        func(this);
        if (this.isSingleType() || this.isBeginType()) {
            const a = this.trill().accidental();
            if (a) {
                func(a);
            }
            const cueNoteChord = this.trill().cueNoteChord();
            if (cueNoteChord) {
                cueNoteChord.scanElements(func);
            }
        }
    }
    propertyDelegate(pid) {
        if (pid === Pid.TRILL_TYPE || pid === Pid.ORNAMENT_STYLE || pid === Pid.PLACEMENT) {
            return this.spanner();
        }
        return super.propertyDelegate(pid);
    }
    getPropertyStyle(pid) {
        if (pid === Pid.OFFSET) {
            return this.spanner().placeAbove() ? Sid.trillPosAbove : Sid.trillPosBelow;
        }
        return super.getPropertyStyle(pid);
    }
}
export class Trill extends SLine {
    m_trillType = TrillType.TRILL_LINE;
    m_ornament = null;
    m_accidental = null;
    m_cueNoteChord = null;
    m_ornamentStyle = OrnamentStyle.DEFAULT; // for use in ornaments such as trill
    constructor(parent) {
        super(ElementType.TRILL, parent);
        this.initElementStyle(trillStyle);
    }
    onCloned(original) {
        super.onCloned(original);
        this.m_ornament = original.m_ornament ? original.m_ornament.clone() : null;
        this.m_accidental = null;
        this.m_cueNoteChord = null;
    }
    linkedClone() {
        const linkedTrill = this.clone();
        if (this.m_ornament) {
            const linkedOrnament = this.m_ornament.linkedClone();
            linkedTrill.setOrnament(linkedOrnament);
        }
        linkedTrill.setAutoplace(true);
        linkHooks.undoLink(linkedTrill, this);
        return linkedTrill;
    }
    getPropertyStyle(pid) {
        if (pid === Pid.OFFSET) {
            return this.placeAbove() ? Sid.trillPosAbove : Sid.trillPosBelow;
        }
        return super.getPropertyStyle(pid);
    }
    remove(e) {
        if (e === this.m_accidental) {
            this.m_accidental = null;
        }
        else {
            super.remove(e);
        }
    }
    setTrack(n) {
        super.setTrack(n);
        for (const ss of this.spannerSegments()) {
            ss.setTrack(n);
        }
        if (this.m_ornament) {
            this.m_ornament.setTrack(n);
        }
    }
    setScore(s) {
        super.setScore(s);
        if (this.m_ornament) {
            this.m_ornament.setScore(s);
        }
    }
    computeStartElement() {
        super.computeStartElement();
        const start = this.startElement();
        if (start && start.isChord() && this.m_ornament) {
            this.m_ornament.setParent(start);
            const cueChord = this.m_ornament.cueNoteChord();
            if (cueChord) {
                cueChord.setParent(start.segment());
            }
        }
    }
    static trillLinePos(line, grip) {
        const start = grip === Grip.START;
        const mmRest = line.style().styleB(Sid.createMultiMeasureRests);
        let graceOffset = 0.0;
        let clefOffset = 0.0;
        let segment = start ? line.startSegment() : line.endSegment();
        if (!segment) {
            return { pos: new PointF(), system: null };
        }
        if (start) {
            const x = segment.x() + segment.measure().x();
            return { pos: new PointF(x, 0.0), system: segment.measure().system() };
        }
        let graceNoteSeg = segment.preAppendedItem(line.track2()) ? segment : null;
        let clefSeg = segment.isClefType() ? segment : null;
        const curTick = segment.tick();
        for (;;) {
            const prevSeg = mmRest ? segment.prev1MM() : segment.prev1();
            if (prevSeg && prevSeg.tick().eq(curTick)) {
                graceNoteSeg = prevSeg.preAppendedItem(line.track2()) ? prevSeg : graceNoteSeg;
                clefSeg = prevSeg.isClefType() ? prevSeg : clefSeg;
                segment = prevSeg;
            }
            else {
                break;
            }
        }
        // Stop line before clefs
        if (clefSeg) {
            const clefItem = clefSeg.element(line.track2());
            if (clefItem && clefItem.isClef()) {
                const clef = clefItem;
                const clefSym = ClefInfo.symId(clef.clefType());
                const clefShape = line.symShapeWithCutouts(clefSym).translated(clef.pos());
                clefOffset = segment.pageX() - clef.pageX() + clefShape.leftMostEdgeAtTop();
            }
        }
        // Stop line before grace notes
        if (graceNoteSeg) {
            const preAppendedItem = graceNoteSeg.preAppendedItem(line.track2());
            if (preAppendedItem && preAppendedItem.isGraceNotesGroup()) {
                // get x position of leftmost grace note
                let leftMostGraceChord = null;
                const graceGroup = preAppendedItem;
                for (const graceChord of graceGroup.chords()) {
                    leftMostGraceChord = leftMostGraceChord && leftMostGraceChord.x() < graceChord.x() ? leftMostGraceChord : graceChord;
                }
                if (leftMostGraceChord) {
                    graceOffset = segment.pageX() - leftMostGraceChord.pageX();
                }
            }
        }
        const offset = Math.max(graceOffset, clefOffset);
        const x = segment.x() + segment.measure().x() - line.spatium() - offset;
        return { pos: new PointF(x, 0.0), system: segment.measure().system() };
    }
    linePos(grip) {
        return Trill.trillLinePos(this, grip);
    }
    trillType() { return this.m_trillType; }
    setTrillType(tt) {
        this.m_trillType = tt;
        if (!this.m_ornament) {
            // ornament parent will be explicitely set at layout stage
            // (C++ uses the dummy chord as parent; the trill is used here for the score/style)
            this.m_ornament = new Ornament(this);
        }
        this.m_ornament.setTrack(this.track());
        this.m_ornament.setSymId(Ornament.fromTrillType(tt));
    }
    ornament() { return this.m_ornament; }
    setOrnament(o) { this.m_ornament = o; }
    accidental() { return this.m_accidental; }
    setAccidental(a) { this.m_accidental = a; }
    cueNoteChord() { return this.m_cueNoteChord; }
    setCueNoteChord(c) { this.m_cueNoteChord = c; }
    ornamentStyle() { return this.m_ornamentStyle; }
    setOrnamentStyle(val) { this.m_ornamentStyle = val; }
    createLineSegment(parent) {
        const seg = new TrillSegment(this, parent);
        seg.setTrack(this.track());
        seg.setColor(this.lineColor());
        seg.initElementStyle(trillSegmentStyle);
        return seg;
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.TRILL_TYPE:
                return this.trillType();
            case Pid.ORNAMENT_STYLE:
                return this.ornamentStyle();
            default:
                break;
        }
        return super.getProperty(propertyId);
    }
    setProperty(propertyId, val) {
        switch (propertyId) {
            case Pid.TRILL_TYPE:
                this.setTrillType(val);
                break;
            case Pid.ORNAMENT_STYLE:
                this.setOrnamentStyle(val);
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
            case Pid.TRILL_TYPE:
                return TrillType.TRILL_LINE;
            case Pid.ORNAMENT_STYLE:
                return OrnamentStyle.DEFAULT;
            case Pid.PLACEMENT:
                return this.style().styleV(Sid.trillPlacement);
            default:
                return super.propertyDefault(propertyId);
        }
    }
    doComputeEndElement() {
        this.setEndElement(this.score().findChordRestEndingBeforeTickInStaffAndVoice(this.tick2(), track2staff(this.track2()), true, this.voice()));
    }
    trillTypeUserName() {
        return TConv.translatedUserNameTrillType(this.trillType());
    }
    subtypeUserName() {
        return TConv.userNameTrillType(this.trillType());
    }
    accessibleInfo() {
        return `${this.translatedTypeUserName()}: ${this.trillTypeUserName()}`;
    }
}
