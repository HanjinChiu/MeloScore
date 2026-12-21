/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/input.h/.cpp and noteval.h
 */
import { Fraction } from '../types/fraction.js';
import { BeamMode, DurationType, NoteHeadGroup, StaffGroup, VOICES, nidx, track2staff } from '../types/types.js';
import { TDuration } from './durationtype.js';
import { AccidentalType } from './accidentaldata.js';
import { NoteType } from './chordrest.js';
import { SegmentType } from './segment.js';
import { Tpc } from './pitchspelling.js';
export const INVALID_FRET_INDEX = -1;
export const INVALID_STRING_INDEX = -1;
/** helper structure (C++ struct NoteVal) */
export class NoteVal {
    pitch = -1;
    velocityOverride = 0;
    tpc1 = Tpc.TPC_INVALID;
    tpc2 = Tpc.TPC_INVALID;
    fret = INVALID_FRET_INDEX;
    string = INVALID_STRING_INDEX;
    headGroup = NoteHeadGroup.HEAD_NORMAL;
    constructor(p = -1) {
        this.pitch = p;
    }
    clone() {
        return Object.assign(new NoteVal(), this);
    }
    equals(v) {
        return this.pitch === v.pitch && this.velocityOverride === v.velocityOverride && this.tpc1 === v.tpc1
            && this.tpc2 === v.tpc2 && this.fret === v.fret && this.string === v.string && this.headGroup === v.headGroup;
    }
    tpc(concertPitch) { return concertPitch ? this.tpc1 : this.tpc2; }
    isRest() { return this.pitch === -1; }
}
// no ordinal for the visual repres. of string
// (topmost in TAB varies according to visual order and presence of bass strings)
export const VISUAL_INVALID_STRING_INDEX = -100;
export var NoteEntryMethod;
(function (NoteEntryMethod) {
    NoteEntryMethod[NoteEntryMethod["UNKNOWN"] = 0] = "UNKNOWN";
    NoteEntryMethod[NoteEntryMethod["BY_NOTE_NAME"] = 1] = "BY_NOTE_NAME";
    NoteEntryMethod[NoteEntryMethod["BY_DURATION"] = 2] = "BY_DURATION";
    NoteEntryMethod[NoteEntryMethod["REPITCH"] = 3] = "REPITCH";
    NoteEntryMethod[NoteEntryMethod["RHYTHM"] = 4] = "RHYTHM";
    NoteEntryMethod[NoteEntryMethod["REALTIME_AUTO"] = 5] = "REALTIME_AUTO";
    NoteEntryMethod[NoteEntryMethod["REALTIME_MANUAL"] = 6] = "REALTIME_MANUAL";
    NoteEntryMethod[NoteEntryMethod["TIMEWISE"] = 7] = "TIMEWISE";
})(NoteEntryMethod || (NoteEntryMethod = {}));
export class InputState {
    m_track = 0;
    m_prevTrack = 0; // used for navigation
    m_drumNote = -1;
    m_string = VISUAL_INVALID_STRING_INDEX; // visual string selected for input (TAB staves only)
    m_notes = [];
    m_lastSegment = null;
    m_segment = null; // current segment
    m_noteEntryMode = false;
    m_noteEntryMethod = NoteEntryMethod.BY_NOTE_NAME;
    m_duration = new TDuration(DurationType.V_INVALID); // currently duration
    m_rest = false; // rest mode
    m_noteType = NoteType.NORMAL;
    m_beamMode = BeamMode.AUTO;
    m_accidentalType = AccidentalType.NONE;
    m_slur = null;
    m_articulationIds = new Set();
    /** C++ copy constructor / assignment (InputState is a value type) */
    clone() {
        const c = new InputState();
        Object.assign(c, this);
        c.m_notes = this.m_notes.map(n => n.clone());
        c.m_duration = this.m_duration.clone();
        c.m_articulationIds = new Set(this.m_articulationIds);
        return c;
    }
    isValid() {
        return this.m_segment !== null && this.m_track !== nidx;
    }
    cr() {
        // _track could potentially be invalid, for instance after navigation through a frame
        return this.m_segment && this.m_track !== nidx ? this.m_segment.element(this.m_track) : null;
    }
    tick() {
        return this.m_segment ? this.m_segment.tick() : new Fraction(0, 1);
    }
    setDuration(d) { this.m_duration = d instanceof TDuration ? d.clone() : new TDuration(d); }
    duration() { return this.m_duration; }
    setDots(n) {
        if (n && (!this.m_duration.isValid() || this.m_duration.isZero() || this.m_duration.isMeasure())) {
            this.m_duration = new TDuration(DurationType.V_QUARTER);
        }
        this.m_duration.setDots(n);
    }
    ticks() { return this.m_duration.ticks(); }
    segment() { return this.m_segment; }
    setSegment(s) {
        if (s && s.measure().isMMRest()) {
            const m = s.measure().mmRestFirst();
            s = m.findSegment(SegmentType.ChordRest, m.tick());
        }
        this.m_segment = s;
        this.m_lastSegment = s;
    }
    lastSegment() { return this.m_lastSegment; }
    setLastSegment(s) { this.m_lastSegment = s; }
    staff() {
        if (!this.m_segment || this.m_track === nidx) {
            return null;
        }
        return this.m_segment.score().staff(track2staff(this.m_track));
    }
    staffIdx() { return track2staff(this.m_track); }
    drumset() {
        if (!this.m_segment || this.m_track === nidx) {
            return null;
        }
        const staff = this.m_segment.score().staff(Math.trunc(this.m_track / VOICES));
        if (!staff) {
            return null;
        }
        return staff.part().instrument(this.m_segment.tick()).drumset();
    }
    drumNote() { return this.m_drumNote; }
    setDrumNote(v) { this.m_drumNote = v; }
    // Used in the input-by-duration mode
    notes() { return this.m_notes; }
    setNotes(v) { this.m_notes = v.map(n => n.clone()); }
    voice() { return this.m_track === nidx ? 0 : (this.m_track % VOICES); }
    setVoice(v) {
        const score = this.m_segment ? this.m_segment.score() : null;
        if (!score || v >= VOICES || v === this.voice() || this.m_track === nidx) {
            return;
        }
        const newTrack = Math.trunc(this.m_track / VOICES) * VOICES + v;
        const currSeg = this.segment();
        if (!currSeg || currSeg.cr(newTrack)) {
            this.setTrack(newTrack);
            return;
        }
        // If we haven't returned early - it means that currSeg doesn't have a valid ChordRest for the desired voice. If
        // tuplets are involved, we may need to move the input position backwards to the last valid ChordRest...
        let candidateSeg = currSeg;
        // First thing to check - is currSeg part of a tuplet? If so, move candidateSeg to the start of that tuplet...
        const currCR = currSeg.cr(this.track());
        const currTuplet = currCR ? currCR.topTuplet() : null;
        if (currTuplet) {
            candidateSeg = score.tick2segment(currTuplet.tick());
            if (!candidateSeg) {
                this.setSegment(currSeg.measure().first());
                this.setTrack(newTrack);
                return;
            }
        }
        // If candidateSeg still doesn't have a valid ChordRest for the desired voice, we'll now check whether it is
        // within the range of a tuplet at our desired voice. If so, move candidateSeg to the start of that tuplet...
        const nextCR = candidateSeg.nextChordRest(newTrack, /*backwards*/ true, /*stopAtMeasureBoundary*/ true);
        const nextTuplet = nextCR ? nextCR.topTuplet() : null;
        if (!candidateSeg.cr(newTrack) && nextTuplet) {
            candidateSeg = score.tick2segment(nextTuplet.tick());
            if (!candidateSeg) {
                this.setSegment(currSeg.measure().first());
                this.setTrack(newTrack);
                return;
            }
        }
        if (candidateSeg !== currSeg) {
            this.setSegment(candidateSeg);
        }
        this.setTrack(newTrack);
    }
    track() { return this.m_track; }
    setTrack(v) {
        this.m_prevTrack = this.m_track;
        this.m_track = v;
    }
    prevTrack() { return this.m_prevTrack; }
    string() { return this.m_string; }
    setString(val) { this.m_string = val; }
    staffGroup() {
        if (!this.m_segment || this.m_track === nidx) {
            return StaffGroup.STANDARD;
        }
        const tick = this.m_segment.tick();
        const staff = this.m_segment.score().staff(Math.trunc(this.m_track / VOICES));
        if (!staff) {
            return StaffGroup.STANDARD;
        }
        let staffGroup = staff.staffType(tick).group();
        const instrument = staff.part().instrument(tick);
        // if not tab, pitched/unpitched input depends on instrument, not staff (override StaffGroup)
        if (staffGroup !== StaffGroup.TAB) {
            staffGroup = instrument.useDrumset() ? StaffGroup.PERCUSSION : StaffGroup.STANDARD;
        }
        return staffGroup;
    }
    rest() { return this.m_rest; }
    setRest(v) { this.m_rest = v; }
    noteType() { return this.m_noteType; }
    setNoteType(t) { this.m_noteType = t; }
    beamMode() { return this.m_beamMode; }
    setBeamMode(m) { this.m_beamMode = m; }
    noteEntryMode() { return this.m_noteEntryMode; }
    setNoteEntryMode(v) { this.m_noteEntryMode = v; }
    noteEntryMethod() { return this.m_noteEntryMethod; }
    setNoteEntryMethod(m) { this.m_noteEntryMethod = m; }
    usingNoteEntryMethod(m) { return m === this.noteEntryMethod(); }
    accidentalType() { return this.m_accidentalType; }
    setAccidentalType(val) { this.m_accidentalType = val; }
    articulationIds() { return this.m_articulationIds; }
    setArticulationIds(ids) { this.m_articulationIds = new Set(ids); }
    slur() { return this.m_slur; }
    setSlur(s) { this.m_slur = s; }
    // TODO: unify with Selection::cr()?
    static note(e) {
        return e && e.isNote() ? e : null;
    }
    static chordRest(e) {
        if (!e) {
            return null;
        }
        if (e.isChordRest()) {
            return e;
        }
        if (e.isNote()) {
            return e.chord();
        }
        if (e.isStem() || e.isHook()) {
            return e.chord();
        }
        return null;
    }
    update(selection) {
        this.setDuration(DurationType.V_INVALID);
        this.setRest(false);
        this.setAccidentalType(AccidentalType.NONE);
        this.setNotes([]);
        let n1 = null;
        let cr1 = null;
        let differentAccidentals = false;
        let differentDurations = false;
        let chordsAndRests = false;
        // TODO(port): articulations of the selected notes (splitArticulations/flipArticulations/joinArticulations)
        for (const e of selection.elements()) {
            const n = InputState.note(e);
            if (n) {
                if (n1) {
                    if (n.accidentalType() !== n1.accidentalType()) {
                        this.setAccidentalType(AccidentalType.NONE);
                        differentAccidentals = true;
                    }
                }
                else {
                    this.setAccidentalType(n.accidentalType());
                    n1 = n;
                }
            }
            const cr = InputState.chordRest(e);
            if (cr) {
                if (cr1) {
                    if (!cr.durationType().equals(cr1.durationType())) {
                        this.setDuration(DurationType.V_INVALID);
                        differentDurations = true;
                    }
                    if ((cr.isRest() && !cr1.isRest()) || (!cr.isRest() && cr1.isRest())) {
                        this.setRest(false);
                        chordsAndRests = true;
                    }
                }
                else {
                    this.setDuration(cr.durationType());
                    this.setRest(cr.isRest());
                    cr1 = cr;
                }
            }
            if (differentAccidentals && differentDurations && chordsAndRests) {
                break;
            }
        }
        const e = selection.element();
        if (!e) {
            if (!selection.isNone()) {
                this.setTrack(selection.activeTrack());
                this.setSegment(selection.startSegment());
            }
            return;
        }
        const cr = InputState.chordRest(e);
        let n = InputState.note(e);
        if (!n && cr && cr.isChord()) {
            n = cr.upNote();
        }
        if (cr) {
            this.setTrack(cr.track());
            this.setNoteType(n ? n.noteType() : NoteType.NORMAL);
            this.setBeamMode(cr.beamMode());
        }
        this.setDrumNote(-1);
        if (n) {
            const instr = n.part().instrument(n.tick());
            if (instr.useDrumset()) {
                this.setDrumNote(n.pitch());
            }
        }
    }
    moveInputPos(e) {
        if (!e) {
            return;
        }
        let s;
        if (e.isChordRest()) {
            s = e.segment();
        }
        else {
            s = e;
        }
        if (s.isSegment()) {
            if (s.measure().isMMRest()) {
                const m = s.measure().mmRestFirst();
                s = m.findSegment(SegmentType.ChordRest, m.tick());
            }
            this.m_lastSegment = this.m_segment;
            this.m_segment = s;
        }
    }
    nextInputPos() {
        const m = this.m_segment.measure();
        let s = this.m_segment.next1(SegmentType.ChordRest);
        while (s) {
            if (s.element(this.m_track) || s.measure() !== m) {
                return s;
            }
            s = s.next1(SegmentType.ChordRest);
        }
        return null;
    }
    // TODO: special case: note is first note of tie: goto to last note of tie
    moveToNextInputPos() {
        const s = this.nextInputPos();
        this.m_lastSegment = this.m_segment;
        if (s) {
            this.m_segment = s;
        }
    }
    endOfScore() {
        return (this.m_lastSegment === this.m_segment) && !this.nextInputPos();
    }
}
