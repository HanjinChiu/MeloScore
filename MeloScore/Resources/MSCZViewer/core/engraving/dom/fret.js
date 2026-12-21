/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/fret.h/.cpp
 * The harmony to diagram data (data/harmony_to_diagram.xml, in fonts/) is registered by initEngravingFonts and read on
 * first use like in C++.
 */
import { MoveElementAnchors } from './anchors.js';
import { Font, FontType } from '../../framework/draw/types/font.js';
import { PointF } from '../../framework/draw/types/geometry.js';
import { Align, AlignH, AlignV, ElementType, FontStyle, NoteSpellingType, Orientation } from '../types/types.js';
import { P_TYPE } from '../types/propertyvalue.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag, EngravingItem, LayoutData } from './engravingitem.js';
import { Pid, PropertyFlags, propertyType } from './property.js';
import { NoteCaseType, Tpc, convertNote, tpcIsValid } from './pitchspelling.js';
import { ParsedChord } from './chordlist.js';
import { XmlReader } from '../rw/xmlreader.js';
import { HarmonyToDiagramReader } from '../rw/harmonytodiagramreader.js';
import { ReadContext } from '../rw/read460/readcontext.js';
import { TRead } from '../rw/read460/tread.js';
import { Factory } from './factory.js';
import { scoreDummy } from '../compat/dummyelement.js';
import { Link } from '../editing/addremoveelement.js';
import { isPaletteScore } from './palettescore.js';
import { FretClear, FretBarre as FretBarreCmd, FretDot as FretDotCmd, FretMarker as FretMarkerCmd } from '../editing/editfretboarddiagram.js';
export var FretDotType;
(function (FretDotType) {
    FretDotType[FretDotType["NORMAL"] = 0] = "NORMAL";
    FretDotType[FretDotType["CROSS"] = 1] = "CROSS";
    FretDotType[FretDotType["SQUARE"] = 2] = "SQUARE";
    FretDotType[FretDotType["TRIANGLE"] = 3] = "TRIANGLE";
})(FretDotType || (FretDotType = {}));
export var FretMarkerType;
(function (FretMarkerType) {
    FretMarkerType[FretMarkerType["NONE"] = 0] = "NONE";
    FretMarkerType[FretMarkerType["CIRCLE"] = 1] = "CIRCLE";
    FretMarkerType[FretMarkerType["CROSS"] = 2] = "CROSS";
})(FretMarkerType || (FretMarkerType = {}));
export class FretBarre {
    startString;
    endString;
    constructor(startString = -1, endString = -1) {
        this.startString = startString;
        this.endString = endString;
    }
    exists() { return this.startString > -1; }
    clone() { return new FretBarre(this.startString, this.endString); }
}
export class FretDot {
    fret;
    dtype;
    isPartOfSlurBarre;
    fingering = 0; // NOTE:JT - possible future feature?
    constructor(fret = 0, dtype = FretDotType.NORMAL, isPartOfSlurBarre = false) {
        this.fret = fret;
        this.dtype = dtype;
        this.isPartOfSlurBarre = isPartOfSlurBarre;
    }
    exists() { return this.fret > 0; }
    clone() { return new FretDot(this.fret, this.dtype, this.isPartOfSlurBarre); }
}
export class FretMarker {
    mtype;
    constructor(mtype = FretMarkerType.NONE) {
        this.mtype = mtype;
    }
    exists() { return this.mtype !== FretMarkerType.NONE; }
}
const markerTypeNameMap = [
    [FretMarkerType.CIRCLE, 'circle'],
    [FretMarkerType.CROSS, 'cross'],
    [FretMarkerType.NONE, 'none'],
];
const dotTypeNameMap = [
    [FretDotType.NORMAL, 'normal'],
    [FretDotType.CROSS, 'cross'],
    [FretDotType.SQUARE, 'square'],
    [FretDotType.TRIANGLE, 'triangle'],
];
export class FretItem {
    static markerToChar(t) {
        switch (t) {
            case FretMarkerType.CIRCLE: return 'O';
            case FretMarkerType.CROSS: return 'X';
            default:
                return '';
        }
    }
    static markerTypeToName(t) {
        return markerTypeNameMap.find(i => i[0] === t)?.[1] ?? '';
    }
    static nameToMarkerType(n) {
        return markerTypeNameMap.find(i => i[1] === n)?.[0] ?? FretMarkerType.NONE;
    }
    static dotTypeToName(t) {
        return dotTypeNameMap.find(i => i[0] === t)?.[1] ?? '';
    }
    static nameToDotType(n) {
        return dotTypeNameMap.find(i => i[1] === n)?.[0] ?? FretDotType.NORMAL;
    }
}
const fretStyle = [
    { sid: Sid.fretNumPos, pid: Pid.FRET_NUM_POS },
    { sid: Sid.fretMag, pid: Pid.MAG },
    { sid: Sid.fretPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.fretStrings, pid: Pid.FRET_STRINGS },
    { sid: Sid.fretFrets, pid: Pid.FRET_FRETS },
    { sid: Sid.fretNut, pid: Pid.FRET_NUT },
    { sid: Sid.fretMinDistance, pid: Pid.MIN_DISTANCE },
    { sid: Sid.fretOrientation, pid: Pid.ORIENTATION },
    { sid: Sid.fretShowFingerings, pid: Pid.FRET_SHOW_FINGERINGS },
];
export class FingeringItem {
    fingerNumber;
    pos;
    constructor(fingerNumber, pos) {
        this.fingerNumber = fingerNumber;
        this.pos = pos;
    }
}
export class FretDiagramLayoutData extends LayoutData {
    stringLineWidth = 0.0;
    nutLineWidth = 0.0;
    nutY = 0.0;
    stringDist = 0.0;
    fretDist = 0.0;
    markerSize = 0.0;
    markerY = 0.0;
    stringExtendTop = 0.0;
    stringExtendBottom = 0.0;
    dotDiameter = 0.0;
    fretNumPadding = 0.0;
    gridHeight = 0.0;
    fingeringItems = [];
    slurPaths = [];
    fretText = '';
}
/** C++ HarmonyMapKey (the std::map key as a string) */
function harmonyMapKey(keys, rootTpc, bassTpc) {
    return `${keys}:${rootTpc}:${bassTpc}`;
}
const s_harmonyToDiagramMap = new Map();
/** in the order of the file (C++: the order of an unordered_map) */
const s_diagramPatternToHarmoniesMap = new Map();
let s_harmonyToDiagramFile = null;
/** C++ String::simplified() */
function simplified(s) {
    return s.trim().replace(/\s+/g, ' ');
}
function createHarmonyMapKey(harmony, spellingType, cl) {
    let s = harmony;
    const { tpc: rootTpc, idx } = convertNote(s, spellingType, NoteCaseType.AUTO);
    let bassTpc = Tpc.TPC_INVALID;
    const slash = s.lastIndexOf('/');
    if (slash !== -1) {
        const bs = simplified(s.substring(slash + 1));
        s = simplified(s.substring(idx, slash));
        bassTpc = convertNote(bs, spellingType, NoteCaseType.AUTO).tpc;
        if (!tpcIsValid(bassTpc)) {
            // if what follows after slash is not (just) a TPC
            // then reassemble chord and try to parse with the slash
            s = s + '/' + bs;
        }
    }
    else {
        s = s.substring(idx);
    }
    const chord = new ParsedChord();
    chord.parse(s, cl); // C++: LOGE() << "Error parse " << harmony
    const keys = chord.keys();
    return harmonyMapKey(keys, rootTpc, bassTpc);
}
function resolveDiagram(diagrams) {
    const isSimpler = (a, b) => {
        const harmonyNameA = a.harmonyName;
        const harmonyNameB = b.harmonyName;
        if (harmonyNameA.length !== harmonyNameB.length) {
            return harmonyNameA.length < harmonyNameB.length;
        }
        return harmonyNameA < harmonyNameB;
    };
    let result = diagrams[0];
    for (let i = 1; i < diagrams.length; ++i) {
        if (!isSimpler(result, diagrams[i])) {
            result = diagrams[i];
        }
    }
    return result;
}
function cloneBarres(m) {
    return new Map([...m].map(([k, v]) => [k, v.clone()]));
}
function cloneDots(m) {
    return new Map([...m].map(([k, v]) => [k, v.map(d => d.clone())]));
}
/** iterate a C++ std::map<int, T> in key order */
function sortedEntries(m) {
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
}
export class FretDiagram extends EngravingItem {
    m_strings = 0;
    m_frets = 0;
    m_fretOffset = 0;
    m_maxFrets = 0;
    m_showNut = false;
    m_orientation = Orientation.VERTICAL;
    m_barres = new Map();
    m_dots = new Map();
    m_markers = new Map();
    m_harmony = null;
    m_userMag = 1.0; // allowed 0.1 - 10.0
    m_showFingering = false;
    m_fingering = [];
    constructor(parent) {
        super(ElementType.FRET_DIAGRAM, parent, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
        this.initDefaultValues();
        this.initElementStyle(fretStyle);
    }
    onCloned(original) {
        super.onCloned(original);
        this.m_barres = new Map([...original.m_barres].map(([k, v]) => [k, v.clone()]));
        this.m_dots = new Map([...original.m_dots].map(([k, v]) => [k, v.map(d => d.clone())]));
        this.m_markers = new Map(original.m_markers);
        this.m_harmony = null;
        if (original.m_harmony) {
            this.add(original.m_harmony.clone());
        }
    }
    createLayoutData() { return new FretDiagramLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    initDefaultValues() {
        this.m_strings = 6;
        this.m_frets = 4;
        this.m_fretOffset = 0;
        this.m_maxFrets = 24;
        this.m_showNut = true;
        this.m_orientation = Orientation.VERTICAL;
        this.m_userMag = 1.0;
        this.m_showFingering = false;
        this.m_fingering = new Array(this.m_strings).fill(0);
    }
    segment() {
        const parent = this.explicitParent();
        if (!parent || !parent.isSegment()) {
            return null;
        }
        return parent;
    }
    /** C++ linkedClone() */
    linkedClone() {
        const e = this.clone();
        e.setAutoplace(true);
        if (this.m_harmony) {
            const newHarmony = this.m_harmony.linkedClone();
            e.add(newHarmony);
        }
        this.score().undo(new Link(e, this));
        return e;
    }
    updateDiagram(harmonyName) {
        const availableDiagrams = this.patternsFromHarmony(harmonyName);
        if (!availableDiagrams.length) {
            return;
        }
        const diagramXml = resolveDiagram(availableDiagrams).diagramXml;
        if (!diagramXml) {
            return;
        }
        this.clear();
        const ctx = new ReadContext(this.score());
        const reader = new XmlReader(diagramXml);
        TRead.readFretDiagram(this, reader, ctx);
        this.triggerLayout();
    }
    mainWidth() {
        let mainWidth = 0.0;
        if (this.orientation() === Orientation.VERTICAL) {
            mainWidth = this.ldata().stringDist * (this.strings() - 1);
        }
        else if (this.orientation() === Orientation.HORIZONTAL) {
            mainWidth = this.ldata().fretDist * this.frets();
        }
        return mainWidth;
    }
    strings() { return this.m_strings; }
    frets() { return this.m_frets; }
    setFrets(n) { this.m_frets = n; }
    setStrings(n) {
        const difference = n - this.m_strings;
        if (difference === 0 || n <= 0) {
            return;
        }
        // Move all dots, makers, barres to the RIGHT, so we add strings to the left
        // This is more useful - few instruments need strings added to the right.
        const tempDots = new Map();
        const tempMarkers = new Map();
        for (let string = 0; string < this.m_strings; ++string) {
            if (string + difference < 0) {
                continue;
            }
            for (const d of this.dot(string)) {
                if (d.exists()) {
                    const list = tempDots.get(string + difference) ?? [];
                    list.push(d.clone());
                    tempDots.set(string + difference, list);
                }
            }
            if (this.marker(string).exists()) {
                tempMarkers.set(string + difference, this.marker(string));
            }
        }
        this.m_dots = tempDots;
        this.m_markers = tempMarkers;
        for (let fret = 1; fret <= this.m_frets; ++fret) {
            if (this.barre(fret).exists()) {
                const b = this.m_barres.get(fret);
                if (b.startString + difference <= 0) {
                    this.removeBarre(fret);
                    continue;
                }
                b.startString = Math.max(0, b.startString + difference);
                b.endString = b.endString === -1 ? -1 : b.endString + difference;
            }
        }
        if (difference > 0) {
            for (let i = 0; i < difference; ++i) {
                this.m_fingering.push(0);
            }
        }
        else {
            this.m_fingering.splice(this.m_fingering.length + difference);
        }
        this.m_strings = n;
    }
    setDot(string, fret, add = false, dtype = FretDotType.NORMAL) {
        if (fret === 0) {
            this.removeDot(string, fret);
        }
        else if (string >= 0 && string < this.m_strings) {
            // Special case - with add, if there is a dot in the position, remove it
            // If not, add it.
            if (add) {
                if (this.dot(string, fret)[0].exists()) {
                    this.removeDot(string, fret);
                    return; // We are done here, all we needed to do was remove a single dot
                }
            }
            else {
                this.m_dots.set(string, []);
            }
            const list = this.m_dots.get(string) ?? [];
            list.push(new FretDot(fret, dtype));
            this.m_dots.set(string, list);
            if (!add) {
                this.setMarker(string, FretMarkerType.NONE);
            }
        }
    }
    addDotForDotStyleBarre(string, fret) {
        const list = this.m_dots.get(string) ?? [];
        if (list.length === 0) {
            list.push(new FretDot(fret, FretDotType.NORMAL, /*isPartOfSlurBarre*/ true));
        }
        this.m_dots.set(string, list);
    }
    removeDotForDotStyleBarre(string, fret) {
        this.removeDot(string, fret);
    }
    setMarker(string, mtype) {
        if (string >= 0 && string < this.m_strings) {
            this.m_markers.set(string, new FretMarker(mtype));
            if (mtype !== FretMarkerType.NONE) {
                this.removeDot(string);
                this.removeBarres(string);
            }
        }
    }
    /**
     * We'll accept a value of -1 for the end string, to denote that the barre goes as far right as possible.
     * Take a start string value of -1 to mean 'remove this barre'
     */
    setBarre(startString, endString, fret) {
        if (startString === -1) {
            this.removeBarre(fret);
        }
        else if (startString >= 0 && endString >= -1 && startString < this.m_strings && endString < this.m_strings) {
            this.m_barres.set(fret, new FretBarre(startString, endString));
        }
    }
    /** C++ setBarre(int string, int fret, bool add) (clicks on a dot with shift) */
    setBarreForString(string, fret) {
        const b = this.barre(fret);
        if (!b.exists()) {
            if (string < this.m_strings - 1) {
                this.m_barres.set(fret, new FretBarre(string, -1));
                this.removeDotsMarkers(string, -1, fret);
            }
        }
        else if (b.endString === -1 && b.startString < string) {
            this.m_barres.get(fret).endString = string;
        }
        else {
            this.removeDotsMarkers(b.startString, b.endString, fret);
            this.removeBarre(fret);
        }
    }
    undoSetFretDot(string, fret, add = true, dtype = FretDotType.NORMAL) {
        for (const e of this.linkList()) {
            const fd = e;
            fd.score().undo(new FretDotCmd(fd, string, fret, add, dtype));
        }
    }
    undoSetFretMarker(string, mtype) {
        for (const e of this.linkList()) {
            const fd = e;
            fd.score().undo(new FretMarkerCmd(fd, string, mtype));
        }
    }
    /** add refers to using multiple dots per string when adding dots automatically */
    undoSetFretBarre(string, fret, add = false) {
        for (const e of this.linkList()) {
            const fd = e;
            fd.score().undo(new FretBarreCmd(fd, string, fret, add));
        }
    }
    removeBarre(f) {
        this.m_barres.delete(f);
    }
    /** Remove barres crossing a certain point. Fret of 0 means any point along the string. */
    removeBarres(string, fret = 0) {
        for (const [bfret, b] of sortedEntries(this.m_barres)) {
            if (b.exists() && b.startString <= string && (b.endString >= string || b.endString === -1)) {
                if (!(fret > 0 && fret !== bfret)) {
                    this.m_barres.delete(bfret);
                }
            }
        }
    }
    removeMarker(s) {
        this.m_markers.delete(s);
    }
    /** take a fret value of 0 to mean remove all dots */
    removeDot(s, f = 0) {
        if (f > 0) {
            const tempDots = [];
            for (const d of this.dot(s)) {
                if (d.exists() && d.fret !== f) {
                    tempDots.push(d.clone());
                }
            }
            this.m_dots.set(s, tempDots);
        }
        else {
            this.m_dots.set(s, []);
        }
        if (this.m_dots.get(s).length === 0) {
            this.m_dots.delete(s);
        }
    }
    /** removes all markers between [ss, es] and dots between [ss, es], where the dots have a fret of fret. */
    removeDotsMarkers(ss, es, fret) {
        if (ss === -1) {
            return;
        }
        const end = es === -1 ? this.m_strings : es;
        for (let string = ss; string <= end; ++string) {
            this.removeDot(string, fret);
            if (this.marker(string).exists()) {
                this.removeMarker(string);
            }
        }
    }
    clear() {
        this.m_barres.clear();
        this.m_dots.clear();
        this.m_markers.clear();
        this.m_fretOffset = 0;
    }
    isClear() {
        return this.m_barres.size === 0 && this.m_dots.size === 0 && this.m_markers.size === 0;
    }
    fretOffset() { return this.m_fretOffset; }
    setFretOffset(val) { this.m_fretOffset = val; }
    maxFrets() { return this.m_maxFrets; }
    setMaxFrets(val) { this.m_maxFrets = val; }
    showNut() { return this.m_showNut; }
    setShowNut(val) { this.m_showNut = val; }
    userMag() { return this.m_userMag; }
    setUserMag(m) { this.m_userMag = m; }
    numPos() { return this.style().styleI(Sid.fretNumPos); }
    orientation() { return this.m_orientation; }
    /** take fret value of zero to mean all dots */
    dot(s, f = 0) {
        const list = this.m_dots.get(s);
        if (list) {
            if (f !== 0) {
                for (const d of list) {
                    if (d.fret === f) {
                        return [d.clone()];
                    }
                }
            }
            else {
                return list;
            }
        }
        return [new FretDot(0)];
    }
    marker(s) {
        return this.m_markers.get(s) ?? new FretMarker(FretMarkerType.NONE);
    }
    barre(f) {
        return this.m_barres.get(f) ?? new FretBarre(-1, -1);
    }
    /** key ordered like the C++ maps */
    barres() { return sortedEntries(this.m_barres); }
    dots() { return sortedEntries(this.m_dots); }
    markers() { return sortedEntries(this.m_markers); }
    fontFromStyle(face, size, styleSid) {
        const st = this.style();
        const f = new Font(st.styleSt(face), FontType.Text);
        f.setPointSizeF(st.styleD(size) * this.userMag());
        const fStyle = st.styleV(styleSid);
        f.setBold(!!(fStyle & FontStyle.Bold));
        f.setItalic(!!(fStyle & FontStyle.Italic));
        f.setUnderline(!!(fStyle & FontStyle.Underline));
        f.setStrike(!!(fStyle & FontStyle.Strike));
        return f;
    }
    fretNumFont() {
        return this.fontFromStyle(Sid.fretDiagramFretNumberFontFace, Sid.fretDiagramFretNumberFontSize, Sid.fretDiagramFretNumberFontStyle);
    }
    fingeringFont() {
        return this.fontFromStyle(Sid.fretDiagramFingeringFontFace, Sid.fretDiagramFingeringFontSize, Sid.fretDiagramFingeringFontStyle);
    }
    harmony() { return this.m_harmony; }
    harmonyPlainText() { return this.m_harmony ? this.m_harmony.plainText() : ''; }
    harmonyDisplayText() { return this.m_harmony ? this.m_harmony.displayText() : ''; }
    /**
     * Pattern format: one token per string: X = cross marker, O = circle marker, - = nothing, or the dots in brackets
     * [{fret}-{type},...] with the types O (normal), X (cross), S (square), T (triangle), e.g. [1-X,2-O,3-S].
     * Barre chords follow after ';', in the format: B{fret}[{start}-{end}], e.g. B1[0-5] = barre on fret 1 from
     * string 0 to 5
     */
    static applyDiagramPattern(diagram, pattern) {
        diagram.clear();
        const parts = pattern.split(';');
        if (!parts.length) {
            return;
        }
        const mainPart = parts[0];
        const stringTokens = [];
        for (let i = 0; i < mainPart.length;) {
            if (mainPart[i] === '[') {
                const rb = mainPart.indexOf(']', i);
                if (rb !== -1) {
                    stringTokens.push(mainPart.substring(i, rb + 1));
                    i = rb + 1;
                    continue;
                }
            }
            stringTokens.push(mainPart.substring(i, i + 1));
            ++i;
        }
        const stringCount = stringTokens.length;
        diagram.setStrings(stringCount);
        diagram.setFrets(4);
        diagram.setPropertyFlags(Pid.FRET_STRINGS, PropertyFlags.UNSTYLED);
        diagram.setPropertyFlags(Pid.FRET_FRETS, PropertyFlags.UNSTYLED);
        let offset = 0;
        for (let i = 0; i < stringCount; ++i) {
            const token = stringTokens[i];
            if (token === '-') {
                continue;
            }
            if (token.startsWith('[') && token.endsWith(']')) {
                // Example: [1-O,2-X,3-S]
                const inner = token.substring(1, token.length - 1);
                const pairs = inner.split(',');
                for (const p of pairs) {
                    const dash = p.indexOf('-');
                    if (dash > 0) {
                        const fret = parseInt(p.substring(0, dash), 10) || 0;
                        const typeChar = p.substring(dash + 1, dash + 2);
                        let dt;
                        switch (typeChar) {
                            case 'X':
                                dt = FretDotType.CROSS;
                                break;
                            case 'O':
                                dt = FretDotType.NORMAL;
                                break;
                            case 'S':
                                dt = FretDotType.SQUARE;
                                break;
                            case 'T':
                                dt = FretDotType.TRIANGLE;
                                break;
                            default:
                                dt = FretDotType.NORMAL;
                                break;
                        }
                        diagram.setDot(i, fret - offset, true, dt);
                        if (fret - 3 > 0 && offset < fret - 3) {
                            offset = fret - 3;
                        }
                    }
                }
            }
            else if (token === 'X') {
                diagram.setMarker(i, FretMarkerType.CROSS);
            }
            else if (token === 'O') {
                diagram.setMarker(i, FretMarkerType.CIRCLE);
            }
        }
        if (offset > 0) {
            diagram.setFretOffset(offset);
        }
        for (let i = 1; i < parts.length; ++i) {
            const barrePart = parts[i];
            if (!barrePart.startsWith('B')) {
                continue;
            }
            const lb = barrePart.indexOf('[');
            const rb = barrePart.indexOf(']');
            if (lb < 2 || rb < lb) {
                continue;
            }
            const fret = parseInt(barrePart.substring(1, lb), 10) || 0;
            if (fret <= 0) {
                continue;
            }
            const range = barrePart.substring(lb + 1, rb);
            const dash = range.indexOf('-');
            if (dash > 0) {
                const start = parseInt(range.substring(0, dash), 10) || 0;
                const end = parseInt(range.substring(dash + 1), 10) || 0;
                if (start >= 0 && end >= start && end < stringCount) {
                    diagram.setBarre(start, end, fret - offset);
                }
            }
        }
    }
    patternFromDiagram() {
        const diagramStrings = this.strings();
        const offset = this.fretOffset();
        const patternParts = [];
        for (let i = 0; i < diagramStrings; ++i) {
            const fretMarker = this.marker(i);
            if (fretMarker.mtype === FretMarkerType.CROSS) {
                patternParts.push('X');
                continue;
            }
            else if (fretMarker.mtype === FretMarkerType.CIRCLE) {
                patternParts.push('O');
                continue;
            }
            const dots = this.m_dots.get(i);
            const dotList = [];
            if (dots) {
                for (const dot of dots) {
                    if (!dot.isPartOfSlurBarre) { // Don't write dot if part of slur barré
                        dotList.push(dot);
                    }
                }
            }
            if (dotList.length) {
                const dotDescriptions = [];
                for (const dot of dots) {
                    if (dot.isPartOfSlurBarre) {
                        continue;
                    }
                    const actualFret = dot.fret + offset;
                    let typeChar = 'O';
                    switch (dot.dtype) {
                        case FretDotType.NORMAL:
                            typeChar = 'O';
                            break;
                        case FretDotType.CROSS:
                            typeChar = 'X';
                            break;
                        case FretDotType.SQUARE:
                            typeChar = 'S';
                            break;
                        case FretDotType.TRIANGLE:
                            typeChar = 'T';
                            break;
                        default: break;
                    }
                    dotDescriptions.push(`${actualFret}-${typeChar}`);
                }
                patternParts.push('[' + dotDescriptions.join(',') + ']');
            }
            else {
                patternParts.push('-');
            }
        }
        let pattern = patternParts.join('');
        const barreParts = [];
        for (const [fret, b] of this.barres()) {
            if (!b.exists()) {
                continue;
            }
            const adjustedFret = fret + offset;
            const start = b.startString;
            const end = (b.endString !== -1) ? b.endString : diagramStrings - 1;
            barreParts.push(`B${adjustedFret}[${start}-${end}]`);
        }
        if (barreParts.length) {
            pattern += ';' + barreParts.join(';');
        }
        return pattern;
    }
    harmoniesFromPattern(pattern) {
        if (!s_diagramPatternToHarmoniesMap.size) {
            this.readHarmonyToDiagramFile();
        }
        return [...(s_diagramPatternToHarmoniesMap.get(pattern) ?? [])];
    }
    patternsFromHarmony(harmonyName) {
        if (!s_harmonyToDiagramMap.size) {
            this.readHarmonyToDiagramFile();
        }
        const spellingType = this.style().styleV(Sid.chordSymbolSpelling);
        const key = createHarmonyMapKey(harmonyName, spellingType, this.score().chordList());
        return [...(s_harmonyToDiagramMap.get(key) ?? [])];
    }
    undoFretClear() {
        for (const e of this.linkList()) {
            const fd = e;
            fd.score().undo(new FretClear(fd));
        }
    }
    /** if this is being done by the user, use undoSetHarmony instead */
    setHarmony(harmonyText) {
        if (!this.m_harmony) {
            const h = Factory.createItem(ElementType.HARMONY, scoreDummy(this.score()).segment());
            this.add(h);
        }
        this.m_harmony.setHarmony(harmonyText);
        this.m_harmony.setXmlText(this.m_harmony.harmonyName());
        this.triggerLayout();
    }
    /** C++ FretUndoData(FretDiagram*) */
    fretUndoData() {
        return {
            barres: cloneBarres(this.m_barres), markers: new Map(this.m_markers), dots: cloneDots(this.m_dots),
            strings: this.m_strings, frets: this.m_frets, fretOffset: this.m_fretOffset, maxFrets: this.m_maxFrets,
            showNut: this.m_showNut, orientation: this.m_orientation, userMag: this.m_userMag,
            showFingering: this.m_showFingering,
        };
    }
    /** C++ FretUndoData::updateDiagram(): resets every fret diagram property of the changed diagram */
    restoreFretUndoData(d) {
        this.m_barres = cloneBarres(d.barres);
        this.m_markers = new Map(d.markers);
        this.m_dots = cloneDots(d.dots);
        this.m_strings = d.strings;
        this.m_frets = d.frets;
        this.m_fretOffset = d.fretOffset;
        this.m_maxFrets = d.maxFrets;
        this.m_showNut = d.showNut;
        this.m_orientation = d.orientation;
        this.m_userMag = d.userMag;
        this.m_showFingering = d.showFingering;
    }
    static makeFromHarmonyOrFretDiagram(harmonyOrFretDiagram) {
        let fretDiagram = null;
        if (harmonyOrFretDiagram.isHarmony() && !harmonyOrFretDiagram.parentItem().isFretDiagram()) {
            const harmony = harmonyOrFretDiagram.clone();
            fretDiagram = Factory.createItem(ElementType.FRET_DIAGRAM, scoreDummy(harmonyOrFretDiagram.score()).segment());
            fretDiagram.updateDiagram(harmony.plainText());
            fretDiagram.add(harmony);
        }
        else if (harmonyOrFretDiagram.isHarmony() && harmonyOrFretDiagram.parentItem().isFretDiagram()) {
            fretDiagram = harmonyOrFretDiagram.parentItem().clone();
        }
        else if (harmonyOrFretDiagram.isFretDiagram()) {
            const diagram = harmonyOrFretDiagram.clone();
            fretDiagram = diagram;
            diagram.setOffset(new PointF());
            if (!diagram.harmony()) {
                //! generate from diagram and add harmony
                diagram.add(Factory.createItem(ElementType.HARMONY, scoreDummy(harmonyOrFretDiagram.score()).segment()));
            }
        }
        return fretDiagram;
    }
    isCustom(harmonyNameForCompare) {
        if (!harmonyNameForCompare) {
            return false;
        }
        const props = [Pid.FRET_STRINGS, Pid.FRET_FRETS, Pid.FRET_NUT, Pid.FRET_FINGERING];
        for (const pid of props) {
            if (pid === Pid.FRET_FINGERING) {
                if (this.custom(Pid.FRET_SHOW_FINGERINGS)) {
                    return true;
                }
            }
            else if (this.custom(pid)) {
                return true;
            }
        }
        if (!s_harmonyToDiagramMap.size) {
            this.readHarmonyToDiagramFile();
        }
        const spellingType = this.style().styleV(Sid.chordSymbolSpelling);
        const key = createHarmonyMapKey(harmonyNameForCompare, spellingType, this.score().chordList());
        const availableDiagrams = s_harmonyToDiagramMap.get(key) ?? [];
        if (!availableDiagrams.length) {
            return true;
        }
        const currentPattern = this.patternFromDiagram();
        for (const diagram of availableDiagrams) {
            if (diagram.diagramPattern === currentPattern) {
                return false;
            }
        }
        return true;
    }
    /** the content of harmony_to_diagram.xml (C++ HARMONY_TO_DIAGRAM_FILE_PATH, ":/data/harmony_to_diagram.xml") */
    static registerHarmonyToDiagramFile(data) {
        s_harmonyToDiagramFile = data;
        s_harmonyToDiagramMap.clear();
        s_diagramPatternToHarmoniesMap.clear();
    }
    readHarmonyToDiagramFile() {
        if (!s_harmonyToDiagramFile) {
            return; // C++: LOGE() << file.errorString()
        }
        const reader = new XmlReader(s_harmonyToDiagramFile);
        const harmonyToDiagramMap = HarmonyToDiagramReader.read(reader);
        const chordList = this.score().chordList();
        const spellingType = NoteSpellingType.STANDARD;
        for (const [key, value] of harmonyToDiagramMap) {
            const mapKey = createHarmonyMapKey(key, spellingType, chordList);
            let diagrams = s_harmonyToDiagramMap.get(mapKey);
            if (!diagrams) {
                diagrams = [];
                s_harmonyToDiagramMap.set(mapKey, diagrams);
            }
            diagrams.push({ harmonyName: key, diagramXml: value.xml, diagramPattern: value.pattern });
            let names = s_diagramPatternToHarmoniesMap.get(value.pattern);
            if (!names) {
                names = [];
                s_diagramPatternToHarmoniesMap.set(value.pattern, names);
            }
            names.push(key);
        }
    }
    add(e) {
        e.setParent(this);
        if (e.isHarmony()) {
            this.m_harmony = e;
            this.m_harmony.setTrack(this.track());
            if (!this.m_harmony.harmonyName()) {
                if (!s_diagramPatternToHarmoniesMap.size) {
                    this.readHarmonyToDiagramFile();
                }
                const pattern = this.patternFromDiagram();
                if (pattern) {
                    const matchedHarmonies = s_diagramPatternToHarmoniesMap.get(pattern) ?? [];
                    if (matchedHarmonies.length) {
                        this.m_harmony.setHarmony(matchedHarmonies[0]);
                    }
                }
            }
            this.m_harmony.resetProperty(Pid.OFFSET);
            this.m_harmony.setProperty(Pid.ALIGN, new Align(AlignH.HCENTER, AlignV.BASELINE));
            this.m_harmony.setPropertyFlags(Pid.ALIGN, PropertyFlags.UNSTYLED);
            e.added();
        }
        else {
            super.add(e);
        }
    }
    remove(e) {
        if (e === this.m_harmony) {
            this.m_harmony = null;
            e.removed();
        }
        else {
            super.remove(e);
        }
    }
    scanElements(func) {
        func(this);
        // don't display harmony in palette
        if (this.m_harmony && !isPaletteScore(this.score())) {
            func(this.m_harmony);
        }
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.MAG:
                return this.userMag();
            case Pid.FRET_STRINGS:
                return this.strings();
            case Pid.FRET_FRETS:
                return this.frets();
            case Pid.FRET_NUT:
                return this.showNut();
            case Pid.FRET_OFFSET:
                return this.fretOffset();
            case Pid.ORIENTATION:
                return this.m_orientation;
            case Pid.FRET_SHOW_FINGERINGS:
                return this.m_showFingering;
            case Pid.FRET_FINGERING:
                return this.m_fingering;
            default:
                return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.MAG:
                this.setUserMag(v);
                break;
            case Pid.FRET_STRINGS:
                this.setStrings(v);
                break;
            case Pid.FRET_FRETS:
                this.setFrets(v);
                break;
            case Pid.FRET_NUT:
                this.setShowNut(!!v);
                break;
            case Pid.FRET_OFFSET:
                this.setFretOffset(v);
                break;
            case Pid.ORIENTATION:
                this.m_orientation = v;
                break;
            case Pid.FRET_SHOW_FINGERINGS:
                this.setShowFingering(!!v);
                break;
            case Pid.FRET_FINGERING:
                this.setFingering([...v]);
                break;
            case Pid.EXCLUDE_VERTICAL_ALIGN: {
                const val = !!v;
                this.setExcludeVerticalAlign(val);
                const h = this.harmony();
                if (h && h.excludeVerticalAlign() !== val) {
                    h.setExcludeVerticalAlign(val);
                }
                break;
            }
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    propertyDefault(pid) {
        // We shouldn't style the fret offset
        if (pid === Pid.FRET_OFFSET) {
            return 0;
        }
        else if (pid === Pid.FRET_FINGERING) {
            return new Array(this.m_strings).fill(0);
        }
        for (const p of this.styledProperties() ?? []) {
            if (p.pid === pid) {
                if (propertyType(pid) === P_TYPE.MILLIMETRE) {
                    return this.style().styleMM(p.sid);
                }
                return this.style().styleV(p.sid);
            }
        }
        return super.propertyDefault(pid);
    }
    setVisible(f) {
        super.setVisible(f);
        if (this.m_harmony && this.m_harmony.isStyled(Pid.OFFSET)) {
            this.m_harmony.resetProperty(Pid.OFFSET);
        }
    }
    setTrack(val) {
        super.setTrack(val);
        if (this.m_harmony) {
            this.m_harmony.setTrack(val);
        }
    }
    showFingering() { return this.m_showFingering; }
    setShowFingering(v) { this.m_showFingering = v; }
    fingering() { return this.m_fingering; }
    setFingering(v) { this.m_fingering = v; }
    isInFretBox() {
        const parent = this.explicitParent();
        return parent ? parent.isFBox() : false;
    }
    allowTimeAnchor() { return !!this.explicitParent() && this.parent().isSegment(); }
    dragAnchorLines() {
        return this.genericDragAnchorLines();
    }
    drag(ed) {
        const result = super.drag(ed);
        MoveElementAnchors.moveElementAnchorsOnDrag(this, ed);
        return result;
    }
}
