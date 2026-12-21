/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/note.h/.cpp
 *
 * TODO(port): tablature frets, drumsets, guitar bends, jump points, editing/dragging
 */
import { NoteEvent } from './noteevent.js';
import { NoteVal } from './input.js';
import { PointF } from '../../framework/draw/types/geometry.js';
import { Fraction } from '../types/fraction.js';
import { SmuflAnchorId, SymId } from '../types/symid.js';
import { AccidentalRole, AccidentalVal, CapoTransposeMode, DirectionH, DirectionV, ElementType, GuitarBendType, Key, NoteHeadGroup, NoteHeadScheme, NoteHeadType, INVALID_FRET_INDEX, INVALID_STRING_INDEX, ParenthesesMode, VeloType, VOICES, } from '../types/types.js';
import { RealIsEqual, RealIsNull } from '../../framework/global/realfn.js';
import { Sid } from '../style/styledef.js';
import { TConv } from '../types/typesconv.js';
import { Transpose } from '../editing/transpose.js';
import { EngravingItem, ElementFlag, LayoutData } from './engravingitem.js';
import { Pid } from './property.js';
import { Interval } from './interval.js';
import { NOTE_HEADS } from './noteheadsdata.js';
import { Prefer, STEP_DELTA_OCTAVE, TPC_DELTA_SEMITONE, Tpc, absStep2pitchByKey, clampEnharmonic, clampPitch, pitch2absStepByKey, pitch2tpc, pitchIsValid, step2tpcByKey, tpc2alter, tpc2alterByKey, tpc2degree, tpc2pitch, tpc2stepName, tpcIsValid, tpcUserName as tpcUserNameOf, } from './pitchspelling.js';
import { absStep, relStep } from './utils.js';
import { NoteType } from './chordrest.js';
import { BagpipeEmbellishment } from './bagpembell.js';
import { Constants } from '../types/constants.js';
import { KeyboardModifier } from '../editing/editdata.js';
import { FontMetrics } from '../../framework/draw/fontmetrics.js';
import { ParenthesizeTiedFret, ShowTiedFret } from './stafftype.js';
import { arg, mtrc } from '../../framework/global/translation.js';
// (imports of the drag section)
import { RectF } from '../../framework/draw/types/geometry.js';
import { Spatium } from '../types/dimension.js';
import { lrint } from '../../framework/global/realfn.js';
import { absStepFromLine, step2pitch } from './utils.js';
import { step2tpc } from './pitchspelling.js';
import { ElementEditData, EditDataType } from '../editing/elementeditdata.js';
import { linkHooks } from './engravingobject.js';
export const INVALID_LINE = -10000;
/** factories registered by the corresponding modules (avoid runtime import cycles) */
export const noteFactories = {};
export var SlideType;
(function (SlideType) {
    SlideType[SlideType["Undefined"] = 0] = "Undefined";
    SlideType[SlideType["UpToNote"] = 1] = "UpToNote";
    SlideType[SlideType["DownToNote"] = 2] = "DownToNote";
    SlideType[SlideType["UpFromNote"] = 3] = "UpFromNote";
    SlideType[SlideType["DownFromNote"] = 4] = "DownFromNote";
})(SlideType || (SlideType = {}));
export var DisplayFretOption;
(function (DisplayFretOption) {
    DisplayFretOption[DisplayFretOption["Hide"] = -1] = "Hide";
    DisplayFretOption[DisplayFretOption["NoHarmonic"] = 0] = "NoHarmonic";
    DisplayFretOption[DisplayFretOption["NaturalHarmonic"] = 1] = "NaturalHarmonic";
    DisplayFretOption[DisplayFretOption["ArtificialHarmonic"] = 2] = "ArtificialHarmonic";
})(DisplayFretOption || (DisplayFretOption = {}));
// LINE ATTACHMENT POINT
// Represents the attachment point of any line (tie, slur, glissando...)
// with respect to the note. Each note can hold a vector of line attach points, which
// it may use to make spacing decision with the surrounding items.
export class LineAttachPoint {
    m_line;
    m_start;
    m_pos;
    constructor(m_line, x, y, m_start) {
        this.m_line = m_line;
        this.m_start = m_start;
        this.m_pos = new PointF(x, y);
    }
    line() { return this.m_line; }
    pos() { return this.m_pos.clone(); }
    start() { return this.m_start; }
}
/** set by editing/editchord.ts (C++ EditChord::addChordParentheses; avoids an import cycle) */
export const noteParenthesesHooks = {};
export class NoteLayoutData extends LayoutData {
    useTablature = false;
    cachedNoteheadSym = SymId.noSym; // use in draw to avoid recomputing at every update
    cachedSymNull = SymId.noSym; // additional symbol for some transparent notehead
    mirror = false; // True if note is mirrored at stem.
    hasGeneratedParens = false;
}
export class Note extends EngravingItem {
    m_ghost = false;
    m_overrideBendVisibilityRules = false;
    m_deadNote = false;
    m_isTrillCueNote = false;
    m_hidden = false; // marks this note as the hidden one if there are overlapping notes
    m_dotsHidden = false;
    m_lineAttachPoints = [];
    m_fretConflict = false;
    m_isSmall = false;
    m_play = true;
    m_fixed = false; // for slash notation
    m_hideGeneratedParens = false;
    m_slideToType = SlideType.Undefined;
    m_slideFromType = SlideType.Undefined;
    m_userMirror = DirectionH.AUTO;
    m_userDotPosition = DirectionV.AUTO;
    m_dotPosition = DirectionV.AUTO; // used as an intermediate step when resolving dot conflicts
    m_headScheme = NoteHeadScheme.HEAD_AUTO;
    m_headGroup = NoteHeadGroup.HEAD_NORMAL;
    m_headType = NoteHeadType.HEAD_AUTO;
    m_veloType = VeloType.USER_VAL;
    m_offTimeType = 0;
    m_onTimeType = 0;
    m_subchannel = 0;
    m_harmonicPitchOffset = 0;
    m_line = INVALID_LINE; // y-Position; 0 - top line.
    m_fret = -1; // for tablature view
    m_harmonicFret = -1.0;
    m_displayFret = DisplayFretOption.NoHarmonic;
    m_string = -1;
    m_tpc = [Tpc.TPC_INVALID, Tpc.TPC_INVALID]; // tonal pitch class (concert/transposing)
    m_pitch = 0; // Note pitch as midi value (0 - 127).
    m_centOffset = 0.0;
    m_userVelocity = 0;
    m_fixedLine = 0;
    m_tuning = 0.0;
    m_accidental = null;
    m_tieFor = null;
    m_tieBack = null;
    m_harmonic = false;
    m_hasParens = false;
    m_el = []; // fingering, other text, symbols or images
    m_playEvents = [new NoteEvent()]; // add default play event
    m_dots = [];
    m_spannerFor = [];
    m_spannerBack = [];
    m_fretString = '';
    constructor(parent) {
        super(ElementType.NOTE, parent, ElementFlag.MOVABLE);
    }
    /**
     * C++ copy constructor Note(const Note&, bool link): accidental, attached elements, dots and outgoing ties are
     * copied (with link: linked to the original's)
     */
    onCloned(original) {
        super.onCloned(original);
        const link = this.isLinkedCopy(original);
        if (link) {
            linkHooks.undoLink(this, original);
        }
        this.m_accidental = null;
        this.m_el = [];
        this.m_dots = [];
        this.m_playEvents = original.m_playEvents.map(e => e.clone());
        this.m_tieFor = null;
        this.m_tieBack = null;
        this.m_spannerFor = [];
        this.m_spannerBack = [];
        if (original.m_accidental) {
            this.add(original.m_accidental.clone());
        }
        // types in m_el: SYMBOL, IMAGE, FINGERING, TEXT, BEND
        const stf = this.staff();
        const tabFingering = stf ? stf.staffTypeForElement(this).showTabFingering() : false;
        for (const e of original.m_el) {
            if (e.isFingering() && stf && stf.isTabStaff(this.tick()) && !tabFingering) { // tablature has no fingering
                continue;
            }
            const ce = e.clone();
            this.add(ce);
            if (link) {
                linkHooks.undoLink(ce, e);
            }
        }
        if (original.laissezVib() || original.outgoingPartialTie()) {
            const t = original.m_tieFor.clone();
            t.setParent(this);
            t.setStartNote(this);
            t.setTick(this.tick());
            this.setTieFor(t);
            if (link) {
                linkHooks.undoLink(t, original.m_tieFor);
            }
        }
        else if (original.m_tieFor) {
            const t = original.m_tieFor.clone();
            t.setStartNote(this);
            t.setTick(this.tick());
            t.setEndNote(null);
            this.m_tieFor = t;
        }
        if (original.incomingPartialTie()) {
            const t = original.m_tieBack.clone();
            t.setParent(this);
            t.setEndNote(this);
            t.setTick(this.tick());
            this.setTieBack(t);
            if (link) {
                linkHooks.undoLink(t, original.m_tieBack);
            }
        }
        for (const dot of original.m_dots) {
            this.add(dot.clone());
        }
    }
    createLayoutData() { return new NoteLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    chord() { return this.explicitParent(); }
    mag() {
        const ch = this.explicitParent() ? this.chord() : null;
        let m = ch ? ch.mag() : 1.0;
        if (this.m_isSmall) {
            m *= this.style().styleD(Sid.smallNoteMag);
        }
        return m;
    }
    elementBase() { return this.parentItem(); }
    // ---------------------------------------------------------
    //   noteHead
    // ---------------------------------------------------------
    static noteHeadSym(direction, group, t, tpc, key = Key.C, scheme = NoteHeadScheme.HEAD_NORMAL) {
        if (tpc === undefined || scheme === NoteHeadScheme.HEAD_NORMAL) {
            return NOTE_HEADS[direction][group][t];
        }
        if (scheme === NoteHeadScheme.HEAD_PITCHNAME || scheme === NoteHeadScheme.HEAD_PITCHNAME_GERMAN
            || scheme === NoteHeadScheme.HEAD_PITCHNAME_NO_ACCIDENTALS
            || scheme === NoteHeadScheme.HEAD_PITCHNAME_GERMAN_NO_ACCIDENTALS) {
            const noAcc = scheme === NoteHeadScheme.HEAD_PITCHNAME_NO_ACCIDENTALS
                || scheme === NoteHeadScheme.HEAD_PITCHNAME_GERMAN_NO_ACCIDENTALS;
            const german = scheme === NoteHeadScheme.HEAD_PITCHNAME_GERMAN
                || scheme === NoteHeadScheme.HEAD_PITCHNAME_GERMAN_NO_ACCIDENTALS;
            const G = NoteHeadGroup;
            const table = {
                [Tpc.TPC_A]: G.HEAD_A,
                [Tpc.TPC_B]: german ? G.HEAD_H : G.HEAD_B,
                [Tpc.TPC_C]: G.HEAD_C,
                [Tpc.TPC_D]: G.HEAD_D,
                [Tpc.TPC_E]: G.HEAD_E,
                [Tpc.TPC_F]: G.HEAD_F,
                [Tpc.TPC_G]: G.HEAD_G,
                [Tpc.TPC_A_S]: noAcc ? G.HEAD_A : G.HEAD_A_SHARP,
                [Tpc.TPC_B_S]: noAcc ? (german ? G.HEAD_H : G.HEAD_B) : (german ? G.HEAD_H_SHARP : G.HEAD_B_SHARP),
                [Tpc.TPC_C_S]: noAcc ? G.HEAD_C : G.HEAD_C_SHARP,
                [Tpc.TPC_D_S]: noAcc ? G.HEAD_D : G.HEAD_D_SHARP,
                [Tpc.TPC_E_S]: noAcc ? G.HEAD_E : G.HEAD_E_SHARP,
                [Tpc.TPC_F_S]: noAcc ? G.HEAD_F : G.HEAD_F_SHARP,
                [Tpc.TPC_G_S]: noAcc ? G.HEAD_G : G.HEAD_G_SHARP,
                [Tpc.TPC_A_B]: noAcc ? G.HEAD_A : G.HEAD_A_FLAT,
                [Tpc.TPC_B_B]: noAcc ? G.HEAD_B : (german ? G.HEAD_B : G.HEAD_B_FLAT),
                [Tpc.TPC_C_B]: noAcc ? G.HEAD_C : G.HEAD_C_FLAT,
                [Tpc.TPC_D_B]: noAcc ? G.HEAD_D : G.HEAD_D_FLAT,
                [Tpc.TPC_E_B]: noAcc ? G.HEAD_E : G.HEAD_E_FLAT,
                [Tpc.TPC_F_B]: noAcc ? G.HEAD_F : G.HEAD_F_FLAT,
                [Tpc.TPC_G_B]: noAcc ? G.HEAD_G : G.HEAD_G_FLAT,
            };
            group = table[tpc] ?? group;
        }
        else if (scheme === NoteHeadScheme.HEAD_SHAPE_NOTE_4) {
            switch (tpc2degree(tpc, key)) {
                case 0:
                case 3:
                    group = NoteHeadGroup.HEAD_FA;
                    break;
                case 1:
                case 4:
                    group = NoteHeadGroup.HEAD_SOL;
                    break;
                case 2:
                case 5:
                    group = NoteHeadGroup.HEAD_LA;
                    break;
                case 6:
                    group = NoteHeadGroup.HEAD_MI;
                    break;
            }
        }
        else if (scheme === NoteHeadScheme.HEAD_SHAPE_NOTE_7_AIKIN
            || scheme === NoteHeadScheme.HEAD_SHAPE_NOTE_7_FUNK
            || scheme === NoteHeadScheme.HEAD_SHAPE_NOTE_7_WALKER) {
            const pick = (aikin, funk, walker) => scheme === NoteHeadScheme.HEAD_SHAPE_NOTE_7_AIKIN ? aikin
                : (scheme === NoteHeadScheme.HEAD_SHAPE_NOTE_7_FUNK ? funk : walker);
            switch (tpc2degree(tpc, key)) {
                case 0:
                    group = pick(NoteHeadGroup.HEAD_DO, NoteHeadGroup.HEAD_DO_FUNK, NoteHeadGroup.HEAD_DO_WALKER);
                    break;
                case 1:
                    group = pick(NoteHeadGroup.HEAD_RE, NoteHeadGroup.HEAD_RE_FUNK, NoteHeadGroup.HEAD_RE_WALKER);
                    break;
                case 2:
                    group = NoteHeadGroup.HEAD_MI;
                    break;
                case 3:
                    group = NoteHeadGroup.HEAD_FA;
                    break;
                case 4:
                    group = NoteHeadGroup.HEAD_SOL;
                    break;
                case 5:
                    group = NoteHeadGroup.HEAD_LA;
                    break;
                case 6:
                    group = pick(NoteHeadGroup.HEAD_TI, NoteHeadGroup.HEAD_TI_FUNK, NoteHeadGroup.HEAD_TI_WALKER);
                    break;
            }
        }
        else if (scheme === NoteHeadScheme.HEAD_SOLFEGE) {
            const degree = tpc2degree(tpc, key);
            const alteration = tpc2alterByKey(tpc, key);
            const G = NoteHeadGroup;
            const table = {
                '0,0': G.HEAD_DO_NAME, '0,1': G.HEAD_DI_NAME,
                '1,-1': G.HEAD_RA_NAME, '1,0': G.HEAD_RE_NAME, '1,1': G.HEAD_RI_NAME,
                '2,-1': G.HEAD_ME_NAME, '2,0': G.HEAD_MI_NAME,
                '3,0': G.HEAD_FA_NAME, '3,1': G.HEAD_FI_NAME,
                '4,-1': G.HEAD_SE_NAME, '4,0': G.HEAD_SOL_NAME, '4,1': G.HEAD_SI_NAME,
                '5,-1': G.HEAD_LE_NAME, '5,0': G.HEAD_LA_NAME, '5,1': G.HEAD_LI_NAME,
                '6,-1': G.HEAD_TE_NAME, '6,0': G.HEAD_TI_NAME,
            };
            group = table[`${degree},${alteration}`] ?? group;
        }
        else if (scheme === NoteHeadScheme.HEAD_SOLFEGE_FIXED) {
            const G = NoteHeadGroup;
            const table = {
                C: G.HEAD_DO_NAME, D: G.HEAD_RE_NAME, E: G.HEAD_MI_NAME, F: G.HEAD_FA_NAME,
                G: G.HEAD_SOL_NAME, A: G.HEAD_LA_NAME, B: G.HEAD_SI_NAME,
            };
            group = table[tpc2stepName(tpc)] ?? group;
        }
        return NOTE_HEADS[direction][group][t];
    }
    noteHead() {
        let up;
        let ht;
        const ch = this.explicitParent() ? this.chord() : null;
        if (ch) {
            up = ch.up() ? 1 : 0;
            ht = ch.durationType().headType();
        }
        else {
            up = 1;
            ht = NoteHeadType.HEAD_QUARTER;
        }
        if (this.m_headType !== NoteHeadType.HEAD_AUTO) {
            ht = this.m_headType;
        }
        const st = ch ? ch.staff() : null;
        let headGroup = this.m_headGroup;
        if (this.m_headGroup === NoteHeadGroup.HEAD_CUSTOM) {
            if (st) {
                if (st.staffTypeForElement(ch).isDrumStaff()) {
                    const d = st.part().instrument(ch.tick()).drumset();
                    if (d) {
                        return d.noteHeads(this.m_pitch, ht);
                    }
                    return Note.noteHeadSym(up, NoteHeadGroup.HEAD_NORMAL, ht);
                }
                headGroup = NoteHeadGroup.HEAD_NORMAL;
            }
            else {
                return this.ldata().cachedNoteheadSym;
            }
        }
        let key = Key.C;
        let scheme = this.m_headScheme;
        if (st) {
            const tick = ch.tick();
            if (tick.ge(new Fraction(0, 1))) {
                key = st.key(tick);
                if (scheme === NoteHeadScheme.HEAD_AUTO) {
                    scheme = st.staffTypeForElement(ch).noteHeadScheme();
                }
            }
        }
        if (scheme === NoteHeadScheme.HEAD_AUTO) {
            scheme = NoteHeadScheme.HEAD_NORMAL;
        }
        let t = Note.noteHeadSym(up, headGroup, ht, this.tpc(), key, scheme);
        if (t === SymId.noSym) {
            t = Note.noteHeadSym(up, NoteHeadGroup.HEAD_NORMAL, ht);
        }
        return t;
    }
    headWidth() { return this.symWidth(this.noteHead()); }
    headHeight() { return this.symHeight(this.noteHead()); }
    tabHeadWidth(tab = null) {
        let val;
        if (tab && tab.isTabStaff() && this.m_fret !== INVALID_FRET_INDEX && this.m_string !== INVALID_STRING_INDEX) {
            const f = tab.fretFont().clone();
            f.setPointSizeF(tab.fretFontSize());
            val = FontMetrics.width(f, this.m_fretString) * this.magS();
        }
        else {
            val = this.headWidth();
        }
        return val;
    }
    tabHeadHeight(tab = null) {
        if (tab && this.m_fret !== INVALID_FRET_INDEX && this.m_string !== INVALID_STRING_INDEX) {
            return tab.fretBoxH() * this.magS();
        }
        return this.headHeight();
    }
    stemDownNW() { return this.symSmuflAnchor(this.noteHead(), SmuflAnchorId.stemDownNW); }
    stemUpSE() { return this.symSmuflAnchor(this.noteHead(), SmuflAnchorId.stemUpSE); }
    bboxXShift() {
        const bbox = this.score().engravingFont().bbox(this.noteHead(), this.magS());
        return bbox.bottomLeft().x();
    }
    noteheadCenterX() {
        return this.score().engravingFont().width(this.noteHead(), this.magS()) / 2 + this.bboxXShift();
    }
    bboxRightPos() {
        const bbox = this.score().engravingFont().bbox(this.noteHead(), this.magS());
        return bbox.right();
    }
    headBodyWidth() {
        const st = this.staffType();
        if (st && st.isTabStaff()) {
            return this.tabHeadWidth(st);
        }
        return this.headWidth() + 2 * this.bboxXShift();
    }
    outsideTieAttachX(up) {
        let xo = 0;
        if (this.staffType().isTabStaff()) {
            return this.x() + ((this.width() / 2) * this.mag());
        }
        if (this.m_headGroup === NoteHeadGroup.HEAD_SLASH) {
            xo = up ? this.headWidth() * 0.75 : this.headWidth() * 0.25;
            if (this.chord().durationType().hasStem()) {
                xo += this.spatium() * 0.13 * (this.chord().up() ? -this.mag() : this.mag());
            }
            return this.x() + xo;
        }
        if (this.m_headGroup === NoteHeadGroup.HEAD_SLASHED1 || this.m_headGroup === NoteHeadGroup.HEAD_SLASHED2) {
            return this.x() + ((this.headBodyWidth() / 2) * this.mag());
        }
        if (up) {
            const xNE = this.symSmuflAnchor(this.noteHead(), SmuflAnchorId.cutOutNE).x();
            const xNW = this.symSmuflAnchor(this.noteHead(), SmuflAnchorId.cutOutNW).x();
            xo = (xNE + xNW) / 2;
            if (xNE < xNW) {
                xo = 0;
            }
        }
        else {
            const xSE = this.symSmuflAnchor(this.noteHead(), SmuflAnchorId.cutOutSE).x();
            const xSW = this.symSmuflAnchor(this.noteHead(), SmuflAnchorId.cutOutSW).x();
            xo = (xSE + xSW) / 2;
            if (xSE < xSW) {
                xo = 0;
            }
        }
        if (xo > 0) {
            return this.x() + xo;
        }
        return this.x() + (this.headWidth() / 2);
    }
    headScheme() { return this.m_headScheme; }
    headGroup() { return this.m_headGroup; }
    headType() { return this.m_headType; }
    setHeadScheme(val) { this.m_headScheme = val; }
    setHeadGroup(val) { this.m_headGroup = val; }
    setHeadType(t) { this.m_headType = t; }
    subtype() { return this.m_headGroup; }
    // ---------------------------------------------------------
    //   pitch
    // ---------------------------------------------------------
    pitch() { return this.m_pitch; }
    setPitch(val, tpc1, tpc2) {
        if (tpc1 !== undefined && tpc2 !== undefined) {
            this.m_tpc[0] = tpc1;
            this.m_tpc[1] = tpc2;
        }
        this.m_pitch = val;
    }
    /** C++ Note::transposeDiatonic() */
    transposeDiatonic(interval, keepAlterations, useDoubleAccidentals) {
        // compute note current absolute step
        const tick = this.chord().segment().tick();
        const key = this.staff() ? this.staff().key(tick) : Key.C;
        const [absStep, alter] = pitch2absStepByKey(this.epitch(), this.tpc(), key);
        // get pitch and tcp corresponding to unaltered degree for this key
        let newPitch = absStep2pitchByKey(absStep + interval, key);
        let newTpc = step2tpcByKey((absStep + interval) % STEP_DELTA_OCTAVE, key);
        if (!pitchIsValid(newPitch)) {
            return false;
        }
        // if required, transfer original degree alteration to new pitch and tpc
        if (keepAlterations) {
            newPitch += alter;
            newTpc += alter * TPC_DELTA_SEMITONE;
        }
        // transpose appropriately
        let newTpc1;
        let newTpc2;
        const v = this.staff() ? this.staff().transpose(tick).clone() : new Interval(0, 0);
        if (this.concertPitch()) {
            v.flip();
            newTpc1 = clampEnharmonic(newTpc, useDoubleAccidentals);
            newTpc2 = Transpose.transposeTpc(newTpc, v, useDoubleAccidentals);
        }
        else {
            newPitch += v.chromatic;
            newTpc1 = Transpose.transposeTpc(newTpc, v, useDoubleAccidentals);
            newTpc2 = clampEnharmonic(newTpc, useDoubleAccidentals);
        }
        // check pitch is in range
        newPitch = clampPitch(newPitch, true);
        // store new data
        this.score().undoChangePitch(this, newPitch, newTpc1, newTpc2);
        return true;
    }
    /** C++ Note::transpose() */
    transpose(interval, useDoubleSharpsFlats) {
        const npitch = this.pitch() + interval.chromatic;
        if (!pitchIsValid(npitch)) {
            return false;
        }
        const ntpc1 = Transpose.transposeTpc(this.tpc1(), interval, useDoubleSharpsFlats);
        let ntpc2 = ntpc1;
        if (this.transposition()) {
            if (this.staff()) {
                const v = this.staff().transpose(this.tick()).clone();
                v.flip();
                ntpc2 = Transpose.transposeTpc(ntpc1, v, useDoubleSharpsFlats);
            }
            else {
                ntpc2 = Transpose.transposeTpc(this.tpc2(), interval, useDoubleSharpsFlats);
            }
        }
        this.score().undoChangePitch(this, npitch, ntpc1, ntpc2);
        return true;
    }
    centOffset() { return this.m_centOffset; }
    setCentOffset(v) { this.m_centOffset = v; }
    quarterToneOffset() { return Math.round(this.m_centOffset / 50); }
    /** offset added by Ottava's and Capo Fret. */
    ottaveCapoFret() {
        const ch = this.chord();
        const segmentTick = ch.segment().tick();
        const staff = this.staff();
        const capo = staff.capo(segmentTick);
        let capoFret = 0;
        if (capo.active && CapoTransposeMode.PLAYBACK_ONLY === capo.transposeMode) {
            if (capo.ignoredStrings.size === 0 || !capo.ignoredStrings.has(this.m_string)) {
                capoFret = capo.fretPosition;
            }
        }
        return staff.pitchOffset(segmentTick) + capoFret;
    }
    /** if an ottava exists in another part but has been excluded from this one, this returns the corresponding pitch offset */
    linkedOttavaPitchOffset() {
        let linkedOttavaPitchOffset = 0;
        const links = this.links();
        if (links && this.staff().pitchOffset(this.tick()) === 0) {
            for (const link of links) {
                const offset = link.staff().pitchOffset(this.tick());
                if (offset !== 0) {
                    linkedOttavaPitchOffset = offset;
                    break;
                }
            }
        }
        return linkedOttavaPitchOffset;
    }
    /** playback pitch */
    ppitch() {
        return this.m_pitch + this.ottaveCapoFret() + this.linkedOttavaPitchOffset();
    }
    /** effective pitch */
    epitch() {
        return this.m_pitch - (this.concertPitch() ? 0 : this.transposition()) + this.linkedOttavaPitchOffset();
    }
    octave() {
        return Math.trunc((this.epitch() + this.ottaveCapoFret() - tpc2alter(this.tpc())) / 12) - 1;
    }
    tuning() { return this.m_tuning; }
    setTuning(v) { this.m_tuning = v; }
    transposition() {
        const tick = this.explicitParent() ? this.chord().tick() : new Fraction(-1, 1);
        return this.staff() ? this.part().instrument(tick).transpose().chromatic : 0;
    }
    fixed() { return this.m_fixed; }
    setFixed(v) { this.m_fixed = v; }
    fixedLine() { return this.m_fixedLine; }
    setFixedLine(v) { this.m_fixedLine = v; }
    concertPitchIdx() { return this.concertPitch() ? 0 : 1; }
    tpc() { return this.m_tpc[this.concertPitchIdx()]; }
    tpc1() { return this.m_tpc[0]; } // non transposed tpc
    tpc2() { return this.m_tpc[1]; } // transposed tpc
    setTpc(v) {
        if (tpcIsValid(v)) {
            this.m_tpc[this.concertPitchIdx()] = v;
        }
    }
    setTpc1(v) { this.m_tpc[0] = v; }
    setTpc2(v) { this.m_tpc[1] = v; }
    setTpcFromPitch(prefer = Prefer.NEAREST) {
        const ch = this.explicitParent() ? this.chord() : null;
        const tick = ch ? ch.tick() : new Fraction(-1, 1);
        const v = this.staff() ? this.staff().transpose(tick) : new Interval();
        const cKey = (this.staff() && ch) ? this.staff().concertKey(ch.tick()) : Key.C;
        this.m_tpc[0] = pitch2tpc(this.m_pitch, cKey, prefer);
        if (v.isZero()) {
            this.m_tpc[1] = this.m_tpc[0];
        }
        else {
            v.flip();
            this.m_tpc[1] = Transpose.transposeTpc(this.m_tpc[0], v, true);
        }
    }
    transposeTpc(tpc) {
        const tick = this.explicitParent() ? this.chord().tick() : new Fraction(-1, 1);
        const v = this.staff().transpose(tick);
        if (v.isZero()) {
            return tpc;
        }
        if (this.concertPitch()) {
            v.flip();
        }
        return Transpose.transposeTpc(tpc, v, true);
    }
    tpc1default(p) {
        let key = Key.C;
        if (this.staff() && this.explicitParent()) {
            const tick = this.chord().tick();
            key = this.staff().concertKey(tick);
        }
        return pitch2tpc(p, key, Prefer.NEAREST);
    }
    tpc2default(p) {
        let key = Key.C;
        if (this.staff() && this.explicitParent()) {
            const tick = this.chord().tick();
            key = this.staff().key(tick);
            if (this.concertPitch()) {
                const interval = this.part().instrument(tick).transpose().clone();
                if (!interval.isZero()) {
                    interval.flip();
                    key = Transpose.transposeKey(key, interval);
                }
            }
        }
        return pitch2tpc(p - this.transposition(), key, Prefer.NEAREST);
    }
    setNval(nval, tick = new Fraction(-1, 1)) {
        this.setPitch(nval.pitch);
        this.m_userVelocity = nval.velocityOverride;
        this.m_fret = nval.fret;
        this.m_string = nval.string;
        this.m_tpc[0] = nval.tpc1;
        this.m_tpc[1] = nval.tpc2;
        if (tick.eq(new Fraction(-1, 1)) && this.explicitParent()) {
            tick = this.chord().tick();
        }
        const v = this.staff().transpose(tick);
        if (nval.tpc1 === Tpc.TPC_INVALID) {
            if (nval.tpc2 === Tpc.TPC_INVALID) {
                const key = this.staff().concertKey(tick);
                this.m_tpc[0] = pitch2tpc(nval.pitch, key, Prefer.NEAREST);
            }
            else {
                if (v.isZero()) {
                    this.m_tpc[0] = this.m_tpc[1];
                }
                else {
                    this.m_tpc[0] = Transpose.transposeTpc(this.m_tpc[1], v, true);
                }
            }
        }
        if (nval.tpc2 === Tpc.TPC_INVALID) {
            if (v.isZero()) {
                this.m_tpc[1] = this.m_tpc[0];
            }
            else {
                v.flip();
                this.m_tpc[1] = Transpose.transposeTpc(this.m_tpc[0], v, true);
            }
        }
        this.m_headGroup = nval.headGroup;
    }
    accidental() { return this.m_accidental; }
    setAccidental(a) { this.m_accidental = a; }
    accidentalType() {
        return this.m_accidental ? this.m_accidental.accidentalType() : noteFactories.accidental.NONE;
    }
    /** C++ calls Score::changeAccidental() (TODO(port): editing; only sets or removes the accidental here) */
    setAccidentalType(type) {
        if (type === noteFactories.accidental.NONE) {
            if (this.m_accidental) {
                this.remove(this.m_accidental);
            }
            return;
        }
        if (!this.m_accidental) {
            const a = noteFactories.createAccidental(this);
            a.setParent(this);
            a.setTrack(this.track());
            this.add(a);
        }
        this.m_accidental.setAccidentalType(type);
        this.m_accidental.setRole(AccidentalRole.USER);
    }
    hasAnotherStraightAboveOrBelow(above) {
        const chord = this.chord();
        if (!chord) {
            return false;
        }
        const notes = chord.notes();
        if ((above && this === notes[notes.length - 1]) || (!above && this === notes[0])) {
            return false;
        }
        const limitDiff = 0.5 * this.spatium();
        for (const note of notes) {
            if (note === this) {
                continue;
            }
            if (Math.abs(note.pos().x() - this.pos().x()) > limitDiff) {
                return false;
            }
            if ((above && note.line() < this.m_line) || (!above && note.line() > this.m_line)) {
                return true;
            }
        }
        return false;
    }
    line() { return this.fixed() ? this.m_fixedLine : this.m_line; }
    setLine(n) { this.m_line = n; }
    fret() { return this.m_fret; }
    setFret(val) { this.m_fret = val; }
    harmonicFret() { return this.m_harmonicFret; }
    setHarmonicFret(val) { this.m_harmonicFret = val; }
    displayFret() { return this.m_displayFret; }
    setDisplayFret(val) { this.m_displayFret = val; }
    fretString() { return this.m_fretString; }
    setFretString(s) { this.m_fretString = s; }
    string() { return this.m_string; }
    setString(val) { this.m_string = val; }
    isContinuationOfBend() {
        if (this.bendBack()) {
            return true;
        }
        let tie = this.tieBack();
        let note = null;
        while (tie && tie.startNote()) {
            note = tie.startNote();
            if (note.bendBack()) {
                return true;
            }
            if (tie === note.tieBack()) {
                return false;
            }
            tie = note.tieBack();
        }
        return false;
    }
    isPreBendOrDiveStart() {
        if (!this.isGrace()) {
            return false;
        }
        const bend = this.bendFor();
        if (!bend) {
            return false;
        }
        const bendType = bend.bendType();
        return bendType === GuitarBendType.PRE_BEND || bendType === GuitarBendType.PRE_DIVE;
    }
    isGraceBendStart() {
        if (!this.isGrace()) {
            return false;
        }
        const bend = this.bendFor();
        return !!bend && bend.bendType() === GuitarBendType.GRACE_NOTE_BEND;
    }
    /** Returns bend or dive going forward from this note. In the edge case of having both, returns the bend. */
    bendFor() {
        let diveFor = null;
        for (const sp of this.m_spannerFor) {
            if (!sp.isGuitarBend()) {
                continue;
            }
            const bend = sp;
            if (bend.bendType() === GuitarBendType.SCOOP) {
                continue;
            }
            if (!bend.isDive()) {
                return bend;
            }
            else {
                diveFor = bend;
            }
        }
        return diveFor;
    }
    /** Returns bend or dive going back from this note. In the edge case of having both, returns the bend. */
    bendBack() {
        let diveBack = null;
        for (const sp of this.m_spannerBack) {
            if (!sp.isGuitarBend()) {
                continue;
            }
            const bend = sp;
            if (bend.bendType() === GuitarBendType.SLIGHT_BEND || bend.bendType() === GuitarBendType.DIP) {
                continue;
            }
            if (!bend.isDive()) {
                return bend;
            }
            else {
                diveBack = bend;
            }
        }
        return diveBack;
    }
    diveFor() {
        for (const sp of this.m_spannerFor) {
            if (sp.isGuitarBend() && sp.isDive() && sp.bendType() !== GuitarBendType.SCOOP) {
                return sp;
            }
        }
        return null;
    }
    diveBack() {
        for (const sp of this.m_spannerBack) {
            if (sp.isGuitarBend() && sp.isDive() && sp.bendType() !== GuitarBendType.DIP) {
                return sp;
            }
        }
        return null;
    }
    setVisible(v) {
        super.setVisible(v);
        if (!this.explicitParent() || this.chord().noteParentheses().length === 0) {
            return;
        }
        const noteParenInfo = this.chord().findNoteParenthesisInfo(this);
        if (!noteParenInfo) {
            return;
        }
        let visible = false;
        for (const note of noteParenInfo.notes()) {
            if (note.visible()) {
                visible = true;
                break;
            }
        }
        if (noteParenInfo.leftParen()) {
            noteParenInfo.leftParen().setVisible(visible);
        }
        if (noteParenInfo.rightParen()) {
            noteParenInfo.rightParen().setVisible(visible);
        }
    }
    overrideBendVisibilityRules() { return this.m_overrideBendVisibilityRules; }
    setOverrideBendVisibilityRules(v) { this.m_overrideBendVisibilityRules = v; }
    shouldHideFret() {
        if (!this.tieBack() || this.shouldForceShowFret() || !this.staffType().isTabStaff()) {
            return false;
        }
        if (this.isContinuationOfBend() && !this.rtick().isZero()) {
            return true;
        }
        const showTiedFret = this.style().styleI(Sid.tabShowTiedFret);
        if (showTiedFret === ShowTiedFret.TIE_AND_FRET) {
            return false;
        }
        const parenthTiedFret = this.style().styleI(Sid.tabParenthesizeTiedFret);
        if (parenthTiedFret === ParenthesizeTiedFret.NEVER || !this.rtick().isZero()) {
            return true;
        }
        if (parenthTiedFret === ParenthesizeTiedFret.START_OF_MEASURE) {
            return false;
        }
        const measure = this.findMeasure();
        const isStartOfSystem = !!measure && !!measure.system() && measure.isFirstInSystem();
        return !isStartOfSystem;
    }
    shouldForceShowFret() {
        if (!this.style().styleB(Sid.parenthesizeTiedFretIfArticulation)) {
            return false;
        }
        const ch = this.chord();
        if (!ch) {
            return false;
        }
        const hasTremoloBar = () => {
            for (const item of ch.segment().annotations()) {
                if (item && item.isTremoloBar() && item.track() === this.track()) {
                    return true;
                }
            }
            return false;
        };
        const hasVibratoLine = () => {
            for (const sp of this.score().spannerMap().findOverlapping(this.tick().ticks(), ch.endTick().ticks())) {
                if (sp.isVibrato() && sp.startElement() === ch) {
                    return true;
                }
            }
            return false;
        };
        const bendF = this.bendFor();
        const startUnconnectedBend = !!bendF && !bendF.findPrecedingBend();
        const startsNonBendSpanner = this.spannerFor().length > 0 && !bendF;
        let chordHasDip = false;
        for (const note of ch.notes()) {
            for (const sp of note.spannerFor()) {
                if (sp.isGuitarBend() && sp.bendType() === GuitarBendType.DIP) {
                    chordHasDip = true;
                    break;
                }
            }
            if (chordHasDip) {
                break;
            }
        }
        return ch.articulations().length > 0 || !!ch.chordLine() || startsNonBendSpanner || startUnconnectedBend || hasTremoloBar()
            || hasVibratoLine() || chordHasDip;
    }
    updateFrettingForTiesAndBends() {
        let prevNote = null;
        if (this.m_tieBack) {
            prevNote = this.m_tieBack.startNote();
        }
        else {
            const bend = this.bendBack();
            if (bend) {
                prevNote = bend.startNote();
            }
        }
        if (!prevNote) {
            return;
        }
        this.setString(prevNote.string());
        this.setFret(prevNote.fret());
    }
    /** C++ checks configuration()->negativeFretsAllowed(), which is off by default */
    negativeFretUsed() { return false; }
    ghost() { return this.m_ghost; }
    setGhost(val) { this.m_ghost = val; }
    deadNote() { return this.m_deadNote; }
    setDeadNote(v) { this.m_deadNote = v; }
    fretConflict() { return this.m_fretConflict; }
    setFretConflict(val) { this.m_fretConflict = val; }
    harmonic() { return this.m_harmonic; }
    setHarmonic(val) { this.m_harmonic = val; }
    isSmall() { return this.m_isSmall; }
    setSmall(val) { this.m_isSmall = val; }
    play() { return this.m_play; }
    setPlay(val) { this.m_play = val; }
    // ---------------------------------------------------------
    //   children
    // ---------------------------------------------------------
    add(e) {
        if (e.explicitParent() !== this) {
            e.setParent(this);
        }
        e.setTrack(this.track());
        switch (e.type()) {
            case ElementType.NOTEDOT:
                this.m_dots.push(e);
                break;
            case ElementType.BEND:
            case ElementType.FINGERING:
            case ElementType.IMAGE:
            case ElementType.TEXT:
            case ElementType.SYMBOL:
                this.m_el.push(e);
                break;
            case ElementType.LAISSEZ_VIB: {
                const lv = e;
                lv.setStartNote(this);
                lv.setTick(this.tick());
                this.setTieFor(lv);
                break;
            }
            case ElementType.PARTIAL_TIE: {
                const pt = e;
                pt.setTick(this.tick());
                if (pt.isOutgoing()) {
                    pt.setStartNote(this);
                    this.setTieFor(pt);
                }
                else {
                    pt.setEndNote(this);
                    this.setTieBack(pt);
                }
                break;
            }
            case ElementType.TIE: {
                const tie = e;
                tie.setStartNote(this);
                tie.setTick(this.tick());
                this.setTieFor(tie);
                if (tie.endNote()) {
                    tie.endNote().setTieBack(tie);
                }
                break;
            }
            case ElementType.ACCIDENTAL: {
                const a = e;
                this.m_accidental = a;
                this.m_centOffset = noteFactories.accidental.subtype2centOffset(a.accidentalType());
                break;
            }
            case ElementType.TEXTLINE:
            case ElementType.NOTELINE:
            case ElementType.GLISSANDO:
            case ElementType.GUITAR_BEND:
                this.addSpanner(e);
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
            case ElementType.BEND:
            case ElementType.TEXT:
            case ElementType.IMAGE:
            case ElementType.FINGERING:
            case ElementType.SYMBOL: {
                const i = this.m_el.indexOf(e);
                if (i >= 0) {
                    this.m_el.splice(i, 1);
                }
                break;
            }
            case ElementType.PARTIAL_TIE: {
                const pt = e;
                if (pt.isOutgoing()) {
                    this.setTieFor(null);
                }
                else {
                    this.setTieBack(null);
                }
                break;
            }
            case ElementType.LAISSEZ_VIB:
            case ElementType.TIE: {
                const tie = e;
                this.setTieFor(null);
                if (tie.endNote()) {
                    tie.endNote().setTieBack(null);
                }
                break;
            }
            case ElementType.ACCIDENTAL:
                this.m_accidental = null;
                this.m_centOffset = 0;
                break;
            case ElementType.TEXTLINE:
            case ElementType.NOTELINE:
            case ElementType.GLISSANDO:
            case ElementType.GUITAR_BEND:
                this.removeSpanner(e);
                break;
            default:
                super.remove(e);
                break;
        }
    }
    addSpanner(l) {
        const e = l.endElement();
        if (e && e.isNote()) {
            const note = e;
            note.addSpannerBack(l);
            // TODO(port): NoteLine::enforceMinLength()
            if (l.isGlissando() || l.isGuitarBend()) {
                note.chord().setEndsNoteAnchoredLine(true);
            }
        }
        this.addSpannerFor(l);
    }
    removeSpanner(l) {
        const e = l.endElement();
        if (e && e.isNote()) {
            e.removeSpannerBack(l);
        }
        this.removeSpannerFor(l);
    }
    el() { return this.m_el; }
    // ---------------------------------------------------------
    //   ties
    // ---------------------------------------------------------
    tieFor() { return this.m_tieFor; }
    parenthesisInfo() { return this.chord() ? this.chord().findNoteParenthesisInfo(this) : null; }
    /** notes have chord parentheses (NoteParenthesisInfo) instead of their own Parenthesis items */
    setParenthesesMode(v, addToLinked = true, generated = false) {
        if (v !== ParenthesesMode.BOTH && v !== ParenthesesMode.NONE) {
            // C++ logs "Notes cannot set left & right parens individually"
            return;
        }
        if ((this.m_hasParens && v === ParenthesesMode.BOTH) || (!this.m_hasParens && v === ParenthesesMode.NONE)) {
            return;
        }
        const noteParenInfo = this.parenthesisInfo();
        const leftParen = noteParenInfo ? noteParenInfo.leftParen() : null;
        const hasGeneratedParen = !!leftParen && leftParen.generated();
        const hasUserParen = !!leftParen && !leftParen.generated();
        const hasParen = v === ParenthesesMode.BOTH;
        if (generated && hasParen === hasGeneratedParen) {
            return;
        }
        if (!generated && hasParen === hasUserParen) {
            return;
        }
        this.m_hasParens = hasParen;
        if (hasParen) {
            noteParenthesesHooks.addChordParentheses(this.chord(), [this], addToLinked, generated);
        }
        else {
            noteParenthesesHooks.removeChordParentheses(this.chord(), [this], addToLinked, generated);
        }
    }
    tieBack() { return this.m_tieBack; }
    tieForNonPartial() { return this.m_tieFor && this.m_tieFor.type() === ElementType.TIE ? this.m_tieFor : null; }
    tieBackNonPartial() { return this.m_tieBack && this.m_tieBack.type() === ElementType.TIE ? this.m_tieBack : null; }
    laissezVib() { return this.m_tieFor && this.m_tieFor.isLaissezVib() ? this.m_tieFor : null; }
    incomingPartialTie() { return this.m_tieBack && this.m_tieBack.isPartialTie() ? this.m_tieBack : null; }
    outgoingPartialTie() { return this.m_tieFor && this.m_tieFor.isPartialTie() ? this.m_tieFor : null; }
    setTieFor(t) { this.m_tieFor = t; }
    setTieBack(t) { this.m_tieBack = t; }
    lastTiedNote(ignorePlayback = true) {
        const notes = [];
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        let note = this;
        notes.push(note);
        while (note.tieFor() && (ignorePlayback || note.tieFor().playSpanner())) {
            const end = note.tieFor().endNote();
            if (!end || notes.includes(end)) {
                break;
            }
            note = end;
            notes.push(note);
        }
        return note;
    }
    firstTiedNote(ignorePlayback = true) {
        const notes = [];
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        let note = this;
        notes.push(note);
        while (note.tieBack() && (ignorePlayback || note.tieBack().playSpanner())) {
            const start = note.tieBack().startNote();
            if (!start || notes.includes(start)) {
                break;
            }
            note = start;
            notes.push(note);
        }
        return note;
    }
    tiedNotes() {
        let note = this.firstTiedNote();
        const notes = [note];
        while (note.tieFor()) {
            const endNote = note.tieFor().endNote();
            if (!endNote || notes.includes(endNote)) {
                break;
            }
            note = endNote;
            notes.push(note);
        }
        return notes;
    }
    noteVal() {
        const nval = new NoteVal();
        nval.pitch = this.pitch();
        nval.velocityOverride = this.userVelocity();
        nval.tpc1 = this.tpc1();
        nval.tpc2 = this.tpc2();
        nval.fret = this.fret();
        nval.string = this.string();
        nval.headGroup = this.headGroup();
        return nval;
    }
    /** the notes which are changed together with this one (ties, note anchored spanners, beam) */
    compoundNotes() {
        const elements = [];
        const first = this.firstTiedNote();
        if (first) {
            elements.push(first);
        }
        const last = this.lastTiedNote();
        if (last) {
            elements.push(last);
        }
        for (const e of this.m_spannerFor) {
            elements.push(e.endElement());
        }
        for (const e of this.m_spannerBack) {
            elements.push(e.startElement());
        }
        const beam = this.chord().beam();
        if (beam) {
            for (const e of beam.elements()) {
                if (e && e.isNote() && e !== this) {
                    elements.push(e);
                }
            }
        }
        return elements;
    }
    unisonIndex() {
        let index = 0;
        for (const n of this.chord().notes()) {
            if (n.pitch() === this.pitch()) {
                if (n === this) {
                    return index;
                }
                ++index;
            }
        }
        return 0;
    }
    disconnectTiedNotes() {
        if (this.tieBack() && this.tieBack().startNote()) {
            this.tieBack().startNote().remove(this.tieBack());
        }
        if (this.tieFor() && this.tieFor().endNote()) {
            this.tieFor().endNote().setTieBack(null);
        }
    }
    connectTiedNotes() {
        if (this.tieBack() && !this.tieBack().isPartialTie()) {
            this.tieBack().setEndNote(this);
            if (this.tieBack().startNote()) {
                this.tieBack().startNote().add(this.tieBack());
            }
        }
        if (this.tieFor() && this.tieFor().endNote() && !this.tieFor().isPartialTie()) {
            this.tieFor().endNote().setTieBack(this.tieFor());
        }
    }
    // ---------------------------------------------------------
    //   drop
    // ---------------------------------------------------------
    acceptDrop(data) {
        const e = data.dropElement;
        switch (e.type()) {
            case ElementType.GLISSANDO:
            case ElementType.GUITAR_BEND:
                for (const ee of this.m_spannerFor) {
                    if (ee.isGlissando() || ee.isGuitarBend()) {
                        return false;
                    }
                }
                return true;
            case ElementType.FINGERING:
                return this.staff().isTabStaff(this.tick()) ? this.staffType().showTabFingering() : true;
            case ElementType.ARTICULATION:
            case ElementType.ORNAMENT:
            case ElementType.TAPPING:
            case ElementType.CHORDLINE:
            case ElementType.TEXT:
            case ElementType.ACCIDENTAL:
            case ElementType.ARPEGGIO:
            case ElementType.CHORD_BRACKET:
            case ElementType.NOTEHEAD:
            case ElementType.NOTE:
            case ElementType.TREMOLO_SINGLECHORD:
            case ElementType.TREMOLO_TWOCHORD:
            case ElementType.IMAGE:
            case ElementType.CHORD:
            case ElementType.SYMBOL:
            case ElementType.BAR_LINE:
            case ElementType.STICKING:
            case ElementType.BEND:
            case ElementType.FIGURED_BASS:
            case ElementType.LYRICS:
                return true;
            case ElementType.BAGPIPE_EMBELLISHMENT:
                return this.noteType() === NoteType.NORMAL;
            // TODO(port): ACTION_ICON (grace notes, parentheses, bends, note anchored lines)
            default:
                if (e.isSpanner()) {
                    return e.type() !== ElementType.TIE && e.type() !== ElementType.PARTIAL_TIE;
                }
                break;
        }
        return this.chord().acceptDrop(data);
    }
    drop(data) {
        const e = data.dropElement;
        const st = this.staff();
        const isTablature = st.isTabStaff(this.tick());
        const tabFingering = st.staffTypeForElement(this).showTabFingering();
        const ch = this.chord();
        switch (e.type()) {
            case ElementType.SYMBOL:
            case ElementType.IMAGE:
                e.setParent(this);
                this.score().undoAddElement(e);
                return e;
            case ElementType.FINGERING:
                if (!isTablature || tabFingering) {
                    e.setParent(this);
                    this.score().undoAddElement(e);
                    return e;
                }
                return null;
            case ElementType.LYRICS:
                e.setParent(ch);
                e.setTrack(this.track());
                this.score().undoAddElement(e);
                return e;
            case ElementType.ACCIDENTAL:
                this.score().changeNoteAccidental(this, e.accidentalType());
                break;
            case ElementType.BEND:
                e.setParent(this);
                e.setTrack(this.track());
                this.score().undoAddElement(e);
                return e;
            case ElementType.NOTEHEAD: {
                let group = e.headGroup();
                if (group === NoteHeadGroup.HEAD_INVALID) {
                    // C++: LOGD("unknown notehead")
                    group = NoteHeadGroup.HEAD_NORMAL;
                }
                if (group !== this.m_headGroup) {
                    if (this.links()) {
                        for (const se of this.links()) {
                            se.undoChangeProperty(Pid.HEAD_GROUP, group);
                            const note = se;
                            if (note.staff() && !note.staff().isDrumStaff(ch.tick())) {
                                se.undoChangeProperty(Pid.DEAD, group === NoteHeadGroup.HEAD_CROSS);
                            }
                        }
                    }
                    else {
                        this.undoChangeProperty(Pid.HEAD_GROUP, group);
                        if (!st.isDrumStaff(ch.tick())) {
                            this.undoChangeProperty(Pid.DEAD, group === NoteHeadGroup.HEAD_CROSS);
                        }
                    }
                }
                break;
            }
            // TODO(port): ACTION_ICON (grace notes, parentheses, bends, note anchored lines), GUITAR_BEND,
            // NOTE (replace the note), GLISSANDO
            case ElementType.BAGPIPE_EMBELLISHMENT: {
                const b = e;
                const nl = b.resolveNoteList();
                // add grace notes in reverse order, as setGraceNote adds a grace note
                // before the current note
                for (let i = nl.length - 1; i >= 0; --i) {
                    const p = BagpipeEmbellishment.BAGPIPE_NOTEINFO_LIST[nl[i]].pitch;
                    this.score().setGraceNote(ch, p, NoteType.GRACE32, Constants.DIVISION / 8);
                }
                break;
            }
            case ElementType.CHORD: {
                const c = e;
                const n = c.upNote();
                const dir = c.stemDirection();
                const t = this.track(); // (staff2track(staffIdx()) + n->voice())
                this.score().select(null, 0 /* SelectType::SINGLE */, 0);
                const nval = new NoteVal();
                nval.pitch = n.pitch();
                nval.headGroup = n.headGroup();
                let cr = null;
                if (data.modifiers & KeyboardModifier.ShiftModifier) {
                    // add note to chord
                    this.score().addNote(ch, nval);
                }
                else {
                    // replace current chord
                    const seg = this.score().setNoteRest(ch.segment(), t, nval, this.score().inputState().duration().fraction(), dir);
                    cr = seg ? seg.element(t) : null;
                }
                if (cr) {
                    this.score().nextInputPos(cr, false);
                }
                break;
            }
            case ElementType.CHORDLINE:
                e.setNote(this);
                return ch.drop(data);
            default: {
                if (e.isSpanner() && e.anchor() === 3 /* Spanner::Anchor::NOTE */) {
                    const spanner = e;
                    spanner.setParent(this);
                    spanner.setStartElement(this);
                    spanner.setTick(this.tick());
                    spanner.setTrack(this.track());
                    spanner.setTrack2(this.track());
                    spanner.computeEndElement();
                    this.score().undoAddElement(spanner);
                    return e;
                }
                return ch.drop(data);
            }
        }
        return null;
    }
    // ---------------------------------------------------------
    //   setupAfterRead
    // ---------------------------------------------------------
    setupAfterRead(ctxTick, pasteMode) {
        this.m_pitch = Math.min(Math.max(this.m_pitch, 0), 127);
        const ch = this.explicitParent() ? this.chord() : null;
        if (!tpcIsValid(this.m_tpc[0]) && !tpcIsValid(this.m_tpc[1])) {
            const key = (this.staff() && ch) ? this.staff().key(ch.tick()) : Key.C;
            const tpc = pitch2tpc(this.m_pitch, key, Prefer.NEAREST);
            if (this.concertPitch()) {
                this.m_tpc[0] = tpc;
            }
            else {
                this.m_tpc[1] = tpc;
            }
        }
        if (!(tpcIsValid(this.m_tpc[0]) && tpcIsValid(this.m_tpc[1]))) {
            const tick = ch ? ch.tick() : new Fraction(-1, 1);
            const v = this.staff() ? this.staff().transpose(tick) : new Interval();
            if (tpcIsValid(this.m_tpc[0])) {
                v.flip();
                this.m_tpc[1] = v.isZero() ? this.m_tpc[0] : Transpose.transposeTpc(this.m_tpc[0], v, true);
            }
            else {
                this.m_tpc[0] = v.isZero() ? this.m_tpc[1] : Transpose.transposeTpc(this.m_tpc[1], v, true);
            }
        }
        // check if note is correct
        if (this.staff() && !this.staff().isDrumStaff(ctxTick) && !pasteMode) {
            const tpc1Pitch = (tpc2pitch(this.m_tpc[0]) + 12) % 12;
            const tpc2Pitch = (tpc2pitch(this.m_tpc[1]) + 12) % 12;
            const soundingPitch = this.m_pitch % 12;
            if (tpc1Pitch !== soundingPitch) {
                this.m_pitch += tpc1Pitch - soundingPitch;
            }
            const v = this.staff().transpose(ctxTick);
            const writtenPitch = (this.m_pitch - v.chromatic) % 12;
            if (tpc2Pitch !== writtenPitch) {
                if (this.concertPitch()) {
                    v.flip();
                    this.m_tpc[1] = Transpose.transposeTpc(this.m_tpc[0], v, true);
                }
                else {
                    this.m_tpc[0] = Transpose.transposeTpc(this.m_tpc[1], v, true);
                    this.m_pitch += tpc2Pitch - writtenPitch;
                }
            }
        }
        // TODO(port): tab fret colors
    }
    hidden() { return this.m_hidden; }
    setHidden(val) { this.m_hidden = val; }
    dotsHidden() { return this.m_dotsHidden; }
    setDotsHidden(val) { this.m_dotsHidden = val; }
    noteType() { return this.chord().noteType(); }
    subchannel() { return this.m_subchannel; }
    setSubchannel(val) { this.m_subchannel = val; }
    userMirror() { return this.m_userMirror; }
    setUserMirror(d) { this.m_userMirror = d; }
    userDotPosition() { return this.m_userDotPosition; }
    setUserDotPosition(d) { this.m_userDotPosition = d; }
    dotPosition() { return this.m_dotPosition; }
    setDotPosition(d) { this.m_dotPosition = d; }
    /** actual dot position */
    dotIsUp() {
        if (this.m_dots.length === 0) {
            return true;
        }
        if (this.m_userDotPosition === DirectionV.AUTO) {
            return this.m_dots[0].y() < this.spatium() * 0.1;
        }
        return this.m_userDotPosition === DirectionV.UP;
    }
    userVelocity() { return this.m_userVelocity; }
    customizeVelocity(velo) {
        if (this.m_veloType === VeloType.OFFSET_VAL) {
            velo = velo + Math.trunc((velo * this.userVelocity()) / 100);
        }
        else if (this.m_veloType === VeloType.USER_VAL) {
            velo = this.userVelocity();
        }
        return Math.min(Math.max(velo, 1), 127);
    }
    harmonicPitchOffset() { return this.m_harmonicPitchOffset; }
    setHarmonicPitchOffset(val) { this.m_harmonicPitchOffset = val; }
    playTicks() {
        return this.playTicksFraction().ticks();
    }
    /** Return total tick len of tied notes */
    playTicksFraction() {
        if (!this.m_tieBack && !this.m_tieFor && this.chord()) {
            return this.chord().actualTicks();
        }
        return this.lastTiedNote().chord().endTick().minus(this.firstTiedNote().chord().tick());
    }
    setUserVelocity(v) { this.m_userVelocity = v; }
    veloType() { return this.m_veloType; }
    setVeloType(v) { this.m_veloType = v; }
    setOffTimeType(v) { this.m_offTimeType = v; }
    setOnTimeType(v) { this.m_onTimeType = v; }
    offTimeType() { return this.m_offTimeType; }
    onTimeType() { return this.m_onTimeType; }
    lineAttachPoints() { return this.m_lineAttachPoints; }
    addStartLineAttachPoint(point, line) { this.addLineAttachPoint(point, line, true); }
    addEndLineAttachPoint(point, line) { this.addLineAttachPoint(point, line, false); }
    addLineAttachPoint(point, line, start) {
        // IMPORTANT: the point is expected in *staff* coordinates
        // We transform into note coordinates by subtracting the note position in staff coordinates
        point = point.minus(this.posInStaffCoordinates());
        this.m_lineAttachPoints.push(new LineAttachPoint(line, point.x(), point.y(), start));
    }
    stringOrLine() {
        // The number string() returns doesn't count spaces.  This should be used where it is expected even numbers are spaces and odd are lines
        return this.staff().staffType(this.tick()).isTabStaff() ? this.string() * 2 : this.line();
    }
    dot(n) { return this.m_dots[n]; }
    dots() { return this.m_dots; }
    /** sets the number of dots and their vertical position (layout helper) */
    setDotRelativeLine(dotMove, layoutDot) {
        let y = dotMove / 2.0;
        if (this.staff().isTabStaff(this.chord().tick())) {
            // with TAB's, dotPosX is not set:
            // get dot X from width of fret text and use TAB default spacing
            const st = this.staff();
            const tab = st.staffTypeForElement(this);
            if (tab.stemThrough()) {
                // if fret mark on lines, use standard processing
                if (!tab.onLines()) {
                    // if fret marks above lines, raise the dots by half line distance
                    y = -0.5;
                }
                if (dotMove === 0) {
                    const oddVoice = (this.voice() & 1) !== 0;
                    y = oddVoice ? 0.5 : -0.5;
                }
                else {
                    y = 0.5;
                }
            }
            else {
                // if stems beside staff, do nothing
                return;
            }
        }
        y *= this.spatium() * this.staff().lineDistance(this.tick());
        const cdots = this.chord().dots();
        const ndots = this.m_dots.length;
        const n = cdots - ndots;
        for (let i = 0; i < n; ++i) {
            const dot = noteFactories.createNoteDot(this);
            dot.setParent(this);
            dot.setTrack(this.track()); // needed to know the staff it belongs to (and detect tablature)
            dot.setVisible(this.visible());
            this.add(dot);
        }
        if (n < 0) {
            for (let i = 0; i < -n; ++i) {
                this.remove(this.m_dots[this.m_dots.length - 1]);
            }
        }
        for (const dot of this.m_dots) {
            layoutDot(dot);
            dot.mutldata().setPosY(y);
        }
    }
    // ---------------------------------------------------------
    //   updateAccidental
    //    set _accidental and _line depending on tpc
    // ---------------------------------------------------------
    updateAccidental(as) {
        const A = noteFactories.accidental;
        const absLine = absStep(this.tpc(), this.epitch());
        // don't touch accidentals that don't concern tpc such as
        // quarter tones
        if (RealIsNull(this.m_centOffset)) {
            if (this.m_accidental && !RealIsNull(A.subtype2centOffset(this.m_accidental.accidentalType()))) {
                this.remove(this.m_accidental);
            }
        }
        else if (this.m_accidental) {
            const correct = RealIsEqual(A.subtype2centOffset(this.m_accidental.accidentalType()), this.m_centOffset);
            if (!correct) {
                this.m_accidental.setAccidentalType(A.centOffset2Subtype(this.m_centOffset));
            }
        }
        else {
            const accType = A.value2MicrotonalSubtype(tpc2alter(this.tpc()), this.quarterToneOffset());
            this.updateLine();
            this.changeAccidental(accType);
        }
        if (!(this.m_accidental && A.isMicrotonal(this.m_accidental.accidentalType()))) {
            // calculate accidental
            let acci = A.NONE;
            const accVal = tpc2alter(this.tpc());
            const eAbsLine = absStep(this.tpc(), this.epitch());
            const [absLineAccVal, error] = as.accidentalValChecked(eAbsLine);
            if (error) {
                return;
            }
            if ((accVal !== absLineAccVal) || this.hidden() || as.tieContext(eAbsLine) || as.forceRestateAccidental(eAbsLine)) {
                as.setAccidentalVal(eAbsLine, accVal, this.m_tieBack !== null && this.m_accidental === null);
                acci = A.value2subtype(accVal);
                // if previous tied note has same tpc, don't show accidental
                if (this.tieBackNonPartial() && this.m_tieBack.startNote().tpc1() === this.tpc1()) {
                    acci = A.NONE;
                }
                else if (acci === A.NONE) {
                    acci = A.NATURAL;
                }
            }
            else if (this.hasAlteredUnison()) {
                if ((acci = A.value2subtype(accVal)) === A.NONE) {
                    acci = A.NATURAL;
                }
            }
            if (acci !== A.NONE && !this.m_hidden) {
                if (!this.m_accidental) {
                    const a = noteFactories.createAccidental(this);
                    a.setParent(this);
                    a.setAccidentalType(acci);
                    a.setVisible(this.visible());
                    this.add(a);
                }
                else if (this.m_accidental.accidentalType() !== acci) {
                    this.m_accidental.setAccidentalType(acci);
                }
            }
            else if (this.m_accidental) {
                // remove this if it was AUTO:
                if (this.m_accidental.role() === AccidentalRole.AUTO) {
                    this.remove(this.m_accidental);
                }
                else {
                    // keep it, but update type if needed
                    acci = A.value2subtype(accVal);
                    if (acci === A.NONE) {
                        acci = A.NATURAL;
                    }
                    if (this.m_accidental.accidentalType() !== acci) {
                        this.m_accidental.setAccidentalType(acci);
                    }
                }
            }
        }
        else {
            // microtonal accidentals playback as naturals
            // in 1.X, they were not taken into account as accidentals
            const accVal = A.subtype2value(this.m_accidental.accidentalType());
            as.setAccidentalVal(absLine, accVal, this.m_tieBack !== null && this.m_accidental === null);
        }
        as.setForceRestateAccidental(absLine, false);
        this.updateRelLine(absLine, true);
    }
    changeAccidental(accType) {
        // simplified Score::changeAccidental (no undo, no linked staves)
        if (accType === noteFactories.accidental.NONE) {
            if (this.m_accidental) {
                this.remove(this.m_accidental);
            }
            return;
        }
        const a = noteFactories.createAccidental(this);
        a.setParent(this);
        a.setAccidentalType(accType);
        a.setRole(AccidentalRole.USER);
        if (this.m_accidental) {
            this.remove(this.m_accidental);
        }
        this.add(a);
    }
    hasAlteredUnison() {
        const chordNotes = this.chord().notes();
        const accVal = tpc2alter(this.tpc());
        const absLine = absStep(this.tpc(), this.epitch());
        return chordNotes.some(n => n !== this && !n.hidden() && absStep(n.tpc(), n.epitch()) === absLine
            && tpc2alter(n.tpc()) !== accVal);
    }
    updateLine() {
        const absLine = absStep(this.tpc(), this.epitch());
        this.updateRelLine(absLine, false);
    }
    /** calculate the real note line depending on clef, absLine is the absolute line */
    updateRelLine(absLine, _undoable) {
        if (!this.staff()) {
            return;
        }
        // calculate actual relative line based on clef in effect for the staff
        const idx = this.chord().vStaffIdx();
        const staff = this.score().staff(idx);
        const st = staff.staffTypeForElement(this);
        if (st.isTabStaff()) {
            // tab staff is already correct, and the following relStep method doesn't apply whatsoever to tab staves
            return;
        }
        const clef = staff.clef(this.chord().tick());
        const line = relStep(absLine, clef);
        this.setLine(line);
        const off = st.stepOffset();
        const ld = st.lineDistance().val();
        this.mutldata().setPosY((this.m_line + off * 2.0) * this.spatium() * 0.5 * ld);
    }
    spannerFor() { return this.m_spannerFor; }
    spannerBack() { return this.m_spannerBack; }
    addSpannerBack(e) {
        if (!this.m_spannerBack.includes(e)) {
            this.m_spannerBack.push(e);
        }
    }
    removeSpannerBack(e) {
        const i = this.m_spannerBack.indexOf(e);
        if (i >= 0) {
            this.m_spannerBack.splice(i, 1);
            return true;
        }
        return false;
    }
    addSpannerFor(e) {
        if (!this.m_spannerFor.includes(e)) {
            this.m_spannerFor.push(e);
        }
    }
    removeSpannerFor(e) {
        const i = this.m_spannerFor.indexOf(e);
        if (i >= 0) {
            this.m_spannerFor.splice(i, 1);
            return true;
        }
        return false;
    }
    slideToType() { return this.m_slideToType; }
    slideFromType() { return this.m_slideFromType; }
    attachSlide(t) {
        if (t === SlideType.UpToNote || t === SlideType.DownToNote) {
            this.m_slideToType = t;
        }
        else if (t === SlideType.UpFromNote || t === SlideType.DownFromNote) {
            this.m_slideFromType = t;
        }
    }
    hasSlideToNote() { return this.m_slideToType !== SlideType.Undefined; }
    hasSlideFromNote() { return this.m_slideFromType !== SlideType.Undefined; }
    hasParens() { return this.m_hasParens; }
    hideGeneratedParens() { return this.m_hideGeneratedParens; }
    setHideGeneratedParens(v) { this.m_hideGeneratedParens = v; }
    isGrace() { return this.noteType() !== 0; /* NoteType::NORMAL */ }
    isTrillCueNote() { return this.m_isTrillCueNote; }
    setIsTrillCueNote(v) { this.m_isTrillCueNote = v; }
    setTrack(val) {
        super.setTrack(val);
        const tf = this.m_tieFor;
        if (tf) {
            tf.setTrack(val);
            for (const seg of tf.spannerSegments()) {
                seg.setTrack(val);
            }
            if (!this.tieForNonPartial()) {
                tf.setTrack2(val);
            }
        }
        const tb = this.m_tieBack;
        if (tb) {
            tb.setTrack2(val);
            if (this.incomingPartialTie()) {
                tb.setTrack(val);
                for (const seg of tb.spannerSegments()) {
                    seg.setTrack(val);
                }
            }
        }
        for (const s of this.m_spannerFor) {
            s.setTrack(val);
        }
        for (const s of this.m_spannerBack) {
            s.setTrack2(val);
        }
        for (const e of this.m_el) {
            e.setTrack(val);
        }
        if (this.m_accidental) {
            this.m_accidental.setTrack(val);
        }
        if (!this.explicitParent()) { // if note is dragged with shift+ctrl
            return;
        }
        for (const dot of this.m_dots) {
            dot.setTrack(val);
        }
    }
    scanElements(func) {
        func(this);
        // tie segments are collected from System
        for (const e of this.m_el) {
            e.scanElements(func);
        }
        for (const sp of this.m_spannerFor) {
            sp.scanElements(func);
        }
        if (this.m_accidental) {
            func(this.m_accidental);
        }
        for (const dot of this.m_dots) {
            func(dot);
        }
    }
    // ---------------------------------------------------------
    //   properties
    // ---------------------------------------------------------
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.PITCH: return this.pitch();
            case Pid.CENT_OFFSET: return this.centOffset();
            case Pid.TPC1: return this.m_tpc[0];
            case Pid.TPC2: return this.m_tpc[1];
            case Pid.SMALL: return this.isSmall();
            case Pid.MIRROR_HEAD: return this.userMirror();
            case Pid.DOT_POSITION: return this.userDotPosition();
            case Pid.HEAD_SCHEME: return this.headScheme();
            case Pid.HEAD_GROUP: return this.headGroup();
            case Pid.USER_VELOCITY: return this.userVelocity();
            case Pid.TUNING: return this.tuning();
            case Pid.FRET: return this.fret();
            case Pid.STRING: return this.string();
            case Pid.GHOST: return this.ghost();
            case Pid.DEAD: return this.deadNote();
            case Pid.HEAD_TYPE: return this.headType();
            case Pid.VELO_TYPE: return this.m_veloType;
            case Pid.PLAY: return this.play();
            case Pid.LINE: return this.m_line;
            case Pid.FIXED: return this.fixed();
            case Pid.FIXED_LINE: return this.fixedLine();
            case Pid.HAS_PARENTHESES: return this.m_hasParens ? ParenthesesMode.BOTH : ParenthesesMode.NONE;
            case Pid.HIDE_GENERATED_PARENTHESES: return this.m_hideGeneratedParens;
            default:
                return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.PITCH:
                this.setPitch(v);
                break;
            case Pid.CENT_OFFSET:
                this.setCentOffset(v);
                break;
            case Pid.TPC1:
                this.m_tpc[0] = v;
                break;
            case Pid.TPC2:
                this.m_tpc[1] = v;
                break;
            case Pid.LINE:
                this.setLine(v);
                break;
            case Pid.SMALL:
                this.setSmall(!!v);
                break;
            case Pid.MIRROR_HEAD:
                this.setUserMirror(v);
                break;
            case Pid.DOT_POSITION:
                this.setUserDotPosition(v);
                break;
            case Pid.HEAD_SCHEME:
                this.setHeadScheme(v);
                break;
            case Pid.HEAD_GROUP:
                this.setHeadGroup(v);
                this.setDeadNote(!!this.staff() && !this.staff().isDrumStaff(this.tick())
                    && this.m_headGroup === NoteHeadGroup.HEAD_CROSS);
                break;
            case Pid.USER_VELOCITY:
                this.setUserVelocity(v);
                break;
            case Pid.TUNING:
                this.setTuning(v);
                break;
            case Pid.FRET:
                this.setFret(v);
                break;
            case Pid.STRING:
                this.setString(v);
                break;
            case Pid.GHOST:
                this.setGhost(!!v);
                break;
            case Pid.DEAD:
                this.setDeadNote(!!v);
                if (!this.staff().isDrumStaff(this.tick())) {
                    this.setHeadGroup(this.m_deadNote && this.m_headGroup !== NoteHeadGroup.HEAD_CROSS
                        ? NoteHeadGroup.HEAD_CROSS : NoteHeadGroup.HEAD_NORMAL);
                }
                break;
            case Pid.HEAD_TYPE:
                this.setHeadType(v);
                break;
            case Pid.VELO_TYPE:
                this.m_veloType = v;
                break;
            case Pid.VISIBLE:
                this.setVisible(!!v);
                if (this.explicitParent() && this.chord().explicitParent()) {
                    this.chord().measure().checkMultiVoices(this.chord().staffIdx());
                }
                break;
            case Pid.PLAY:
                this.setPlay(!!v);
                break;
            case Pid.FIXED:
                this.setFixed(!!v);
                break;
            case Pid.FIXED_LINE:
                this.setFixedLine(v);
                break;
            case Pid.HAS_PARENTHESES:
                this.m_hasParens = v === ParenthesesMode.BOTH;
                break;
            case Pid.HIDE_GENERATED_PARENTHESES:
                this.setHideGeneratedParens(!!v);
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.CENT_OFFSET: return 0.0;
            case Pid.GHOST:
            case Pid.DEAD:
            case Pid.SMALL:
                return false;
            case Pid.MIRROR_HEAD: return DirectionH.AUTO;
            case Pid.DOT_POSITION: return DirectionV.AUTO;
            case Pid.HEAD_SCHEME: return NoteHeadScheme.HEAD_AUTO;
            case Pid.HEAD_GROUP: return NoteHeadGroup.HEAD_NORMAL;
            case Pid.USER_VELOCITY: return 0;
            case Pid.TUNING: return 0.0;
            case Pid.FRET:
            case Pid.STRING:
                return -1;
            case Pid.HEAD_TYPE: return NoteHeadType.HEAD_AUTO;
            case Pid.VELO_TYPE: return VeloType.USER_VAL;
            case Pid.PLAY: return true;
            case Pid.FIXED: return false;
            case Pid.FIXED_LINE: return 0;
            case Pid.TPC2: return this.getProperty(Pid.TPC1);
            case Pid.PITCH:
            case Pid.TPC1:
                return undefined;
            case Pid.VISIBLE:
                if (this.staffType() && this.staffType().isTabStaff()) {
                    const bend = this.bendBack();
                    if (bend && !bend.isFullRelease()) {
                        return false;
                    }
                }
                return super.propertyDefault(propertyId);
            case Pid.HIDE_GENERATED_PARENTHESES: return false;
            default:
                return super.propertyDefault(propertyId);
        }
    }
    posInStaffCoordinates() {
        const x = this.pos().x() + this.chord().pos().x() + this.chord().segment().pos().x()
            + this.chord().measure().pos().x();
        return new PointF(x, this.pos().y());
    }
    playEvents() { return this.m_playEvents; }
    noteEvent(idx) { return this.m_playEvents[idx]; }
    setPlayEvents(l) { this.m_playEvents = l.map(e => e.clone()); }
    // accessibility
    accessibleInfo() {
        if (!this.chord() || !this.staff()) {
            return '';
        }
        const duration = this.chord().durationUserName();
        const voice = arg(mtrc('engraving', 'Voice: %1'), this.track() % VOICES + 1);
        let pitchName;
        let onofftime = '';
        if (this.m_playEvents.length) {
            const on = this.m_playEvents[0].ontime();
            const off = this.m_playEvents[0].offtime();
            if (on !== 0 || off !== NoteEvent.NOTE_LENGTH) {
                //: Note-on and note-off times relative to note duration, expressed in thousandths (per mille)
                onofftime = ' ' + arg(mtrc('engraving', '(on %1‰ off %2‰)'), on, off);
            }
        }
        const drumset = this.part().instrument(this.chord().tick()).drumset();
        if (this.fixed() && this.headGroup() === NoteHeadGroup.HEAD_SLASH) {
            pitchName = this.chord().noStem() ? mtrc('engraving', 'Beat slash') : mtrc('engraving', 'Rhythm slash');
        }
        else if (this.staff().isDrumStaff(this.tick()) && drumset) {
            pitchName = mtrc('engraving/drumset', drumset.name(this.pitch()));
        }
        else if (this.staff().isTabStaff(this.tick())) {
            pitchName = arg(mtrc('engraving', '%1; String: %2; Fret: %3'), this.tpcUserName(false), String(this.string() + 1), String(this.fret()));
        }
        else {
            pitchName = this.tpcUserName(false);
        }
        return arg(mtrc('engraving', '%1; Pitch: %2; Duration: %3%4%5'), this.noteTypeUserName(), pitchName, duration, onofftime, this.chord().isGrace() ? '' : arg('; %1', voice));
    }
    tpcUserName(explicitAccidental, full = false) {
        let pitchName = tpcUserNameOf(this.tpc(), this.epitch() + this.ottaveCapoFret(), explicitAccidental, full);
        pitchName = mtrc('global/pitchName', pitchName);
        if (this.fixed() && this.headGroup() === NoteHeadGroup.HEAD_SLASH) {
            // see Note::accessibleInfo(), but we return what we have
            return pitchName;
        }
        if (this.staff().isDrumStaff(this.tick()) && this.part().instrument().drumset()) {
            // see Note::accessibleInfo(), but we return what we have
            return pitchName;
        }
        if (this.staff().isTabStaff(this.tick())) {
            // no further translation
            return pitchName;
        }
        let pitchOffset = '';
        if (this.tuning() !== 0) {
            pitchOffset = (this.tuning() >= 0 ? '+' : '') + this.tuning().toFixed(3); // "%+.3f"
        }
        if (!this.concertPitch() && this.transposition()) {
            let soundingPitch = tpcUserNameOf(this.tpc1(), this.ppitch(), explicitAccidental);
            soundingPitch = mtrc('global/pitchName', soundingPitch);
            return arg(mtrc('engraving', '%1 (sounding as %2%3)'), pitchName, soundingPitch, pitchOffset);
        }
        return pitchName + pitchOffset;
    }
    noteTypeUserName() {
        switch (this.noteType()) {
            case 0x1: // NoteType::ACCIACCATURA
                return mtrc('engraving', 'Acciaccatura');
            case 0x2: // NoteType::APPOGGIATURA
                return mtrc('engraving', 'Appoggiatura');
            case 0x20: // NoteType::GRACE8_AFTER
            case 0x40: // NoteType::GRACE16_AFTER
            case 0x80: // NoteType::GRACE32_AFTER
                return mtrc('engraving', 'Grace note after');
            case 0x4: // NoteType::GRACE4
            case 0x8: // NoteType::GRACE16
            case 0x10: // NoteType::GRACE32
                return mtrc('engraving', 'Grace note before');
            default:
                return mtrc('engraving', 'Note');
        }
    }
    subtypeUserName() {
        return TConv.userNameNoteHeadGroup(this.m_headGroup);
    }
    // =================================================================================================================
    //   drag (note.cpp: startDrag, drag, endDrag, dragInEditMode, verticalDrag, horizontalDrag)
    // =================================================================================================================
    startDrag(ed) {
        const ned = new NoteEditData();
        ned.e = this;
        ned.line = this.m_line;
        ned.string = this.m_string;
        ned.pushProperty(Pid.PITCH);
        ned.pushProperty(Pid.TPC1);
        ned.pushProperty(Pid.TPC2);
        ned.pushProperty(Pid.FRET);
        ned.pushProperty(Pid.STRING);
        ed.addData(ned);
    }
    drag(ed) {
        const noteEditData = ed.getData(this);
        if (!noteEditData) {
            return new RectF();
        }
        if (ed.isEditMode) {
            this.dragInEditMode(ed);
            return new RectF();
        }
        const delta = ed.evtDelta;
        noteEditData.delta = delta.clone();
        if (noteEditData.mode === NoteEditMode.Undefined) {
            noteEditData.mode = NoteEditData.editModeByDragDirection(delta.x(), delta.y());
        }
        const isSingleNoteSelection = this.score().getSelectedElement() === this;
        if (noteEditData.mode === NoteEditMode.AddSpacing && isSingleNoteSelection && !(ed.modifiers & KeyboardModifier.ControlModifier)) {
            this.horizontalDrag(ed);
        }
        else if (noteEditData.mode === NoteEditMode.ChangePitch) {
            this.verticalDrag(ed);
        }
        return new RectF();
    }
    endDrag(ed) {
        const ned = ed.getData(this);
        if (!ned) {
            return;
        }
        for (const nn of this.tiedNotes()) {
            for (const { id, data, f } of ned.propertyData) {
                this.setPropertyFlags(id, f); // reset initial property flags state
                this.score().undoPropertyChanged(nn, id, data);
            }
        }
    }
    dragInEditMode(editData) {
        const ch = this.chord();
        const seg = ch.segment();
        if (editData.modifiers & KeyboardModifier.ShiftModifier) {
            const deltaSp = new Spatium(editData.delta.x() / this.spatium());
            seg.undoChangeProperty(Pid.LEADING_SPACE, new Spatium(seg.extraLeadingSpace().val() + deltaSp.val()));
        }
        else if (ch.notes().length === 1) {
            // if the chord contains only this note, then move the whole chord
            // including stem, flag etc.
            ch.undoChangeProperty(Pid.OFFSET, ch.offset().plus(this.offset()).plus(editData.evtDelta));
            this.setOffset(new PointF());
        }
        else {
            this.setOffset(this.offset().plus(editData.evtDelta));
        }
        this.triggerLayout();
    }
    verticalDrag(ed) {
        const tick = this.chord().tick();
        if (this.part().instrument(tick).useDrumset()) {
            return;
        }
        const ned = ed.getData(this);
        const tab = this.staffType().isTabStaff();
        const step = this.spatium() * this.staffType().lineDistance().val() * (tab ? 1.0 : 0.5);
        const lineOffset = lrint(ed.moveDelta.y() / step);
        if (tab) {
            // TODO(port): tablature (string and fret of the dragged note)
        }
        else {
            const idx = this.chord().vStaffIdx();
            const firstTied = this.firstTiedNote();
            let [accOffs, error] = firstTied.chord().measure().findAccidentalAtLine(firstTied.chord().segment(), idx, ned.line + lineOffset);
            if (error) {
                accOffs = AccidentalVal.NATURAL; // Accidental::subtype2value(AccidentalType::NONE)
            }
            let nStep = absStepFromLine(ned.line + lineOffset, this.score().staff(idx).clef(tick));
            nStep = Math.max(0, nStep);
            const octave = Math.trunc(nStep / 7);
            let newPitch = step2pitch(nStep) + octave * 12 + accOffs;
            newPitch = Math.min(Math.max(newPitch, 0), 127);
            let newTpc1 = step2tpc(nStep % 7, accOffs);
            let newTpc2 = newTpc1;
            if (this.concertPitch()) {
                newTpc2 = this.transposeTpc(newTpc1);
            }
            else {
                newPitch += this.staff().transpose(tick).chromatic;
                newTpc1 = this.transposeTpc(newTpc2);
            }
            for (const nn of this.tiedNotes()) {
                nn.setAccidentalType(0); // AccidentalType::NONE
                nn.setPitch(newPitch, newTpc1, newTpc2);
                nn.triggerLayout();
            }
        }
        this.score().inputState().setAccidentalType(0); // AccidentalType::NONE
    }
    horizontalDrag(ed) {
        const ch = this.chord();
        const seg = ch.segment();
        const ned = ed.getData(this);
        // TODO(port): normalizeLeftDragDelta (HorizontalSpacing::minHorizontalDistance limits the drag to the left)
        const deltaSp = ned.delta.x() / this.spatium();
        if (seg.extraLeadingSpace().val() + deltaSp < 0) {
            return;
        }
        seg.undoChangeProperty(Pid.LEADING_SPACE, new Spatium(seg.extraLeadingSpace().val() + deltaSp));
        this.triggerLayout();
    }
}
var NoteEditMode;
(function (NoteEditMode) {
    NoteEditMode[NoteEditMode["Undefined"] = 0] = "Undefined";
    NoteEditMode[NoteEditMode["ChangePitch"] = 1] = "ChangePitch";
    NoteEditMode[NoteEditMode["AddSpacing"] = 2] = "AddSpacing";
})(NoteEditMode || (NoteEditMode = {}));
/** C++ NoteEditData */
class NoteEditData extends ElementEditData {
    line = 0;
    string = 0;
    mode = NoteEditMode.Undefined;
    delta = new PointF();
    type() { return EditDataType.NoteEditData; }
    static MODE_TRANSITION_LIMIT_DEGREES = 15.0;
    static editModeByDragDirection(deltaX, deltaY) {
        const x = Math.abs(deltaX);
        const y = Math.abs(deltaY);
        const len = Math.sqrt(x * x + y * y);
        const nx = len ? x / len : 0;
        // C++ computes the dot product in float
        const radians = Math.fround(nx);
        const degrees = (Math.acos(radians) * 180.0) / Math.PI;
        if (degrees >= NoteEditData.MODE_TRANSITION_LIMIT_DEGREES) {
            return NoteEditMode.ChangePitch;
        }
        else {
            return NoteEditMode.AddSpacing;
        }
    }
}
