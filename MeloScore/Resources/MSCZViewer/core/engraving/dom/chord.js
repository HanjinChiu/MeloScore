/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/chord.h/.cpp (and nextChordRest/prevChordRest of navigate.cpp)
 *
 * TODO(port): chord lines, stem slashes, percussion/tab note updates
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { Spatium } from '../types/dimension.js';
import { AccidentalRole, AutoOnOff, BeamMode, DirectionV, DurationType, ElementType, GuitarBendType, StaffGroup, TremoloChordType, TremoloType, NoteHeadGroup, VOICES, } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { EngravingItem, ElementFlag, itemFactories } from './engravingitem.js';
import { ChordRest, CrossMeasure, NoteType } from './chordrest.js';
import { Pid, PropertyFlags } from './property.js';
import { SelectType } from './select.js';
import { SegmentType } from './segment.js';
import { ArticulationAnchor, ArticulationsUpdateMode, splitArticulations } from './articulation.js';
import { TDuration } from './durationtype.js';
import { SymId } from '../types/symid.js';
import { linkHooks } from './engravingobject.js';
/** factories registered by the corresponding modules (avoid runtime import cycles) */
export const chordFactories = {};
export var PlayEventType;
(function (PlayEventType) {
    PlayEventType[PlayEventType["Auto"] = 0] = "Auto";
    PlayEventType[PlayEventType["User"] = 1] = "User";
})(PlayEventType || (PlayEventType = {}));
export class GraceNotesGroup extends EngravingItem {
    m_chords = [];
    m_chord;
    m_appendedSegment = null; // the graceNoteGroup is appended to this segment
    constructor(c) {
        super(ElementType.GRACE_NOTES_GROUP, null);
        this.m_chord = c;
    }
    chords() { return this.m_chords; }
    clear() { this.m_chords = []; }
    push(c) { this.m_chords.push(c); }
    size() { return this.m_chords.length; }
    empty() { return this.m_chords.length === 0; }
    at(i) { return this.m_chords[i]; }
    front() { return this.m_chords[0]; }
    back() { return this.m_chords[this.m_chords.length - 1]; }
    [Symbol.iterator]() { return this.m_chords[Symbol.iterator](); }
    chordParent() { return this.m_chord; }
    appendedSegment() { return this.m_appendedSegment; }
    setAppendedSegment(s) { this.m_appendedSegment = s; }
    setPos(x, y) {
        const p = x instanceof PointF ? x : new PointF(x, y);
        super.setPos(p);
        for (const chord of this.m_chords) {
            chord.mutldata().move(p);
        }
    }
    addToShape() {
        for (const grace of this.m_chords) {
            const yOffset = grace.staffOffset();
            const staffIdx = grace.staffIdx();
            const vStaffIdx = grace.vStaffIdx();
            const s = this.m_appendedSegment.staffShape(staffIdx);
            s.add(grace.shape().translate(grace.pos().plus(yOffset)));
            if (vStaffIdx !== staffIdx) {
                const s2 = this.m_appendedSegment.staffShape(vStaffIdx);
                s2.add(grace.shape().translate(grace.pos().plus(yOffset)));
            }
        }
    }
}
export function noteIsBefore(n1, n2) {
    const l1 = n1.line();
    const l2 = n2.line();
    if (l1 !== l2) {
        return l1 > l2;
    }
    const p1 = n1.pitch();
    const p2 = n2.pitch();
    if (p1 !== p2) {
        return p1 < p2;
    }
    if (n1.tieBack()) {
        const t1 = n1.tieBack();
        const t2 = n2.tieBack();
        if (t2) {
            const sn1 = t1.startNote();
            const sn2 = t2.startNote();
            if (sn1 && sn2) {
                if (sn1.chord() === sn2.chord()) {
                    return sn1.unisonIndex() < sn2.unisonIndex();
                }
                return sn1.chord().segment().lessThan(sn2.chord().segment());
            }
            return false;
        }
        else {
            return true; // place tied notes before
        }
    }
    return false;
}
function sortByNoteIsBefore(notes) {
    notes.sort((a, b) => noteIsBefore(a, b) ? -1 : (noteIsBefore(b, a) ? 1 : 0));
}
export class NoteParenthesisInfo {
    m_leftParen;
    m_rightParen;
    m_notes;
    constructor(m_leftParen, m_rightParen, nList) {
        this.m_leftParen = m_leftParen;
        this.m_rightParen = m_rightParen;
        this.m_notes = [...nList];
        sortByNoteIsBefore(this.m_notes);
    }
    leftParen() { return this.m_leftParen; }
    rightParen() { return this.m_rightParen; }
    notes() { return this.m_notes; }
    insertNote(note) {
        let i = 0;
        while (i < this.m_notes.length && !noteIsBefore(note, this.m_notes[i])) {
            ++i;
        }
        this.m_notes.splice(i, 0, note);
    }
    removeNote(note) {
        const i = this.m_notes.indexOf(note);
        if (i >= 0) {
            this.m_notes.splice(i, 1);
        }
    }
}
export class Chord extends ChordRest {
    m_noteParens = [];
    m_notes = []; // sorted to decreasing line step
    m_ledgerLines = [];
    m_stem = null;
    m_hook = null;
    m_stemSlash = null; // for grace notes
    m_showStemSlash = false;
    m_arpeggio = null;
    m_tremoloTwoChord = null;
    m_tremoloSingleChord = null;
    m_spanArpeggio = null;
    m_endsNoteAnchoredLine = false;
    m_graceNotes = []; // storage for all grace notes
    m_graceNotesBefore = new GraceNotesGroup(this);
    m_graceNotesAfter = new GraceNotesGroup(this);
    m_graceIndex = 0; // if this is a grace note, index in parent list
    m_isTrillCueNote = false;
    m_stemDirection = DirectionV.AUTO;
    m_noteType = NoteType.NORMAL; // mark grace notes: acciaccatura and appoggiatura
    m_noStem = false;
    m_playEventType = PlayEventType.Auto;
    m_spaceLw = 0.0;
    m_spaceRw = 0.0;
    m_defaultStemLength = 0.0;
    m_dotPosX = 0.0;
    m_startEndSlurs = { startUp: false, startDown: false, endUp: false, endDown: false };
    m_startingSpanners = new Set();
    m_endingSpanners = new Set();
    m_allowKerningAbove = true;
    m_allowKerningBelow = true;
    m_combineVoice = AutoOnOff.AUTO;
    m_articulations = [];
    constructor(parent) {
        super(ElementType.CHORD, parent);
    }
    // -----------------------------------------------------------------------------------------------------------------
    //   copy constructor (C++ Chord(const Chord&, bool link = false); link: copyLinked() / linkedClone())
    // -----------------------------------------------------------------------------------------------------------------
    onCloned(original) {
        super.onCloned(original);
        const link = this.isLinkedCopy(original);
        if (link) {
            linkHooks.undoLink(this, original);
        }
        // members the C++ copy constructor does not copy keep their default values
        this.m_noteParens = [];
        this.m_notes = [];
        this.m_ledgerLines = [];
        this.m_graceNotes = [];
        this.m_graceNotesBefore = new GraceNotesGroup(this);
        this.m_graceNotesAfter = new GraceNotesGroup(this);
        this.m_articulations = [];
        this.m_tremoloTwoChord = null;
        this.m_tremoloSingleChord = null;
        this.m_isTrillCueNote = false;
        this.m_spaceLw = 0.0;
        this.m_spaceRw = 0.0;
        this.m_defaultStemLength = 0.0;
        this.m_dotPosX = 0.0;
        this.m_startEndSlurs = { startUp: false, startDown: false, endUp: false, endDown: false };
        this.m_startingSpanners = new Set();
        this.m_endingSpanners = new Set();
        this.m_allowKerningAbove = true;
        this.m_allowKerningBelow = true;
        for (const onote of original.m_notes) {
            this.add(onote.copyLinked(link)); // Factory::copyNote(*onote, link)
        }
        for (const gn of original.m_graceNotes) {
            this.add(gn.copyLinked(link));
        }
        for (const a of original.m_articulations) { // make deep copy
            const na = a.clone();
            if (link) {
                linkHooks.undoLink(na, a);
            }
            na.setParent(this);
            na.setTrack(this.track());
            this.m_articulations.push(na);
        }
        this.m_stem = null;
        this.m_hook = null;
        this.m_endsNoteAnchoredLine = false;
        this.m_arpeggio = null;
        this.m_stemSlash = null;
        // m_spanArpeggio, m_graceIndex, m_noStem, m_showStemSlash, m_playEventType, m_stemDirection, m_noteType and
        // m_combineVoice are copied
        this.m_crossMeasure = CrossMeasure.UNKNOWN;
        if (original.m_stem) {
            this.add(original.m_stem.clone());
        }
        if (original.m_hook) {
            this.add(original.m_hook.clone());
        }
        if (original.m_stemSlash) {
            this.add(original.m_stemSlash.clone());
        }
        if (original.m_arpeggio) {
            const a = original.m_arpeggio.clone();
            this.add(a);
            if (link) {
                linkHooks.undoLink(a, original.m_arpeggio);
            }
        }
        if (original.m_tremoloSingleChord) {
            const t = original.m_tremoloSingleChord.clone();
            if (link) {
                linkHooks.undoLink(t, original.m_tremoloSingleChord);
            }
            this.add(t);
        }
        else if (original.m_tremoloTwoChord) {
            if (original.m_tremoloTwoChord.chord1() === original) {
                const t = original.m_tremoloTwoChord.clone();
                if (link) {
                    linkHooks.undoLink(t, original.m_tremoloTwoChord);
                }
                t.setChords(this, null);
                this.add(t);
            }
        }
        for (const e of original.el()) {
            if (e.isChordLine()) {
                const cl = e;
                const ncl = e.clone();
                this.add(ncl);
                if (cl.note()) {
                    ncl.setNote(this.findNote(cl.note().pitch()));
                }
                if (link) {
                    linkHooks.undoLink(ncl, e);
                }
            }
        }
        for (const e of original.el()) {
            if (e.isChordBracket()) {
                this.add(e.linkedClone());
            }
        }
        for (const info of original.noteParentheses()) {
            const newLeftParen = info.leftParen().clone();
            newLeftParen.setParent(this);
            const newRightParen = info.rightParen().clone();
            newRightParen.setParent(this);
            if (link && !info.leftParen().generated()) {
                linkHooks.undoLink(newLeftParen, info.leftParen());
            }
            if (link && !info.rightParen().generated()) {
                linkHooks.undoLink(newRightParen, info.rightParen());
            }
            const newNotes = [];
            for (const note of info.notes()) {
                newNotes.push(this.findNote(note.pitch()));
            }
            this.m_noteParens.push(new NoteParenthesisInfo(newLeftParen, newRightParen, newNotes));
        }
    }
    styleChanged() {
        this.scanElements(e => e.styleChanged());
    }
    /** C++ linkedClone(): new Chord(*this, true) */
    linkedClone() {
        return this.copyLinked();
    }
    intrinsicMag() {
        let m = 1.0;
        if (this.isSmall()) {
            m *= this.style().styleD(Sid.smallNoteMag);
        }
        if (this.m_noteType !== NoteType.NORMAL) {
            const tabGraceSizeException = this.staffType().isTabStaff() && this.isPreBendOrGraceBendStart()
                && !this.style().styleB(Sid.useCueSizeFretForGraceBends);
            if (!tabGraceSizeException) {
                m *= this.style().styleD(Sid.graceNoteMag);
            }
        }
        return m;
    }
    mag() {
        const st = this.staff();
        return (st ? st.staffMag(this) : 1.0) * this.intrinsicMag();
    }
    noteHeadWidth() {
        return this.score().noteHeadWidth() * this.mag();
    }
    setStemDirection(d) { this.m_stemDirection = d; }
    stemDirection() { return this.m_stemDirection; }
    prev() {
        const p = prevChordRest(this);
        return p && p.isChord() ? p : null;
    }
    next() {
        const n = nextChordRest(this);
        return n && n.isChord() ? n : null;
    }
    ledgerLines() { return this.m_ledgerLines; }
    resizeLedgerLinesTo(newSize) {
        const diff = newSize - this.m_ledgerLines.length;
        if (diff > 0) {
            for (let i = 0; i < diff; ++i) {
                this.m_ledgerLines.push(chordFactories.createLedgerLine(this));
            }
        }
        else {
            this.m_ledgerLines.length = newSize;
        }
    }
    defaultStemLength() { return this.m_defaultStemLength; }
    setDefaultStemLength(l) { this.m_defaultStemLength = l; }
    setBeamExtension(extension) {
        if (this.m_stem) {
            const baseLength = this.m_stem.absoluteFromSpatium(this.m_stem.baseLength());
            this.m_stem.setBaseLength(new Spatium(Math.max((baseLength + extension) / this.spatium(), 0.0)));
            this.m_defaultStemLength = Math.max(this.m_defaultStemLength + extension, this.m_stem.absoluteFromSpatium(this.m_stem.baseLength()));
        }
    }
    notes() { return this.m_notes; }
    allElementsInvisible() {
        for (const child of this.children()) {
            if (child.visible()) {
                return false;
            }
        }
        for (const grace of this.graceNotes()) {
            if (!grace.allElementsInvisible()) {
                return false;
            }
        }
        return true;
    }
    slash() {
        const n = this.upNote();
        return n.fixed();
    }
    upNote() {
        let result = this.m_notes[this.m_notes.length - 1];
        const stf = this.staff();
        if (!stf) {
            return result;
        }
        const st = stf.staffTypeForElement(this);
        if (st.isDrumStaff()) {
            for (const n of this.m_notes) {
                if (n.line() < result.line()) {
                    result = n;
                }
            }
        }
        else if (st.isTabStaff()) {
            // TODO(port): tab staves (physStringToVisual)
        }
        return result;
    }
    downNote() {
        let result = this.m_notes[0];
        const stf = this.staff();
        if (!stf) {
            return result;
        }
        const st = stf.staffTypeForElement(this);
        if (st.isDrumStaff()) {
            for (const n of this.m_notes) {
                if (n.line() > result.line()) {
                    result = n;
                }
            }
        }
        return result;
    }
    upLine() { return this.onTabStaff() ? this.upString() * 2 : this.upNote().line(); }
    downLine() { return this.onTabStaff() ? this.downString() * 2 : this.downNote().line(); }
    // ---------------------------------------------------------
    //   upString / downString
    //
    //    return the topmost / bottommost string used by chord
    //    Top and bottom refer to the DRAWN position, not the position in the instrument
    //    (i.e., upside-down TAB are taken into account)
    //
    //    If no staff, always return 0
    //    If staff is not a TAB, always returns TOP and BOTTOM staff lines
    // ---------------------------------------------------------
    upString() {
        // if no staff or staff not a TAB, return 0 (=topmost line)
        const st = this.staff();
        if (!st) {
            return 0;
        }
        const tab = st.staffTypeForElement(this);
        if (!tab.isTabStaff()) {
            return 0;
        }
        let line = tab.lines() - 1; // start at bottom line
        // scan each note: if TAB strings are not in sequential order,
        // visual order of notes might not correspond to pitch order
        for (const note of this.m_notes) {
            const noteLine = tab.physStringToVisual(note.string());
            if (noteLine < line) {
                line = noteLine;
            }
        }
        return line;
    }
    downString() {
        const st = this.staff();
        if (!st) { // if no staff, return 0
            return 0;
        }
        const tab = st.staffTypeForElement(this);
        if (!tab.isTabStaff()) { // if staff not a TAB, return bottom line
            return st.lines(this.tick()) - 1;
        }
        let line = 0; // start at top line
        for (const note of this.m_notes) {
            const noteLine = tab.physStringToVisual(note.string());
            if (noteLine > line) {
                line = noteLine;
            }
        }
        return line;
    }
    line(up) {
        if (up === undefined) {
            up = this.ldata().up;
        }
        return up ? this.upLine() : this.downLine();
    }
    noteDistances() {
        const staffType = this.staffType();
        const isTabStaff = staffType.isTabStaff();
        const staffMiddleLine = staffType.middleLine();
        const distances = [];
        for (const note of this.m_notes) {
            const noteLine = isTabStaff ? note.string() : note.line();
            distances.push(noteLine - staffMiddleLine);
        }
        return distances;
    }
    maxHeadWidth() {
        let hw = 0;
        for (const n of this.m_notes) {
            const t = n.headWidth();
            if (t > hw) {
                hw = t;
            }
        }
        return hw;
    }
    findNote(pitch, skip = 0) {
        let ns = 0;
        for (const n of this.m_notes) {
            if (n.pitch() === pitch) {
                if (ns === skip) {
                    return n;
                }
                ++ns;
            }
        }
        return null;
    }
    stem() { return this.m_stem; }
    hook() { return this.m_hook; }
    setHook(h) { this.m_hook = h; }
    arpeggio() { return this.m_arpeggio; }
    spanArpeggio() { return this.m_spanArpeggio; }
    setSpanArpeggio(a) { this.m_spanArpeggio = a; }
    setArpeggio(a) { this.m_arpeggio = a; }
    stemSlash() { return this.m_stemSlash; }
    showStemSlash() { return this.m_showStemSlash; }
    isUserModified() {
        if (this.showStemSlash() !== this.propertyDefault(Pid.SHOW_STEM_SLASH)) {
            return true;
        }
        return super.isUserModified();
    }
    setShowStemSlash(show) { this.m_showStemSlash = show; }
    setShowStemSlashInAdvance() {
        if (this.m_noteType === NoteType.NORMAL) {
            return;
        }
        if (this.isGraceBefore()) {
            const graceBefore = this.explicitParent().graceNotesBefore();
            const grace = graceBefore.empty() ? null : graceBefore.front();
            if (grace && grace.beamMode() !== BeamMode.NONE && grace.beamMode() !== BeamMode.BEGIN) {
                grace.requestShowStemSlash(this.showStemSlash());
            }
        }
        if (this.isGraceAfter()) {
            const graceAfter = this.explicitParent().graceNotesAfter();
            const grace = graceAfter.empty() ? null : graceAfter.back();
            if (grace && grace.beamMode() !== BeamMode.NONE) {
                grace.requestShowStemSlash(this.showStemSlash());
            }
        }
    }
    requestShowStemSlash(show) {
        if (this.m_noteType === NoteType.NORMAL) {
            return;
        }
        const beam = this.beam();
        if (beam) {
            for (const chordRest of beam.elements()) {
                if (chordRest.isChord()) {
                    chordRest.setShowStemSlash(show);
                }
            }
        }
        else {
            this.setShowStemSlash(show);
        }
    }
    noteParentheses() { return this.m_noteParens; }
    /** C++ findNoteParenthesisInfo(const Note*) / findNoteParenthesisInfo(const Parenthesis*) */
    findNoteParenthesisInfo(item) {
        for (const info of this.m_noteParens) {
            if (item.isParenthesis()) {
                if (item === info.leftParen() || item === info.rightParen()) {
                    return info;
                }
            }
            else if (info.notes().includes(item)) {
                return info;
            }
        }
        return null;
    }
    addNoteParenthesisInfo(noteParenInfo) {
        this.m_noteParens.push(noteParenInfo);
    }
    removeNoteParenthesisInfo(noteParenInfo) {
        if (!noteParenInfo) {
            return;
        }
        const i = this.m_noteParens.indexOf(noteParenInfo);
        if (i >= 0) {
            this.m_noteParens.splice(i, 1);
        }
    }
    addNoteToParenthesisInfo(note, paren) {
        const noteParenInfo = this.findNoteParenthesisInfo(paren);
        if (!noteParenInfo) {
            return;
        }
        noteParenInfo.insertNote(note);
    }
    removeNoteFromParenthesisInfo(note, paren) {
        const noteParenInfo = this.findNoteParenthesisInfo(paren);
        if (!noteParenInfo) {
            return;
        }
        noteParenInfo.removeNote(note);
    }
    tremoloType() {
        if (this.m_tremoloSingleChord) {
            return this.m_tremoloSingleChord.tremoloType();
        }
        else if (this.m_tremoloTwoChord) {
            return this.m_tremoloTwoChord.tremoloType();
        }
        return TremoloType.INVALID_TREMOLO;
    }
    tremoloTwoChord() { return this.m_tremoloTwoChord; }
    tremoloSingleChord() { return this.m_tremoloSingleChord; }
    setTremoloTwoChord(tr, applyLogic = true) {
        if (this.m_tremoloTwoChord && tr && tr === this.m_tremoloTwoChord) {
            return;
        }
        if (this.m_tremoloTwoChord) {
            this.resetTremoloTwoChordDuration();
        }
        this.m_tremoloSingleChord = null;
        if (tr && applyLogic) {
            let d = tr.durationType();
            if (!d.isValid()) {
                d = this.durationType();
                const dots = d.dots();
                d = d.shift(-1);
                d.setDots(dots);
                tr.setDurationType(d);
            }
            this.setDurationType(d);
            const other = tr.chord1() === this ? tr.chord2() : tr.chord1();
            this.m_tremoloTwoChord = tr;
            if (other) {
                other.setTremoloTwoChord(tr);
            }
        }
        this.m_tremoloTwoChord = tr;
    }
    setTremoloSingleChord(tr) {
        if (this.m_tremoloSingleChord && tr && tr === this.m_tremoloSingleChord) {
            return;
        }
        if (this.m_tremoloTwoChord) {
            this.resetTremoloTwoChordDuration();
        }
        this.m_tremoloSingleChord = tr;
    }
    /** common part of C++ setTremoloTwoChord/setTremoloSingleChord */
    resetTremoloTwoChordDuration() {
        const trem = this.m_tremoloTwoChord;
        let d;
        const f = this.ticks();
        if (f.numerator() > 0) {
            d = new TDuration(f);
        }
        else {
            d = trem.durationType();
            const dots = d.dots();
            d = d.shift(1);
            d.setDots(dots);
        }
        this.setDurationType(d);
        const other = trem.chord1() === this ? trem.chord2() : trem.chord1();
        this.m_tremoloTwoChord = null;
        if (other) {
            other.setTremoloTwoChord(null);
        }
    }
    tremoloChordType() {
        if (this.m_tremoloTwoChord) {
            if (this.m_tremoloTwoChord.chord1() === this) {
                return TremoloChordType.TremoloFirstChord;
            }
            else if (this.m_tremoloTwoChord.chord2() === this) {
                return TremoloChordType.TremoloSecondChord;
            }
        }
        else if (this.m_tremoloSingleChord) {
            return TremoloChordType.TremoloSingle;
        }
        return TremoloChordType.TremoloNone;
    }
    chordLine() {
        for (const item of this.el()) {
            if (item && item.isChordLine()) {
                return item;
            }
        }
        return null;
    }
    endsNoteAnchoredLine() { return this.m_endsNoteAnchoredLine; }
    setEndsNoteAnchoredLine(val) { this.m_endsNoteAnchoredLine = val; }
    graceNotes() { return this.m_graceNotes; }
    graceNoteAt(idx) {
        if (idx > this.m_graceNotes.length) {
            return null;
        }
        return this.m_graceNotes[idx] ?? null;
    }
    removeMarkings(keepTremolo = false) {
        if (this.m_tremoloSingleChord && !keepTremolo) {
            this.remove(this.m_tremoloSingleChord);
        }
        if (this.m_tremoloTwoChord && !keepTremolo) {
            this.remove(this.m_tremoloTwoChord);
        }
        if (this.arpeggio()) {
            this.remove(this.arpeggio());
        }
        if (this.m_spanArpeggio) {
            this.m_spanArpeggio = null;
        }
        this.m_graceNotes.length = 0;
        this.m_articulations.length = 0;
        for (const n of this.notes()) {
            for (const e of [...n.el()]) {
                n.remove(e);
            }
        }
        super.removeMarkings(keepTremolo);
    }
    firstGraceOrNote() {
        const graceNotesBefore = this.graceNotesBefore().chords();
        if (graceNotesBefore.length) {
            return graceNotesBefore[0].notes()[0];
        }
        return this.notes()[this.notes().length - 1];
    }
    graceNotesBefore(filterUnplayable = false) {
        this.m_graceNotesBefore.clear();
        for (const c of this.m_graceNotes) {
            if (c.noteType() & (NoteType.ACCIACCATURA | NoteType.APPOGGIATURA | NoteType.GRACE4 | NoteType.GRACE16
                | NoteType.GRACE32)) {
                if (filterUnplayable && !c.isChordPlayable()) {
                    continue;
                }
                this.m_graceNotesBefore.push(c);
            }
        }
        return this.m_graceNotesBefore;
    }
    graceNotesAfter(filterUnplayable = false) {
        this.m_graceNotesAfter.clear();
        for (let i = this.m_graceNotes.length - 1; i >= 0; i--) {
            const c = this.m_graceNotes[i];
            if (c.noteType() & (NoteType.GRACE8_AFTER | NoteType.GRACE16_AFTER | NoteType.GRACE32_AFTER)) {
                if (filterUnplayable && !c.isChordPlayable()) {
                    continue;
                }
                this.m_graceNotesAfter.push(c);
            }
        }
        return this.m_graceNotesAfter;
    }
    graceIndex() { return this.m_graceIndex; }
    setGraceIndex(val) { this.m_graceIndex = val; }
    rightEdge() {
        let right = 0.0;
        for (const n of this.m_notes) {
            right = Math.max(right, this.x() + n.x() + n.bboxRightPos());
        }
        return right;
    }
    underBeam() {
        if (this.m_noteType === NoteType.NORMAL) {
            return false;
        }
        const cr = this.explicitParent();
        const beam = cr.beam();
        if (!beam || !beam.up()) {
            return false;
        }
        const s = beam.elements().length;
        if (this.isGraceBefore()) {
            if (beam.elements()[0] !== cr) {
                return true;
            }
        }
        if (this.isGraceAfter()) {
            if (beam.elements()[s - 1] !== cr) {
                return true;
            }
        }
        return false;
    }
    add(e) {
        if (e.explicitParent() !== this) {
            e.setParent(this);
        }
        e.setTrack(this.track());
        switch (e.type()) {
            case ElementType.NOTE: {
                const note = e;
                const tab = !!this.staff() && this.staff().isTabStaff(this.tick());
                let found = false;
                for (let idx = 0; idx < this.m_notes.length; ++idx) {
                    if (tab) {
                        if (note.string() > this.m_notes[idx].string()) {
                            this.m_notes.splice(idx, 0, note);
                            found = true;
                            break;
                        }
                    }
                    else if (note.pitch() <= this.m_notes[idx].pitch()) {
                        if (note.pitch() === this.m_notes[idx].pitch() && note.line() >= this.m_notes[idx].line()) {
                            this.m_notes.splice(idx + 1, 0, note);
                        }
                        else {
                            this.m_notes.splice(idx, 0, note);
                        }
                        found = true;
                        break;
                    }
                }
                if (!found) {
                    this.m_notes.push(note);
                }
                if (this.voice() && this.explicitParent() && note.visible()) {
                    const m = this.measure();
                    if (m) {
                        m.setHasVoices(this.staffIdx(), true);
                    }
                }
                break;
            }
            case ElementType.ARPEGGIO:
                this.m_arpeggio = e;
                break;
            case ElementType.TREMOLO_TWOCHORD:
                this.setTremoloTwoChord(e);
                break;
            case ElementType.TREMOLO_SINGLECHORD:
                this.setTremoloSingleChord(e);
                break;
            case ElementType.CHORD_BRACKET:
            case ElementType.CHORDLINE:
                this.addEl(e);
                break;
            case ElementType.GLISSANDO:
                this.m_endsNoteAnchoredLine = true;
                break;
            case ElementType.STEM:
                this.m_stem = e;
                break;
            case ElementType.HOOK:
                this.m_hook = e;
                break;
            case ElementType.STEM_SLASH:
                this.m_stemSlash = e;
                break;
            case ElementType.CHORD: {
                const gc = e;
                const idx = gc.graceIndex();
                gc.setFlag(ElementFlag.MOVABLE, true);
                this.m_graceNotes.splice(idx, 0, gc);
                break;
            }
            case ElementType.ARTICULATION:
            case ElementType.ORNAMENT:
            case ElementType.TAPPING: {
                const a = e;
                if (a.layoutCloseToNote()) {
                    if (a.isStaccato()) {
                        this.m_articulations.unshift(a);
                    }
                    else {
                        let i = 0;
                        while (i < this.m_articulations.length && this.m_articulations[i].layoutCloseToNote()) {
                            i++;
                        }
                        this.m_articulations.splice(i, 0, a);
                    }
                }
                else {
                    this.m_articulations.push(a);
                }
                break;
            }
            default:
                super.add(e);
                return;
        }
    }
    remove(e) {
        switch (e.type()) {
            case ElementType.NOTE: {
                const i = this.m_notes.indexOf(e);
                if (i >= 0) {
                    this.m_notes.splice(i, 1);
                }
                break;
            }
            case ElementType.ARPEGGIO:
                if (this.m_spanArpeggio === this.m_arpeggio) {
                    this.m_spanArpeggio = null;
                }
                this.m_arpeggio = null;
                break;
            case ElementType.TREMOLO_TWOCHORD:
                this.setTremoloTwoChord(null);
                break;
            case ElementType.TREMOLO_SINGLECHORD:
                this.setTremoloSingleChord(null);
                break;
            case ElementType.CHORD_BRACKET:
            case ElementType.CHORDLINE:
                this.removeEl(e);
                break;
            case ElementType.STEM:
                this.m_stem = null;
                break;
            case ElementType.HOOK:
                this.m_hook = null;
                break;
            case ElementType.STEM_SLASH:
                this.m_stemSlash = null;
                break;
            case ElementType.CHORD: {
                const i = this.m_graceNotes.indexOf(e);
                if (i >= 0) {
                    e.setGraceIndex(i);
                    this.m_graceNotes.splice(i, 1);
                }
                break;
            }
            case ElementType.ARTICULATION:
            case ElementType.ORNAMENT:
            case ElementType.TAPPING: {
                const i = this.m_articulations.indexOf(e);
                if (i >= 0) {
                    this.m_articulations.splice(i, 1);
                }
                break;
            }
            default:
                super.remove(e);
                return;
        }
    }
    hasArticulation(aa) {
        for (const a of this.m_articulations) {
            if (a.subtype() === aa.subtype()) {
                return a;
            }
        }
        return null;
    }
    articulationSymbolIds() {
        return new Set(this.m_articulations.map(a => a.symId()));
    }
    updateArticulations(newArticulationIds, updateMode = ArticulationsUpdateMode.Insert) {
        const createArticulation = () => itemFactories.createItem(ElementType.ARTICULATION, this);
        let staccato = null;
        let accent = null;
        let marcato = null;
        let tenuto = null;
        let overallAnchor = ArticulationAnchor.AUTO;
        let mixedDirections = false;
        if (this.m_articulations.length) {
            const articsToRemove = [];
            // split all articulations
            for (const artic of [...this.m_articulations]) {
                if (!artic.isDouble()) {
                    continue;
                }
                const splitSyms = splitArticulations([artic.symId()]);
                for (const id of splitSyms) {
                    const newArticulation = createArticulation();
                    newArticulation.setSymId(id);
                    newArticulation.setAnchor(artic.anchor());
                    newArticulation.setPropertyFlags(Pid.ARTICULATION_ANCHOR, artic.propertyFlags(Pid.ARTICULATION_ANCHOR));
                    if (!this.hasArticulation(newArticulation)) {
                        this.score().toggleArticulation(this, newArticulation);
                    }
                }
                articsToRemove.push(artic);
            }
            for (const artic of articsToRemove) {
                this.score().undoRemoveElement(artic);
            }
            // now we have guaranteed no more combined artics
            // take an inventory of which articulations are already present
            for (const artic of this.m_articulations) {
                const pf = artic.propertyFlags(Pid.ARTICULATION_ANCHOR);
                if (!mixedDirections && pf === PropertyFlags.UNSTYLED && artic.anchor() !== ArticulationAnchor.AUTO) {
                    if (overallAnchor !== ArticulationAnchor.AUTO && artic.anchor() !== overallAnchor) {
                        mixedDirections = true;
                        overallAnchor = ArticulationAnchor.AUTO;
                    }
                    else {
                        overallAnchor = artic.anchor();
                    }
                }
                if (artic.isStaccato()) {
                    staccato = artic;
                }
                else if (artic.isAccent()) {
                    accent = artic;
                }
                else if (artic.isMarcato()) {
                    marcato = artic;
                }
                else if (artic.isTenuto()) {
                    tenuto = artic;
                }
            }
        }
        const newArtics = new Set();
        // get symbol id's for correct direction
        for (const id of newArticulationIds) {
            if (id === SymId.articAccentAbove || id === SymId.articAccentBelow) {
                if (marcato && updateMode === ArticulationsUpdateMode.Insert) {
                    // adding an accent, which replaces marcato
                    this.score().undoRemoveElement(marcato);
                }
            }
            else if (id === SymId.articMarcatoAbove || id === SymId.articMarcatoBelow) {
                if (accent && updateMode === ArticulationsUpdateMode.Insert) {
                    // adding a marcato, which replaces accent
                    this.score().undoRemoveElement(accent);
                }
            }
            newArtics.add(id);
        }
        // newArtics now contains the articulations in the correct direction
        if (updateMode === ArticulationsUpdateMode.Remove) {
            // remove articulations from _articulations that are found in in newArtics
            // (C++ undoRemoveElement(nullptr) does nothing)
            for (const id of [...newArtics].sort((a, b) => a - b)) {
                switch (id) {
                    case SymId.articAccentAbove:
                    case SymId.articAccentBelow:
                        if (accent) {
                            this.score().undoRemoveElement(accent);
                        }
                        accent = null;
                        break;
                    case SymId.articMarcatoAbove:
                    case SymId.articMarcatoBelow:
                        if (marcato) {
                            this.score().undoRemoveElement(marcato);
                        }
                        marcato = null;
                        break;
                    case SymId.articTenutoAbove:
                    case SymId.articTenutoBelow:
                        if (tenuto) {
                            this.score().undoRemoveElement(tenuto);
                        }
                        tenuto = null;
                        break;
                    case SymId.articStaccatoAbove:
                    case SymId.articStaccatoBelow:
                        if (staccato) {
                            this.score().undoRemoveElement(staccato);
                        }
                        staccato = null;
                        break;
                    default:
                        break;
                }
            }
        }
        else {
            // add articulations from newArtics that are not found in m_articulations
            for (const id of [...newArtics].sort((a, b) => a - b)) {
                const newArticulation = createArticulation();
                newArticulation.setSymId(id);
                if (overallAnchor !== ArticulationAnchor.AUTO) {
                    newArticulation.setAnchor(overallAnchor);
                    newArticulation.setPropertyFlags(Pid.ARTICULATION_ANCHOR, PropertyFlags.UNSTYLED);
                }
                if (!this.hasArticulation(newArticulation)) {
                    this.score().toggleArticulation(this, newArticulation);
                }
            }
        }
    }
    /** the only selected note of the chord, null if none or several are selected */
    selectedNote() {
        let note = null;
        for (const currentNote of this.m_notes) {
            if (currentNote.selected()) {
                if (note) {
                    return null;
                }
                note = currentNote;
            }
        }
        return note;
    }
    tapping() {
        // C++ DO_ASSERT(tappings.size() <= 1)
        return this.m_articulations.find(a => a.isTapping()) ?? null;
    }
    drop(data) {
        const e = data.dropElement;
        switch (e.type()) {
            case ElementType.ARTICULATION:
            case ElementType.ORNAMENT:
            case ElementType.TAPPING: {
                let atr = e;
                const oa = this.hasArticulation(atr);
                if (oa) {
                    atr = null;
                    // if attribute is already there, remove
                    // score()->cmdRemove(oa); // unexpected behaviour?
                    this.score().select(oa, SelectType.SINGLE, 0);
                }
                else {
                    // intuit anchor for this accidental based on other accidentals in the chord
                    let aboveBelow = 0;
                    let mixed = false;
                    for (const a of this.m_articulations) {
                        const pf = a.propertyFlags(Pid.ARTICULATION_ANCHOR);
                        if (pf === PropertyFlags.STYLED) {
                            continue;
                        }
                        if (a.anchor() === ArticulationAnchor.TOP) {
                            if (aboveBelow < 0) {
                                mixed = true;
                                break;
                            }
                            ++aboveBelow;
                        }
                        else if (a.anchor() === ArticulationAnchor.BOTTOM) {
                            if (aboveBelow > 0) {
                                mixed = true;
                                break;
                            }
                            --aboveBelow;
                        }
                    }
                    if (!mixed && aboveBelow !== 0) {
                        if (aboveBelow > 0) {
                            atr.setAnchor(ArticulationAnchor.TOP);
                        }
                        else {
                            atr.setAnchor(ArticulationAnchor.BOTTOM);
                        }
                        atr.setPropertyFlags(Pid.ARTICULATION_ANCHOR, PropertyFlags.UNSTYLED);
                    }
                    atr.setParent(this);
                    atr.setTrack(this.track());
                    // Immediately add if the chord has no existing articulations, toggle otherwise...
                    if (this.m_articulations.length === 0) {
                        this.score().undoAddElement(atr);
                    }
                    else {
                        this.score().toggleArticulation(this, atr);
                    }
                }
                return atr;
            }
            case ElementType.CHORDLINE:
                e.setParent(this);
                e.setTrack(this.track());
                this.score().undoAddElement(e);
                break;
            case ElementType.TREMOLO_SINGLECHORD:
                if (this.tremoloSingleChord()) {
                    const sameType = (e.subtype() === this.tremoloSingleChord().subtype());
                    this.score().undoRemoveElement(this.tremoloSingleChord());
                    if (sameType) {
                        return null;
                    }
                }
                e.setParent(this);
                e.setTrack(this.track());
                this.score().undoAddElement(e);
                break;
            // TODO(port): TREMOLO_TWOCHORD (find the second chord, TremoloTwoChord::setChords)
            case ElementType.ARPEGGIO:
            case ElementType.CHORD_BRACKET: {
                const a = e;
                if (this.arpeggio() && a.isArpeggio()) {
                    this.score().undoRemoveElement(this.arpeggio());
                }
                a.setTrack(this.track());
                a.setParent(this);
                this.score().undoAddElement(a);
                return e;
            }
            default:
                return super.drop(data);
        }
        return null;
    }
    upPos() { return this.upNote().pos().y(); }
    downPos() { return this.downNote().pos().y(); }
    pagePos() {
        if (!this.isGrace()) {
            return super.pagePos();
        }
        const p = this.pos();
        if (!this.explicitParent()) {
            return p;
        }
        p.setX(this.pageX());
        const pc = this.explicitParent();
        const system = pc.segment().system();
        if (!system) {
            return p;
        }
        p.setY(p.y() + system.staffYpage(this.vStaffIdx()) + this.staffOffsetY());
        return p;
    }
    cmdUpdateNotes(as, staffIdx) {
        const st = this.staff();
        let staffGroup = st.staffTypeForElement(this).group();
        if (staffGroup === StaffGroup.TAB) {
            const tick = this.tick();
            const stringData = this.part().stringData(tick, st.idx());
            for (const ch of this.graceNotes()) {
                stringData.fretChords(ch);
            }
            stringData.fretChords(this);
            return;
        }
        else {
            staffGroup = st.part().instrument(this.tick()).useDrumset() ? StaffGroup.PERCUSSION : StaffGroup.STANDARD;
        }
        if (staffGroup === StaffGroup.STANDARD) {
            for (const ch of [...this.graceNotesBefore()]) {
                if (ch.vStaffIdx() !== staffIdx) {
                    continue;
                }
                for (const note of [...ch.notes()]) {
                    note.updateAccidental(as);
                }
                ch.sortNotes();
            }
            if (this.vStaffIdx() === staffIdx) {
                for (const note of [...this.notes()]) {
                    const tb = note.tieBack();
                    if (tb && !note.incomingPartialTie() && tb.startNote() && note.tpc() === tb.startNote().tpc()) {
                        // same pitch
                        const acc = note.accidental();
                        if (acc && acc.role() === AccidentalRole.AUTO) {
                            note.remove(acc);
                        }
                    }
                    note.updateAccidental(as);
                }
                for (const art of this.m_articulations) {
                    if (!art.isOrnament()) {
                        continue;
                    }
                    art.computeNotesAboveAndBelow(as);
                }
                for (const spanner of this.m_startingSpanners) {
                    if (spanner.isTrill()) {
                        const ornament = spanner.ornament();
                        if (ornament) {
                            ornament.setParent(this);
                            ornament.computeNotesAboveAndBelow(as);
                        }
                    }
                }
                this.sortNotes();
            }
            for (const ch of [...this.graceNotesAfter()]) {
                if (ch.vStaffIdx() !== staffIdx) {
                    continue;
                }
                for (const note of [...ch.notes()]) {
                    note.updateAccidental(as);
                }
                ch.sortNotes();
            }
        }
        else if (staffGroup === StaffGroup.PERCUSSION) {
            const instrument = this.part().instrument(this.tick());
            updatePercussionNotes(this, instrument.drumset());
            this.sortNotes();
        }
    }
    noteType() { return this.m_noteType; }
    setNoteType(t) {
        this.m_noteType = t;
        this.m_showStemSlash = this.m_noteType === NoteType.ACCIACCATURA;
    }
    isGrace() { return this.m_noteType !== NoteType.NORMAL; }
    toGraceAfter() {
        switch (this.noteType()) {
            case NoteType.APPOGGIATURA:
                this.setNoteType(NoteType.GRACE8_AFTER);
                break;
            case NoteType.GRACE16:
                this.setNoteType(NoteType.GRACE16_AFTER);
                break;
            case NoteType.GRACE32:
                this.setNoteType(NoteType.GRACE32_AFTER);
                break;
            default: break;
        }
    }
    isGraceBefore() {
        return (this.m_noteType & (NoteType.ACCIACCATURA | NoteType.APPOGGIATURA | NoteType.GRACE4 | NoteType.GRACE16
            | NoteType.GRACE32)) !== 0;
    }
    isGraceAfter() {
        return (this.m_noteType & (NoteType.GRACE8_AFTER | NoteType.GRACE16_AFTER | NoteType.GRACE32_AFTER)) !== 0;
    }
    isPreBendOrGraceBendStart() {
        if (!this.isGrace()) {
            return false;
        }
        for (const note of this.m_notes) {
            const gb = note.bendFor();
            if (gb && (gb.bendType() === GuitarBendType.PRE_BEND || gb.bendType() === GuitarBendType.GRACE_NOTE_BEND
                || gb.bendType() === GuitarBendType.PRE_DIVE)) {
                return true;
            }
        }
        return false;
    }
    isGraceBendEnd() {
        if (this.isGrace() || this.m_graceNotes.length === 0) {
            return false;
        }
        for (const note of this.m_notes) {
            const bendBack = note.bendBack();
            if (bendBack && bendBack.bendType() === GuitarBendType.GRACE_NOTE_BEND) {
                return true;
            }
        }
        return false;
    }
    isTrillCueNote() { return this.m_isTrillCueNote; }
    setIsTrillCueNote(v) { this.m_isTrillCueNote = v; }
    setTrack(val) {
        super.setTrack(val);
        const f = (e) => e.setTrack(val);
        if (this.m_hook) {
            f(this.m_hook);
        }
        if (this.m_stem) {
            f(this.m_stem);
        }
        if (this.m_stemSlash) {
            f(this.m_stemSlash);
        }
        if (this.m_arpeggio) {
            f(this.m_arpeggio);
        }
        if (this.m_tremoloTwoChord) {
            f(this.m_tremoloTwoChord);
        }
        if (this.m_tremoloSingleChord) {
            f(this.m_tremoloSingleChord);
        }
        for (const ll of this.m_ledgerLines) {
            f(ll);
        }
        for (const a of this.m_articulations) {
            f(a);
        }
        for (const n of this.m_notes) {
            f(n);
        }
        for (const c of this.m_graceNotes) {
            f(c);
        }
    }
    dotPosX() { return this.m_dotPosX; }
    setDotPosX(x) { this.m_dotPosX = x; }
    noStem() { return this.m_noStem; }
    setNoStem(val) { this.m_noStem = val; }
    spaceLw() { return this.m_spaceLw; }
    setSpaceLw(lw) { this.m_spaceLw = lw; }
    spaceRw() { return this.m_spaceRw; }
    setSpaceRw(rw) { this.m_spaceRw = rw; }
    combineVoice() { return this.m_combineVoice; }
    setCombineVoice(v) { this.m_combineVoice = v; }
    shouldCombineVoice() {
        return this.combineVoice() === AutoOnOff.ON
            || (this.combineVoice() === AutoOnOff.AUTO && this.style().styleB(Sid.combineVoice));
    }
    static combineVoices(chord1, chord2) {
        return chord1.shouldCombineVoice() && chord2.shouldCombineVoice();
    }
    /** Set contents of all NoteEventLists for all notes in the chord. */
    setNoteEventLists(ell) {
        if (!this.notes().length) {
            return;
        }
        if (ell.length !== this.notes().length) {
            return;
        }
        for (let i = 0; i < ell.length; i++) {
            this.notes()[i].setPlayEvents(ell[i]);
        }
    }
    playEventType() { return this.m_playEventType; }
    setPlayEventType(v) { this.m_playEventType = v; }
    /**
     * Now every related to chord element has it's own "PLAY" property,
     * However, there is no way to control these properties outside the scope of the chord since the new inspector.
     * So we'll use a chord as a proxy entity for "PLAY" property handling
     */
    isChordPlayable() {
        if (this.m_notes.length) {
            if (this.m_notes[0].isPreBendOrDiveStart()) {
                return false;
            }
            return this.m_notes[0].getProperty(Pid.PLAY);
        }
        else if (this.tremoloTwoChord()) {
            return this.tremoloTwoChord().getProperty(Pid.PLAY);
        }
        else if (this.tremoloSingleChord()) {
            return this.tremoloSingleChord().getProperty(Pid.PLAY);
        }
        else if (this.m_arpeggio) {
            return this.m_arpeggio.getProperty(Pid.PLAY);
        }
        return false;
    }
    /**
     * C++ changes the PLAY property of the notes, arpeggio and tremolos with undoChangeProperty (from within
     * setProperty); here they are set directly: the chord's own ChangeProperty restores them on undo.
     */
    setIsChordPlayable(isPlayable) {
        for (const note of this.m_notes) {
            note.setProperty(Pid.PLAY, isPlayable);
        }
        if (this.m_arpeggio) {
            this.m_arpeggio.setProperty(Pid.PLAY, isPlayable);
        }
        if (this.tremoloTwoChord()) {
            this.tremoloTwoChord().setProperty(Pid.PLAY, isPlayable);
        }
        if (this.tremoloSingleChord()) {
            this.tremoloSingleChord().setProperty(Pid.PLAY, isPlayable);
        }
        this.triggerLayout();
    }
    articulations() { return this.m_articulations; }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.NO_STEM: return this.noStem();
            case Pid.SHOW_STEM_SLASH: return this.showStemSlash();
            case Pid.STEM_DIRECTION: return this.stemDirection();
            case Pid.PLAY: return this.isChordPlayable();
            case Pid.COMBINE_VOICE: return this.combineVoice();
            case Pid.VISIBLE: return true; // Chord cannot be set invisible, only its elements can
            default:
                return super.getProperty(propertyId);
        }
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.NO_STEM: return false;
            case Pid.SHOW_STEM_SLASH: return this.noteType() === NoteType.ACCIACCATURA;
            case Pid.STEM_DIRECTION: return DirectionV.AUTO;
            case Pid.PLAY: return true;
            case Pid.COMBINE_VOICE: return AutoOnOff.AUTO;
            default:
                return super.propertyDefault(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.NO_STEM:
                this.setNoStem(!!v);
                break;
            case Pid.SHOW_STEM_SLASH:
                this.setShowStemSlash(!!v);
                break;
            case Pid.STEM_DIRECTION:
                this.setStemDirection(v);
                break;
            case Pid.PLAY:
                this.setIsChordPlayable(!!v);
                break;
            case Pid.COMBINE_VOICE:
                this.setCombineVoice(v);
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    segment() {
        let e = this.parentItem();
        for (; e && !e.isSegment(); e = e.parentItem()) {
            // nothing
        }
        return e;
    }
    measure() {
        let e = this.parentItem();
        for (; e && !e.isMeasure(); e = e.parentItem()) {
            // nothing
        }
        return e;
    }
    sortNotes() { sortByNoteIsBefore(this.m_notes); }
    nextTiedChord(backwards = false, sameSize = true) {
        const nextSeg = backwards ? this.segment().prev1(SegmentType.ChordRest) : this.segment().next1(SegmentType.ChordRest);
        if (!nextSeg) {
            return null;
        }
        const nextCR = nextSeg.nextChordRest(this.track(), backwards);
        if (!nextCR || !nextCR.isChord()) {
            return null;
        }
        const next = nextCR;
        if (sameSize && this.notes().length !== next.notes().length) {
            return null; // sizes don't match so some notes can't be tied
        }
        if (this.tuplet() !== next.tuplet()) {
            return null; // next chord belongs to a different tuplet
        }
        for (const n of this.m_notes) {
            const tie = backwards ? n.tieBack() : n.tieFor();
            if (!tie) {
                return null; // not tied
            }
            const nn = backwards ? tie.startNote() : tie.endNote();
            if (!nn || nn.chord() !== next) {
                return null; // tied to note in wrong voice, or tied over rest
            }
        }
        return next; // all notes in this chord are tied to notes in next chord
    }
    endTickIncludingTied() {
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        let lastTied = this;
        for (;;) {
            const next = lastTied.nextTiedChord();
            if (!next) {
                break;
            }
            lastTied = next;
        }
        return lastTied.endTick();
    }
    allowKerningAbove() { return this.m_allowKerningAbove; }
    allowKerningBelow() { return this.m_allowKerningBelow; }
    computeKerningExceptions() {
        this.m_allowKerningAbove = true;
        this.m_allowKerningBelow = true;
        for (const art of this.m_articulations) {
            if (art.up()) {
                this.m_allowKerningAbove = false;
            }
            else {
                this.m_allowKerningBelow = false;
            }
        }
        if ((this.m_startEndSlurs.startUp || this.m_startEndSlurs.endUp) && !this.ldata().up) {
            this.m_allowKerningAbove = false;
        }
        if ((this.m_startEndSlurs.startDown || this.m_startEndSlurs.endDown) && this.ldata().up) {
            this.m_allowKerningBelow = false;
        }
    }
    findOrnament(forPlayback = false) {
        for (const art of this.m_articulations) {
            if (art.isOrnament()) {
                return art;
            }
        }
        for (const spanner of this.m_startingSpanners) {
            if (spanner.isTrill()) {
                return spanner.ornament();
            }
        }
        if (forPlayback) {
            for (const spanner of this.m_endingSpanners) {
                if (spanner.isTrill()) {
                    return spanner.ornament();
                }
            }
        }
        return null;
    }
    startingSpanners() { return this.m_startingSpanners; }
    endingSpanners() { return this.m_endingSpanners; }
    addStartingSpanner(s) { this.m_startingSpanners.add(s); }
    removeStartingSpanner(s) { this.m_startingSpanners.delete(s); }
    addEndingSpanner(s) { this.m_endingSpanners.add(s); }
    removeEndingSpanner(s) { this.m_endingSpanners.delete(s); }
    shouldHaveStem() {
        const staff = this.staff();
        const staffType = staff ? staff.staffTypeForElement(this) : null;
        return !this.m_noStem
            && this.durationType().hasStem()
            && !(this.durationType().type() === DurationType.V_HALF && staffType && staffType.isTabStaff()
                && staffType.minimStyle() === 0 /* NONE */)
            && !(this.explicitParent() && this.measure() && this.measure().stemless(this.staffIdx()))
            && !(staffType && staffType.isTabStaff() && staffType.stemless());
    }
    shouldHaveHook() {
        return this.shouldHaveStem()
            && this.durationType().hooks() > 0
            && !this.beam()
            && !this.tremoloTwoChord();
    }
    createStem() {
        const stem = chordFactories.createStem(this);
        stem.setParent(this);
        stem.setGenerated(true);
        this.add(stem);
    }
    removeStem() {
        if (this.m_stem) {
            this.remove(this.m_stem);
        }
        if (this.m_hook) {
            this.remove(this.m_hook);
        }
        if (this.m_stemSlash) {
            this.remove(this.m_stemSlash);
        }
    }
    createHook() {
        const hook = chordFactories.createHook(this);
        hook.setParent(this);
        hook.setGenerated(true);
        this.add(hook);
    }
    startEndSlurs() { return this.m_startEndSlurs; }
    allNotesTiedToNext() {
        let tiedChord = null;
        for (const note of this.m_notes) {
            const tf = note.tieFor();
            if (!tf) {
                return false;
            }
            const endNote = tf.endNote();
            const endChord = endNote ? endNote.chord() : null;
            if (!endChord) {
                return false;
            }
            if (!tiedChord) {
                tiedChord = endChord;
                continue;
            }
            if (endChord !== tiedChord) {
                return false;
            }
        }
        return true;
    }
    scanElements(func) {
        for (const a of this.m_articulations) {
            a.scanElements(func);
        }
        if (this.m_hook) {
            func(this.m_hook);
        }
        if (this.m_stem) {
            func(this.m_stem);
        }
        if (this.m_stemSlash) {
            func(this.m_stemSlash);
        }
        if (this.m_arpeggio) {
            func(this.m_arpeggio);
        }
        if (this.m_tremoloTwoChord && (this.tremoloChordType() !== TremoloChordType.TremoloSecondChord)) {
            func(this.m_tremoloTwoChord);
        }
        if (this.m_tremoloSingleChord) {
            func(this.m_tremoloSingleChord);
        }
        const st = this.staff();
        if ((st && st.showLedgerLines(this.tick())) || !st) { // also for palette
            for (const ll of this.m_ledgerLines) {
                func(ll);
            }
        }
        for (const note of this.m_notes) {
            note.scanElements(func);
        }
        for (const chord of this.m_graceNotes) {
            chord.scanElements(func);
        }
        for (const e of this.el()) {
            e.scanElements(func);
        }
        for (const p of this.m_noteParens) {
            p.leftParen().scanElements(func);
            p.rightParen().scanElements(func);
        }
        super.scanElements(func);
    }
    /** slash notation: the chord as a slash on the middle line (stemless if asked), or back to normal */
    setSlash(flag, stemless) {
        let line = 0;
        let head = NoteHeadGroup.HEAD_SLASH;
        if (!flag) {
            // restore to normal
            this.undoChangeProperty(Pid.NO_STEM, false);
            this.undoChangeProperty(Pid.SMALL, false);
            this.undoChangeProperty(Pid.OFFSET, new PointF());
            for (const n of this.m_notes) {
                n.undoChangeProperty(Pid.HEAD_GROUP, NoteHeadGroup.HEAD_NORMAL);
                n.undoChangeProperty(Pid.FIXED, false);
                n.undoChangeProperty(Pid.FIXED_LINE, 0);
                n.undoChangeProperty(Pid.PLAY, true);
                n.undoChangeProperty(Pid.VISIBLE, true);
                for (const dot of n.dots()) {
                    dot.undoChangeProperty(Pid.VISIBLE, true);
                }
                if (this.staff().isDrumStaff(this.tick())) {
                    const ds = this.part().instrument(this.tick()).drumset();
                    const pitch = n.pitch();
                    if (ds && ds.isValid(pitch)) {
                        this.undoChangeProperty(Pid.STEM_DIRECTION, ds.stemDirection(pitch));
                        n.undoChangeProperty(Pid.HEAD_GROUP, ds.noteHead(pitch));
                    }
                }
            }
            return;
        }
        // make stemless if asked
        if (stemless) {
            this.undoChangeProperty(Pid.NO_STEM, true);
            this.undoChangeProperty(Pid.BEAM_MODE, BeamMode.NONE);
        }
        const staffType = this.staffType();
        // voice-dependent attributes - line, size, offset, head
        if (this.track() % VOICES < 2) {
            // use middle line
            line = staffType.middleLine();
            this.undoChangeProperty(Pid.STEM_DIRECTION, DirectionV.DOWN);
        }
        else {
            // set small
            this.undoChangeProperty(Pid.SMALL, true);
            // set outside the staff
            let y = 0.0;
            if (this.track() % 2) {
                line = staffType.bottomLine() + 1;
                y = 0.5 * this.spatium();
                this.undoChangeProperty(Pid.STEM_DIRECTION, DirectionV.DOWN);
            }
            else {
                line = -1;
                if (!staffType.isDrumStaff()) {
                    y = -0.5 * this.spatium();
                }
                this.undoChangeProperty(Pid.STEM_DIRECTION, DirectionV.UP);
            }
            // for non-drum staves, add an additional offset
            // for drum staves, no offset, but use normal head
            if (!staffType.isDrumStaff()) {
                // undoChangeProperty(Pid::OFFSET, PointF(0.0, y));
                this.mutldata().moveY(y);
            }
            else {
                head = NoteHeadGroup.HEAD_NORMAL;
            }
        }
        const ns = this.m_notes.length;
        for (let i = 0; i < ns; ++i) {
            const n = this.m_notes[i];
            n.undoChangeProperty(Pid.HEAD_GROUP, head);
            n.undoChangeProperty(Pid.FIXED, true);
            n.undoChangeProperty(Pid.FIXED_LINE, line);
            n.undoChangeProperty(Pid.PLAY, false);
            // hide all but first notehead
            if (i) {
                n.undoChangeProperty(Pid.VISIBLE, false);
                for (const dot of n.dots()) {
                    dot.undoChangeProperty(Pid.VISIBLE, false);
                }
            }
        }
    }
}
// ---------------------------------------------------------------------------------
// navigate.cpp
// ---------------------------------------------------------------------------------
export function nextChordRest(cr, skipGrace = false) {
    if (!cr) {
        return null;
    }
    if (cr.isGrace()) {
        const c = cr;
        const pc = cr.explicitParent();
        if (skipGrace) {
            cr = pc;
        }
        else if (cr.isGraceBefore()) {
            const group = pc.graceNotesBefore().chords();
            const i = group.indexOf(c);
            if (i < 0) {
                return null;
            }
            if (i + 1 < group.length) {
                return group[i + 1];
            }
            // if this was last grace note before, return parent
            return pc;
        }
        else {
            const group = pc.graceNotesAfter().chords();
            const i = group.indexOf(c);
            if (i < 0) {
                return null;
            }
            if (i + 1 < group.length) {
                return group[i + 1];
            }
            // if this was last grace note after, fall through to find next main note
            cr = pc;
        }
    }
    else if (cr.isChord() && !skipGrace) {
        const c = cr;
        if (c.graceNotes().length) {
            const group = c.graceNotesAfter();
            if (!group.empty()) {
                return group.front();
            }
        }
    }
    const track = cr.track();
    const st = SegmentType.ChordRest;
    for (let seg = cr.segment().next1MM(st); seg; seg = seg.next1MM(st)) {
        const e = seg.element(track);
        if (e) {
            if (e.isRest() && e.measure().isMeasureRepeatGroup(Math.trunc(track / 4))) {
                continue; // these rests are not shown, skip them
            }
            if (e.isChord() && !skipGrace) {
                const c = e;
                if (c.graceNotes().length) {
                    const group = c.graceNotesBefore();
                    if (!group.empty()) {
                        return group.front();
                    }
                }
            }
            return e;
        }
    }
    return null;
}
export function prevChordRest(cr, skipGrace = false) {
    if (!cr) {
        return null;
    }
    if (cr.isGrace()) {
        const c = cr;
        const pc = cr.explicitParent();
        if (skipGrace) {
            cr = pc;
        }
        else if (cr.isGraceBefore()) {
            const group = pc.graceNotesBefore().chords();
            const i = group.indexOf(c);
            if (i < 0) {
                return null;
            }
            if (i > 0) {
                return group[i - 1];
            }
            // if this was first grace note before, fall through to find previous main note
            cr = pc;
        }
        else {
            const group = pc.graceNotesAfter().chords();
            const i = group.indexOf(c);
            if (i < 0) {
                return null;
            }
            if (i > 0) {
                return group[i - 1];
            }
            // if this was first grace note after, return parent
            return pc;
        }
    }
    else if (cr.isChord() && !skipGrace) {
        const group = cr.graceNotesBefore();
        if (!group.empty()) {
            return group.back();
        }
    }
    const track = cr.track();
    const st = SegmentType.ChordRest;
    for (let seg = cr.segment().prev1MM(st); seg; seg = seg.prev1MM(st)) {
        const e = seg.element(track);
        if (e) {
            if (e.isRest() && e.measure().isMeasureRepeatGroup(Math.trunc(track / 4))) {
                continue;
            }
            if (e.isChord() && !skipGrace) {
                const group = e.graceNotesAfter();
                if (!group.empty()) {
                    return group.back();
                }
            }
            return e;
        }
    }
    return null;
}
/** dom/utils.cpp updatePercussionNotes */
export function updatePercussionNotes(c, drumset) {
    for (const ch of c.graceNotes()) {
        updatePercussionNotes(ch, drumset);
    }
    for (const note of [...c.notes()]) {
        if (!drumset) {
            note.setLine(0);
        }
        else {
            const pitch = note.pitch();
            if (!drumset.isValid(pitch)) {
                note.setLine(0);
            }
            else if (!note.fixed()) {
                note.undoChangeProperty(Pid.HEAD_GROUP, drumset.noteHead(pitch));
                note.setLine(drumset.line(pitch));
            }
        }
    }
}
