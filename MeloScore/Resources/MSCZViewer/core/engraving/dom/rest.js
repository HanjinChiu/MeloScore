/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/rest.h/.cpp
 */
import { PointF, RectF } from '../../framework/draw/types/geometry.js';
import { Fraction } from '../types/fraction.js';
import { SymId } from '../types/symid.js';
import { BeamMode, DurationType, ElementType, VOICES } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ChordRest, ChordRestLayoutData } from './chordrest.js';
import { TDuration } from './durationtype.js';
import { Pid } from './property.js';
import { measureFactories } from './measure.js';
import { NoteVal } from './input.js';
import { tupletFactories } from './tuplet.js';
import { arg, mtrc } from '../../framework/global/translation.js';
import { linkHooks } from './engravingobject.js';
/** factories registered by the corresponding modules (avoid runtime import cycles) */
export const restFactories = {};
export class RestVerticalClearance {
    m_above = 0; // In space units
    m_below = 0; // In space units
    m_locked = false;
    reset() {
        this.m_above = 1000; // arbitrary high value
        this.m_below = 1000; // arbitrary high value
        this.m_locked = false;
    }
    above() { return this.m_above; }
    below() { return this.m_below; }
    setAbove(v) { this.m_above = Math.max(Math.min(this.m_above, v), 0); }
    setBelow(v) { this.m_below = Math.max(Math.min(this.m_below, v), 0); }
    locked() { return this.m_locked; }
    setLocked(v) { this.m_locked = v; }
}
export class RestLayoutData extends ChordRestLayoutData {
    mergedRests = []; // Rests from other voices that may be merged with this
    sym = SymId.restQuarter;
}
export class Rest extends ChordRest {
    m_dotline = -1; // depends on rest symbol
    m_gap = false; // invisible and not selectable for user
    m_dots = [];
    m_deadSlapped = null;
    m_verticalClearance = new RestVerticalClearance();
    m_alignWithOtherRests = true;
    constructor(parent, d, type = ElementType.REST) {
        super(type, parent);
        this.m_beamMode = BeamMode.NONE;
        if (d) {
            this.setDurationType(d);
            if (d.fraction().isValid()) {
                this.setTicks(d.fraction());
            }
        }
    }
    /** C++ copy constructor Rest(const Rest&, bool link) (link: copyLinked()) */
    onCloned(original) {
        super.onCloned(original);
        const link = this.isLinkedCopy(original);
        if (link) {
            linkHooks.undoLink(this, original);
            this.setAutoplace(true);
        }
        this.m_verticalClearance = new RestVerticalClearance();
        this.m_alignWithOtherRests = true;
        this.m_dots = [];
        this.m_deadSlapped = null;
        for (const dot of original.m_dots) {
            this.add(dot.clone());
        }
        if (original.m_deadSlapped) {
            const ndc = original.m_deadSlapped.clone();
            this.add(ndc);
            if (link) {
                linkHooks.undoLink(ndc, original.m_deadSlapped);
            }
        }
    }
    /** C++ linkedClone(): new Rest(*this, true) (MMRest: new MMRest(*this, true)) */
    linkedClone() {
        return this.copyLinked();
    }
    hack_toRestType() {
        this.hack_setType(ElementType.REST);
    }
    createLayoutData() { return new RestLayoutData(this); }
    numberRect() { return new RectF(); } // TODO: add style to show number over 1-measure rests
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    measure() {
        return (this.explicitParent() ? this.explicitParent().explicitParent() : null);
    }
    // ---------------------------------------------------------
    //   drop
    // ---------------------------------------------------------
    acceptDrop(data) {
        const e = data.dropElement;
        switch (e.type()) {
            case ElementType.CHORD:
            case ElementType.NOTE:
            case ElementType.IMAGE:
            case ElementType.SYMBOL:
                return true;
            case ElementType.MEASURE_REPEAT:
                return this.durationType().type() === DurationType.V_MEASURE;
            default:
                // prevent 'hanging' slurs, avoid crash on tie
                if (e.isSpanner()) {
                    return e.type() !== ElementType.SLUR && e.type() !== ElementType.HAMMER_ON_PULL_OFF
                        && e.type() !== ElementType.TIE && e.type() !== ElementType.GLISSANDO;
                }
                break;
        }
        return super.acceptDrop(data);
    }
    drop(data) {
        const e = data.dropElement;
        switch (e.type()) {
            case ElementType.ARTICULATION: {
                const a = e;
                if (!a.isFermata() || !this.score().toggleArticulation(this, a)) {
                    return null;
                }
                return e;
            }
            case ElementType.CHORD: {
                const c = e;
                const n = c.upNote();
                const dir = c.stemDirection();
                const nval = new NoteVal();
                nval.pitch = n.pitch();
                nval.headGroup = n.headGroup();
                const d = this.score().inputState().ticks();
                if (!d.isZero()) {
                    const seg = this.score().setNoteRest(this.segment(), this.track(), nval, d, dir);
                    if (seg) {
                        const cr = seg.element(this.track());
                        if (cr) {
                            this.score().nextInputPos(cr, false);
                        }
                    }
                }
                break;
            }
            // TODO(port): MEASURE_REPEAT (cmdAddMeasureRepeat)
            default:
                return super.drop(data);
        }
        return null;
    }
    mag() {
        const m = this.staff() ? this.staff().staffMag(this) : 1.0;
        return m * this.intrinsicMag();
    }
    intrinsicMag() {
        let m = 1.0;
        if (this.isSmall()) {
            m *= this.style().styleD(Sid.smallNoteMag);
        }
        return m;
    }
    isGap() { return this.m_gap; }
    setGap(v) { this.m_gap = v; }
    setOffset(x, y) {
        const o = x instanceof PointF ? x : new PointF(x, y ?? 0);
        const line = Math.round(o.y() / this.spatium());
        const ldata = this.mutldata();
        if (ldata.sym === SymId.restWhole && (line <= -2 || line >= 3)) {
            ldata.sym = SymId.restWholeLegerLine;
        }
        else if (ldata.sym === SymId.restWholeLegerLine && (line > -2 && line < 4)) {
            ldata.sym = SymId.restWhole;
        }
        else if (ldata.sym === SymId.restHalf && (line <= -3 || line >= 3)) {
            ldata.sym = SymId.restHalfLegerLine;
        }
        else if (ldata.sym === SymId.restHalfLegerLine && (line > -3 && line < 3)) {
            ldata.sym = SymId.restHalf;
        }
        super.setOffset(o);
    }
    getSymbol(type, line, lines) {
        switch (type) {
            case DurationType.V_LONG:
                return SymId.restLonga;
            case DurationType.V_BREVE:
                return (line < 0 || line >= lines) ? SymId.restDoubleWholeLegerLine : SymId.restDoubleWhole;
            case DurationType.V_MEASURE:
                if (this.ticks().ge(new Fraction(2, 1))) {
                    return (line < 0 || line >= lines) ? SymId.restDoubleWholeLegerLine : SymId.restDoubleWhole;
                }
                return (line < 0 || line >= lines) ? SymId.restWholeLegerLine : SymId.restWhole;
            case DurationType.V_WHOLE:
                return (line < 0 || line >= lines) ? SymId.restWholeLegerLine : SymId.restWhole;
            case DurationType.V_HALF:
                return (line < 0 || line >= lines) ? SymId.restHalfLegerLine : SymId.restHalf;
            case DurationType.V_QUARTER:
                return SymId.restQuarter;
            case DurationType.V_EIGHTH:
                return SymId.rest8th;
            case DurationType.V_16TH:
                return SymId.rest16th;
            case DurationType.V_32ND:
                return SymId.rest32nd;
            case DurationType.V_64TH:
                return SymId.rest64th;
            case DurationType.V_128TH:
                return SymId.rest128th;
            case DurationType.V_256TH:
                return SymId.rest256th;
            case DurationType.V_512TH:
                return SymId.rest512th;
            case DurationType.V_1024TH:
                return SymId.rest1024th;
            default:
                return SymId.restQuarter;
        }
    }
    symWidthNoLedgerLines(ldata) {
        if (ldata.sym === SymId.restHalfLegerLine) {
            return this.symWidth(SymId.restHalf);
        }
        if (ldata.sym === SymId.restWholeLegerLine) {
            return this.symWidth(SymId.restWhole);
        }
        if (ldata.sym === SymId.restDoubleWholeLegerLine) {
            return this.symWidth(SymId.restDoubleWhole);
        }
        return this.symWidth(ldata.sym);
    }
    checkDots() {
        const n = this.dots() - this.m_dots.length;
        for (let i = 0; i < n; ++i) {
            const dot = restFactories.createNoteDot(this);
            dot.setParent(this);
            dot.setVisible(this.visible());
            this.add(dot);
        }
        if (n < 0) {
            for (let i = 0; i < -n; ++i) {
                this.remove(this.m_dots[this.m_dots.length - 1]);
            }
        }
    }
    dot(n) {
        this.checkDots();
        return this.m_dots[n];
    }
    dotList() { return this.m_dots; }
    dotLine() { return this.m_dotline; }
    setDotLine(l) { this.m_dotline = l; }
    static getDotline(durationType) {
        switch (durationType) {
            case DurationType.V_64TH:
            case DurationType.V_32ND:
                return -3;
            case DurationType.V_1024TH:
            case DurationType.V_512TH:
            case DurationType.V_256TH:
            case DurationType.V_128TH:
                return -5;
            case DurationType.V_MEASURE:
            case DurationType.V_WHOLE:
                return 1;
            default:
                return -1;
        }
    }
    accent() { return this.voice() >= 2 && this.isSmall(); }
    isWholeRest() {
        const durType = this.durationType();
        return durType.equals(DurationType.V_WHOLE)
            || (durType.equals(DurationType.V_MEASURE) && !!this.measure()
                && this.measure().ticks().lt(new Fraction(2, 1)));
    }
    isBreveRest() {
        const durType = this.durationType();
        return durType.equals(DurationType.V_BREVE)
            || (durType.equals(DurationType.V_MEASURE) && !!this.measure()
                && this.measure().ticks().ge(new Fraction(2, 1)));
    }
    deadSlapped() { return this.m_deadSlapped; }
    upPos() { return this.symBbox(this.ldata().sym).y(); }
    downPos() { return this.symBbox(this.ldata().sym).y() + this.symHeight(this.ldata().sym); }
    rightEdge() { return this.x() + this.width(); }
    centerX() {
        const bbox = this.symBbox(this.ldata().sym);
        return bbox.left() + bbox.width() / 2;
    }
    alignWithOtherRests() { return this.m_alignWithOtherRests; }
    setAlignWithOtherRests(v) { this.m_alignWithOtherRests = v; }
    verticalClearance() { return this.m_verticalClearance; }
    scanElements(func) {
        super.scanElements(func);
        for (const e of this.el()) {
            e.scanElements(func);
        }
        for (const dot of this.m_dots) {
            dot.scanElements(func);
        }
        if (!this.isGap()) {
            func(this);
        }
        if (this.leftParen()) {
            func(this.leftParen());
        }
        if (this.rightParen()) {
            func(this.rightParen());
        }
    }
    setTrack(val) {
        super.setTrack(val);
        for (const dot of this.m_dots ?? []) {
            dot.setTrack(val);
        }
    }
    add(e) {
        if (e.explicitParent() !== this) {
            e.setParent(this);
        }
        e.setTrack(this.track());
        switch (e.type()) {
            case ElementType.NOTEDOT:
                this.m_dots.push(e);
                break;
            case ElementType.DEAD_SLAPPED:
                this.m_deadSlapped = e;
                break;
            default:
                super.add(e);
                break;
        }
    }
    remove(e) {
        switch (e.type()) {
            case ElementType.NOTEDOT:
                this.m_dots.pop();
                break;
            case ElementType.DEAD_SLAPPED:
                this.m_deadSlapped = null;
                this.removeEl(e);
                break;
            case ElementType.SYMBOL:
            case ElementType.IMAGE:
                this.removeEl(e);
                break;
            default:
                super.remove(e);
                break;
        }
    }
    shouldNotBeDrawn() {
        const st = this.staff() ? this.staff().staffTypeForElement(this) : null;
        if (this.generated()) {
            return true;
        }
        if (st && st.isTabStaff() && (!st.showRests() || st.genDurations())
            && (!this.explicitParent() || !this.measure().isMMRest())) {
            return true;
        }
        if (this.explicitParent() && this.measure().measureRepeatCount(this.staffIdx())) {
            return true;
        }
        return false;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.GAP: return false;
            case Pid.ALIGN_WITH_OTHER_RESTS: return true;
            default: return super.propertyDefault(propertyId);
        }
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.GAP: return this.m_gap;
            case Pid.ALIGN_WITH_OTHER_RESTS: return this.alignWithOtherRests();
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.GAP:
                this.m_gap = !!v;
                break;
            case Pid.VISIBLE:
                this.setVisible(!!v);
                break;
            case Pid.OFFSET:
                this.setOffset(v);
                break;
            case Pid.ALIGN_WITH_OTHER_RESTS:
                this.setAlignWithOtherRests(!!v);
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    accessibleInfo() {
        const voice = arg(mtrc('engraving', 'Voice: %1'), this.track() % VOICES + 1);
        return arg(mtrc('engraving', '%1; Duration: %2; %3'), this.translatedTypeUserName(), this.durationUserName(), voice);
    }
    /** a rest of voice 3 or 4 as accent of slash notation: small and moved out of the way */
    setAccent(flag) {
        this.undoChangeProperty(Pid.SMALL, flag);
        if (this.voice() % 2 === 0) {
            if (flag) {
                let yOffset = -this.ldata().bbox().bottom();
                if (this.durationType().ge(new TDuration(DurationType.V_HALF))) {
                    yOffset -= this.staff().spatium(this.tick()) * 0.5;
                }
                this.mutldata().moveY(yOffset);
            }
        }
    }
}
tupletFactories.createRest = (parent) => new Rest(parent);
measureFactories.createRest = (parent) => new Rest(parent);
