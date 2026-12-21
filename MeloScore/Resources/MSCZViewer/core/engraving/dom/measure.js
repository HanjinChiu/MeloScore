/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/measure.h/.cpp and segmentlist.h/.cpp
 * (editing commands not ported)
 */
import { RectF } from '../../framework/draw/types/geometry.js';
import { Fraction } from '../types/fraction.js';
import { AccidentalVal, AutoOnOff, BarLineType, DurationType, ElementType, VOICES, nidx, track2voice, staff2track, LayoutBreakType, track2staff, trackZeroVoice, } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag, itemFactories } from './engravingitem.js';
import { MeasureBase } from './measurebase.js';
import { Pid } from './property.js';
import { Segment, SegmentType } from './segment.js';
import { StaffLines } from './stafflines.js';
import { AccidentalState } from './key.js';
import { tpc2alter } from './pitchspelling.js';
import { absStep, actualTicks, moveDownWhenAddingStaves, relStep, skipTuplet } from './utils.js';
import { toRhythmicDurationList } from './durationtype.js';
import { TimeSigFrac } from './sig.js';
import { ActionIconType } from './actionicon.js';
import { KeyboardModifier } from '../editing/editdata.js';
import { MScore, MsError } from './mscore.js';
export var MeasureNumberMode;
(function (MeasureNumberMode) {
    MeasureNumberMode[MeasureNumberMode["AUTO"] = 0] = "AUTO";
    MeasureNumberMode[MeasureNumberMode["SHOW"] = 1] = "SHOW";
    MeasureNumberMode[MeasureNumberMode["HIDE"] = 2] = "HIDE";
})(MeasureNumberMode || (MeasureNumberMode = {}));
export var SpacerType;
(function (SpacerType) {
    SpacerType[SpacerType["UP"] = 0] = "UP";
    SpacerType[SpacerType["DOWN"] = 1] = "DOWN";
    SpacerType[SpacerType["FIXED"] = 2] = "FIXED";
})(SpacerType || (SpacerType = {}));
/** factories registered by the corresponding modules (avoid runtime import cycles) */
export const measureFactories = {};
export class MStaff {
    m_measureNumber = null; // Measure number text object
    m_mmRangeText = null; // Multi measure rest range text object
    m_lines = null;
    m_vspacerUp = null;
    m_vspacerDown = null;
    m_hasVoices = false; // indicates that MStaff contains more than one voice
    m_visible = true;
    m_stemless = false;
    m_hideIfEmpty = AutoOnOff.AUTO; // whether this MStaff wants its staff to be hidden on its system
    m_corrupted = false;
    m_measureRepeatCount = 0;
    setTrack(track) {
        this.m_lines?.setTrack(track);
        this.m_vspacerUp?.setTrack(track);
        this.m_vspacerDown?.setTrack(track);
        this.m_measureNumber?.setTrack(track);
        this.m_mmRangeText?.setTrack(track);
    }
    measureNumber() { return this.m_measureNumber; }
    setMeasureNumber(t) { this.m_measureNumber = t; }
    mmRangeText() { return this.m_mmRangeText; }
    setMMRangeText(r) { this.m_mmRangeText = r; }
    lines() { return this.m_lines; }
    setLines(l) { this.m_lines = l; }
    vspacerUp() { return this.m_vspacerUp; }
    setVspacerUp(s) { this.m_vspacerUp = s; }
    vspacerDown() { return this.m_vspacerDown; }
    setVspacerDown(s) { this.m_vspacerDown = s; }
    hasVoices() { return this.m_hasVoices; }
    setHasVoices(val) { this.m_hasVoices = val; }
    visible() { return this.m_visible; }
    setVisible(val) { this.m_visible = val; }
    stemless() { return this.m_stemless; }
    setStemless(val) { this.m_stemless = val; }
    hideIfEmpty() { return this.m_hideIfEmpty; }
    setHideIfEmpty(val) { this.m_hideIfEmpty = val; }
    corrupted() { return this.m_corrupted; }
    setCorrupted(val) { this.m_corrupted = val; }
    measureRepeatCount() { return this.m_measureRepeatCount; }
    setMeasureRepeatCount(n) { this.m_measureRepeatCount = n; }
}
export class SegmentList {
    m_first = null;
    m_last = null;
    m_size = 0;
    clear() { this.m_first = null; this.m_last = null; this.m_size = 0; }
    size() { return this.m_size; }
    first(t, isFlag = false) {
        if (t === undefined) {
            return this.m_first;
        }
        for (let s = this.m_first; s; s = s.next()) {
            if (isFlag ? s.flag(t) : (s.segmentType() & t)) {
                return s;
            }
        }
        return null;
    }
    firstActive() {
        const segment = this.m_first;
        if (segment) {
            return segment.isActive() ? segment : segment.nextActive();
        }
        return null;
    }
    last(t, isFlag = false) {
        if (t === undefined) {
            return this.m_last;
        }
        for (let s = this.m_last; s; s = s.prev()) {
            if (isFlag ? s.flag(t) : (s.segmentType() & t)) {
                return s;
            }
        }
        return null;
    }
    firstCRSegment() { return this.first(SegmentType.ChordRest); }
    insert(e, el) {
        if (!el) {
            this.push_back(e);
        }
        else if (el === this.m_first) {
            this.push_front(e);
        }
        else {
            ++this.m_size;
            e.setNext(el);
            e.setPrev(el.prev());
            el.prev().setNext(e);
            el.setPrev(e);
        }
    }
    remove(e) {
        --this.m_size;
        if (e === this.m_first) {
            this.m_first = this.m_first.next();
            if (this.m_first) {
                this.m_first.setPrev(null);
            }
            if (e === this.m_last) {
                this.m_last = null;
            }
        }
        else if (e === this.m_last) {
            this.m_last = this.m_last.prev();
            if (this.m_last) {
                this.m_last.setNext(null);
            }
        }
        else {
            e.prev().setNext(e.next());
            e.next().setPrev(e.prev());
        }
    }
    push_back(e) {
        ++this.m_size;
        e.setNext(null);
        if (this.m_last) {
            this.m_last.setNext(e);
        }
        else {
            this.m_first = e;
        }
        e.setPrev(this.m_last);
        this.m_last = e;
    }
    push_front(e) {
        ++this.m_size;
        e.setPrev(null);
        if (this.m_first) {
            this.m_first.setPrev(e);
        }
        else {
            this.m_last = e;
        }
        e.setNext(this.m_first);
        this.m_first = e;
    }
    *[Symbol.iterator]() {
        for (let s = this.m_first; s; s = s.next()) {
            yield s;
        }
    }
}
export class Measure extends MeasureBase {
    m_mstaves = [];
    m_segments = new SegmentList();
    m_mmRest = null; // multi measure rest which replaces a measure range
    m_userStretch = 1.0;
    m_timesig = new Fraction(4, 4);
    m_mmRestCount = 0; // > 0 if this is a multimeasure rest
    m_playbackCount = 0;
    m_repeatCount = 2; // end repeat marker and repeat count
    m_measureNumberMode = MeasureNumberMode.AUTO;
    m_breakMultiMeasureRest = false;
    constructor(parent) {
        super(ElementType.MEASURE, parent);
        this.setTicks(new Fraction(4, 4));
        const n = this.score().nstaves();
        for (let staffIdx = 0; staffIdx < n; ++staffIdx) {
            const ms = new MStaff();
            const staff = this.score().staff(staffIdx);
            ms.setLines(new StaffLines(this));
            ms.lines().setTrack(staffIdx * VOICES);
            ms.lines().setParent(this);
            ms.lines().setVisible(!staff.isLinesInvisible(this.tick()));
            this.m_mstaves.push(ms);
        }
        this.setIrregular(false);
        this.setFlag(ElementFlag.MOVABLE, false);
    }
    createStaves(staffIdx) {
        for (let n = this.m_mstaves.length; n <= staffIdx; ++n) {
            const staff = this.score().staff(n);
            const s = new MStaff();
            s.setLines(new StaffLines(this));
            s.lines().setParent(this);
            s.lines().setTrack(n * VOICES);
            s.lines().setVisible(!staff.isLinesInvisible(this.tick()));
            this.m_mstaves.push(s);
        }
    }
    mstaff(staffIndex) {
        return staffIndex >= 0 && staffIndex < this.m_mstaves.length ? this.m_mstaves[staffIndex] : null;
    }
    system() { return this.explicitParent(); }
    hasVoices(staffIdx) {
        const staff = this.mstaff(staffIdx);
        return staff ? staff.hasVoices() : false;
    }
    setHasVoices(staffIdx, v) {
        this.mstaff(staffIdx)?.setHasVoices(v);
    }
    staffPageBoundingRect(staffIdx) {
        const s = this.system();
        if (!s) {
            return new RectF();
        }
        const sysStaffPageBbox = s.staff(staffIdx).bbox().translated(s.pagePos());
        const measurePageBbox = this.pageBoundingRect();
        return new RectF(measurePageBbox.x(), sysStaffPageBbox.y(), measurePageBbox.width(), sysStaffPageBbox.height());
    }
    staffLines(staffIdx) {
        return this.mstaff(staffIdx).lines();
    }
    vspacerDown(staffIdx) { return this.mstaff(staffIdx)?.vspacerDown() ?? null; }
    vspacerUp(staffIdx) { return this.mstaff(staffIdx)?.vspacerUp() ?? null; }
    setStaffVisible(staffIdx, visible) { this.mstaff(staffIdx)?.setVisible(visible); }
    setStaffStemless(staffIdx, stemless) { this.mstaff(staffIdx)?.setStemless(stemless); }
    hideStaffIfEmpty(staffIdx) { return this.mstaff(staffIdx)?.hideIfEmpty() ?? AutoOnOff.AUTO; }
    setHideStaffIfEmpty(staffIdx, v) { this.mstaff(staffIdx)?.setHideIfEmpty(v); }
    corrupted(staffIdx) { return this.m_mstaves[staffIdx].corrupted(); }
    setCorrupted(staffIdx, val) { this.m_mstaves[staffIdx].setCorrupted(val); }
    measureNumber(staffIdx) { return this.m_mstaves[staffIdx].measureNumber(); }
    setMeasureNumber(staffIdx, t) { this.m_mstaves[staffIdx].setMeasureNumber(t); }
    mmRangeText(staffIdx) { return this.m_mstaves[staffIdx].mmRangeText(); }
    setMMRangeText(staffIdx, t) { this.m_mstaves[staffIdx].setMMRangeText(t); }
    mstaves() { return this.m_mstaves; }
    // ---------------------------------------------------------
    //   removeStaves / insertStaves / insertMStaff / removeMStaff / sortStaves
    //   (the commands are cmdAddStaves / cmdRemoveStaves in editing/editstaff.ts)
    // ---------------------------------------------------------
    removeStaves(sStaff, eStaff) {
        for (let s = this.first(); s; s = s.next()) {
            for (let staff = eStaff - 1; staff >= sStaff; --staff) {
                s.removeStaff(staff);
            }
        }
        for (const e of this.el()) {
            if (e.track() === nidx) {
                continue;
            }
            const voice = e.voice();
            let staffIdx = e.staffIdx();
            if (staffIdx >= eStaff) {
                staffIdx -= eStaff - sStaff;
                e.setTrack(staffIdx * VOICES + voice);
            }
        }
    }
    insertStaves(sStaff, eStaff) {
        for (const e of this.el()) {
            if (e.track() === nidx) {
                continue;
            }
            let staffIdx = e.staffIdx();
            if (moveDownWhenAddingStaves(e, sStaff, eStaff)) {
                const voice = e.voice();
                staffIdx += eStaff - sStaff;
                e.setTrack(staffIdx * VOICES + voice);
            }
        }
        for (let s = this.first(); s; s = s.next()) {
            for (let staff = sStaff; staff < eStaff; ++staff) {
                s.insertStaff(staff);
            }
        }
    }
    insertStaff(staff, staffIdx) {
        for (let s = this.first(); s; s = s.next()) {
            s.insertStaff(staffIdx);
        }
        const ms = new MStaff();
        ms.setLines(new StaffLines(this));
        ms.lines().setParent(this);
        ms.lines().setTrack(staffIdx * VOICES);
        ms.lines().setVisible(!staff.isLinesInvisible(this.tick()));
        this.insertMStaff(ms, staffIdx);
    }
    insertMStaff(staff, idx) {
        this.m_mstaves.splice(idx, 0, staff);
        for (let staffIdx = 0; staffIdx < this.m_mstaves.length; ++staffIdx) {
            this.m_mstaves[staffIdx].setTrack(staffIdx * VOICES);
        }
    }
    removeMStaff(_staff, idx) {
        this.m_mstaves.splice(idx, 1);
        for (let staffIdx = 0; staffIdx < this.m_mstaves.length; ++staffIdx) {
            this.m_mstaves[staffIdx].setTrack(staffIdx * VOICES);
        }
    }
    sortStaves(dst) {
        const ms = [];
        for (const idx of dst) {
            ms.push(this.m_mstaves[idx]);
        }
        this.m_mstaves = ms;
        for (let staffIdx = 0; staffIdx < this.m_mstaves.length; ++staffIdx) {
            this.m_mstaves[staffIdx].lines().setTrack(staffIdx * VOICES);
        }
        for (let s = this.first(); s; s = s.next()) {
            s.sortStaves(dst);
        }
        for (const e of this.el()) {
            if (e.track() === nidx || e.isTopSystemObject()) {
                continue;
            }
            const voice = e.voice();
            const staffIdx = e.staffIdx();
            const idx = dst.indexOf(staffIdx);
            e.setTrack(idx * VOICES + voice);
        }
        this.score().undoUpdatePlayCountText(this);
    }
    // ---------------------------------------------------------
    //   checkMeasure
    //    after opening / paste and every read operation
    //    this method checks for gaps and fills them
    //    with invisible rests (C++: dom/check.cpp)
    // ---------------------------------------------------------
    checkMeasure(staffIdx, useGapRests = true) {
        if (this.isMMRest()) {
            return;
        }
        const strack = staffIdx * VOICES;
        const dtrack = strack + (this.hasVoices(staffIdx) ? VOICES : 1);
        const stretch = this.score().staff(staffIdx).timeStretch(this.tick());
        const f = this.ticks().times(stretch);
        for (let track = strack; track < dtrack; track++) {
            let expectedPos = new Fraction(0, 1);
            let currentPos = new Fraction(0, 1);
            for (let seg = this.first(SegmentType.ChordRest); seg; seg = seg.next(SegmentType.ChordRest)) {
                const e = seg.element(track);
                if (!e) {
                    continue;
                }
                const cr = e;
                currentPos = seg.rtick().times(stretch);
                if (currentPos.lt(expectedPos)) {
                    // in measure overrun
                    break;
                }
                else if (currentPos.gt(expectedPos)) {
                    // in measure underrun
                    this.fillGap(expectedPos, currentPos.minus(expectedPos), track, stretch, useGapRests);
                    if (currentPos.ge(f)) {
                        break;
                    }
                }
                let de = cr;
                const tuplet = cr.topTuplet();
                if (tuplet) {
                    seg = skipTuplet(tuplet);
                    de = tuplet;
                }
                expectedPos = currentPos.plus(de.ticks());
            }
            if (f.gt(expectedPos)) {
                // don't fill empty voices
                if (expectedPos.isNotZero() || track2voice(track) === 0) {
                    this.fillGap(expectedPos, f.minus(expectedPos), track, stretch);
                }
            }
        }
    }
    /** fill gap with rests (C++: dom/check.cpp) */
    fillGap(rtickStart, len, track, stretch, useGapRests = true) {
        // break the gap into shorter durations if necessary
        const durationList = toRhythmicDurationList(len, true, rtickStart, TimeSigFrac.from(this.timesig()), this, 0, stretch);
        let curTick = this.tick().plus(actualTicks(rtickStart, null, stretch));
        for (const d of durationList) {
            const rest = measureFactories.createRest(this);
            rest.setTicks(d.isMeasure() ? this.ticks().times(stretch) : d.fraction());
            rest.setDurationType(d);
            rest.setTrack(track);
            rest.setGap(useGapRests);
            const seg = this.getSegment(SegmentType.ChordRest, curTick);
            seg.add(rest);
            curTick = curTick.plus(rest.actualTicks());
        }
    }
    connectTremolo() {
        const ntracks = this.score().ntracks();
        const st = SegmentType.ChordRest;
        for (let s = this.first(st); s; s = s.next(st)) {
            for (let i = 0; i < ntracks; ++i) {
                const e = s.element(i);
                if (!e || !e.isChord()) {
                    continue;
                }
                const c = e;
                const tremolo = c.tremoloTwoChord();
                if (tremolo) {
                    // Ensure correct duration type for chord
                    c.setDurationType(tremolo.durationType());
                    // If it is the first tremolo's chord, find the second
                    // chord for tremolo, if needed.
                    if (!tremolo.chord1()) {
                        tremolo.setChords(c, tremolo.chord2());
                    }
                    else if (tremolo.chord1() !== c || tremolo.chord2()) {
                        continue;
                    }
                    for (let ls = s.next(st); ls; ls = ls.next(st)) {
                        const element = ls.element(i);
                        if (element) {
                            if (!element.isChord()) {
                                continue;
                            }
                            const nc = element;
                            tremolo.setChords(c, nc);
                            nc.setTremoloTwoChord(tremolo);
                            break;
                        }
                    }
                    if (!tremolo.chord2()) {
                        // this is an invalid tremolo! a continued tremolo was started on one note without a valid next note in that measure
                        // remove the tremolo entirely
                        c.setTremoloTwoChord(null);
                    }
                }
            }
        }
    }
    measureNumberMode() { return this.m_measureNumberMode; }
    setMeasureNumberMode(v) { this.m_measureNumberMode = v; }
    timesig() { return this.m_timesig; }
    setTimesig(f) { this.m_timesig = f; }
    stretchedLen(staff) { return this.ticks().times(staff.timeStretch(this.tick())); }
    isIrregular() { return !this.m_timesig.eq(this.m_len); }
    size() { return this.m_segments.size(); }
    first(t) { return this.m_segments.first(t); }
    firstEnabled() { return this.m_segments.first(ElementFlag.ENABLED, true); }
    firstActive() { return this.m_segments.firstActive(); }
    last(t) { return this.m_segments.last(t); }
    lastEnabled() { return this.m_segments.last(ElementFlag.ENABLED, true); }
    segments() { return this.m_segments; }
    userStretch() {
        // TODO(port): LayoutMode::FLOAT
        return this.m_userStretch;
    }
    setUserStretch(v) { this.m_userStretch = v; }
    computeTicks() {
        for (let segment = this.firstActive(); segment; segment = segment.nextActive()) {
            const nextSegment = segment.nextActive();
            const nextTick = nextSegment ? nextSegment.rtick() : this.ticks();
            segment.setTicks(nextTick.minus(segment.rtick()));
        }
        for (let segment = this.first(SegmentType.TimeTick); segment; segment = segment.next(SegmentType.TimeTick)) {
            segment.setTicks(new Fraction(0, 1));
            let nextSegment = segment.next();
            while (nextSegment) {
                const tickDiff = nextSegment.rtick().minus(segment.rtick());
                if (!tickDiff.isZero()) {
                    segment.setTicks(tickDiff);
                    break;
                }
                nextSegment = nextSegment.next();
            }
            if (segment.ticks().isZero()) {
                segment.setTicks(this.ticks().minus(segment.rtick()));
            }
        }
    }
    anacrusisOffset() {
        return this.isAnacrusis() ? this.timesig().minus(this.ticks()) : new Fraction(0, 1);
    }
    maxTicks() {
        let s = this.first();
        let maxticks = new Fraction(0, 1);
        if (this.isMMRest()) {
            return this.timesig();
        }
        while (s) {
            if (s.enabled() && s.isChordRestType()) {
                maxticks = Fraction.max2(maxticks, s.ticks());
            }
            s = s.next();
        }
        return maxticks;
    }
    showMeasureNumberInAutoMode() {
        const style = this.style();
        if (!style.styleB(Sid.showMeasureNumber)) {
            return false;
        }
        if (this.irregular()) {
            return false;
        }
        const interval = style.styleI(Sid.measureNumberInterval);
        const prevMeasure = this.prevMeasure();
        if (this.isFirstInSection() || (prevMeasure && prevMeasure.irregular() && prevMeasure.isFirstInSection() && interval !== 1)) {
            return style.styleB(Sid.showMeasureNumberOne);
        }
        if (style.styleB(Sid.measureNumberSystem)) {
            return this.isFirstInSystem()
                || (!!prevMeasure && prevMeasure.irregular() && prevMeasure.isFirstInSystem());
        }
        else {
            if (interval === 1) {
                return true;
            }
            return ((this.no() + 1) % interval) === (style.styleB(Sid.showMeasureNumberOne) ? 1 : 0);
        }
    }
    showMeasureNumberOnStaff(staffIdx) {
        if (staffIdx >= this.score().nstaves()) {
            return false;
        }
        return this.showMeasureNumber() && this.score().staff(staffIdx).shouldShowMeasureNumbers()
            && !this.score().allStavesInvisible();
    }
    showMeasureNumber() {
        switch (this.m_measureNumberMode) {
            case MeasureNumberMode.AUTO:
                return this.showMeasureNumberInAutoMode();
            case MeasureNumberMode.SHOW:
                return true;
            case MeasureNumberMode.HIDE:
                break;
        }
        return false;
    }
    findChord(t, track) {
        t = t.minus(this.tick());
        for (let seg = this.last(); seg; seg = seg.prev()) {
            if (seg.rtick().lt(t)) {
                return null;
            }
            if (seg.rtick().eq(t)) {
                const el = seg.element(track);
                if (el && el.isChord()) {
                    return el;
                }
            }
        }
        return null;
    }
    findChordRest(t, track) {
        t = t.minus(this.tick());
        for (const seg of this.m_segments) {
            if (seg.rtick().gt(t)) {
                return null;
            }
            if (seg.rtick().eq(t)) {
                const el = seg.element(track);
                if (el && el.isChordRest()) {
                    return el;
                }
            }
        }
        return null;
    }
    tick2segment(t0, st = SegmentType.ChordRest) {
        const t = t0.minus(this.tick());
        for (const s of this.m_segments) {
            if (s.rtick().eq(t)) {
                if (s.segmentType() & st) {
                    return s;
                }
            }
            if (s.rtick().gt(t)) {
                break;
            }
        }
        return null;
    }
    searchSegment(x, st, strack, etrack, preferredSegment = null, spacingFactor = 0.5) {
        const lastTrack = etrack - 1;
        for (let segment = this.first(st); segment; segment = segment.next(st)) {
            if (!segment.hasElementsInRange(strack, lastTrack)) {
                continue;
            }
            if (segment.isTimeTickType() && segment.rtick().eq(this.ticks())) {
                continue;
            }
            let ns = segment.next(st);
            for (; ns; ns = ns.next(st)) {
                if (ns.hasElementsInRange(strack, lastTrack)) {
                    break;
                }
            }
            if (!ns) {
                return segment;
            }
            if (preferredSegment === segment) {
                if (x < (segment.x() + (ns.x() - segment.x()))) {
                    return segment;
                }
            }
            else if (preferredSegment === ns) {
                if (x <= segment.x()) {
                    return segment;
                }
            }
            else {
                if (x < (segment.x() + (ns.x() - segment.x()) * spacingFactor)) {
                    return segment;
                }
            }
        }
        return null;
    }
    findSegmentR(st, t) {
        let s;
        if (t.gt(this.ticks().times(new Fraction(1, 2)))) {
            for (s = this.last(); s && s.rtick().gt(t); s = s.prev()) {
                // nothing
            }
            while (s && s.prev() && s.prev().rtick().eq(t)) {
                s = s.prev();
            }
        }
        else {
            for (s = this.first(); s && s.rtick().lt(t); s = s.next()) {
                // nothing
            }
        }
        for (; s && s.rtick().eq(t); s = s.next()) {
            if (s.segmentType() & st) {
                return s;
            }
        }
        return null;
    }
    findFirstR(st, t) {
        for (let s = this.first(); s && s.rtick().le(t); s = s.next()) {
            if (s.segmentType() & st) {
                return s;
            }
        }
        return null;
    }
    getSegmentR(st, t) {
        let s = this.findSegmentR(st, t);
        if (!s) {
            s = new Segment(this, st, t);
            this.add(s);
        }
        return s;
    }
    undoGetSegmentR(st, t) {
        let s = this.findSegmentR(st, t);
        if (!s) {
            s = new Segment(this, st, t);
            this.score().undoAddElement(s);
        }
        return s;
    }
    findSegment(st, f) { return this.findSegmentR(st, f.minus(this.tick())); }
    getSegment(st, f) { return this.getSegmentR(st, f.minus(this.tick())); }
    undoGetSegment(st, f) { return this.undoGetSegmentR(st, f.minus(this.tick())); }
    undoGetChordRestOrTimeTickSegment(f) {
        let seg = this.findSegment(SegmentType.ChordRest, f);
        if (!seg) {
            seg = this.findSegment(SegmentType.TimeTick, f);
        }
        if (!seg) {
            if (f.minus(this.tick()).eq(this.ticks())) { // end of measure
                seg = this.undoGetSegment(SegmentType.TimeTick, f);
            }
            else {
                seg = this.undoGetSegment(SegmentType.ChordRest, f);
            }
        }
        return seg;
    }
    getChordRestOrTimeTickSegment(f) {
        let seg = this.findSegment(SegmentType.ChordRest, f);
        if (!seg) {
            seg = this.findSegment(SegmentType.TimeTick, f);
        }
        if (!seg) {
            if (f.minus(this.tick()).eq(this.ticks())) { // end of measure
                seg = this.getSegment(SegmentType.TimeTick, f);
            }
            else {
                seg = this.getSegment(SegmentType.ChordRest, f);
            }
        }
        return seg;
    }
    add(e) {
        if (e.explicitParent() !== this) {
            e.setParent(this);
        }
        switch (e.type()) {
            case ElementType.SEGMENT: {
                const seg = e;
                const t = seg.rtick();
                let s;
                for (s = this.first(); s && s.rtick().lt(t); s = s.next()) {
                    // nothing
                }
                while (s && s.rtick().eq(t)) {
                    if (!seg.isChordRestType() && (seg.segmentType() === s.segmentType())) {
                        if (seg.isSegType(SegmentType.BarLineType)) {
                            this.m_segments.remove(s);
                            s = s.next();
                            continue;
                        }
                    }
                    if (seg.goesBefore(s)) {
                        break;
                    }
                    s = s.next();
                }
                seg.setParent(this);
                this.m_segments.insert(seg, s);
                if (seg.header()) {
                    seg.measure().setHeader(true);
                }
                if (seg.trailer()) {
                    seg.measure().setTrailer(true);
                }
                break;
            }
            case ElementType.MEASURE_NUMBER:
                if (e.staffIdx() < this.m_mstaves.length) {
                    if (e.isStyled(Pid.OFFSET)) {
                        e.setOffset(e.propertyDefault(Pid.OFFSET));
                    }
                    this.m_mstaves[e.staffIdx()].setMeasureNumber(e);
                }
                break;
            case ElementType.MMREST_RANGE:
                if (e.staffIdx() < this.m_mstaves.length) {
                    if (e.isStyled(Pid.OFFSET)) {
                        e.setOffset(e.propertyDefault(Pid.OFFSET));
                    }
                    this.m_mstaves[e.staffIdx()].setMMRangeText(e);
                }
                break;
            case ElementType.SPACER: {
                const sp = e;
                switch (sp.spacerType()) {
                    case SpacerType.UP:
                        this.m_mstaves[e.staffIdx()].setVspacerUp(sp);
                        break;
                    case SpacerType.DOWN:
                    case SpacerType.FIXED:
                        this.m_mstaves[e.staffIdx()].setVspacerDown(sp);
                        break;
                }
                break;
            }
            case ElementType.JUMP:
            case ElementType.MARKER:
                if (e.isJump() || (e.isMarker() && e.isRightMarker())) {
                    this.setRepeatJump(true);
                }
                this.el().push(e);
                break;
            case ElementType.HBOX:
                if (e.staff()) {
                    e.mutldata().setMag(e.staff().staffMag(this.tick()));
                }
                this.el().push(e);
                break;
            case ElementType.MEASURE:
                this.m_mmRest = e;
                break;
            case ElementType.STAFFTYPE_CHANGE: {
                const staffTypeChange = e;
                let templateStaffType = staffTypeChange.staffType();
                const staff = staffTypeChange.staff();
                // This will need to point to the stafftype element within the stafftypelist for the staff
                let newStaffType;
                if (templateStaffType) {
                    // executed on read, undo/redo, clone
                    // setStaffType adds a copy to stafftypelist and returns a pointer to that element within stafftypelist
                    newStaffType = staff.setStaffType(this.tick(), templateStaffType);
                }
                else {
                    // executed on add from palette
                    // staffType returns a pointer to the current stafftype element in the list
                    // setStaffType will make a copy and return a pointer to that element within list
                    templateStaffType = staff.staffType(this.tick());
                    newStaffType = staff.setStaffType(this.tick(), templateStaffType);
                }
                staffTypeChange.setStaffType(newStaffType, false);
                super.add(e);
                return;
            }
            default:
                super.add(e);
                return;
        }
    }
    remove(e) {
        switch (e.type()) {
            case ElementType.SEGMENT: {
                const s = e;
                this.m_segments.remove(s);
                if (s.header()) {
                    s.measure().checkHeader();
                }
                if (s.trailer()) {
                    s.measure().checkTrailer();
                }
                break;
            }
            case ElementType.MEASURE_NUMBER:
                this.m_mstaves[e.staffIdx()].setMeasureNumber(null);
                break;
            case ElementType.MMREST_RANGE:
                this.m_mstaves[e.staffIdx()].setMMRangeText(null);
                break;
            case ElementType.SPACER:
                switch (e.spacerType()) {
                    case SpacerType.DOWN:
                    case SpacerType.FIXED:
                        this.m_mstaves[e.staffIdx()].setVspacerDown(null);
                        break;
                    case SpacerType.UP:
                        this.m_mstaves[e.staffIdx()].setVspacerUp(null);
                        break;
                }
                break;
            case ElementType.JUMP:
            case ElementType.MARKER:
            case ElementType.HBOX: {
                const i = this.el().indexOf(e);
                if (i >= 0) {
                    this.el().splice(i, 1);
                }
                break;
            }
            case ElementType.CLEF:
            case ElementType.CHORD:
            case ElementType.REST:
            case ElementType.MMREST:
            case ElementType.TIMESIG:
                for (let segment = this.first(); segment; segment = segment.next()) {
                    const tracks = this.score().nstaves() * VOICES;
                    for (let track = 0; track < tracks; ++track) {
                        if (segment.element(track) === e) {
                            segment.setElement(track, null);
                            return;
                        }
                    }
                }
                break;
            case ElementType.MEASURE:
                this.m_mmRest = null;
                break;
            default:
                super.remove(e);
                return;
        }
    }
    moveTicks(diff) {
        // This part must be run also for diff = 0
        for (let segment = this.last(); segment; segment = segment.prev()) {
            if (segment.segmentType() & (SegmentType.EndBarLine | SegmentType.TimeSigAnnounce)) {
                segment.setRtick(this.ticks());
            }
        }
        if (diff.numerator() === 0) {
            return;
        }
        const tuplets = new Set();
        this.setTick(this.tick().plus(diff));
        for (let segment = this.last(); segment; segment = segment.prev()) {
            if (segment.isChordRestType()) {
                // Tuplet ticks are stored as absolute ticks, so they must be adjusted.
                for (const e of segment.elist()) {
                    if (e) {
                        const tuplet = e.tuplet();
                        if (tuplet && !tuplets.has(tuplet)) {
                            tuplet.setTick(tuplet.tick().plus(diff));
                            tuplets.add(tuplet);
                        }
                    }
                }
            }
        }
    }
    findAccidental(note) {
        const chord = note.chord();
        const vStaff = chord.score().staff(chord.vStaffIdx());
        const tversatz = new AccidentalState(); // state of already set accidentals for this measure
        tversatz.init(vStaff.keySigEvent(this.tick()));
        const startTrack = vStaff.part().startTrack();
        const mainTrack = chord.vStaffIdx() * VOICES;
        const endTrack = vStaff.part().endTrack();
        for (let segment = this.first(); segment; segment = segment.next()) {
            if (segment.isKeySigType()) {
                const ks = segment.element(mainTrack);
                if (!ks) {
                    continue;
                }
                tversatz.init(vStaff.keySigEvent(segment.tick()));
            }
            else if (segment.segmentType() === SegmentType.ChordRest) {
                for (let track = startTrack; track < endTrack; ++track) {
                    const e = segment.element(track);
                    if (!e || !e.isChord()) {
                        continue;
                    }
                    const crd = e;
                    for (const chord1 of crd.graceNotes()) {
                        if (chord1.vStaffIdx() !== chord.vStaffIdx()) {
                            continue;
                        }
                        for (const note1 of chord1.notes()) {
                            if (note1.tieBack() && !note1.accidental()) {
                                continue;
                            }
                            const tpc = note1.tpc();
                            const line = absStep(tpc, note1.epitch());
                            if (note === note1) {
                                return tversatz.accidentalVal(line);
                            }
                            tversatz.setAccidentalVal(line, tpc2alter(tpc));
                        }
                    }
                    if (crd.vStaffIdx() !== chord.vStaffIdx()) {
                        continue;
                    }
                    for (const note1 of crd.notes()) {
                        if (note1.tieBack() && !note1.accidental()) {
                            continue;
                        }
                        const tpc = note1.tpc();
                        const line = absStep(tpc, note1.epitch());
                        if (note === note1) {
                            return tversatz.accidentalVal(line);
                        }
                        tversatz.setAccidentalVal(line, tpc2alter(tpc));
                    }
                }
            }
        }
        return AccidentalVal.NATURAL;
    }
    /** returns [value, error] */
    findAccidentalAtLine(s, staffIdx, line) {
        const tversatz = new AccidentalState();
        const staff = this.score().staff(staffIdx);
        tversatz.init(staff.keySigEvent(this.tick()));
        const st = SegmentType.ChordRest;
        const startTrack = staff.part().startTrack();
        const endTrack = staff.part().endTrack();
        for (let segment = this.first(st); segment; segment = segment.next(st)) {
            if (segment === s && staff.isPitchedStaff(this.tick())) {
                const clef = staff.clef(s.tick());
                const l = relStep(line, clef);
                return tversatz.accidentalValChecked(l);
            }
            for (let track = startTrack; track < endTrack; ++track) {
                const e = segment.element(track);
                if (!e || !e.isChord()) {
                    continue;
                }
                const chord = e;
                for (const chord1 of chord.graceNotes()) {
                    if (chord1.vStaffIdx() !== staffIdx) {
                        continue;
                    }
                    for (const note of chord1.notes()) {
                        if (note.tieBack() && !note.accidental()) {
                            continue;
                        }
                        const tpc = note.tpc();
                        tversatz.setAccidentalVal(absStep(tpc, note.epitch()), tpc2alter(tpc));
                    }
                }
                if (chord.vStaffIdx() !== staffIdx) {
                    continue;
                }
                for (const note of chord.notes()) {
                    if (note.tieBack() && !note.accidental()) {
                        continue;
                    }
                    const tpc = note.tpc();
                    tversatz.setAccidentalVal(absStep(tpc, note.epitch()), tpc2alter(tpc));
                }
            }
        }
        return [AccidentalVal.NATURAL, false];
    }
    tick2pos(tck) {
        tck = tck.minus(this.tick());
        if (this.isMMRest()) {
            const s = this.first(SegmentType.ChordRest);
            const x1 = s.x();
            const w = this.width() - x1;
            return x1 + (tck.ticks() * w) / (this.ticks().ticks() * this.mmRestCount());
        }
        let s;
        let x1 = 0;
        let x2 = 0;
        let tick1 = new Fraction(0, 1);
        let tick2 = new Fraction(0, 1);
        for (s = this.first(SegmentType.ChordRest); s; s = s.next(SegmentType.ChordRest)) {
            x2 = s.x();
            tick2 = s.rtick();
            if (tck.eq(tick2)) {
                return x2 + this.pos().x();
            }
            if (tck.le(tick2)) {
                break;
            }
            x1 = x2;
            tick1 = tick2;
        }
        if (!s) {
            x2 = this.width();
            tick2 = this.ticks();
        }
        const dx = x2 - x1;
        const dt = tick2.minus(tick1);
        x1 += dt.isZero() ? 0.0 : (dx * (tck.ticks() - tick1.ticks()) / dt.ticks());
        return x1 + this.pos().x();
    }
    exchangeVoice(strack, dtrack, staffIdx) {
        for (let s = this.first(SegmentType.ChordRest); s; s = s.next(SegmentType.ChordRest)) {
            s.swapElements(strack, dtrack);
        }
        const start = this.tick();
        const end = start.plus(this.ticks());
        for (const sp of this.score().spannerMap().findOverlapping(this.tick().ticks(), this.endTick().ticks() - 1)) {
            const spStart = sp.tick();
            const spEnd = spStart.plus(sp.ticks());
            if (sp.isSlur() && (spStart.ge(start) || spEnd.lt(end))) {
                if (sp.track() === strack && spStart.ge(start)) {
                    sp.setTrack(dtrack);
                }
                else if (sp.track() === dtrack && spStart.ge(start)) {
                    sp.setTrack(strack);
                }
                if (sp.track2() === strack && spEnd.lt(end)) {
                    sp.setTrack2(dtrack);
                }
                else if (sp.track2() === dtrack && spEnd.lt(end)) {
                    sp.setTrack2(strack);
                }
            }
        }
        this.checkMultiVoices(staffIdx); // probably true, but check for invisible notes & rests
    }
    isOnlyDeletedRests(track) {
        const st = SegmentType.ChordRest;
        for (let s = this.first(st); s; s = s.next(st)) {
            const e = s.element(track);
            if (s.segmentType() !== st || !e) {
                continue;
            }
            if (e.isRest() ? !e.isGap() : !e.isRest()) {
                return false;
            }
        }
        return true;
    }
    checkMultiVoices(staffIdx) {
        this.m_mstaves[staffIdx].setHasVoices(this.hasVoicesInRange(staffIdx, this.tick(), this.ticks()));
    }
    hasVoicesInRange(staffIdx, stick, len, considerInvisible = false) {
        const st = this.score().staff(staffIdx);
        if (st.isTabStaff(stick)) {
            stick = this.tick();
            len = this.stretchedLen(st);
        }
        const strack = staffIdx * VOICES + 1;
        const etrack = staffIdx * VOICES + VOICES;
        const etick = stick.plus(len);
        for (let s = this.first(SegmentType.ChordRest); s; s = s.next(SegmentType.ChordRest)) {
            if (s.tick().ge(etick)) {
                break;
            }
            for (let track = strack; track < etrack; ++track) {
                const cr = s.element(track);
                if (cr) {
                    if (cr.endTick().le(stick)) {
                        continue;
                    }
                    if (considerInvisible) {
                        return true;
                    }
                    let v = false;
                    if (cr.isChord()) {
                        const c = cr;
                        if ((c.stem() && c.stem().visible())
                            || (c.hook() && c.hook().visible())
                            || (c.beam() && c.beam().visible())) {
                            v = true;
                        }
                        else {
                            v = c.notes().some(n => n.visible());
                        }
                    }
                    else if (cr.isRest()) {
                        v = cr.visible() && !cr.isGap();
                    }
                    if (v) {
                        return true;
                    }
                }
            }
        }
        return false;
    }
    hasVoice(track) {
        if (track >= this.score().ntracks()) {
            return false;
        }
        for (let s = this.first(); s; s = s.next()) {
            if (s.segmentType() !== SegmentType.ChordRest) {
                continue;
            }
            if (s.element(track)) {
                return true;
            }
        }
        return false;
    }
    isEmpty(staffIdx) {
        if (this.isMMRest()) {
            return true;
        }
        let strack;
        let etrack;
        if (staffIdx === nidx) {
            strack = 0;
            etrack = this.score().nstaves() * VOICES;
        }
        else {
            strack = staffIdx * VOICES;
            etrack = strack + VOICES;
        }
        if (this.isMeasureRepeatGroup(staffIdx)) {
            return false;
        }
        for (let s = this.first(SegmentType.ChordRest); s; s = s.next(SegmentType.ChordRest)) {
            for (let track = strack; track < etrack; ++track) {
                let e = s.element(track);
                if (e && !e.isRest()) {
                    return false;
                }
                // Check for cross-staff chords
                const hasStaves = this.score().staff(Math.trunc(track / VOICES)).part().staves().length > 1;
                if (hasStaves) {
                    if (strack >= VOICES) {
                        e = s.element(track - VOICES);
                        if (e && !e.isRest() && e.vStaffIdx() === staffIdx) {
                            return false;
                        }
                    }
                    if (etrack < this.score().nstaves() * VOICES) {
                        e = s.element(track + VOICES);
                        if (e && !e.isRest() && e.vStaffIdx() === staffIdx) {
                            return false;
                        }
                    }
                }
            }
            for (const a of s.annotations()) {
                if (a && staffIdx === nidx) {
                    return false;
                }
                if (!a || a.systemFlag() || !a.visible() || a.isFermata()) {
                    continue;
                }
                const atrack = a.track();
                if (atrack >= strack && atrack < etrack) {
                    return false;
                }
            }
        }
        return true;
    }
    isCutawayClef(staffIdx) {
        if (!this.score().staff(staffIdx) || !this.m_mstaves[staffIdx]) {
            return false;
        }
        const empty = (this.score().staff(staffIdx).cutaway() && this.isEmpty(staffIdx)) || !this.m_mstaves[staffIdx].visible();
        if (!empty) {
            return false;
        }
        const strack = staffIdx * VOICES;
        const etrack = strack + VOICES;
        let s = null;
        for (let ls = this.last(); ls; ls = ls.prev()) {
            if (ls.segmentType() === SegmentType.EndBarLine) {
                s = ls.prev();
                break;
            }
        }
        while (s && (s.isTimeTickType() || s.isBreathType())) {
            s = s.prev();
        }
        if (!s) {
            return false;
        }
        for (let track = strack; track < etrack; ++track) {
            const e = s.element(track);
            if (!e || !e.isClef()) {
                continue;
            }
            const nm = this.nextMeasure();
            if ((nm && (nm.system() === this.system())) || e.showCourtesy()) {
                return true;
            }
        }
        return false;
    }
    isFullMeasureRest() {
        const etrack = this.score().nstaves() * VOICES;
        const s = this.first(SegmentType.ChordRest);
        for (let track = 0; track < etrack; ++track) {
            const e = s.element(track);
            if (e) {
                if (!e.isRest()) {
                    return false;
                }
                if (e.durationType().type() !== DurationType.V_MEASURE) {
                    return false;
                }
            }
        }
        return true;
    }
    visible(staffIdx) {
        if (staffIdx === undefined) {
            return super.visible();
        }
        if (staffIdx < 0 || staffIdx >= this.score().staves().length) {
            return false;
        }
        const sys = this.system();
        if (sys && (sys.staves().length === 0 || !sys.staff(staffIdx).show())) {
            return false;
        }
        if (this.score().staff(staffIdx).cutaway() && this.isEmpty(staffIdx)) {
            return false;
        }
        return this.score().staff(staffIdx).show() && this.m_mstaves[staffIdx].visible();
    }
    stemless(staffIdx) {
        const staff = this.score().staff(staffIdx);
        if (!staff) {
            return false;
        }
        return staff.stemless(this.tick()) || this.m_mstaves[staffIdx].stemless() || staff.staffType(this.tick()).stemless();
    }
    isFinalMeasureOfSection() {
        let mb = this;
        do {
            if (mb.sectionBreak()) {
                return true;
            }
            mb = mb.next();
        } while (mb && !mb.isMeasure()); // loop until reach next actual measure or end of score
        return false;
    }
    sectionBreakElementIncludingFrames(includeNextFrames = true) {
        let mb = this;
        do {
            const sectionBreak = mb.sectionBreakElement();
            if (sectionBreak) {
                return sectionBreak;
            }
            mb = mb.next();
        } while (includeNextFrames && mb && !mb.isMeasure());
        return null;
    }
    isAnacrusis() {
        const pm = this.prev();
        if (this.irregular() || !pm || pm.isBox() || pm.lineBreak() || pm.pageBreak() || pm.sectionBreak()) {
            if (this.timesig().minus(this.ticks()).gt(new Fraction(0, 1))) {
                return true;
            }
        }
        return false;
    }
    isFirstInSystem() {
        const sys = this.system();
        return !!sys && sys.firstMeasure() === this;
    }
    isLastInSystem() {
        const sys = this.system();
        return !!sys && sys.lastMeasure() === this;
    }
    isFirstInSection() {
        for (let m = this.prev(); m; m = m.prev()) {
            if (m.sectionBreak()) {
                return true;
            }
            else if (m.isMeasure()) {
                return false;
            }
        }
        return true;
    }
    breakMultiMeasureRest() { return this.m_breakMultiMeasureRest; }
    setBreakMultiMeasureRest(val) { this.m_breakMultiMeasureRest = val; }
    empty() {
        if (this.irregular()) {
            return false;
        }
        let n = 0;
        const tracks = this.m_mstaves.length * VOICES;
        const st = SegmentType.ChordRest;
        for (let s = this.first(st); s; s = s.next(st)) {
            let restFound = false;
            for (let track = 0; track < tracks; ++track) {
                if ((track % VOICES) === 0 && !this.score().staff(Math.trunc(track / VOICES)).show()) {
                    track += VOICES - 1;
                    continue;
                }
                if (s.element(track)) {
                    if (!s.element(track).isRest()) {
                        return false;
                    }
                    restFound = true;
                }
            }
            if (restFound) {
                ++n;
            }
            if (n > 1) {
                return false;
            }
        }
        return true;
    }
    isOnlyRests(track) {
        const st = SegmentType.ChordRest;
        for (let s = this.first(st); s; s = s.next(st)) {
            if (s.segmentType() !== st || !s.element(track)) {
                continue;
            }
            if (!s.element(track).isRest()) {
                return false;
            }
        }
        return true;
    }
    playbackCount() { return this.m_playbackCount; }
    setPlaybackCount(val) { this.m_playbackCount = val; }
    repeatCount() { return this.m_repeatCount; }
    setRepeatCount(val) { this.m_repeatCount = val; }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.TIMESIG_NOMINAL:
                return this.m_timesig;
            case Pid.TIMESIG_ACTUAL:
                return this.m_len;
            case Pid.MEASURE_NUMBER_MODE:
                return this.measureNumberMode();
            case Pid.BREAK_MMR:
                return this.breakMultiMeasureRest();
            case Pid.REPEAT_COUNT:
                return this.repeatCount();
            case Pid.USER_STRETCH:
                return this.userStretch();
            default:
                return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, value) {
        switch (propertyId) {
            case Pid.TIMESIG_NOMINAL:
                this.m_timesig = value;
                break;
            case Pid.TIMESIG_ACTUAL:
                this.m_len = value;
                break;
            case Pid.MEASURE_NUMBER_MODE:
                this.setMeasureNumberMode(value);
                break;
            case Pid.BREAK_MMR:
                this.setBreakMultiMeasureRest(!!value);
                break;
            case Pid.REPEAT_COUNT:
                this.setRepeatCount(value);
                break;
            case Pid.USER_STRETCH:
                this.setUserStretch(value);
                break;
            default:
                return super.setProperty(propertyId, value);
        }
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.TIMESIG_NOMINAL:
            case Pid.TIMESIG_ACTUAL:
                return undefined;
            case Pid.MEASURE_NUMBER_MODE:
                return MeasureNumberMode.AUTO;
            case Pid.BREAK_MMR:
                return false;
            case Pid.REPEAT_COUNT:
                return 2;
            case Pid.USER_STRETCH:
                return 1.0;
            case Pid.NO_OFFSET:
                return 0;
            case Pid.IRREGULAR:
                return false;
            default:
                return super.propertyDefault(propertyId);
        }
    }
    hasMMRest() { return this.m_mmRest !== null; }
    isMMRest() { return this.m_mmRestCount > 0; }
    mmRest() { return this.m_mmRest; }
    setMMRest(m) { this.m_mmRest = m; }
    mmRestCount() { return this.m_mmRestCount; }
    setMMRestCount(n) { this.m_mmRestCount = n; }
    mmRestFirst() {
        if (this.prev()) {
            return this.prev().next();
        }
        return this.score().firstMeasure();
    }
    mmRestLast() {
        if (this.next()) {
            return this.next().prev();
        }
        return this.score().lastMeasure();
    }
    coveringMMRestOrThis() {
        if (!this.style().styleB(Sid.createMultiMeasureRests)) {
            return this;
        }
        if (this.m_mmRest) {
            return this.m_mmRest;
        }
        if (this.m_mmRestCount !== -1) {
            return this;
        }
        let m = this;
        while (m && !m.m_mmRest) {
            m = m.prevMeasure();
        }
        return m ? m.m_mmRest : this;
    }
    measureRepeatCount(staffIdx) {
        // (nidx is -1 here, SIZE_MAX in C++)
        return staffIdx >= 0 && staffIdx < this.m_mstaves.length ? this.m_mstaves[staffIdx].measureRepeatCount() : 0;
    }
    setMeasureRepeatCount(n, staffIdx) {
        if (staffIdx >= 0 && staffIdx < this.m_mstaves.length) {
            this.m_mstaves[staffIdx].setMeasureRepeatCount(n);
        }
    }
    isMeasureRepeatGroup(staffIdx) { return this.measureRepeatCount(staffIdx) > 0; }
    isMeasureRepeatGroupWithNextM(staffIdx) {
        const next = this.nextMeasure();
        if (!this.isMeasureRepeatGroup(staffIdx) || !next || !next.isMeasureRepeatGroup(staffIdx)) {
            return false;
        }
        return this.measureRepeatCount(staffIdx) === next.measureRepeatCount(staffIdx) - 1;
    }
    isMeasureRepeatGroupWithPrevM(staffIdx) {
        return this.measureRepeatCount(staffIdx) > 1;
    }
    // ---------------------------------------------------------
    //   drop (C++: the drop rectangles of the view are not ported)
    // ---------------------------------------------------------
    acceptDrop(data) {
        const viewer = data.view;
        const e = data.dropElement;
        if (data.track === nidx || !this.system()) {
            return false;
        }
        const staffIdx = track2staff(data.track);
        const sysStaff = this.system().staff(staffIdx);
        if (!sysStaff) {
            return false;
        }
        let staffRect = sysStaff.bbox().translated(this.system().canvasPos());
        staffRect = staffRect.intersected(this.canvasBoundingRect());
        //! NOTE: Should match NotationInteraction::dragMeasureAnchorElement
        switch (e.type()) {
            case ElementType.VBOX:
            case ElementType.TBOX:
            case ElementType.FBOX:
            case ElementType.HBOX:
            case ElementType.MEASURE_NUMBER:
            case ElementType.JUMP:
            case ElementType.MARKER:
            case ElementType.LAYOUT_BREAK:
                if (e.type() === ElementType.VBOX || e.type() === ElementType.TBOX || e.type() === ElementType.FBOX
                    || e.type() === ElementType.HBOX) {
                    const m = this.isMMRest() ? this.mmRestFirst() : this;
                    for (let staffIdxLoop = 0; staffIdxLoop < this.score().nstaves(); ++staffIdxLoop) {
                        if (m.isMeasureRepeatGroupWithPrevM(staffIdxLoop)) {
                            return false;
                        }
                    }
                }
                // Always drop to all staves
                viewer?.setDropRectangle(this.canvasBoundingRect());
                return true;
            case ElementType.VOLTA:
            case ElementType.GRADUAL_TEMPO_CHANGE:
            case ElementType.KEYSIG:
            case ElementType.TIMESIG:
                // Drop to all staves or single staff depending on modifier
                if (viewer) {
                    if (data.modifiers & KeyboardModifier.ControlModifier) {
                        viewer.setDropRectangle(staffRect);
                    }
                    else {
                        viewer.setDropRectangle(this.canvasBoundingRect());
                    }
                }
                return true;
            case ElementType.BRACKET:
            case ElementType.MEASURE_REPEAT:
            case ElementType.MEASURE:
            case ElementType.SPACER:
            case ElementType.IMAGE:
            case ElementType.BAR_LINE:
            case ElementType.SYMBOL:
            case ElementType.CLEF:
            case ElementType.STAFFTYPE_CHANGE:
                // Always drop to single staff
                viewer?.setDropRectangle(staffRect);
                return true;
            // TODO(port): STRING_TUNINGS (canAddStringTunings)
            case ElementType.ACTION_ICON:
                switch (e.actionType()) {
                    case ActionIconType.VFRAME:
                    case ActionIconType.HFRAME:
                    case ActionIconType.TFRAME:
                    case ActionIconType.FFRAME:
                    case ActionIconType.MEASURE: {
                        const m = this.isMMRest() ? this.mmRestFirst() : this;
                        for (let staffIdxLoop = 0; staffIdxLoop < this.score().nstaves(); ++staffIdxLoop) {
                            if (m.isMeasureRepeatGroupWithPrevM(staffIdxLoop)) {
                                return false;
                            }
                        }
                        viewer?.setDropRectangle(this.canvasBoundingRect());
                        return true;
                    }
                    // TODO(port): STAFF_TYPE_CHANGE (canAddStaffTypeChange), SYSTEM_LOCK (EditSystemLocks::makeIntoSystem)
                    default:
                        break;
                }
                break;
            default:
                break;
        }
        return false;
    }
    /** Drop element. Handle a dropped element at position data.pos of given element type and subtype. */
    drop(data) {
        const e = data.dropElement;
        const staffIdx = track2staff(data.track);
        if (staffIdx === nidx) {
            return null;
        }
        const staff = this.score().staff(staffIdx);
        switch (e.type()) {
            case ElementType.MARKER:
            case ElementType.JUMP:
                e.setParent(this);
                e.setTrack(0);
                this.score().undoAddElement(e);
                return e;
            case ElementType.MEASURE_NUMBER:
                this.undoChangeProperty(Pid.MEASURE_NUMBER_MODE, MeasureNumberMode.SHOW);
                break;
            // TODO(port): BRACKET (undoAddBracket with the bracket level), STRING_TUNINGS
            case ElementType.CLEF:
                this.score().undoChangeClef(staff, this, e.clefType());
                break;
            case ElementType.KEYSIG: {
                const k = e.keySigEvent();
                if (data.modifiers & KeyboardModifier.ControlModifier) {
                    // apply only to this stave
                    this.score().undoChangeKeySig(staff, this.tick(), k);
                }
                else {
                    // apply to all staves:
                    for (const s of this.score().staves()) {
                        this.score().undoChangeKeySig(s, this.tick(), k);
                    }
                }
                break;
            }
            case ElementType.TIMESIG:
                this.score().cmdAddTimeSig(this, staffIdx, e, (data.modifiers & KeyboardModifier.ControlModifier) !== 0);
                break;
            case ElementType.LAYOUT_BREAK: {
                let b = e;
                const measure = this.isMMRest() ? this.mmRestLast() : this;
                switch (b.layoutBreakType()) {
                    case LayoutBreakType.PAGE:
                        if (measure.pageBreak()) {
                            b = null;
                        }
                        else {
                            measure.setLineBreak(false);
                        }
                        break;
                    case LayoutBreakType.LINE:
                        if (measure.lineBreak()) {
                            b = null;
                        }
                        else {
                            measure.setPageBreak(false);
                        }
                        break;
                    case LayoutBreakType.SECTION:
                        if (measure.sectionBreak()) {
                            b = null;
                        }
                        else {
                            measure.setLineBreak(false);
                        }
                        break;
                    case LayoutBreakType.NOBREAK:
                        if (measure.noBreak()) {
                            b = null;
                        }
                        else {
                            measure.setLineBreak(false);
                            measure.setPageBreak(false);
                        }
                        break;
                }
                if (b) {
                    b.setTrack(0);
                    b.setParent(measure);
                    this.score().undoAddElement(b);
                }
                measure.cleanupLayoutBreaks(true);
                return b;
            }
            case ElementType.SPACER: {
                const spacer = e;
                spacer.setTrack(trackZeroVoice(data.track));
                spacer.setParent(this);
                // TODO(port): SpacerType::FIXED (the gap to the next staff)
                this.score().undoAddElement(spacer);
                this.triggerLayout();
                return spacer;
            }
            case ElementType.BAR_LINE: {
                const bl = e;
                if (bl.playCount() !== -1) {
                    this.undoChangeProperty(Pid.REPEAT_COUNT, bl.playCount());
                }
                // if dropped bar line refers to span rather than to subtype
                // or if Ctrl key used
                if ((bl.spanFrom() && bl.spanTo()) || data.control()) {
                    // get existing bar line for this staff, and drop the change to it
                    const seg = this.undoGetSegmentR(SegmentType.EndBarLine, this.ticks());
                    const cbl = seg.element(trackZeroVoice(data.track));
                    if (cbl) {
                        return cbl.drop(data);
                    }
                }
                else if (bl.barLineType() === BarLineType.START_REPEAT) {
                    const m2 = this.isMMRest() ? this.mmRestFirst() : this;
                    for (let stIdx = 0; stIdx < this.score().nstaves(); ++stIdx) {
                        if (m2.isMeasureRepeatGroupWithPrevM(stIdx)) {
                            MScore.setError(MsError.CANNOT_SPLIT_MEASURE_REPEAT);
                            return null;
                        }
                    }
                    for (const lscore of this.score().scoreList()) {
                        const lmeasure = lscore.tick2measure(m2.tick());
                        if (lmeasure) {
                            lmeasure.undoChangeProperty(Pid.REPEAT_START, true);
                        }
                    }
                }
                else if (bl.barLineType() === BarLineType.END_REPEAT) {
                    const m2 = this.isMMRest() ? this.mmRestLast() : this;
                    for (let stIdx = 0; stIdx < this.score().nstaves(); ++stIdx) {
                        if (m2.isMeasureRepeatGroupWithNextM(stIdx)) {
                            MScore.setError(MsError.CANNOT_SPLIT_MEASURE_REPEAT);
                            return null;
                        }
                    }
                    for (const lscore of this.score().scoreList()) {
                        const lmeasure = lscore.tick2measure(m2.tick());
                        if (lmeasure) {
                            lmeasure.undoChangeProperty(Pid.REPEAT_END, true);
                        }
                    }
                    this.score().undoUpdatePlayCountText(this);
                }
                else if (bl.barLineType() === BarLineType.END_START_REPEAT) {
                    const m2 = this.isMMRest() ? this.mmRestLast() : this;
                    for (let stIdx = 0; stIdx < this.score().nstaves(); ++stIdx) {
                        if (m2.isMeasureRepeatGroupWithNextM(stIdx)) {
                            MScore.setError(MsError.CANNOT_SPLIT_MEASURE_REPEAT);
                            return null;
                        }
                    }
                    for (const lscore of this.score().scoreList()) {
                        let lmeasure = lscore.tick2measure(m2.tick());
                        if (lmeasure) {
                            lmeasure.undoChangeProperty(Pid.REPEAT_END, true);
                            lmeasure = lmeasure.nextMeasure();
                            if (lmeasure) {
                                lmeasure.undoChangeProperty(Pid.REPEAT_START, true);
                            }
                        }
                    }
                }
                else {
                    const seg = this.undoGetSegmentR(SegmentType.EndBarLine, this.ticks());
                    // if any staff lacks a barline, create one
                    for (let stIdx = 0; stIdx < this.score().nstaves(); ++stIdx) {
                        let staffBarLine = seg.element(stIdx * VOICES);
                        if (!staffBarLine) {
                            staffBarLine = itemFactories.createItem(ElementType.BAR_LINE, seg);
                            staffBarLine.setParent(seg);
                            staffBarLine.setTrack(stIdx * VOICES);
                            this.score().undoAddElement(staffBarLine);
                        }
                    }
                    // drop to barline
                    return seg.element(trackZeroVoice(data.track)).drop(data);
                }
                break;
            }
            case ElementType.STAFFTYPE_CHANGE:
                e.setParent(this);
                e.setTrack(trackZeroVoice(data.track));
                this.score().undoAddElement(e);
                break;
            case ElementType.ACTION_ICON:
                switch (e.actionType()) {
                    case ActionIconType.VFRAME:
                        return this.score().insertBox(ElementType.VBOX, this);
                    case ActionIconType.HFRAME:
                        return this.score().insertBox(ElementType.HBOX, this);
                    case ActionIconType.TFRAME:
                        return this.score().insertBox(ElementType.TBOX, this);
                    case ActionIconType.FFRAME:
                        // C++ Score::InsertMeasureOptions with cloneBoxToAllParts = false
                        return this.score().insertBox(ElementType.FBOX, this, {
                            createEmptyMeasures: false, moveSignaturesClef: true, needDeselectAll: true, cloneBoxToAllParts: false,
                            moveStaffTypeChanges: true, ignoreBarLines: false,
                        });
                    case ActionIconType.MEASURE:
                        this.score().insertMeasure(ElementType.MEASURE, this);
                        break;
                    // TODO(port): STAFF_TYPE_CHANGE, SYSTEM_LOCK
                    default:
                        break;
                }
                break;
            // TODO(port): MEASURE_REPEAT (cmdAddMeasureRepeat), VBOX/TBOX/FBOX/HBOX (InsertMeasures)
            default:
                break;
        }
        return null;
    }
    firstOfMeasureRepeatGroup(staffIdx) {
        if (!this.isMeasureRepeatGroup(staffIdx)) {
            return null;
        }
        let m = this;
        for (let i = 1; i < this.measureRepeatCount(staffIdx); ++i) {
            m = m.prevMeasure();
        }
        return m;
    }
    measureRepeatElement(staffIdx) {
        let m = this.firstOfMeasureRepeatGroup(staffIdx);
        if (!m) {
            return null;
        }
        while (m && m.isMeasureRepeatGroup(staffIdx)) {
            const strack = staff2track(staffIdx);
            const etrack = staff2track(staffIdx + 1);
            for (let track = strack; track < etrack; ++track) {
                // should only be in first track, but just in case
                for (let s = m.first(SegmentType.ChordRest); s; s = s.next(SegmentType.ChordRest)) {
                    // should only be in first segment, but just in case
                    const e = s.element(track);
                    if (e && e.isMeasureRepeat()) {
                        return e;
                    }
                }
            }
            const nm = m.nextMeasure();
            if (nm && nm.measureRepeatCount(staffIdx) === m.measureRepeatCount(staffIdx) + 1) {
                m = nm;
            }
            else {
                break;
            }
        }
        return null;
    }
    measureRepeatNumMeasures(staffIdx) {
        const el = this.measureRepeatElement(staffIdx);
        if (!el) {
            return 0;
        }
        return el.numMeasures();
    }
    isOneMeasureRepeat(staffIdx) { return this.measureRepeatNumMeasures(staffIdx) === 1; }
    prevIsOneMeasureRepeat(staffIdx) {
        const pm = this.prevMeasure();
        if (!pm) {
            return false;
        }
        return pm.isOneMeasureRepeat(staffIdx);
    }
    lastChordRest(track) {
        for (let seg = this.last(); seg; seg = seg.prev()) {
            if (!seg.isChordRestType()) {
                continue;
            }
            const cr = seg.cr(track);
            if (cr) {
                return cr;
            }
        }
        return null;
    }
    firstChordRest(track) {
        for (let seg = this.first(); seg; seg = seg.next()) {
            if (!seg.isChordRestType()) {
                continue;
            }
            const cr = seg.cr(track);
            if (cr) {
                return cr;
            }
        }
        return null;
    }
    endBarLine(staffIdx = 0, first = true) {
        let s = this.last();
        while (s && !s.isEndBarLineType()) {
            s = s.prev();
        }
        if (s) {
            for (const e of s.elist()) {
                if (e && (e.staffIdx() === staffIdx || first)) {
                    return e;
                }
            }
        }
        return null;
    }
    endBarLineType() {
        const bl = this.endBarLine();
        return bl ? bl.barLineType() : BarLineType.NORMAL;
    }
    endBarLineVisible() {
        const bl = this.endBarLine();
        return bl ? bl.visible() : true;
    }
    /** C++ Measure::setEndBarLineType(BarLineType, track_idx_t, bool visible, Color) */
    setEndBarLineType(val, track, visible = true, color = null) {
        const seg = this.undoGetSegment(SegmentType.EndBarLine, this.endTick());
        // get existing bar line for this staff, if any
        let bl = seg.element(track);
        if (!bl) {
            // no suitable bar line: create a new one
            bl = itemFactories.createItem(ElementType.BAR_LINE, seg);
            bl.setParent(seg);
            bl.setTrack(track);
            const part = this.score().staff(Math.trunc(track / VOICES))?.part();
            // by default, barlines for multi-staff parts should span across staves
            if (part && part.nstaves() > 1) {
                bl.setSpanStaff(true);
            }
            this.score().addElement(bl);
        }
        bl.setGenerated(false);
        bl.setBarLineType(val);
        bl.setVisible(visible);
        if (color && color.isValid()) {
            bl.setColor(color);
        }
    }
    startBarLine(staffIdx = 0, firstStaff = true) {
        let s = this.first();
        while (s && !(s.isStartRepeatBarLineType() || s.isBeginBarLineType())) {
            s = s.next();
        }
        if (s) {
            for (const e of s.elist()) {
                if (e && (e.staffIdx() === staffIdx || firstStaff)) {
                    return e;
                }
            }
        }
        return null;
    }
    checkHeader() {
        for (let seg = this.first(); seg; seg = seg.next()) {
            if (seg.enabled() && seg.header()) {
                this.setHeader(seg.header());
                break;
            }
        }
    }
    checkTrailer() {
        for (let seg = this.last(); seg && seg !== this.first(); seg = seg.prev()) {
            if (seg.enabled() && seg.trailer()) {
                this.setTrailer(seg.trailer());
                break;
            }
        }
    }
    checkEndOfMeasureChange() {
        let found = false;
        for (let seg = this.last(); seg && seg !== this.first(); seg = seg.prev()) {
            if (seg.enabled() && seg.endOfMeasureChange()) {
                this.setEndOfMeasureChange(seg.endOfMeasureChange());
                found = true;
                break;
            }
        }
        if (!found) {
            this.setEndOfMeasureChange(false);
        }
    }
    firstNoteRestSegmentX(leading = false) {
        const sys = this.system();
        let margin = this.style().styleMM(Sid.headerToLineStartDistance);
        for (let seg = this.first(); seg; seg = seg.next()) {
            if (seg.isChordRestType()) {
                const noteRestPos = seg.measure().pos().x() + seg.pos().x();
                if (!leading) {
                    return noteRestPos;
                }
                // first CR found; back up to previous segment
                let pseg = seg.prevActive();
                while (pseg && (pseg.allElementsInvisible() || pseg.hasTimeSigAboveStaves())) {
                    pseg = pseg.prevActive();
                }
                if (pseg) {
                    // find maximum width
                    let width = 0.0;
                    const n = this.score().nstaves();
                    for (let i = 0; i < n; ++i) {
                        if (!sys.staff(i).show()) {
                            continue;
                        }
                        const e = pseg.element(i * VOICES);
                        if (e && e.addToSkyline()) {
                            width = Math.max(width, e.pos().x() + e.ldata().bbox().right());
                        }
                    }
                    if (pseg.isStartRepeatBarLineType()) {
                        margin = this.style().styleMM(Sid.lineEndToBarlineDistance);
                    }
                    return Math.min(pseg.measure().pos().x() + pseg.pos().x() + width + margin, noteRestPos);
                }
                else if (!this.isFirstInSystem() && !this.isFirstInSection() && this.prevMeasure()) {
                    const endBl = this.prevMeasure().endBarLine();
                    const endBlSeg = endBl ? endBl.segment() : null;
                    if (!endBlSeg) {
                        return noteRestPos;
                    }
                    let width = 0.0;
                    if (endBl && endBl.addToSkyline()) {
                        width = Math.max(width, endBl.pos().x() + endBl.ldata().bbox().right());
                    }
                    const startBlMargin = this.style().styleMM(Sid.barlineToLineStartDistance);
                    return Math.min(endBlSeg.measure().pos().x() + endBlSeg.pos().x() + width + startBlMargin, noteRestPos);
                }
                else {
                    return noteRestPos;
                }
            }
        }
        return margin;
    }
    endingXForOpenEndedLines() {
        const sys = this.system();
        const margin = this.style().styleMM(Sid.lineEndToBarlineDistance);
        const systemEndX = sys.ldata().bbox().width();
        let lastSeg = this.last();
        while (lastSeg && !lastSeg.isSegType(SegmentType.BarLineType)) {
            lastSeg = lastSeg.prevEnabled();
        }
        if (!lastSeg) {
            return systemEndX - margin;
        }
        return lastSeg.x() + this.x() - margin;
    }
    respaceSegments() {
        let x = 0.0;
        for (const s of this.m_segments) {
            if (s.enabled() && s.visible() && !s.allElementsInvisible()) {
                x = s.x();
                break;
            }
        }
        for (const s of this.m_segments) {
            if (s.isTimeTickType()) {
                continue;
            }
            s.mutldata().setPosX(x);
            if (s.enabled() && s.visible() && !s.allElementsInvisible()) {
                x += s.width();
            }
        }
        this.setWidth(x);
    }
    triggerLayout() {
        if (this.prev() || this.next()) { // avoid triggering layout before getting added to a score
            this.score().setLayoutRange(this.tick(), this.endTick(), 0, this.score().nstaves() - 1, this);
        }
    }
    scanElements(func) {
        const nstaves = this.score().nstaves();
        if (nstaves === 0) {
            return;
        }
        super.scanElements(func);
        for (let staffIdx = 0; staffIdx < nstaves; ++staffIdx) {
            const ms = this.m_mstaves[staffIdx];
            const measureNumber = ms.measureNumber();
            if (measureNumber && measureNumber.systemFlag() && this.showMeasureNumberOnStaff(staffIdx)) {
                func(measureNumber);
            }
            if (!(this.visible(staffIdx) && this.score().staff(staffIdx).show()) && !this.isCutawayClef(staffIdx)) {
                continue;
            }
            if (measureNumber && !measureNumber.systemFlag()) {
                func(measureNumber);
            }
            func(ms.lines());
            const up = ms.vspacerUp();
            if (up) {
                func(up);
            }
            const down = ms.vspacerDown();
            if (down) {
                func(down);
            }
            const mmr = ms.mmRangeText();
            if (mmr) {
                func(mmr);
            }
        }
        for (let s = this.first(); s; s = s.next()) {
            if (!s.enabled()) {
                continue;
            }
            s.scanElements(func);
        }
    }
    // a Measure must not be used as an int-indexed iterator in TS; segments() is iterable
    accessibleInfo() {
        return `${this.translatedTypeUserName()}: ${this.no() + 1}`;
    }
    spatiumChanged(_oldValue, _newValue) {
    }
}
