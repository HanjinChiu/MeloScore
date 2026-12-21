/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/tuplet.h/.cpp (editing is not ported)
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { Spatium } from '../types/dimension.js';
import { Fraction } from '../types/fraction.js';
import { DirectionV, ElementType, TextStyleType, nidx } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { textStyle } from '../style/textstyle.js';
import { DurationElement } from './durationelement.js';
import { TDuration } from './durationtype.js';
import { Pid } from './property.js';
import { SegmentType } from './segment.js';
export var TupletNumberType;
(function (TupletNumberType) {
    TupletNumberType[TupletNumberType["SHOW_NUMBER"] = 0] = "SHOW_NUMBER";
    TupletNumberType[TupletNumberType["SHOW_RELATION"] = 1] = "SHOW_RELATION";
    TupletNumberType[TupletNumberType["NO_TEXT"] = 2] = "NO_TEXT";
})(TupletNumberType || (TupletNumberType = {}));
export var TupletBracketType;
(function (TupletBracketType) {
    TupletBracketType[TupletBracketType["AUTO_BRACKET"] = 0] = "AUTO_BRACKET";
    TupletBracketType[TupletBracketType["SHOW_BRACKET"] = 1] = "SHOW_BRACKET";
    TupletBracketType[TupletBracketType["SHOW_NO_BRACKET"] = 2] = "SHOW_NO_BRACKET";
})(TupletBracketType || (TupletBracketType = {}));
/** factories registered by the corresponding modules (avoid runtime import cycles) */
export const tupletFactories = {};
const tupletStyle = [
    { sid: Sid.tupletDirection, pid: Pid.DIRECTION },
    { sid: Sid.tupletNumberType, pid: Pid.NUMBER_TYPE },
    { sid: Sid.tupletBracketType, pid: Pid.BRACKET_TYPE },
    { sid: Sid.tupletBracketWidth, pid: Pid.LINE_WIDTH },
    { sid: Sid.tupletFontFace, pid: Pid.FONT_FACE },
    { sid: Sid.tupletFontSize, pid: Pid.FONT_SIZE },
    { sid: Sid.tupletFontStyle, pid: Pid.FONT_STYLE },
    { sid: Sid.tupletAlign, pid: Pid.ALIGN },
    { sid: Sid.tupletPosition, pid: Pid.POSITION },
    { sid: Sid.tupletMinDistance, pid: Pid.MIN_DISTANCE },
    { sid: Sid.tupletFontSpatiumDependent, pid: Pid.SIZE_SPATIUM_DEPENDENT },
];
export class Tuplet extends DurationElement {
    bracketL = [new PointF(), new PointF(), new PointF(), new PointF()];
    bracketR = [new PointF(), new PointF(), new PointF()];
    m_allElements = new Set();
    m_currentElements = [];
    m_direction = DirectionV.AUTO;
    m_numberType = TupletNumberType.SHOW_NUMBER;
    m_bracketType = TupletBracketType.AUTO_BRACKET;
    m_bracketWidth = new Spatium(0);
    m_hasBracket = false;
    m_ratio = new Fraction(1, 1);
    m_baseLen = new TDuration(); // 1/8 for a triplet of 1/8
    m_isUp = true;
    m_isSmall = true;
    m_tick = new Fraction(0, 1);
    m_p1 = new PointF();
    m_p2 = new PointF();
    m_userP1 = new PointF(); // user offset
    m_userP2 = new PointF();
    m_id = 0; // used during read/write
    m_number = null;
    constructor(parent) {
        super(ElementType.TUPLET, parent);
        this.initElementStyle(tupletStyle);
    }
    /** C++ copy constructor: the elements are not copied, the number is recreated on layout */
    onCloned(original) {
        super.onCloned(original);
        this.m_allElements = new Set();
        this.m_currentElements = [];
        this.m_number = null;
    }
    setVisible(f) {
        super.setVisible(f);
        if (this.m_number) {
            this.m_number.setVisible(f);
        }
    }
    setColor(col) {
        super.setColor(col);
        if (this.m_number) {
            this.m_number.setColor(col);
        }
    }
    propertyDelegate(id) {
        switch (id) {
            case Pid.FONT_FACE:
            case Pid.FONT_STYLE:
            case Pid.FONT_SIZE:
            case Pid.ALIGN:
            case Pid.POSITION:
            case Pid.SIZE_SPATIUM_DEPENDENT:
                return this.m_number;
            default:
                return null;
        }
    }
    number() { return this.m_number; }
    setNumber(t) { this.m_number = t; }
    resetNumberProperty(number = this.m_number) {
        for (const p of [Pid.FONT_FACE, Pid.FONT_STYLE, Pid.FONT_SIZE, Pid.ALIGN, Pid.POSITION, Pid.SIZE_SPATIUM_DEPENDENT]) {
            number.resetProperty(p);
        }
    }
    measure() { return this.explicitParent(); }
    numberType() { return this.m_numberType; }
    bracketType() { return this.m_bracketType; }
    setNumberType(val) { this.m_numberType = val; }
    setBracketType(val) { this.m_bracketType = val; }
    hasBracket() { return this.m_hasBracket; }
    setHasBracket(b) { this.m_hasBracket = b; }
    bracketWidth() { return this.m_bracketWidth; }
    setBracketWidth(s) { this.m_bracketWidth = s; }
    ratio() { return this.m_ratio; }
    setRatio(r) { this.m_ratio = r; }
    setUserPoint1(p) { this.m_userP1 = p.clone(); }
    setUserPoint2(p) { this.m_userP2 = p.clone(); }
    elements() { return this.m_currentElements; }
    clear() { this.m_currentElements = []; }
    /** C++ overloads contains(const DurationElement*) next to EngravingItem::contains(PointF) */
    contains(p) {
        return p instanceof PointF ? super.contains(p) : this.m_currentElements.includes(p);
    }
    id() { return this.m_id; }
    setId(i) { this.m_id = i; }
    baseLen() { return this.m_baseLen; }
    setBaseLen(d) { this.m_baseLen = d.clone(); }
    setDirection(d) { this.m_direction = d; }
    direction() { return this.m_direction; }
    isUp() { return this.m_isUp; }
    setIsUp(val) { this.m_isUp = val; }
    isSmall() { return this.m_isSmall; }
    setIsSmall(val) { this.m_isSmall = val; }
    tick() { return this.m_tick; }
    rtick() { return this.tick().minus(this.measure().tick()); }
    setTick(v) { this.m_tick = v; }
    p1() { return this.m_p1; }
    setP1(p) { this.m_p1 = p.clone(); }
    p2() { return this.m_p2; }
    setP2(p) { this.m_p2 = p.clone(); }
    userP1() { return this.m_userP1; }
    userP2() { return this.m_userP2; }
    // ---------------------------------------------------------
    //   calcHasBracket
    // ---------------------------------------------------------
    calcHasBracket(cr1, cr2) {
        if (this.m_bracketType !== TupletBracketType.AUTO_BRACKET) {
            return this.m_bracketType !== TupletBracketType.SHOW_NO_BRACKET;
        }
        if (cr1 === cr2) { // Degenerate tuplet
            return false;
        }
        if (!cr1.isChord() || !cr2.isChord()) {
            return true;
        }
        const c1 = cr1;
        const c2 = cr2;
        const beamStart = c1.beam();
        const beamEnd = c2.beam();
        if (!beamStart || !beamEnd || beamStart !== beamEnd) {
            return true;
        }
        const tupletStartsBeam = beamStart.elements()[0] === c1;
        const tupletEndsBeam = beamEnd.elements()[beamEnd.elements().length - 1] === c2;
        const headSide = this.isUp() !== (c1.up() || c2.up());
        const isCross = c1.vStaffIdx() !== c2.vStaffIdx();
        if (tupletStartsBeam && tupletEndsBeam && (!headSide || isCross)) {
            return false;
        }
        let beamCount = -1;
        for (const e of this.m_currentElements) {
            if (e.isTuplet() || e.isRest()) {
                return true;
            }
            else if (e.isChordRest()) {
                const cr = e;
                if (!cr.beam()) {
                    return true;
                }
                if (beamCount === -1) {
                    beamCount = cr.beams();
                }
                else if (beamCount !== cr.beams()) {
                    return true;
                }
            }
        }
        if (beamCount < 1) {
            return true;
        }
        let startChordBreaks32 = false;
        let startChordBreaks64 = false;
        const prevStartChord = c1.prev();
        if (prevStartChord) {
            [startChordBreaks32, startChordBreaks64] = beamStart.calcBeamBreaks(c1, prevStartChord, beamCount - 1);
        }
        let startChordDefinesTuplet = startChordBreaks32 || startChordBreaks64 || tupletStartsBeam;
        if (prevStartChord) {
            startChordDefinesTuplet = startChordDefinesTuplet || prevStartChord.beams() < beamCount;
        }
        let endChordBreaks32 = false;
        let endChordBreaks64 = false;
        const nextEndChord = c2.next();
        if (nextEndChord) {
            [endChordBreaks32, endChordBreaks64] = beamEnd.calcBeamBreaks(nextEndChord, c2, beamCount - 1);
        }
        let endChordDefinesTuplet = endChordBreaks32 || endChordBreaks64 || tupletEndsBeam;
        if (nextEndChord) {
            endChordDefinesTuplet = endChordDefinesTuplet || nextEndChord.beams() < beamCount;
        }
        if (startChordDefinesTuplet && endChordDefinesTuplet && (!headSide || isCross)) {
            return false;
        }
        return true;
    }
    scanElements(func) {
        if (this.m_number) {
            this.m_number.scanElements(func);
        }
        func(this);
    }
    add(e) {
        if (this.m_currentElements.includes(e)) {
            return;
        }
        switch (e.type()) {
            case ElementType.CHORD:
            case ElementType.REST:
            case ElementType.TUPLET: {
                const de = e;
                de.setTuplet(this);
                let found = false;
                const tick = de.rtick();
                if (!tick.eq(new Fraction(-1, 1))) {
                    for (let i = 0; i < this.m_currentElements.length; ++i) {
                        if (this.m_currentElements[i].rtick().gt(tick)) {
                            this.m_currentElements.splice(i, 0, de);
                            found = true;
                            break;
                        }
                    }
                }
                if (!found) {
                    this.m_currentElements.push(de);
                }
                break;
            }
            default:
                break;
        }
    }
    remove(e) {
        switch (e.type()) {
            case ElementType.CHORD:
            case ElementType.REST:
            case ElementType.TUPLET: {
                const i = this.m_currentElements.indexOf(e);
                if (i >= 0) {
                    this.m_currentElements.splice(i, 1);
                }
                break;
            }
            default:
                break;
        }
    }
    addDurationElement(de) { this.m_allElements.add(de); }
    removeDurationElement(de) { this.m_allElements.delete(de); }
    setTrack(val) {
        if (this.tuplet()) {
            this.tuplet().setTrack(val);
        }
        if (this.m_number) {
            this.m_number.setTrack(val);
        }
        super.setTrack(val);
    }
    sortElements() {
        this.m_currentElements.sort((a, b) => a.tick().compare(b.tick()));
    }
    cross() {
        for (const de of this.m_currentElements) {
            if (!de) {
                continue;
            }
            else if (de.isChordRest()) {
                if (de.staffMove()) {
                    return true;
                }
            }
            else if (de.isTuplet()) {
                if (de.cross()) {
                    return true;
                }
            }
        }
        return false;
    }
    vStaffIdx() {
        if (this.elements().length === 0) {
            return nidx;
        }
        let cr = this.elements()[0];
        if (!cr) {
            return nidx;
        }
        while (cr.isTuplet()) {
            const t = cr;
            if (t.elements().length === 0) {
                return nidx;
            }
            cr = t.elements()[0];
        }
        return cr.vStaffIdx();
    }
    elementsDuration() {
        let f = new Fraction(0, 1);
        for (const el of this.m_currentElements) {
            f = f.plus(el.ticks());
        }
        return f;
    }
    getProperty(propertyId) {
        const delegate = this.propertyDelegate(propertyId);
        if (delegate) {
            return delegate.getProperty(propertyId);
        }
        switch (propertyId) {
            case Pid.DIRECTION: return this.m_direction;
            case Pid.NUMBER_TYPE: return this.m_numberType;
            case Pid.BRACKET_TYPE: return this.m_bracketType;
            case Pid.LINE_WIDTH: return this.m_bracketWidth;
            case Pid.NORMAL_NOTES: return this.m_ratio.denominator();
            case Pid.ACTUAL_NOTES: return this.m_ratio.numerator();
            case Pid.P1: return this.m_userP1;
            case Pid.P2: return this.m_userP2;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        const delegate = this.propertyDelegate(propertyId);
        if (delegate) {
            return delegate.setProperty(propertyId, v);
        }
        switch (propertyId) {
            case Pid.DIRECTION:
                this.setDirection(v);
                break;
            case Pid.NUMBER_TYPE:
                this.setNumberType(v);
                break;
            case Pid.BRACKET_TYPE:
                this.setBracketType(v);
                break;
            case Pid.LINE_WIDTH:
                this.setBracketWidth(v);
                break;
            case Pid.NORMAL_NOTES:
                this.m_ratio = new Fraction(this.m_ratio.numerator(), v);
                break;
            case Pid.ACTUAL_NOTES:
                this.m_ratio = new Fraction(v, this.m_ratio.denominator());
                break;
            case Pid.P1:
                this.m_userP1 = v.clone();
                break;
            case Pid.P2:
                this.m_userP2 = v.clone();
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.TEXT_STYLE: return TextStyleType.TUPLET;
            case Pid.SYSTEM_FLAG: return false;
            case Pid.TEXT: return '';
            case Pid.NORMAL_NOTES:
            case Pid.ACTUAL_NOTES:
                return 0;
            case Pid.P1:
            case Pid.P2:
                return new PointF();
            case Pid.POSITION: return this.style().styleV(Sid.tupletPosition);
            case Pid.ALIGN: return this.style().styleV(Sid.tupletAlign);
            case Pid.FONT_FACE: return this.style().styleV(Sid.tupletFontFace);
            case Pid.FONT_SIZE: return this.style().styleV(Sid.tupletFontSize);
            case Pid.FONT_STYLE: return this.style().styleV(Sid.tupletFontStyle);
            case Pid.SIZE_SPATIUM_DEPENDENT: return this.style().styleV(Sid.tupletFontSpatiumDependent);
            default:
                break;
        }
        for (const spp of textStyle(TextStyleType.DEFAULT)) {
            if (spp.pid === id) {
                return this.styleValue(id, spp.sid);
            }
        }
        return super.propertyDefault(id);
    }
    // ---------------------------------------------------------
    //   sanitizeTuplet
    //    Check validity of tuplets and coherence between duration and baselength.
    //    Needed for importing old files due to a bug in the released version for corner-case tuplets.
    // ---------------------------------------------------------
    sanitizeTuplet() {
        if (this.ratio().numerator() === this.ratio().reduced().numerator()) { // return if the ratio is an irreducible fraction
            return;
        }
        const baseLenDuration = new Fraction(this.ratio().denominator(), 1).times(this.baseLen().fraction()).reduced();
        // Due to a bug present in 2.1 (and before), a tuplet with non-reduced ratio could be
        // in a corrupted state (mismatch between duration and base length).
        // A tentative will now be made to retrieve the correct duration of this tuplet.
        let testDuration = new Fraction(0, 1);
        for (const de of this.elements()) {
            if (!de) {
                continue;
            }
            let elementDuration;
            if (de.isTuplet()) {
                const t = de;
                t.sanitizeTuplet();
                elementDuration = t.ticks();
            }
            else {
                elementDuration = de.ticks();
            }
            testDuration = testDuration.plus(elementDuration);
        }
        testDuration = testDuration.div(this.ratio()).reduced();
        const els = this.elements();
        if (els[els.length - 1].endTick().minus(els[0].tick()).gt(testDuration)) {
            return; // this tuplet has missing elements; do not sanitize
        }
        if (!(testDuration.eq(baseLenDuration) && baseLenDuration.eq(this.ticks()))) {
            const f = testDuration.times(new Fraction(1, this.ratio().denominator())).reduced();
            const fbl = new Fraction(1, f.denominator());
            if (TDuration.isValidFraction(fbl)) {
                this.setTicks(testDuration);
                this.setBaseLen(new TDuration(fbl));
            }
        }
    }
    addMissingElement(startTick, endTick) {
        let f = endTick.minus(startTick).times(this.ratio());
        const d = new TDuration(f, true);
        if (!d.isValid()) {
            return new Fraction(0, 1);
        }
        f = d.fraction();
        const segment = this.measure().getSegment(SegmentType.ChordRest, startTick);
        const rest = tupletFactories.createRest(segment);
        rest.setDurationType(d);
        rest.setTicks(f);
        rest.setTrack(this.track());
        rest.setVisible(false);
        segment.add(rest);
        this.add(rest);
        return f;
    }
    // ---------------------------------------------------------
    //   addMissingElements
    //    Make this tuplet complete by filling in holes where there ought to be rests
    // ---------------------------------------------------------
    addMissingElements() {
        if (this.tuplet()) {
            return; // do not correct nested tuplets
        }
        if (this.voice() === 0) {
            return; // nothing to do for tuplets in voice 1
        }
        let missingElementsDuration = this.ticks().times(this.ratio()).minus(this.elementsDuration());
        if (missingElementsDuration.isZero()) {
            return;
        }
        // first, fill in any holes in the middle of the tuplet
        let expectedTick = this.elements()[0].tick();
        for (const de of [...this.elements()]) { // modified during loop
            if (!de) {
                continue;
            }
            if (!de.tick().eq(expectedTick)) {
                missingElementsDuration = missingElementsDuration.minus(this.addMissingElement(expectedTick, de.tick()));
                if (missingElementsDuration.isZero()) {
                    return;
                }
            }
            expectedTick = expectedTick.plus(de.actualTicks());
        }
        // next, fill in any holes at the beginning of the tuplet
        const first = this.elements()[0];
        expectedTick = first.tick().minus(Fraction.fromTicks(first.tick().ticks() % this.ticks().ticks()));
        if (!expectedTick.eq(first.tick())) {
            // try to fill a hole at the beginning of the tuplet
            let firstAvailableTick = this.measure().tick();
            const segment = this.measure().findSegment(SegmentType.ChordRest, first.tick());
            const prevChordRest = segment && segment.prev() ? segment.prev().nextChordRest(this.track(), true) : null;
            if (prevChordRest && prevChordRest.measure() === this.measure()) {
                firstAvailableTick = prevChordRest.endTick();
            }
            if (!firstAvailableTick.eq(first.tick())) {
                const ticksRequired = missingElementsDuration.div(this.ratio());
                const endTick = first.tick();
                const t = endTick.minus(ticksRequired);
                let startTick = firstAvailableTick.lt(t) ? t : firstAvailableTick;
                if (expectedTick.gt(startTick)) {
                    startTick = expectedTick;
                }
                missingElementsDuration = missingElementsDuration.minus(this.addMissingElement(startTick, endTick));
                if (missingElementsDuration.isZero()) {
                    return;
                }
            }
        }
        // finally, fill in any holes at the end of the tuplet
        const els = this.elements();
        const startTick = els[els.length - 1].endTick();
        let endTick = els[0].tick().plus(this.ticks());
        const segment = this.measure().findSegment(SegmentType.ChordRest, els[els.length - 1].tick());
        const nextChordRest = segment && segment.next() ? segment.next().nextChordRest(this.track(), false) : null;
        if (nextChordRest && nextChordRest.tick().lt(endTick)) {
            endTick = nextChordRest.tick();
        }
        this.addMissingElement(startTick, endTick);
    }
    static computeTupletDenominator(numerator, totalDuration) {
        if (numerator <= 0) {
            return 0;
        }
        const noteDuration = totalDuration.div(numerator);
        let baseLen = new Fraction(1, 1);
        let ratio = totalDuration.div(baseLen).reduced();
        while (ratio.denominator() !== 1 || baseLen.div(2).ge(noteDuration)) {
            baseLen = baseLen.div(2);
            ratio = totalDuration.div(baseLen).reduced();
        }
        return ratio.numerator();
    }
}
