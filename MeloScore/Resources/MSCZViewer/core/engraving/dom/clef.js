/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/clef.h/.cpp (the ClefInfo table is in clefinfo.ts)
 */
import { SymId } from '../types/symid.js';
import { ClefToBarlinePosition, ClefType, ElementType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { EngravingItem, ElementFlag, LayoutData } from './engravingitem.js';
import { ClefTypeList } from './clefinfo.js';
import { Pid } from './property.js';
import { SegmentType } from './segment.js';
import { mtrc } from '../../framework/global/translation.js';
import { TConv } from '../types/typesconv.js';
export class ClefLayoutData extends LayoutData {
    symId = SymId.noSym;
}
export class Clef extends EngravingItem {
    canBeExcludedFromOtherParts() { return !this.isHeader(); }
    m_showCourtesy = true;
    m_isSmall = false;
    m_forInstrumentChange = false;
    m_isHeader = false;
    m_isCourtesy = false;
    m_isTrailer = false;
    m_clefToBarlinePosition = ClefToBarlinePosition.AUTO;
    m_clefTypes = new ClefTypeList(ClefType.INVALID);
    constructor(parent) {
        super(ElementType.CLEF, parent, ElementFlag.ON_STAFF);
        this.m_isHeader = !!parent && parent.isHeaderClefType();
    }
    createLayoutData() { return new ClefLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    mag() {
        let mag = this.staff() ? this.staff().staffMag(this) : 1.0;
        if (this.m_isSmall) {
            mag *= this.style().styleD(Sid.smallClefMag);
        }
        return mag;
    }
    segment() { return this.explicitParent(); }
    measure() { return this.explicitParent().explicitParent(); }
    acceptDrop(data) {
        return data.dropElement.isClef() || ( /*!generated() &&*/data.dropElement.isAmbitus());
    }
    drop(data) {
        const e = data.dropElement;
        let c = null;
        if (e.isClef()) {
            const clef = e;
            const stype = clef.clefType();
            if (this.clefType() !== stype) {
                this.score().undoChangeClef(this.staff(), this, stype);
                c = this;
            }
        }
        // TODO(port): drop of an Ambitus (adds an ambitus to the measure)
        return c;
    }
    isSmall() { return this.m_isSmall; }
    setSmall(val) { this.m_isSmall = val; }
    showCourtesy() { return this.m_showCourtesy; }
    setShowCourtesy(v) { this.m_showCourtesy = v; }
    otherClef() {
        const p = this.explicitParent();
        if (!p || !p.isSegment()) {
            return null;
        }
        const segm = p;
        if (!segm.explicitParent() || !segm.explicitParent().isMeasure()) {
            return null;
        }
        const meas = segm.explicitParent();
        let otherMeas = null;
        const segmTick = segm.tick();
        let type = SegmentType.Clef;
        if (segmTick.eq(meas.tick()) && segm.segmentType() === SegmentType.HeaderClef) { // if clef segm is measure-initial
            otherMeas = meas.prevMeasure(); // look for a previous measure
        }
        else if (segmTick.eq(meas.tick().plus(meas.ticks()))) { // if clef segm is measure-final
            otherMeas = meas.nextMeasure(); // look for a next measure
            type = SegmentType.HeaderClef;
        }
        if (!otherMeas) {
            return null;
        }
        const otherSegm = otherMeas.findSegment(type, segmTick);
        if (!otherSegm) {
            return null;
        }
        return otherSegm.element(this.track());
    }
    clefType() {
        return this.concertPitch() ? this.m_clefTypes.concertClef : this.m_clefTypes.transposingClef;
    }
    setClefType(i) {
        if (i instanceof ClefTypeList) {
            this.m_clefTypes = i.clone();
            return;
        }
        if (this.concertPitch()) {
            this.m_clefTypes.concertClef = i;
            if (this.m_clefTypes.transposingClef === ClefType.INVALID) {
                this.m_clefTypes.transposingClef = i;
            }
        }
        else {
            this.m_clefTypes.transposingClef = i;
            if (this.m_clefTypes.concertClef === ClefType.INVALID) {
                this.m_clefTypes.concertClef = i;
            }
        }
    }
    isCourtesy() { return this.m_isCourtesy; }
    setIsCourtesy(v) { this.m_isCourtesy = v; }
    subtype() { return this.clefType(); }
    setForInstrumentChange(v) { this.m_forInstrumentChange = v; }
    forInstrumentChange() { return this.m_forInstrumentChange; }
    clefTypeList() { return this.m_clefTypes.clone(); }
    concertClef() { return this.m_clefTypes.concertClef; }
    transposingClef() { return this.m_clefTypes.transposingClef; }
    setConcertClef(val) { this.m_clefTypes.concertClef = val; }
    setTransposingClef(val) { this.m_clefTypes.transposingClef = val; }
    clefToBarlinePosition() { return this.m_clefToBarlinePosition; }
    setClefToBarlinePosition(val) { this.m_clefToBarlinePosition = val; }
    changeClefToBarlinePos(newPos) {
        this.m_clefToBarlinePosition = newPos;
        if (!this.explicitParent()) {
            return;
        }
        const seg = this.segment();
        const nStaves = this.score().nstaves();
        for (let staffIndex = 0; staffIndex < nStaves; ++staffIndex) {
            const clef = seg.element(staffIndex * 4);
            if (clef) {
                clef.m_clefToBarlinePosition = newPos;
            }
        }
    }
    isHeader() { return this.m_isHeader; }
    setIsHeader(val) { this.m_isHeader = val; }
    isTrailer() { return this.m_isTrailer; }
    setIsTrailer(val) { this.m_isTrailer = val; }
    isMidMeasureClef() { return !!this.explicitParent() && !this.segment().rtick().isZero(); }
    clear() {
        const ldata = this.mutldata();
        ldata.clearBbox();
        ldata.symId = SymId.noSym;
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.CLEF_TYPE_CONCERT: return this.m_clefTypes.concertClef;
            case Pid.CLEF_TYPE_TRANSPOSING: return this.m_clefTypes.transposingClef;
            case Pid.SHOW_COURTESY: return this.showCourtesy();
            case Pid.SMALL: return this.isSmall();
            case Pid.CLEF_TO_BARLINE_POS: return this.m_clefToBarlinePosition;
            case Pid.IS_HEADER: return this.m_isHeader;
            case Pid.IS_COURTESY: return this.m_isCourtesy;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.CLEF_TYPE_CONCERT:
                this.setConcertClef(v);
                break;
            case Pid.CLEF_TYPE_TRANSPOSING:
                this.setTransposingClef(v);
                break;
            case Pid.SHOW_COURTESY:
                this.m_showCourtesy = !!v;
                break;
            case Pid.SMALL:
                this.setSmall(!!v);
                break;
            case Pid.CLEF_TO_BARLINE_POS: {
                const newClefToBlPos = v;
                if (newClefToBlPos !== this.m_clefToBarlinePosition && !this.m_isHeader) {
                    this.changeClefToBarlinePos(newClefToBlPos);
                }
                break;
            }
            case Pid.IS_HEADER:
                this.m_isHeader = !!v;
                break;
            case Pid.IS_COURTESY:
                this.m_isCourtesy = !!v;
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.CLEF_TYPE_CONCERT: return ClefType.INVALID;
            case Pid.CLEF_TYPE_TRANSPOSING: return ClefType.INVALID;
            case Pid.SHOW_COURTESY: return true;
            case Pid.SMALL: return false;
            case Pid.CLEF_TO_BARLINE_POS: return ClefToBarlinePosition.AUTO;
            case Pid.IS_HEADER: return false;
            case Pid.IS_COURTESY: return false;
            default: return super.propertyDefault(id);
        }
    }
    accessibleInfo() {
        const type = this.clefType();
        if (type === ClefType.INVALID) {
            return '';
        }
        return mtrc('engraving', TConv.translatedUserNameClefType(this.clefType()));
    }
    manageExclusionFromParts(exclude) {
        if (exclude) {
            super.manageExclusionFromParts(exclude);
        }
        else {
            const measure = this.findMeasure();
            let nextEl = measure && this.rtick().eq(measure.ticks()) ? measure.next() : null;
            if (!nextEl) {
                // TODO(port): EngravingItem::nextElement(): the first element of the staff in the next segments
                const staffIdx = this.staffIdx();
                for (let s = this.segment()?.next1() ?? null; s && !nextEl; s = s.next1()) {
                    for (let track = staffIdx * 4; track < staffIdx * 4 + 4 && !nextEl; ++track) {
                        nextEl = s.element(track);
                    }
                }
            }
            this.score().undoChangeClef(this.staff(), nextEl, this.clefType(), false, this);
        }
    }
}
