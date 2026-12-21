/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/tremolosinglechord.h/.cpp (editing is not ported)
 */
import { PainterPath } from '../../framework/draw/types/painterpath.js';
import { Transform } from '../../framework/draw/types/transform.js';
import { Fraction } from '../types/fraction.js';
import { SymId } from '../types/symid.js';
import { ElementType, TremoloChordType, TremoloType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { TDuration } from './durationtype.js';
import { EngravingItem, ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { TConv } from '../types/typesconv.js';
export class TremoloSingleChord extends EngravingItem {
    m_tremoloType = TremoloType.INVALID_TREMOLO;
    m_durationType = new TDuration();
    m_path = new PainterPath();
    m_playTremolo = true;
    m_lines = 0; // derived from _subtype
    constructor(parent) {
        super(ElementType.TREMOLO_SINGLECHORD, parent, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
    }
    chord() { return this.explicitParent(); }
    subtype() { return this.m_tremoloType; }
    chordMag() {
        return this.explicitParent() ? this.chord().intrinsicMag() : 1.0;
    }
    minHeight() {
        const sw = this.style().styleS(Sid.tremoloLineWidth).val() * this.chordMag();
        const td = this.style().styleS(Sid.tremoloDistance).val() * this.chordMag();
        return (this.lines() - 1) * td + sw;
    }
    setTremoloType(t) {
        this.m_tremoloType = t;
        switch (t) {
            case TremoloType.R16:
            case TremoloType.C16:
                this.m_lines = 2;
                break;
            case TremoloType.R32:
            case TremoloType.C32:
                this.m_lines = 3;
                break;
            case TremoloType.R64:
            case TremoloType.C64:
                this.m_lines = 4;
                break;
            default:
                this.m_lines = 1;
                break;
        }
        this.styleChanged();
    }
    tremoloType() { return this.m_tremoloType; }
    styleChanged() {
        super.styleChanged();
        this.computeShape();
    }
    vStaffIdx() {
        const c = this.chord();
        return c ? c.vStaffIdx() : super.vStaffIdx();
    }
    basePath(_stretch = 0) {
        if (this.isBuzzRoll()) {
            return new PainterPath();
        }
        const sp = this.spatium() * this.chordMag();
        const w2 = sp * this.style().styleS(Sid.tremoloWidth).val() * 0.5;
        const lw = sp * this.style().styleS(Sid.tremoloLineWidth).val();
        const td = sp * this.style().styleS(Sid.tremoloDistance).val();
        let ppath = new PainterPath();
        // first line
        ppath.addRect(-w2, 0.0, 2.0 * w2, lw);
        let ty = td;
        // other lines
        for (let i = 1; i < this.m_lines; i++) {
            ppath.addRect(-w2, ty, 2.0 * w2, lw);
            ty += td;
        }
        const shearTransform = new Transform();
        shearTransform.shear(0.0, -(lw / 2.0) / w2);
        ppath = shearTransform.mapPath(ppath);
        return ppath;
    }
    computeShape() {
        if (!this.score()) {
            return;
        }
        if (this.isBuzzRoll()) {
            this.setbbox(this.symBbox(SymId.buzzRoll));
        }
        else {
            this.m_path = this.basePath();
            this.setbbox(this.m_path.boundingRect());
        }
    }
    path() { return this.m_path; }
    setPath(p) { this.m_path = p; }
    durationType() { return this.m_durationType; }
    setDurationType(d) {
        if (this.m_durationType.equals(d)) {
            return;
        }
        this.m_durationType = d;
        this.styleChanged();
    }
    tremoloLen() {
        switch (this.lines()) {
            case 1: return new Fraction(1, 8);
            case 2: return new Fraction(1, 16);
            case 3: return new Fraction(1, 32);
            case 4: return new Fraction(1, 64);
        }
        return new Fraction(0, 1);
    }
    isBuzzRoll() { return this.m_tremoloType === TremoloType.BUZZ_ROLL; }
    lines() { return this.m_lines; }
    playTremolo() { return this.m_playTremolo; }
    setPlayTremolo(v) { this.m_playTremolo = v; }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.TREMOLO_TYPE: return this.m_tremoloType;
            case Pid.PLAY: return this.m_playTremolo;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, val) {
        switch (propertyId) {
            case Pid.TREMOLO_TYPE:
                this.setTremoloType(val);
                break;
            case Pid.PLAY:
                this.setPlayTremolo(!!val);
                break;
            default:
                return super.setProperty(propertyId, val);
        }
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.TREMOLO_STYLE: return this.style().styleI(Sid.tremoloStyle);
            case Pid.PLAY: return true;
            default: return super.propertyDefault(propertyId);
        }
    }
    scanElements(func) {
        const c = this.chord();
        if (c && c.tremoloChordType() === TremoloChordType.TremoloSecondChord) {
            return;
        }
        super.scanElements(func);
    }
    subtypeUserName() {
        return TConv.userNameTremoloType(this.tremoloType());
    }
    accessibleInfo() {
        return `${this.translatedTypeUserName()}: ${this.translatedSubtypeUserName()}`;
    }
    spatiumChanged(oldValue, newValue) {
        super.spatiumChanged(oldValue, newValue);
        this.computeShape();
    }
}
