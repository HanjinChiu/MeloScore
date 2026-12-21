/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/harmony.h/.cpp
 * TODO(port): editing, accessibility, transposition, fret diagrams/fret boxes
 */
import { Fraction } from '../types/fraction.js';
import { CapoTransposeMode } from '../types/types.js';
import { RealizedHarmony } from './realizedharmony.js';
import { FontMetrics } from '../../framework/draw/fontmetrics.js';
import { Font, FontType } from '../../framework/draw/types/font.js';
import { PointF } from '../../framework/draw/types/geometry.js';
import { DirectionH, ElementType, FontStyle, Key, ParenthesesMode, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ChordDescription, HChord, ParsedChord } from './chordlist.js';
import { ElementFlag } from './engravingitem.js';
import { NoteCaseType, Tpc, convertNote, function2Tpc, tpc2Function, tpc2name, tpcIsValid, } from './pitchspelling.js';
import { Pid } from './property.js';
import { TextBase, TextBaseLayoutData, isTextNavigationKey, textBaseRenderer } from './textbase.js';
import { KeyboardKey, KeyboardModifier } from '../editing/editdata.js';
import { Transpose } from '../editing/transpose.js';
const FALLBACK_SYMBOLTEXT_FONT = 'Bravura Text';
export var HarmonyType;
(function (HarmonyType) {
    HarmonyType[HarmonyType["STANDARD"] = 0] = "STANDARD";
    HarmonyType[HarmonyType["ROMAN"] = 1] = "ROMAN";
    HarmonyType[HarmonyType["NASHVILLE"] = 2] = "NASHVILLE";
})(HarmonyType || (HarmonyType = {}));
export var HarmonyRenderItemType;
(function (HarmonyRenderItemType) {
    HarmonyRenderItemType[HarmonyRenderItemType["TEXT"] = 0] = "TEXT";
    HarmonyRenderItemType[HarmonyRenderItemType["PAREN"] = 1] = "PAREN";
})(HarmonyRenderItemType || (HarmonyRenderItemType = {}));
export class HarmonyRenderItem {
    m_hAlign = true;
    m_offset = new PointF(); // Offset for placing within the TextBase.
    m_pos; // Position of segments relative to Harmony position
    constructor(align, x, y) {
        this.m_hAlign = align;
        this.m_pos = new PointF(x, y);
    }
    pos() { return this.m_pos.plus(this.m_offset); }
    x() { return this.m_pos.x(); }
    y() { return this.m_pos.y(); }
    movex(v) { this.m_pos.setX(this.m_pos.x() + v); }
    movey(v) { this.m_pos.setY(this.m_pos.y() + v); }
    setx(v) { this.m_pos.setX(v); }
    sety(v) { this.m_pos.setY(v); }
    setOffset(p) { this.m_offset = p.clone(); }
    align() { return this.m_hAlign; }
}
export class ChordSymbolParen extends HarmonyRenderItem {
    parenItem;
    static INNER_PADDING = 0.05;
    static OUTER_PADDING = 0.1;
    top = Number.MAX_VALUE;
    bottom = -Number.MAX_VALUE;
    closingParenPos = -Number.MAX_VALUE;
    constructor(parenItem, hAlign, x, y) {
        super(hAlign, x, y);
        this.parenItem = parenItem;
    }
    boundingRect() { return this.parenItem.shape().bbox(); }
    tightBoundingRect() { return this.parenItem.shape().bbox(); }
    height() { return this.parenItem.height(); }
    leftPadding() {
        return this.parenItem.direction() === DirectionH.LEFT ? ChordSymbolParen.OUTER_PADDING : ChordSymbolParen.INNER_PADDING;
    }
    rightPadding() {
        return this.parenItem.direction() === DirectionH.LEFT ? ChordSymbolParen.INNER_PADDING : ChordSymbolParen.OUTER_PADDING;
    }
    type() { return HarmonyRenderItemType.PAREN; }
}
export class TextSegment extends HarmonyRenderItem {
    m_font = new Font();
    m_text = '';
    constructor(s, f, x, y, align) {
        super(align, x, y);
        this.setText(s);
        this.setFont(f);
    }
    width() { return FontMetrics.width(this.m_font, this.m_text); }
    capHeight() { return new FontMetrics(this.m_font).capHeight(); }
    boundingRect() { return new FontMetrics(this.m_font).boundingRect(this.m_text); }
    tightBoundingRect() { return new FontMetrics(this.m_font).tightBoundingRect(this.m_text); }
    setText(t) { this.m_text = t; }
    text() { return this.m_text; }
    font() { return this.m_font; }
    setFont(f) {
        this.m_font = f.clone();
        if (f.type() !== FontType.MusicSymbolText) {
            return;
        }
        // Check all symbols in string are available in this font
        const fm = new FontMetrics(f);
        let fail = false;
        for (const c of this.m_text) {
            if (!fm.inFont(c.codePointAt(0))) {
                fail = true;
                break;
            }
        }
        // Fallback to default musical text font
        if (fail) {
            this.m_font.setFamily(FALLBACK_SYMBOLTEXT_FONT, FontType.MusicSymbolText);
        }
    }
    leftPadding() { return 0.0; }
    rightPadding() { return 0.0; }
    height() { return this.tightBoundingRect().height(); }
    type() { return HarmonyRenderItemType.TEXT; }
}
/**
 * Contains all identifying information for a chord. The Harmony DOM class can have many of these as polychords
 */
export class HarmonyInfo {
    m_score;
    m_id = -1; // >0 = id of matched chord from chord list, if applicable
    // -1 = invalid chord
    // <-10000 = private id of generated chord or matched chord with no id
    m_rootTpc = Tpc.TPC_INVALID; // root note for chord
    m_bassTpc = Tpc.TPC_INVALID; // bass note or chord bass; used for "slash" chords
    // or notation of bass note in chord
    m_textName = ''; // name recognized from chord list, read from score file, or constructed from imported source
    // Also stores the whole RNA string to be rendered
    m_parsedChord = null; // parsed form of chord
    constructor(m_score) {
        this.m_score = m_score;
    }
    clone() {
        const h = new HarmonyInfo(this.m_score);
        h.m_id = this.m_id;
        h.m_bassTpc = this.m_bassTpc;
        h.m_rootTpc = this.m_rootTpc;
        h.m_textName = this.m_textName;
        h.m_parsedChord = this.m_parsedChord ? this.m_parsedChord.clone() : null;
        return h;
    }
    id() { return this.m_id; }
    setId(v) { this.m_id = v; }
    rootTpc() { return this.m_rootTpc; }
    setRootTpc(v) { this.m_rootTpc = v; }
    bassTpc() { return this.m_bassTpc; }
    setBassTpc(v) { this.m_bassTpc = v; }
    textName() { return this.m_textName; }
    setTextName(v) { this.m_textName = v; }
    chordList() { return this.m_score ? this.m_score.chordList() : null; }
    /** look up id in chord list; return chord description if found, or null */
    descr() {
        const cl = this.chordList();
        if (!cl) {
            return null;
        }
        return cl.description(this.id());
    }
    /**
     * look up name in chord list, optionally look up by parsed chord as fallback;
     * return chord description if found, or null
     */
    descrByName(name, pc = null) {
        let match = null;
        const cl = this.chordList();
        if (!cl) {
            return null;
        }
        for (const cd of cl.descriptions()) {
            for (const s of cd.names) {
                if (s === name) {
                    return cd;
                }
                if (!pc) {
                    continue;
                }
                for (const sParsed of cd.parsedChords) {
                    if (sParsed.equals(pc)) {
                        match = cd;
                    }
                }
            }
        }
        // exact match failed, so fall back on parsed match if one was found
        return match;
    }
    /**
     * look up id in chord list; return chord description if found;
     * if not found, and chord is parseable, generate a new chord description and add to chord list
     */
    getDescription() {
        let cd = this.descr();
        if (cd && cd.names.length) {
            this.m_textName = cd.names[0];
        }
        else if (this.m_textName.length) {
            cd = this.generateDescription();
            this.m_id = cd.id;
        }
        return cd;
    }
    /** same but lookup by name and optionally parsed chord */
    getDescriptionByName(name, pc = null) {
        let cd = this.descrByName(name, pc);
        if (cd) {
            this.m_id = cd.id;
        }
        else {
            cd = this.generateDescription();
            this.m_id = cd.id;
        }
        return cd;
    }
    /** generate new chord description from _textName; add to chord list using private id */
    generateDescription() {
        const cd = ChordDescription.fromName(this.m_textName);
        cd.complete(this.getParsedChord(), this.chordList());
        // remove parsed chord from description
        // so we will only match it literally in the future
        cd.parsedChords = [];
        this.chordList().insert(cd.id, cd);
        return this.chordList().description(cd.id);
    }
    setParsedChord(v) { this.m_parsedChord = v; }
    parsedChord() { return this.m_parsedChord; }
    getParsedChord() {
        if (!this.m_parsedChord) {
            this.m_parsedChord = new ParsedChord();
            this.m_parsedChord.parse(this.m_textName, this.chordList(), false);
        }
        return this.m_parsedChord;
    }
    hasModifiers() {
        return this.m_parsedChord ? this.m_parsedChord.modifiers().length > 0 : false;
    }
}
const chordSymbolStyle = [
    { sid: Sid.harmonyPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.minHarmonyDistance, pid: Pid.MIN_DISTANCE },
    { sid: Sid.chordBassNoteScale, pid: Pid.HARMONY_BASS_SCALE },
    { sid: Sid.harmonyVoiceLiteral, pid: Pid.HARMONY_VOICE_LITERAL },
    { sid: Sid.harmonyVoicing, pid: Pid.HARMONY_VOICING },
    { sid: Sid.harmonyDuration, pid: Pid.HARMONY_DURATION },
];
export class HarmonyLayoutData extends TextBaseLayoutData {
    harmonyHeight = 0.0; // used for calculating the height is frame while editing.
    polychordDividerLines = [];
    polychordDividerOffset = 0.0;
    baseline = null;
    fontList = []; // temp values used in render()
    renderItemList = []; // rendered chord
}
/**
 * This DOM class represents the chord symbol in the score. It contains the necessary information to
 * layout standard chords and polychords
 */
export class Harmony extends TextBase {
    m_chords = [];
    m_isMisspelled = false; // show spell check warning
    m_harmonyType = HarmonyType.STANDARD; // used to control rendering, transposition, export, etc.
    m_degreeList = [];
    m_play = true; // whether or not to play back the harmony
    m_doNotStackModifiers = false;
    m_rootCase = NoteCaseType.AUTO;
    m_bassCase = NoteCaseType.AUTO; // case as typed
    m_bassScale = 1.0;
    m_realizedHarmony = new RealizedHarmony(this); // the realized harmony used for playback
    // Overridden textbase properties to apply to whole item
    m_fontSize = 10.0;
    m_fontFamily = '';
    m_fontStyle = FontStyle.Normal;
    constructor(parent) {
        super(ElementType.HARMONY, parent, TextStyleType.HARMONY_A, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
        this.m_rootCase = NoteCaseType.CAPITAL;
        this.m_bassCase = NoteCaseType.CAPITAL;
        this.m_harmonyType = HarmonyType.STANDARD;
        this.m_play = true;
        this.initElementStyle(chordSymbolStyle);
    }
    onCloned(original) {
        super.onCloned(original);
        this.m_degreeList = [...original.m_degreeList];
        this.m_chords = original.m_chords.map(hi => hi.clone());
        this.m_realizedHarmony = new RealizedHarmony(this);
        this.m_realizedHarmony.copyFrom(original.m_realizedHarmony);
    }
    createLayoutData() { return new HarmonyLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    id() {
        if (this.m_chords.length === 0) {
            return -1;
        }
        return this.m_chords[0].id();
    }
    play() { return this.m_play; }
    setBassCase(c) { this.m_bassCase = c; }
    bassCase() { return this.m_bassCase; }
    setRootCase(c) { this.m_rootCase = c; }
    rootCase() { return this.m_rootCase; }
    /** gets the parent segment of this harmony */
    getParentSeg() {
        const p = this.explicitParent();
        if (p && p.isFretDiagram()) {
            // When this harmony is the child of a fret diagram, we need to go up twice
            // to get to the parent seg.
            return p.segment();
        }
        return p;
    }
    getParentFretDiagram() {
        const p = this.explicitParent();
        if (p && p.isFretDiagram()) {
            return p;
        }
        return null;
    }
    isInFretBox() {
        const parent = this.explicitParent();
        if (!parent) {
            return false;
        }
        if (parent.isFretDiagram()) {
            return parent.isInFretBox();
        }
        return parent.isFBox();
    }
    /** find a Harmony in a segment on the same track */
    findInSeg(seg) {
        // Find harmony as parent of fret diagram on same track
        const fde = seg.findAnnotation(ElementType.FRET_DIAGRAM, this.track(), this.track());
        if (fde) {
            const fd = fde;
            if (fd.harmony()) {
                return fd.harmony();
            }
        }
        // Find harmony on same track
        const e = seg.findAnnotation(ElementType.HARMONY, this.track(), this.track());
        if (e) {
            return e;
        }
        return null;
    }
    /** find the next Harmony in the score; returns null if there is none */
    findNext() {
        const segment = this.getParentSeg();
        let cur = segment ? segment.next1() : null;
        while (cur) {
            const h = this.findInSeg(cur);
            if (h) {
                return h;
            }
            cur = cur.next1();
        }
        return null;
    }
    /** find the previous Harmony in the score; returns null if there is none */
    findPrev() {
        const segment = this.getParentSeg();
        let cur = segment ? segment.prev1() : null;
        while (cur) {
            const h = this.findInSeg(cur);
            if (h) {
                return h;
            }
            cur = cur.prev1();
        }
        return null;
    }
    /**
     * finds ticks until the next chord symbol or end of score
     * utick is our current playback position to start from
     * stopAtMeasureEnd being set to true will have the loop stop at measure end.
     */
    ticksTillNext(utick, stopAtMeasureEnd) {
        const seg = this.getParentSeg();
        if (!seg) {
            return new Fraction(-1, 1);
        }
        let duration = seg.ticks();
        const repeats = this.score().repeatList();
        let rsIt = repeats.findRepeatSegmentFromUTick(utick);
        if (rsIt < 0) {
            return duration;
        }
        let cur = seg.next();
        let currentMeasure = seg.measure();
        let endMeasure = (stopAtMeasureEnd) ? currentMeasure : repeats[rsIt].lastMeasure();
        let nextHarmony = null;
        do {
            // Loop over segments of this measure
            while (cur) {
                //find harmony on same track
                let e = cur.findAnnotation(ElementType.HARMONY, this.track(), this.track());
                if (e) {
                    nextHarmony = e;
                }
                else {
                    // no harmony; look for fret diagram
                    e = cur.findAnnotation(ElementType.FRET_DIAGRAM, this.track(), this.track());
                    if (e) {
                        nextHarmony = e.harmony();
                    }
                }
                if (nextHarmony !== null) {
                    //we have found the next chord symbol
                    break;
                }
                //keep adding the duration of the current segment
                //in case we are not able to find a next
                //chord symbol
                duration = duration.plus(cur.ticks());
                cur = cur.next();
            }
            // Move segment reference to next measure
            if (currentMeasure !== endMeasure) {
                currentMeasure = currentMeasure.nextMeasure();
                if (currentMeasure && currentMeasure.mmRest()) {
                    duration = duration.plus(currentMeasure.mmRest().ticks());
                    currentMeasure = currentMeasure.mmRest().nextMeasure();
                }
                cur = (currentMeasure) ? currentMeasure.first() : null;
            }
            else {
                // End of repeatSegment or search boundary reached
                if (stopAtMeasureEnd) {
                    break;
                }
                else if (!nextHarmony) {
                    // move to next RepeatSegment
                    if (++rsIt < repeats.length) {
                        currentMeasure = repeats[rsIt].firstMeasure();
                        endMeasure = repeats[rsIt].lastMeasure();
                        cur = currentMeasure.first();
                    }
                }
            }
        } while ((nextHarmony === null) && (cur !== null));
        if (nextHarmony && rsIt < repeats.length) {
            const tickOffset = repeats[rsIt].utick - repeats[rsIt].tick;
            const nextHarmonyUtick = nextHarmony.tick().ticks() + tickOffset;
            duration = Fraction.fromTicks(nextHarmonyUtick - utick);
        }
        return duration;
    }
    /**
     * get realized harmony or create one for the current symbol also updates the realized harmony and accounts for
     * transposition. RealizedHarmony objects cannot be cached since the notes generated depends on context rather than
     * just root, bass, chord symbol, and voicing.
     */
    getRealizedHarmony() {
        const st = this.staff();
        if (!st) {
            return this.m_realizedHarmony;
        }
        const tick = this.tick();
        const capo = st.capo(tick);
        let offset = 0;
        if (capo.active && CapoTransposeMode.TAB_ONLY !== capo.transposeMode) {
            offset = capo.fretPosition;
        }
        const interval = st.part().instrument(tick).transpose();
        if (!this.style().styleB(Sid.concertPitch)) {
            offset += interval.chromatic;
        }
        const info = this.m_chords.length ? this.m_chords[0] : null;
        const root = info ? info.rootTpc() : Tpc.TPC_INVALID;
        const bass = info ? info.bassTpc() : Tpc.TPC_INVALID;
        this.m_realizedHarmony.update(root, bass, offset);
        return this.m_realizedHarmony;
    }
    /** get realized harmony or create one for the current symbol without updating the realized harmony */
    realizedHarmony() {
        return this.m_realizedHarmony;
    }
    isRealizable() {
        if (this.m_chords.length === 0) {
            return false;
        }
        for (const info of this.m_chords) {
            if (!tpcIsValid(info.rootTpc())) {
                return false;
            }
        }
        return true;
    }
    bassTpc() {
        if (this.m_chords.length === 0) {
            return Tpc.TPC_INVALID;
        }
        return this.m_chords[0].bassTpc();
    }
    rootTpc() {
        if (this.m_chords.length === 0) {
            return Tpc.TPC_INVALID;
        }
        return this.m_chords[0].rootTpc();
    }
    addDegree(d) { this.m_degreeList.push(d); }
    degreeList() { return this.m_degreeList; }
    harmonyType() { return this.m_harmonyType; }
    setHarmonyType(val) {
        this.m_harmonyType = val;
        this.setPlacement(this.propertyDefault(Pid.PLACEMENT));
        switch (this.m_harmonyType) {
            case HarmonyType.STANDARD:
                this.initTextStyleType(TextStyleType.HARMONY_A);
                break;
            case HarmonyType.ROMAN:
                this.initTextStyleType(TextStyleType.HARMONY_ROMAN);
                break;
            case HarmonyType.NASHVILLE:
                this.initTextStyleType(TextStyleType.HARMONY_NASHVILLE);
                break;
        }
    }
    parsedForm() {
        if (this.m_chords.length === 0) {
            return null;
        }
        return this.m_chords[0].getParsedChord();
    }
    isPolychord() { return this.m_chords.length > 1; }
    chords() { return this.m_chords; }
    addChord(info) { this.m_chords.push(info); }
    hasModifiers() {
        for (const info of this.m_chords) {
            if (info.hasModifiers()) {
                return true;
            }
        }
        return false;
    }
    afterRead() {
        // TODO: now that we can render arbitrary chords,
        // we could try to construct a full representation from a degree list.
        // These will typically only exist for chords imported from MusicXML prior to MuseScore 2.0
        // or constructed in the Chord Symbol Properties dialog.
        for (const info of this.m_chords) {
            if (tpcIsValid(info.rootTpc())) {
                if (info.id() > 0) {
                    // positive id will happen only for scores that were created with explicit chord lists
                    // lookup id in chord list and generate new description if necessary
                    info.getDescription();
                }
                else {
                    // default case: look up by name
                    // description will be found for any chord already read in this score
                    // and we will generate a new one if necessary
                    info.getDescriptionByName(info.textName());
                }
            }
            else if (info.textName().length === 0) {
                // unrecognized chords prior to 2.0 were stored as text with markup
                // we need to strip away the markup
                // this removes any user-applied formatting,
                // but we no longer support user-applied formatting for chord symbols anyhow
                // with any luck, the resulting text will be parseable now, so give it a shot
                this.createBlocks();
                const s = this.plainText();
                if (s.length) {
                    this.setHarmony(s);
                    return;
                }
                // empty text could also indicate a root-less slash chord ("/E")
                // we'll fall through and render it normally
            }
        }
        // render chord from description (or _textName)
        this.setPlainText(this.harmonyName());
    }
    /** String representation of what the user sees on the score; used in the fret box */
    displayText() {
        let name = '';
        for (const segment of this.ldata().renderItemList) {
            if (segment instanceof TextSegment) {
                name += segment.text().replaceAll('\uE87C', '/');
            }
            else if (segment instanceof ChordSymbolParen) {
                name += segment.parenItem.direction() === DirectionH.LEFT ? '(' : ')';
            }
        }
        return name;
    }
    harmonyName() {
        let name = '';
        if (this.leftParen()) {
            name = '(';
        }
        for (let i = 0; i < this.m_chords.length; i++) {
            const info = this.m_chords[i];
            const hc = info.descr() ? info.descr().chord.clone() : new HChord();
            let r = '';
            let e = '';
            let b = '';
            if (i !== 0) {
                name += '|';
            }
            if (this.m_harmonyType === HarmonyType.STANDARD && tpcIsValid(info.rootTpc())) {
                const spelling = this.style().styleV(Sid.chordSymbolSpelling);
                r = tpc2name(info.rootTpc(), spelling, this.m_rootCase);
            }
            else if (this.m_harmonyType === HarmonyType.NASHVILLE && tpcIsValid(info.rootTpc())) {
                const st = this.staff();
                const key = st ? st.key(this.tick()) : Key.INVALID;
                r = tpc2Function(info.rootTpc(), key);
            }
            if (info.textName().length) {
                e = info.textName();
                if (this.m_harmonyType !== HarmonyType.ROMAN) {
                    e = e.replace(/=/g, '');
                }
            }
            else if (this.m_degreeList.length) {
                hc.add(this.m_degreeList);
                // try to find the chord in chordList
                let newExtension = null;
                const cl = this.score().chordList();
                for (const cd of cl.descriptions()) {
                    if (cd.chord.equals(hc) && cd.names.length) {
                        newExtension = cd;
                        break;
                    }
                }
                // now determine the chord name
                if (newExtension) {
                    e = newExtension.names[0];
                }
                else {
                    // not in table, fallback to using HChord.name()
                    r = hc.name(info.rootTpc());
                    e = '';
                }
            }
            if (tpcIsValid(info.bassTpc())) {
                const spelling = this.style().styleV(Sid.chordSymbolSpelling);
                b = '/' + tpc2name(info.bassTpc(), spelling, this.m_bassCase);
            }
            name += r + e + b;
        }
        if (this.rightParen()) {
            name += ')';
        }
        return name;
    }
    /** C++ String::simplified() */
    static simplified(s) {
        return s.trim().replace(/\s+/g, ' ');
    }
    /**
     * determine root and bass tpc & case, compare body of chordname against chord list;
     * return true if chord is recognized
     */
    parseHarmony(ss, syntaxOnly = false) {
        // pre-process for parentheses
        let s = Harmony.simplified(ss);
        if (s.startsWith('(')) {
            this.setParenthesesMode(this.rightParen() ? ParenthesesMode.BOTH : ParenthesesMode.LEFT, true, false);
            s = s.substring(1);
        }
        else {
            this.setParenthesesMode(this.rightParen() ? ParenthesesMode.RIGHT : ParenthesesMode.NONE, true, false);
        }
        const count = (c) => s.split(c).length - 1;
        if (s.endsWith(')') && count('(') < count(')')) {
            this.setParenthesesMode(this.leftParen() ? ParenthesesMode.BOTH : ParenthesesMode.RIGHT, true, false);
            s = s.substring(0, s.length - 1);
        }
        else {
            this.setParenthesesMode(this.leftParen() ? ParenthesesMode.LEFT : ParenthesesMode.NONE, true, false);
        }
        if (this.parenthesesMode() === ParenthesesMode.BOTH) {
            s = Harmony.simplified(s); // in case of spaces inside parentheses
        }
        this.m_chords = [];
        const descriptions = [];
        if (s.length === 0) {
            return descriptions;
        }
        const chords = s.split('|');
        for (const subChord of chords) {
            if (subChord.length === 0) {
                continue;
            }
            const info = new HarmonyInfo(this.score());
            const cd = this.parseSingleHarmony(subChord, info, syntaxOnly);
            descriptions.push(cd);
            this.m_chords.push(info);
        }
        return descriptions;
    }
    parseSingleHarmony(ss, info, syntaxOnly = false) {
        let s = Harmony.simplified(ss);
        if (this.m_harmonyType === HarmonyType.ROMAN) {
            info.setTextName(s);
            info.setRootTpc(Tpc.TPC_INVALID);
            info.setBassTpc(Tpc.TPC_INVALID);
            return null;
        }
        let useLiteral = false;
        if (ss.endsWith(' ')) {
            useLiteral = true;
        }
        // pre-process for lower case minor chords
        let preferMinor;
        const first = s.charAt(0);
        if (this.style().styleB(Sid.lowerCaseMinorChords) && first !== first.toUpperCase() && first === first.toLowerCase()) {
            preferMinor = true;
        }
        else {
            preferMinor = false;
        }
        let idx = 0;
        const st = this.staff();
        const key = st ? st.key(this.tick()) : Key.INVALID;
        const spelling = this.style().styleV(Sid.chordSymbolSpelling);
        let r = Tpc.TPC_INVALID;
        if (this.m_harmonyType === HarmonyType.STANDARD) {
            const res = convertNote(s, spelling, this.m_rootCase);
            r = res.tpc;
            this.m_rootCase = res.noteCase;
            idx = res.idx;
        }
        else if (this.m_harmonyType === HarmonyType.NASHVILLE) {
            const res = function2Tpc(s, key);
            r = res.tpc;
            idx = res.idx;
        }
        if (!tpcIsValid(r)) {
            if (s.charAt(0) === '/') {
                idx = 0;
            }
            else {
                info.setTextName(s);
                return null;
            }
        }
        info.setRootTpc(r);
        info.setBassTpc(Tpc.TPC_INVALID);
        const slash = s.lastIndexOf('/');
        if (slash !== -1) {
            const bs = Harmony.simplified(s.substring(slash + 1));
            s = Harmony.simplified(s.substring(idx, slash));
            let idx2 = 0;
            if (this.m_harmonyType === HarmonyType.STANDARD) {
                const res = convertNote(bs, spelling, this.m_bassCase);
                info.setBassTpc(res.tpc);
                this.m_bassCase = res.noteCase;
                idx2 = res.idx;
            }
            else if (this.m_harmonyType === HarmonyType.NASHVILLE) {
                const res = function2Tpc(bs, key);
                info.setBassTpc(res.tpc);
                idx2 = res.idx;
            }
            if (idx2 !== bs.length) {
                info.setBassTpc(Tpc.TPC_INVALID);
            }
            if (!tpcIsValid(info.bassTpc())) {
                // if what follows after slash is not (just) a TPC
                // then reassemble chord and try to parse with the slash
                s = s + '/' + bs;
            }
        }
        else {
            s = s.substring(idx); // don't simplify; keep leading space before extension if present
        }
        const cl = this.score().chordList();
        let cd = null;
        if (useLiteral) {
            cd = info.descrByName(s);
        }
        else {
            const pc = new ParsedChord();
            pc.parse(s, cl, syntaxOnly, preferMinor);
            // parser prepends "=" to name of implied minor chords
            // use this here as well
            if (preferMinor) {
                s = pc.name();
            }
            // look up to see if we already have a descriptor (chord has been used before)
            cd = info.descrByName(s, pc);
            info.setParsedChord(pc);
        }
        if (cd) {
            // descriptor found; use its information
            info.setId(cd.id);
            if (cd.names.length) {
                info.setTextName(cd.names[0]);
            }
        }
        else {
            // no descriptor yet; just set textname
            // we will generate descriptor later if necessary (when we are done editing this chord)
            info.setTextName(s);
        }
        return cd;
    }
    rootRenderCase(info) {
        // case
        // always use case as typed if automatic capitalization is off
        let noteCase = this.m_rootCase;
        if (!this.style().styleB(Sid.automaticCapitalization)) {
            return noteCase;
        }
        // set default
        if (this.style().styleB(Sid.allCapsNoteNames)) {
            noteCase = NoteCaseType.UPPER;
        }
        else {
            noteCase = NoteCaseType.CAPITAL;
        }
        // override for minor chords
        if (this.style().styleB(Sid.lowerCaseMinorChords)) {
            const cd = info.descr();
            let quality;
            if (cd) {
                // use chord description if possible
                // this is the usual case
                quality = cd.quality();
            }
            else if (info.parsedChord()) {
                // this happens on load of new chord list
                // for chord symbols that were added/edited since the score was loaded
                // or read aloud with screenreader
                // parsed form is usable even if out of date with respect to chord list
                quality = info.getParsedChord().quality();
            }
            else {
                // this happens on load of new chord list
                // for chord symbols that have not been edited since the score was loaded
                // we need to parse this chord for now to determine quality
                // but don't keep the parsed form around as we're not ready for it yet
                quality = info.getParsedChord().quality();
                info.setParsedChord(null);
            }
            if (quality === 'minor' || quality === 'diminished' || quality === 'half-diminished') {
                noteCase = NoteCaseType.LOWER;
            }
        }
        return noteCase;
    }
    bassRenderCase() {
        // case
        // always use case as typed if automatic capitalization is off
        let noteCase = this.m_bassCase;
        if (!this.style().styleB(Sid.automaticCapitalization)) {
            return noteCase;
        }
        // set default
        if (this.style().styleB(Sid.allCapsNoteNames)) {
            noteCase = NoteCaseType.UPPER;
        }
        else {
            noteCase = NoteCaseType.CAPITAL;
        }
        // override for bass note
        if (this.style().styleB(Sid.lowerCaseBassNotes)) {
            noteCase = NoteCaseType.LOWER;
        }
        return noteCase;
    }
    isPlayable() { return !this.isInFretBox(); }
    setHarmony(s) {
        this.m_realizedHarmony.setDirty(true);
        const descriptions = this.parseHarmony(s);
        for (let i = 0; i < this.m_chords.length; i++) {
            const info = this.m_chords[i];
            let cd = i < descriptions.length ? descriptions[i] : null;
            if (!cd && info.getParsedChord().parseable()) {
                // our first time encountering this chord
                // generate a descriptor and use it
                cd = info.generateDescription();
                info.setId(cd.id);
            }
            if (!cd) {
                // unparseable chord or roman numeral, render as plain text
                info.setRootTpc(Tpc.TPC_INVALID);
                info.setBassTpc(Tpc.TPC_INVALID);
                info.setId(-1);
            }
        }
    }
    baseLine() {
        const ldata = this.ldata();
        if (ldata.renderItemList.length === 0 || ldata.baseline === null) {
            return super.baseLine();
        }
        return ldata.baseline;
    }
    subtype() { return this.harmonyType(); }
    getProperty(pid) {
        switch (pid) {
            case Pid.PLAY:
                return this.m_play;
            case Pid.HARMONY_TYPE:
                return this.m_harmonyType;
            case Pid.HARMONY_BASS_SCALE:
                return this.m_bassScale;
            case Pid.HARMONY_VOICE_LITERAL:
                return this.m_realizedHarmony.literal();
            case Pid.HARMONY_VOICING:
                return this.m_realizedHarmony.voicing();
            case Pid.HARMONY_DURATION:
                return this.m_realizedHarmony.duration();
            case Pid.HARMONY_DO_NOT_STACK_MODIFIERS:
                return this.m_doNotStackModifiers;
            case Pid.FONT_SIZE:
                return this.m_fontSize;
            case Pid.FONT_STYLE:
                return this.m_fontStyle;
            case Pid.FONT_FACE:
                return this.m_fontFamily;
            default:
                return super.getProperty(pid);
        }
    }
    setProperty(pid, v) {
        switch (pid) {
            case Pid.PLAY:
                this.m_play = !!v;
                break;
            case Pid.HARMONY_TYPE:
                this.setHarmonyType(v);
                break;
            case Pid.HARMONY_BASS_SCALE:
                this.setBassScale(v);
                break;
            case Pid.HARMONY_VOICE_LITERAL:
                this.m_realizedHarmony.setLiteral(!!v);
                break;
            case Pid.HARMONY_VOICING:
                this.m_realizedHarmony.setVoicing(v);
                break;
            case Pid.HARMONY_DURATION:
                this.m_realizedHarmony.setDuration(v);
                break;
            case Pid.HARMONY_DO_NOT_STACK_MODIFIERS:
                this.m_doNotStackModifiers = !!v;
                break;
            case Pid.TEXT: {
                const curText = this.xmlText();
                super.setProperty(pid, v);
                this.setHarmony(v);
                const newText = this.xmlText();
                if (newText !== curText) {
                    const parent = this.explicitParent();
                    const fretDiagram = parent && parent.isFretDiagram() ? parent : null;
                    // C++ configuration()->autoUpdateFretboardDiagrams(): true by default
                    if (fretDiagram && !fretDiagram.isCustom(curText)) {
                        fretDiagram.updateDiagram(this.plainText());
                    }
                    this.score().rebuildFretBox();
                }
                break;
            }
            default:
                return super.setProperty(pid, v);
        }
        return true;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.HARMONY_TYPE:
                return HarmonyType.STANDARD;
            case Pid.TEXT_STYLE:
                switch (this.m_harmonyType) {
                    case HarmonyType.STANDARD:
                        return TextStyleType.HARMONY_A;
                    case HarmonyType.ROMAN:
                        return TextStyleType.HARMONY_ROMAN;
                    case HarmonyType.NASHVILLE:
                        return TextStyleType.HARMONY_NASHVILLE;
                }
                break;
            case Pid.HARMONY_BASS_SCALE:
                return this.style().styleD(Sid.chordBassNoteScale);
            case Pid.HARMONY_DO_NOT_STACK_MODIFIERS:
                return false;
            case Pid.PLAY:
                return true;
            case Pid.OFFSET: {
                const p = this.explicitParent();
                if (p && p.isFretDiagram() && p.visible()) {
                    return new PointF(0.0, 0.0);
                }
                break;
            }
            default:
                break;
        }
        return super.propertyDefault(id);
    }
    positionRelativeToNoteheadRest() {
        return !this.parent().isFretDiagram();
    }
    getPropertyStyle(pid) {
        if (pid === Pid.OFFSET) {
            const p = this.explicitParent();
            if (p && p.isFretDiagram() && p.visible()) {
                return Sid.NOSTYLE;
            }
            else if (this.textStyleType() === TextStyleType.HARMONY_A) {
                return this.placeAbove() ? Sid.chordSymbolAPosAbove : Sid.chordSymbolAPosBelow;
            }
            else if (this.textStyleType() === TextStyleType.HARMONY_B) {
                return this.placeAbove() ? Sid.chordSymbolBPosAbove : Sid.chordSymbolBPosBelow;
            }
            else if (this.textStyleType() === TextStyleType.HARMONY_ROMAN) {
                return this.placeAbove() ? Sid.romanNumeralPosAbove : Sid.romanNumeralPosBelow;
            }
            else if (this.textStyleType() === TextStyleType.HARMONY_NASHVILLE) {
                return this.placeAbove() ? Sid.nashvilleNumberPosAbove : Sid.nashvilleNumberPosBelow;
            }
        }
        if (pid === Pid.PLACEMENT) {
            switch (this.m_harmonyType) {
                case HarmonyType.STANDARD:
                    return Sid.harmonyPlacement;
                case HarmonyType.ROMAN:
                    return Sid.romanNumeralPlacement;
                case HarmonyType.NASHVILLE:
                    return Sid.nashvilleNumberPlacement;
            }
        }
        return super.getPropertyStyle(pid);
    }
    bassScale() { return this.m_bassScale; }
    setBassScale(v) { this.m_bassScale = v; }
    doNotStackModifiers() { return this.m_doNotStackModifiers; }
    fontStyle() { return this.m_fontStyle; }
    family() { return this.m_fontFamily; }
    size() { return this.m_fontSize; }
    setFontStyle(val) { this.m_fontStyle = val; }
    setFamily(val) { this.m_fontFamily = val; }
    setSize(val) { this.m_fontSize = val; }
    isMisspelled() { return this.m_isMisspelled; }
    accessibleInfo() {
        return `${this.translatedTypeUserName()}: ${this.harmonyName()}`;
    }
    // =================================================================================================================
    //   editing (harmony.cpp)
    // =================================================================================================================
    startEdit(ed) {
        if (this.ldata().renderItemList.length) {
            // convert chord symbol to plain text
            this.setPlainText(this.harmonyName());
            // clear rendering
            this.mutldata().renderItemList = [];
        }
        if (this.leftParen()) {
            this.leftParen().mutldata().reset();
        }
        if (this.rightParen()) {
            this.rightParen().mutldata().reset();
        }
        // layout as text, without position reset
        textBaseRenderer.layoutText1(this, true);
        this.triggerLayout();
        super.startEdit(ed);
    }
    isEditAllowed(ed) {
        if (isTextNavigationKey(ed.key, ed.modifiers)) {
            return false;
        }
        if (ed.key === KeyboardKey.Key_Semicolon || ed.key === KeyboardKey.Key_Colon) {
            return false;
        }
        if ((ed.key === KeyboardKey.Key_Left || ed.key === KeyboardKey.Key_Right) && (ed.modifiers & KeyboardModifier.ControlModifier)) {
            return false;
        }
        if (ed.key === KeyboardKey.Key_Return || ed.key === KeyboardKey.Key_Enter) {
            // This "edit" is actually handled in NotationInteraction::editElement
            return true;
        }
        return super.isEditAllowed(ed);
    }
    edit(ed) {
        if (!this.isEditAllowed(ed)) {
            return false;
        }
        const rv = super.edit(ed);
        // layout as text, without position reset
        textBaseRenderer.layoutText1(this, true);
        this.triggerLayout();
        // check spelling
        const str = this.xmlText();
        const descriptions = this.parseHarmony(str, true);
        let descriptionsValid = true;
        for (const cd of descriptions) {
            if (!cd) {
                descriptionsValid = false;
            }
        }
        let tpcsValid = true;
        for (const info of this.m_chords) {
            tpcsValid &&= tpcIsValid(info.rootTpc());
        }
        this.m_isMisspelled = str.length > 0
            && !descriptionsValid
            && !tpcsValid
            && this.m_harmonyType === HarmonyType.STANDARD;
        return rv;
    }
    endEdit(ed) {
        // get plain text
        let s = this.plainText();
        // if user explicitly added symbols to the text,
        // convert them back to their respective replacement texts
        if (this.harmonyType() !== HarmonyType.ROMAN) {
            s = s.replaceAll('\u{1d12b}', 'bb'); // double-flat
            s = s.replaceAll('♭', 'b'); // flat
            s = s.replaceAll('', 'b'); // flat
            // do not replace natural sign
            // (right now adding the symbol explicitly is the only way to force a natural sign to appear at all)
            s = s.replaceAll('♯', '#'); // sharp
            s = s.replaceAll('', '#'); // sharp
            s = s.replaceAll('\u{1d12a}', 'x'); // double-sharp
            s = s.replaceAll('Δ', '^'); // &Delta;
            s = s.replaceAll('Ð', 'o'); // &deg;
            s = s.replaceAll('ø', '0'); // &oslash;
            s = s.replaceAll('Ø', '0'); // &Oslash;
        }
        else {
            s = s.replaceAll('', '♭'); // flat
            s = s.replaceAll('', '♮'); // natural
            s = s.replaceAll('', '♯'); // sharp
        }
        // TODO(port): score()->setPlayChord(true) (playback)
        this.setHarmony(s);
        this.setPlainText(this.harmonyName());
        // disable spell check
        this.m_isMisspelled = false;
        super.endEdit(ed);
        const links = this.links();
        if (links) {
            for (const e of links) {
                if (e === this) {
                    continue;
                }
                const h = e;
                // transpose if necessary
                // at this point chord will already have been rendered in same key as original
                // (as a result of TextBase::endEdit() calling setText() for linked elements)
                // we may now need to change the TPC's and the text, and re-render
                if (this.style().styleB(Sid.concertPitch) !== h.style().styleB(Sid.concertPitch)) {
                    const staffDest = h.staff();
                    const segment = this.getParentSeg();
                    const tick = segment ? segment.tick() : new Fraction(-1, 1);
                    const interval = staffDest.transpose(tick).clone();
                    if (!interval.isZero()) {
                        if (!h.style().styleB(Sid.concertPitch)) {
                            interval.flip();
                        }
                        for (const info of h.m_chords) {
                            const rootTpc = Transpose.transposeTpc(info.rootTpc(), interval, true);
                            const bassTpc = Transpose.transposeTpc(info.bassTpc(), interval, true);
                            info.setRootTpc(rootTpc);
                            info.setBassTpc(bassTpc);
                            h.setPlainText(h.harmonyName());
                            h.setHarmony(h.plainText());
                            h.triggerLayout();
                        }
                    }
                }
            }
        }
    }
}
