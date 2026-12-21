/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/guitarbend.h/.cpp
 *
 * TODO(port): editing (changeBendAmount, grips)
 */
import { PainterPath } from '../../framework/draw/types/painterpath.js';
import { PointF, PolygonF } from '../../framework/draw/types/geometry.js';
import { Fraction } from '../types/fraction.js';
import { DirectionV, ElementType, GuitarBendShowHoldLine, GuitarBendType, LineType, TextStyleType, VibratoType, } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { RealIsEqualOrLess } from '../../framework/global/realfn.js';
import { prevChordRest, nextChordRest } from './chord.js';
import { Accidental } from './accidental.js';
import { pitch2tpc, Prefer, tpc2alter } from './pitchspelling.js';
import { Transpose } from '../editing/transpose.js';
import { ElementFlag, LayoutData } from './engravingitem.js';
import { LineSegment, SLine } from './line.js';
import { Pid } from './property.js';
import { SpannerAnchor } from './spanner.js';
import { TextBase } from './textbase.js';
export class GuitarBendLayoutData extends LayoutData {
    up = true;
    isInside = false;
    bendDigit = '';
    diveLevels = new Set();
    aboveStaff = false;
    resetDiveLevels() { this.diveLevels = new Set(); }
}
export class GuitarBend extends SLine {
    static SLACK_BEND_AMOUNT = -33;
    m_direction = DirectionV.AUTO;
    m_bendAmountInQuarterTones = 4;
    m_showHoldLine = GuitarBendShowHoldLine.AUTO;
    m_startTimeFactor = 0.0;
    m_endTimeFactor = 1.0;
    m_bendType = GuitarBendType.BEND;
    m_holdLine = null;
    m_isInvalid = false;
    m_isBorderlineUnplayable = false;
    m_diveTabPos = DirectionV.AUTO;
    m_dipVibratoType = VibratoType.NONE;
    m_isSlack = false;
    m_targetTimeFactor = null;
    static fixNotesFrettingForStandardBend(startNote, endNote) {
        const curStaff = startNote.staff();
        const curPart = startNote.part();
        if (!curStaff || !curPart) {
            return;
        }
        const stringData = curPart.stringData(startNote.tick(), curStaff.idx());
        let startFret = startNote.fret();
        let startString = startNote.string();
        if (startFret === 0) {
            // Bend can't start from empty string
            startString += 1;
            startFret = stringData.fretForStaff(startNote.pitch() + curStaff.pitchOffset(startNote.tick()), startString, curStaff);
            startNote.undoChangeProperty(Pid.STRING, startString);
            startNote.undoChangeProperty(Pid.FRET, startFret);
        }
        if (endNote.string() !== startString) {
            endNote.undoChangeProperty(Pid.STRING, startString);
            const endFret = stringData.fretForStaff(endNote.pitch() + curStaff.pitchOffset(endNote.tick()), startString, curStaff);
            endNote.undoChangeProperty(Pid.FRET, endFret);
        }
    }
    /** C++ GuitarBend::createEndNote() */
    static createEndNote(startNote, bendType = GuitarBendType.BEND) {
        const track = startNote.track();
        const startChord = startNote.chord();
        const startSegment = startChord.segment();
        let endSegment = startSegment.nextCR(track);
        if (!endSegment) {
            return null;
        }
        const item = endSegment.element(track);
        if (!item) {
            return null;
        }
        const score = startNote.score();
        const noteVal = startNote.noteVal();
        let endNote = null;
        if (item.isRest()) {
            const rest = item;
            const duration = Fraction.min(startChord.ticks(), rest.ticks());
            endSegment = score.setNoteRest(endSegment, track, noteVal, duration);
            const endChord = endSegment ? endSegment.element(track) : null;
            endNote = endChord ? endChord.upNote() : null;
        }
        else if (item.isChord()) {
            const chord = item;
            endNote = score.addNote(chord, noteVal);
        }
        if (endNote) {
            endNote.transposeDiatonic(bendType === GuitarBendType.BEND ? 1 : -1, true, false);
        }
        return endNote;
    }
    /** C++ GuitarBend::fixNotesFrettingForGraceBend() */
    static fixNotesFrettingForGraceBend(grace, main) {
        // The start grace-note of bend must be on the same string as the main note
        let mainString = main.string();
        const stringData = main.part().stringData(main.tick(), main.staff().idx());
        const staffPitchOffset = main.staff().pitchOffset(main.tick());
        let graceFret = stringData.fretForStaff(grace.pitch() + staffPitchOffset, mainString, main.staff());
        if (graceFret > 0) {
            // There is valid fretting
            grace.undoChangeProperty(Pid.STRING, mainString);
            grace.undoChangeProperty(Pid.FRET, graceFret);
        }
        else {
            // No valid fretting on this string, so it must be played on the lower string
            mainString += 1;
            main.undoChangeProperty(Pid.STRING, mainString);
            const mainFret = stringData.fretForStaff(main.pitch() + staffPitchOffset, mainString, main.staff());
            main.undoChangeProperty(Pid.FRET, mainFret);
            grace.undoChangeProperty(Pid.STRING, mainString);
            graceFret = stringData.fretForStaff(grace.pitch() + staffPitchOffset, mainString, main.staff());
            grace.undoChangeProperty(Pid.FRET, graceFret);
        }
    }
    /** C++ GuitarBend::setEndNotePitch() */
    setEndNotePitch(pitch, quarterToneOffset) {
        const note = this.endNote();
        if (!note) {
            return;
        }
        const tick = note.tick();
        const staff = note.staff();
        const key = staff.key(tick);
        const interval = staff.transpose(tick).clone();
        interval.flip();
        const targetTpc1 = pitch2tpc(pitch, key, Prefer.NEAREST);
        const targetTpc2 = Transpose.transposeTpc(targetTpc1, interval, true);
        const score = this.score();
        const doChangeEndNotePitch = () => {
            score.undoChangePitch(note, pitch, targetTpc1, targetTpc2);
            let tiedNote = note.tieFor() ? note.tieFor().endNote() : null;
            while (tiedNote) {
                score.undoChangePitch(tiedNote, pitch, targetTpc1, targetTpc2);
                tiedNote = tiedNote.tieFor() ? tiedNote.tieFor().endNote() : null;
            }
        };
        let linkedNoteOnNotationStaff = null;
        for (const linked of note.linkList()) {
            if (!linked.staffType().isTabStaff()) {
                linkedNoteOnNotationStaff = linked;
                break;
            }
        }
        if (linkedNoteOnNotationStaff) {
            // Manage microtonal by setting appropriate microtonal accidentals, which will propagate to TAB staff too
            const accidentalType = Accidental.value2MicrotonalSubtype(tpc2alter(targetTpc1), quarterToneOffset);
            if (Accidental.isMicrotonal(accidentalType)) {
                doChangeEndNotePitch();
                linkedNoteOnNotationStaff.updateLine();
                score.changeNoteAccidental(linkedNoteOnNotationStaff, accidentalType);
            }
            else {
                linkedNoteOnNotationStaff.updateLine();
                score.changeNoteAccidental(linkedNoteOnNotationStaff, accidentalType);
                doChangeEndNotePitch();
            }
        }
        else {
            // Accidental logic doesn't work on TAB, so set cents offset directly
            doChangeEndNotePitch();
            note.undoChangeProperty(Pid.CENT_OFFSET, quarterToneOffset * 50.0);
        }
        this.computeBendAmount();
        this.triggerLayout();
    }
    constructor(parent) {
        super(ElementType.GUITAR_BEND, parent, ElementFlag.MOVABLE);
    }
    onCloned(original) {
        super.onCloned(original);
        this.m_holdLine = null;
    }
    createLayoutData() { return new GuitarBendLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    createLineSegment(parent) {
        const seg = new GuitarBendSegment(this, parent);
        seg.setTrack(this.track());
        seg.setColor(this.lineColor());
        return seg;
    }
    allowTimeAnchor() { return false; }
    direction() { return this.m_direction; }
    setDirection(v) { this.m_direction = v; }
    bendAmountInQuarterTones() { return this.m_bendAmountInQuarterTones; }
    setBendAmountInQuarterTones(v) { this.m_bendAmountInQuarterTones = v; }
    showHoldLine() { return this.m_showHoldLine; }
    setShowHoldLine(v) { this.m_showHoldLine = v; }
    startTimeFactor() { return this.m_startTimeFactor; }
    setStartTimeFactor(v) { this.m_startTimeFactor = v; }
    endTimeFactor() { return this.m_endTimeFactor; }
    setEndTimeFactor(v) { this.m_endTimeFactor = v; }
    startNote() {
        const startEl = this.startElement();
        return startEl && startEl.isNote() ? startEl : null;
    }
    startNoteOfChain() {
        let startOfChain = this.startNote();
        let prevBend = this.findPrecedingBend();
        while (startOfChain && prevBend) {
            startOfChain = prevBend.startNote();
            prevBend = prevBend.findPrecedingBend();
        }
        return startOfChain;
    }
    endNote() {
        const endEl = this.endElement();
        return endEl && endEl.isNote() ? endEl : null;
    }
    isReleaseBend() {
        return this.bendAmountInQuarterTones() < 0;
    }
    isFullRelease() {
        return this.isReleaseBend() && this.totBendAmountIncludingPrecedingBends() === 0;
    }
    angledPreBend() {
        const endN = this.endNote();
        const endChord = endN.chord();
        return this.bendType() === GuitarBendType.PRE_BEND && endN.string() > endChord.upString();
    }
    isDive() {
        switch (this.bendType()) {
            case GuitarBendType.DIVE:
            case GuitarBendType.PRE_DIVE:
            case GuitarBendType.DIP:
            case GuitarBendType.SCOOP:
                return true;
            default:
                return false;
        }
    }
    isFullReleaseDive() {
        return this.isDive() && this.totBendAmountIncludingPrecedingBends() === 0;
    }
    getProperty(id) {
        switch (id) {
            case Pid.DIRECTION:
                return this.direction();
            case Pid.BEND_SHOW_HOLD_LINE:
                return this.showHoldLine();
            case Pid.BEND_START_TIME_FACTOR:
                return this.startTimeFactor();
            case Pid.BEND_TARGET_TIME_FACTOR:
                return this.m_targetTimeFactor !== null ? this.m_targetTimeFactor : undefined;
            case Pid.BEND_END_TIME_FACTOR:
                return this.endTimeFactor();
            case Pid.GUITAR_DIVE_TAB_POS:
                return this.isDive() ? this.m_diveTabPos : DirectionV.AUTO;
            case Pid.GUITAR_BEND_AMOUNT:
                return this.bendAmountInQuarterTones();
            case Pid.VIBRATO_LINE_TYPE:
                return this.dipVibratoType();
            case Pid.GUITAR_DIVE_IS_SLACK:
                return this.isSlack();
            default:
                return super.getProperty(id);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.DIRECTION:
                this.setDirection(v);
                break;
            case Pid.BEND_SHOW_HOLD_LINE:
                this.setShowHoldLine(v);
                break;
            case Pid.BEND_START_TIME_FACTOR:
                this.setStartTimeFactor(v);
                break;
            case Pid.BEND_TARGET_TIME_FACTOR:
                if (v !== undefined && v !== null) {
                    this.setTargetTimeFactor(v);
                }
                else {
                    this.m_targetTimeFactor = null;
                }
                break;
            case Pid.BEND_END_TIME_FACTOR:
                this.setEndTimeFactor(v);
                break;
            case Pid.COLOR:
                this.setColor(v);
                this.setLineColor(v);
                break;
            case Pid.GUITAR_DIVE_TAB_POS:
                if (!this.isDive()) {
                    return false;
                }
                this.setDiveTabPos(v);
                break;
            case Pid.GUITAR_BEND_AMOUNT:
                this.setBendAmountInQuarterTones(v);
                break;
            case Pid.VIBRATO_LINE_TYPE:
                if (this.bendType() !== GuitarBendType.DIP) {
                    return false;
                }
                this.setDipVibratoType(v);
                break;
            case Pid.GUITAR_DIVE_IS_SLACK:
                this.setIsSlack(v);
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.DIRECTION:
                return DirectionV.AUTO;
            case Pid.BEND_SHOW_HOLD_LINE:
                return GuitarBendShowHoldLine.AUTO;
            case Pid.BEND_START_TIME_FACTOR:
                return 0.0;
            case Pid.BEND_TARGET_TIME_FACTOR:
                if (this.m_bendType === GuitarBendType.DIP) {
                    return 0.25;
                }
                return undefined;
            case Pid.BEND_END_TIME_FACTOR:
                if (this.m_bendType === GuitarBendType.GRACE_NOTE_BEND) {
                    return 0.25;
                }
                if (this.m_bendType === GuitarBendType.SCOOP) {
                    return 0.25;
                }
                if (this.m_bendType === GuitarBendType.DIP) {
                    return 0.5;
                }
                return 1.0;
            case Pid.GUITAR_DIVE_TAB_POS:
                return DirectionV.AUTO;
            case Pid.GUITAR_BEND_AMOUNT:
                return this.m_bendType === GuitarBendType.DIP ? -2 : 0;
            case Pid.VIBRATO_LINE_TYPE:
                return VibratoType.NONE;
            case Pid.GUITAR_DIVE_IS_SLACK:
                return false;
            default:
                return super.propertyDefault(id);
        }
    }
    computeBendAmount() {
        if (this.isSlack()) {
            let prevAmount = 0;
            const prevBend = this.findPrecedingBend();
            if (prevBend) {
                prevAmount = prevBend.totBendAmountIncludingPrecedingBends();
            }
            this.setBendAmountInQuarterTones(GuitarBend.SLACK_BEND_AMOUNT - prevAmount);
            this.computeBendText();
            return;
        }
        if (this.bendType() === GuitarBendType.DIP) {
            this.computeBendText();
            return;
        }
        if (this.bendType() === GuitarBendType.SCOOP) {
            this.setBendAmountInQuarterTones(-2);
            this.computeBendText();
            return;
        }
        if (this.bendType() === GuitarBendType.SLIGHT_BEND) {
            this.setBendAmountInQuarterTones(1);
            this.computeBendText();
            return;
        }
        if (this.isDive() && this.overlappingBendOrDive()) {
            this.computeBendText();
            return;
        }
        const prevBend = this.findPrecedingBend();
        const prevSlack = prevBend && prevBend.isSlack() ? prevBend : null;
        const startN = prevSlack ? prevSlack.startNote() : this.startNote();
        const endN = this.endNote();
        const startPitch = startN.pitch();
        const endPitch = endN.pitch();
        let pitchDiffInQuarterTones = 2 * (endPitch - startPitch);
        const startOffInQuarterTones = Math.round(startN.centOffset() / 50);
        const endOffInQuarterTones = Math.round(endN.centOffset() / 50);
        pitchDiffInQuarterTones += endOffInQuarterTones - startOffInQuarterTones;
        if (prevSlack) {
            pitchDiffInQuarterTones -= GuitarBend.SLACK_BEND_AMOUNT;
        }
        const overlappingDive = this.overlappingBendOrDive();
        if (overlappingDive) {
            pitchDiffInQuarterTones -= overlappingDive.bendAmountInQuarterTones();
        }
        this.setBendAmountInQuarterTones(pitchDiffInQuarterTones);
        this.computeBendText();
        this.computeIsInvalidOrNeedsWarning();
    }
    totBendAmountIncludingPrecedingBends() {
        let bendAmount = this.bendAmountInQuarterTones();
        if (this.bendType() === GuitarBendType.PRE_DIVE || this.bendType() === GuitarBendType.PRE_BEND
            || this.bendType() === GuitarBendType.DIP || this.bendType() === GuitarBendType.SCOOP) {
            return bendAmount;
        }
        let prevBend = this.findPrecedingBend();
        while (prevBend) {
            bendAmount += prevBend.bendAmountInQuarterTones();
            if (prevBend.bendType() === GuitarBendType.PRE_DIVE || prevBend.bendType() === GuitarBendType.PRE_BEND) {
                return bendAmount;
            }
            prevBend = prevBend.findPrecedingBend();
        }
        return bendAmount;
    }
    computeBendText() {
        if (this.isSlack()) {
            this.mutldata().bendDigit = 'slack';
            return;
        }
        if (this.bendType() === GuitarBendType.PRE_DIVE || this.bendType() === GuitarBendType.PRE_BEND) {
            const prevBend = this.findPrecedingBend();
            if (prevBend && prevBend.holdLine()) {
                this.mutldata().bendDigit = '';
                return;
            }
        }
        const quarters = this.totBendAmountIncludingPrecedingBends();
        // C++ integer division and modulo truncate towards zero
        const fulls = Math.trunc(quarters / 4);
        const quarts = quarters % 4;
        if (fulls === 0 && quarters === 0) {
            this.mutldata().bendDigit = '';
            return;
        }
        let string = bendAmountToString(fulls, quarts, this.style().styleB(Sid.useFractionCharacters));
        if (this.isDive()) {
            if (quarters > 0) {
                string = '+' + string;
            }
            else if (quarters < 0 && fulls === 0) {
                string = '-' + string;
            }
        }
        if (string === '1' && this.style().styleB(Sid.guitarBendUseFull)) {
            string = 'full';
        }
        this.mutldata().bendDigit = string;
    }
    computeIsInvalidOrNeedsWarning() {
        const totBendAmount = this.totBendAmountIncludingPrecedingBends();
        const UNPLAYABLE_THRESHOLD = 14;
        const WARNING_THRESHOLD = 8;
        const DIVE_MAX = 16;
        const DIVE_MIN = -32;
        if (this.isDive()) {
            this.m_isInvalid = this.bendAmountInQuarterTones() === 0 || totBendAmount < DIVE_MIN || totBendAmount > DIVE_MAX;
            this.m_isBorderlineUnplayable = false;
        }
        else {
            this.m_isInvalid = totBendAmount < 0 || totBendAmount > UNPLAYABLE_THRESHOLD || this.bendAmountInQuarterTones() === 0;
            this.m_isBorderlineUnplayable = totBendAmount > WARNING_THRESHOLD && totBendAmount <= UNPLAYABLE_THRESHOLD;
        }
    }
    isInvalid() { return this.m_isInvalid; }
    isBorderlineUnplayable() { return this.m_isBorderlineUnplayable; }
    overlappingBendOrDive() {
        const overlappingBendOrDive = this.isDive() ? this.startNote().bendFor() : this.startNote().diveFor();
        if (overlappingBendOrDive && overlappingBendOrDive !== this
            && overlappingBendOrDive.endNote() === this.endNote()) {
            return overlappingBendOrDive;
        }
        return null;
    }
    findPrecedingBend() {
        let startN = this.startNote();
        while (startN.tieBack() && startN.tieBack().startNote()) {
            startN = startN.tieBack().startNote();
        }
        const isValidType = (t) => {
            switch (t) {
                case GuitarBendType.SLIGHT_BEND:
                case GuitarBendType.DIP:
                case GuitarBendType.SCOOP:
                    return false;
                default:
                    return true;
            }
        };
        // If this is a bend[dive], backtrack on the chain of previous dives[bends] as if they were ties
        let bendOrDiveBack = this.isDive() ? startN.bendBack() : startN.diveBack();
        while (bendOrDiveBack && bendOrDiveBack.isDive() !== this.isDive() && isValidType(bendOrDiveBack.bendType())
            && !bendOrDiveBack.overlappingBendOrDive()) {
            startN = bendOrDiveBack.startNote();
            bendOrDiveBack = this.isDive() ? startN.bendBack() : startN.diveBack();
        }
        const precedingBend = this.isDive() ? startN.diveBack() : startN.bendBack();
        if (precedingBend && precedingBend.isDive() === this.isDive() && isValidType(precedingBend.bendType())) {
            return precedingBend;
        }
        if (this.bendType() === GuitarBendType.PRE_DIVE || this.bendType() === GuitarBendType.PRE_BEND) {
            let prevCR = prevChordRest(startN.chord());
            if (prevCR && prevCR.isRest() && this.isDive()) {
                const whammyBar = this.findOverlappingWhammyBar(prevCR.tick(), this.tick2());
                if (whammyBar) {
                    while (prevCR && prevCR.isRest() && prevCR.tick().gt(whammyBar.tick())) {
                        prevCR = prevChordRest(prevCR);
                    }
                }
            }
            if (!prevCR || !prevCR.isChord()) {
                return null;
            }
            const prevChord = prevCR;
            for (let note of prevChord.notes()) {
                while (note.tieBack() && note.tieBack().startNote()) {
                    note = note.tieBack().startNote();
                }
                const prevBend = note.bendBack();
                let isValid = false;
                if (prevBend && prevBend.isDive() === this.isDive()
                    && isValidType(prevBend.bendType())
                    && prevBend.totBendAmountIncludingPrecedingBends() === this.bendAmountInQuarterTones()) {
                    isValid = true;
                }
                if (isValid) {
                    if (this.bendType() === GuitarBendType.PRE_BEND) {
                        const sn = prevBend.startNote();
                        isValid &&= sn.fret() === this.startNote().fret() && sn.string() === this.startNote().string();
                    }
                    if (isValid) {
                        return prevBend;
                    }
                }
            }
        }
        return null;
    }
    findFollowingPreBendOrDive() {
        let endN = this.endNote();
        while (endN.tieFor() && endN.tieFor().endNote()) {
            endN = endN.tieFor().endNote();
        }
        let nextCR = nextChordRest(endN.chord());
        if (this.isDive() && nextCR && nextCR.isRest()) {
            const whammyBar = this.findOverlappingWhammyBar(this.tick(), nextCR.endTick());
            if (whammyBar) {
                while (nextCR && nextCR.isRest() && nextCR.tick().lt(whammyBar.tick2())) {
                    nextCR = nextChordRest(nextCR);
                }
            }
        }
        if (!nextCR || !nextCR.isChord()) {
            return null;
        }
        const nextChord = nextCR;
        for (let note of nextChord.notes()) {
            while (note.tieFor() && note.tieFor().endNote()) {
                note = note.tieFor().endNote();
            }
            const bend = note.bendFor();
            let isValid = false;
            if (bend && bend.isDive() === this.isDive()
                && (bend.bendType() === GuitarBendType.PRE_DIVE || bend.bendType() === GuitarBendType.PRE_BEND)
                && bend.bendAmountInQuarterTones() === this.totBendAmountIncludingPrecedingBends()) {
                isValid = true;
            }
            if (isValid) {
                if (bend.bendType() === GuitarBendType.PRE_BEND) {
                    const startN = bend.startNote();
                    isValid &&= startN.fret() === this.startNote().fret() && startN.string() === this.startNote().string();
                }
                if (isValid) {
                    return bend;
                }
            }
        }
        return null;
    }
    /** TODO(port): WhammyBar is not ported yet, so none is ever found */
    findOverlappingWhammyBar(startTick, endTick) {
        const spanners = this.score().spannerMap().findOverlapping(startTick.ticks(), endTick.ticks());
        for (const spanner of spanners) {
            if (spanner.isWhammyBar() && spanner.tick().lt(startTick) && spanner.tick2().ge(endTick)) {
                const spannerStaff = spanner.staff();
                const thisStaff = this.staff();
                if (spannerStaff === thisStaff || (!!spannerStaff && spannerStaff.isLinked(thisStaff))) {
                    return spanner;
                }
            }
        }
        return null;
    }
    updateHoldLine() {
        let startOfHold = null;
        let endOfHold = null;
        const isDipWithVibrato = this.bendType() === GuitarBendType.DIP && this.dipVibratoType() !== VibratoType.NONE;
        let canHaveHoldLine = isDipWithVibrato || (this.staffType().isTabStaff() && !this.isFullRelease()
            && this.bendType() !== GuitarBendType.SCOOP
            && this.bendType() !== GuitarBendType.DIP);
        if (this.isDive()) {
            canHaveHoldLine &&= !!this.startNote() && this.startNote() === this.startNote().chord().upNote();
        }
        let needsHoldLine = false;
        if (canHaveHoldLine) {
            startOfHold = this.endNote();
            endOfHold = startOfHold;
            const followingPreDive = this.findFollowingPreBendOrDive();
            endOfHold = followingPreDive ? followingPreDive.startNote() : startOfHold;
            if (endOfHold === startOfHold) {
                while (endOfHold.tieFor() && endOfHold.tieFor().endNote()) {
                    endOfHold = endOfHold.tieFor().endNote();
                }
            }
            if (this.isDive()) {
                let bendF = endOfHold.bendFor();
                while (bendF && !bendF.isDive() && !bendF.overlappingBendOrDive() && bendF.endNote() !== endOfHold) {
                    endOfHold = bendF.endNote();
                    bendF = endOfHold.bendFor();
                }
            }
            else {
                let diveF = endOfHold.diveFor();
                while (diveF && !diveF.overlappingBendOrDive() && diveF.endNote() !== endOfHold) {
                    endOfHold = diveF.endNote();
                    diveF = endOfHold.diveFor();
                }
            }
            if (this.showHoldLine() === GuitarBendShowHoldLine.AUTO) {
                needsHoldLine = endOfHold !== startOfHold;
            }
            else {
                needsHoldLine = this.showHoldLine() === GuitarBendShowHoldLine.SHOW;
            }
            needsHoldLine ||= isDipWithVibrato;
        }
        if (!needsHoldLine) {
            if (this.m_holdLine) {
                if (!this.m_holdLine.segmentsEmpty()) {
                    this.m_holdLine.eraseSpannerSegments();
                }
                this.m_holdLine = null;
            }
            return;
        }
        if (endOfHold === startOfHold) {
            const guessedEndChord = startOfHold.chord().next();
            if (guessedEndChord) {
                for (const note of guessedEndChord.notes()) {
                    if (note.isPreBendOrDiveStart()) {
                        endOfHold = note;
                        break;
                    }
                }
            }
        }
        if (!this.m_holdLine) {
            this.m_holdLine = new GuitarBendHold(this);
        }
        this.m_holdLine.setAnchor(SpannerAnchor.NOTE);
        this.m_holdLine.setStartElement(startOfHold);
        this.m_holdLine.setEndElement(endOfHold);
        this.m_holdLine.setTick(startOfHold.tick());
        this.m_holdLine.setTick2(endOfHold.tick());
        this.m_holdLine.setTrack(this.track());
        this.m_holdLine.setTrack2(this.track());
        this.m_holdLine.setGenerated(true);
        this.m_holdLine.setParent(this);
    }
    setHoldLine(hold) { this.m_holdLine = hold; }
    holdLine() { return this.m_holdLine; }
    /** C++ double lineWidth() (hides SLine::lineWidth()) */
    bendLineWidth() {
        const st = this.staffType();
        if (this.isDive()) {
            return (st && st.isTabStaff())
                ? this.style().styleMM(Sid.guitarDiveLineWidthTab)
                : this.style().styleMM(Sid.guitarDiveLineWidth);
        }
        return (st && st.isTabStaff())
            ? this.style().styleMM(Sid.guitarBendLineWidthTab)
            : this.style().styleMM(Sid.guitarBendLineWidth);
    }
    // C++ curColor() colors invalid bends when MScore::warnGuitarBends is set, which is off by default
    diveTabPos() { return this.m_diveTabPos; }
    setDiveTabPos(v) { this.m_diveTabPos = v; }
    bendType() { return this.m_bendType; }
    setBendType(t) {
        this.m_bendType = t;
        this.resetProperty(Pid.GUITAR_BEND_AMOUNT);
        this.resetProperty(Pid.BEND_START_TIME_FACTOR);
        this.resetProperty(Pid.BEND_END_TIME_FACTOR);
        this.resetProperty(Pid.BEND_TARGET_TIME_FACTOR);
    }
    dipVibratoType() { return this.m_dipVibratoType; }
    setDipVibratoType(v) { this.m_dipVibratoType = v; }
    isSlack() { return this.m_isSlack; }
    setIsSlack(v) { this.m_isSlack = v; }
    targetTimeFactor() { return this.m_targetTimeFactor; }
    setTargetTimeFactor(v) {
        if (!RealIsEqualOrLess(v, this.endTimeFactor())) {
            return;
        }
        this.m_targetTimeFactor = v;
    }
}
export class GuitarBendSegmentLayoutData extends LayoutData {
    vertexPoint = new PointF(); // Coordinates relative to pos()
    path = new PainterPath();
    arrow = new PolygonF();
}
export class GuitarBendSegment extends LineSegment {
    m_vertexPointOff = new PointF();
    m_text;
    constructor(sp, parent) {
        super(ElementType.GUITAR_BEND_SEGMENT, sp, parent, ElementFlag.MOVABLE);
        this.m_text = new GuitarBendText(this);
        this.m_text.setParent(this);
        this.setFlag(ElementFlag.ON_STAFF, true);
    }
    onCloned(original) {
        super.onCloned(original);
        this.m_text = new GuitarBendText(this);
        this.m_text.setParent(this);
    }
    createLayoutData() { return new GuitarBendSegmentLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    guitarBend() { return this.spanner(); }
    getProperty(id) {
        switch (id) {
            case Pid.BEND_VERTEX_OFF:
                return this.vertexPointOff();
            default:
                return super.getProperty(id);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.BEND_VERTEX_OFF:
                this.setVertexPointOff(v);
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.BEND_VERTEX_OFF:
                return new PointF();
            default:
                return super.propertyDefault(id);
        }
    }
    propertyDelegate(id) {
        switch (id) {
            case Pid.DIRECTION:
            case Pid.BEND_SHOW_HOLD_LINE:
            case Pid.POSITION_LINKED_TO_MASTER:
            case Pid.APPEARANCE_LINKED_TO_MASTER:
            case Pid.GUITAR_DIVE_TAB_POS:
            case Pid.VIBRATO_LINE_TYPE:
                return this.guitarBend();
            default:
                return super.propertyDelegate(id);
        }
    }
    vertexPointOff() { return this.m_vertexPointOff; }
    setVertexPointOff(p) { this.m_vertexPointOff = p.clone(); }
    /** C++ double lineWidth() (hides LineSegment::lineWidth()) */
    bendLineWidth() {
        return this.guitarBend().bendLineWidth();
    }
    scanElements(func) {
        func(this.m_text);
        super.scanElements(func);
    }
    bendText() { return this.m_text; }
    setBendText(t) { this.m_text = t; }
    isUserModified() {
        const modified = !this.vertexPointOff().isNull() || (this.m_text && this.m_text.isUserModified());
        return modified || super.isUserModified();
    }
    gripAnchorLines(_grip) { return []; }
}
export class GuitarBendHold extends SLine {
    constructor(parent) {
        super(ElementType.GUITAR_BEND_HOLD, parent, ElementFlag.MOVABLE);
        this.resetProperty(Pid.LINE_STYLE);
    }
    createLineSegment(parent) {
        const seg = new GuitarBendHoldSegment(this, parent);
        seg.setTrack(this.track());
        seg.setColor(this.lineColor());
        return seg;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.LINE_STYLE:
                return LineType.DASHED;
            default:
                return super.propertyDefault(id);
        }
    }
    allowTimeAnchor() { return false; }
    startNote() {
        return this.startElement();
    }
    endNote() {
        return this.endElement();
    }
    guitarBend() { return this.explicitParent(); }
    /** C++ double lineWidth() (hides SLine::lineWidth()) */
    bendLineWidth() {
        const p = this.explicitParent();
        return this.style().styleMM(p && p.isDive() ? Sid.guitarDiveLineWidthTab : Sid.guitarBendLineWidthTab);
    }
}
export class GuitarBendHoldSegmentLayoutData extends LayoutData {
    symIds = [];
}
export class GuitarBendHoldSegment extends LineSegment {
    m_dashLength = 3.0;
    m_startBendSeg = null;
    m_endBendSeg = null;
    constructor(sp, parent) {
        super(ElementType.GUITAR_BEND_HOLD_SEGMENT, sp, parent, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
        this.setFlag(ElementFlag.ON_STAFF, true);
    }
    createLayoutData() { return new GuitarBendHoldSegmentLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    guitarBendHold() { return this.spanner(); }
    startBendSeg() { return this.m_startBendSeg; }
    endBendSeg() { return this.m_endBendSeg; }
    setStartBendSeg(s) { this.m_startBendSeg = s; }
    setEndBendSeg(s) { this.m_endBendSeg = s; }
    dashLength() { return this.m_dashLength; }
    /** C++ double lineWidth() (hides LineSegment::lineWidth()) */
    bendLineWidth() { return this.guitarBendHold().bendLineWidth(); }
    gripAnchorLines(_grip) { return []; }
}
const guitarBendStyle = [];
export class GuitarBendText extends TextBase {
    constructor(parent) {
        super(ElementType.GUITAR_BEND_TEXT, parent, TextStyleType.BEND);
        this.initElementStyle(guitarBendStyle);
    }
    isEditable() { return false; }
    positionRelativeToNoteheadRest() { return false; }
}
/** C++ dom/utils.cpp */
export function bendAmountToString(fulls, quarts, useFractions) {
    let string = fulls !== 0 ? String(fulls) : '';
    if (useFractions) {
        switch (Math.abs(quarts)) {
            case 1:
                string += '¼';
                break;
            case 2:
                string += '½';
                break;
            case 3:
                string += '¾';
                break;
            default:
                break;
        }
    }
    else {
        if (string.length && quarts !== 0) {
            string += ' ';
        }
        switch (Math.abs(quarts)) {
            case 1:
                string += '1/4';
                break;
            case 2:
                string += '1/2';
                break;
            case 3:
                string += '3/4';
                break;
            default:
                break;
        }
    }
    return string;
}
