/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/tremolotwochord.h/.cpp (editing is not ported)
 */
import { PainterPath } from '../../framework/draw/types/painterpath.js';
import { Transform } from '../../framework/draw/types/transform.js';
import { RealIsEqual } from '../../framework/global/realfn.js';
import { Fraction } from '../types/fraction.js';
import { DirectionV, DurationType, ElementType, StaffGroup, TremoloChordType, TremoloStyle, TremoloType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { BeamBase } from './beambase.js';
import { TDuration } from './durationtype.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { TConv } from '../types/typesconv.js';
const TREMOLO_STYLE = [
    { sid: Sid.tremoloStyle, pid: Pid.TREMOLO_STYLE },
];
export class TremoloTwoChord extends BeamBase {
    m_tremoloType = TremoloType.INVALID_TREMOLO;
    m_chord1 = null;
    m_chord2 = null;
    m_durationType = new TDuration();
    m_playTremolo = true;
    m_lines = 0; // derived from _subtype
    m_style = TremoloStyle.DEFAULT;
    m_beamFragment = { py1: [0, 0], py2: [0, 0] };
    m_path = new PainterPath();
    constructor(parent) {
        super(ElementType.TREMOLO_TWOCHORD, parent, ElementFlag.MOVABLE);
        this.initElementStyle(TREMOLO_STYLE);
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
        if (t < TremoloType.C8) {
            return;
        }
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
    triggerLayout() {
        if (this.m_chord1 && this.m_chord2) {
            this.m_chord1.triggerLayout();
            this.m_chord2.triggerLayout();
        }
        else {
            super.triggerLayout();
        }
    }
    chord1() { return this.m_chord1; }
    setChord1(ch) { this.m_chord1 = ch; }
    chord2() { return this.m_chord2; }
    setChord2(ch) { this.m_chord2 = ch; }
    setChords(c1, c2) {
        this.m_chord1 = c1;
        this.m_chord2 = c2;
    }
    setDirection(d) {
        if (this.direction() === d) {
            return;
        }
        this.doSetDirection(d);
        if (d !== DirectionV.AUTO) {
            this.setUp(d === DirectionV.UP);
        }
        if (this.m_chord1) {
            this.m_chord1.setStemDirection(d);
        }
        if (this.m_chord2) {
            this.m_chord2.setStemDirection(d);
        }
    }
    beamWidthForShape() { return this.ldata().beamWidth; }
    crossStaffBeamBetween() {
        const c1 = this.m_chord1;
        const c2 = this.m_chord2;
        return ((c1.staffMove() > c2.staffMove()) && c1.up() && !c2.up())
            || ((c1.staffMove() < c2.staffMove()) && !c1.up() && c2.up());
    }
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
    lines() { return this.m_lines; }
    tremoloStyle() { return this.m_style; }
    setTremoloStyle(v) { this.m_style = v; }
    beamFragment() { return this.m_beamFragment; }
    setBeamFragment(bf) { this.m_beamFragment = bf; }
    playTremolo() { return this.m_playTremolo; }
    setPlayTremolo(v) { this.m_playTremolo = v; }
    customStyleApplicable() {
        return this.durationType().type() === DurationType.V_HALF
            && this.staffType().group() !== StaffGroup.TAB;
    }
    setBeamPos(bp) {
        const idx = this.directionIdx();
        this.setUserModified(true);
        this.setGenerated(false);
        const _spatium = this.spatium();
        this.m_beamFragment.py1[idx] = bp[0] * _spatium;
        this.m_beamFragment.py2[idx] = bp[1] * _spatium;
    }
    beamPos() {
        const idx = this.directionIdx();
        const _spatium = this.spatium();
        return [this.m_beamFragment.py1[idx] / _spatium, this.m_beamFragment.py2[idx] / _spatium];
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.TREMOLO_TYPE: return this.m_tremoloType;
            case Pid.TREMOLO_STYLE: return this.m_style;
            case Pid.PLAY: return this.m_playTremolo;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, val) {
        switch (propertyId) {
            case Pid.TREMOLO_TYPE:
                this.setTremoloType(val);
                break;
            case Pid.TREMOLO_STYLE:
                if (this.customStyleApplicable()) {
                    this.setTremoloStyle(val);
                }
                break;
            case Pid.BEAM_POS:
                if (this.userModified()) {
                    this.setBeamPos(val);
                }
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
    clearBeamSegments() {
        const chord1Segment = this.m_chord1 ? this.m_chord1.beamlet() : null;
        const chord2Segment = this.m_chord2 ? this.m_chord2.beamlet() : null;
        if (chord1Segment || chord2Segment) {
            for (const segment of this.m_beamSegments) {
                if (chord1Segment && chord1Segment === segment) {
                    this.m_chord1.setBeamlet(null);
                }
                else if (chord2Segment && chord2Segment === segment) {
                    this.m_chord2.setBeamlet(null);
                }
            }
        }
        super.clearBeamSegments();
    }
    maxCRMove() { return Math.max(this.m_chord1.staffMove(), this.m_chord2.staffMove()); }
    minCRMove() { return Math.min(this.m_chord1.staffMove(), this.m_chord2.staffMove()); }
    /** used for palettes */
    basePath(stretch = 0) {
        const tradAlternate = this.m_style === TremoloStyle.TRADITIONAL_ALTERNATE;
        if (tradAlternate && RealIsEqual(stretch, 0.0)) {
            // this shape will have to be constructed after the stretch
            // is known
            return new PainterPath();
        }
        // TODO: This should be a style setting, to replace tremoloStrokeLengthMultiplier
        const stemGapSp = 0.65;
        const sp = this.spatium() * this.chordMag();
        // overall width of two-note tremolos should not be changed if chordMag() isn't 1.0
        const w2 = sp * this.style().styleS(Sid.tremoloWidth).val() * 0.5 / this.chordMag();
        const lw = sp * this.style().styleS(Sid.tremoloLineWidth).val();
        const td = sp * this.style().styleS(Sid.tremoloDistance).val();
        let ppath = new PainterPath();
        // first line
        ppath.addRect(-w2, 0.0, 2.0 * w2, lw);
        let ty = td;
        // other lines
        for (let i = 1; i < this.m_lines; i++) {
            if (tradAlternate) {
                const stemWidth1 = this.m_chord1.stem().lineWidthMag() / stretch;
                const stemWidth2 = this.m_chord2.stem().lineWidthMag() / stretch;
                const inset = (stemGapSp * this.spatium()) / stretch;
                ppath.addRect(-w2 + inset + stemWidth1, ty, 2.0 * w2 - (inset * 2.0) - (stemWidth2 + stemWidth1), lw);
            }
            else {
                ppath.addRect(-w2, ty, 2.0 * w2, lw);
            }
            ty += td;
        }
        if (!this.explicitParent()) {
            // for the palette or for one-note tremolos
            const shearTransform = new Transform();
            shearTransform.shear(0.0, -(lw / 2.0) / w2);
            ppath = shearTransform.mapPath(ppath);
        }
        return ppath;
    }
    computeShape() {
        if (!this.score()) {
            return;
        }
        this.m_path = this.basePath();
        this.setbbox(this.m_path.boundingRect());
    }
    path() { return this.m_path; }
    setPath(p) { this.m_path = p; }
    subtypeUserName() {
        return TConv.userNameTremoloType(this.tremoloType());
    }
    accessibleInfo() {
        return `${this.translatedTypeUserName()}: ${this.translatedSubtypeUserName()}`;
    }
}
