/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of the parts of src/notation/notationtypes.h that creating a new score and editing need
 */
import { Fraction } from '../engraving/types/fraction.js';
import { DurationType, ElementType, INVALID_STRING_INDEX, Key, NoteHeadGroup, TextStyleType } from '../engraving/types/types.js';
import { TimeSigType } from '../engraving/dom/timesig.js';
import { ScoreOrder } from '../engraving/dom/scoreorder.js';
import { TupletBracketType, TupletNumberType } from '../engraving/dom/tuplet.js';
import { TraitType } from '../engraving/dom/instrtemplate.js';
import { Part } from '../engraving/dom/part.js';
import { arg, qtrc } from '../framework/global/translation.js';
import { TDuration } from '../engraving/dom/durationtype.js';
import { NoteType } from '../engraving/dom/chordrest.js';
import { Tpc } from '../engraving/dom/pitchspelling.js';
export var AddRemoveSystemLockType;
(function (AddRemoveSystemLockType) {
    AddRemoveSystemLockType[AddRemoveSystemLockType["AfterEachSystem"] = -1] = "AfterEachSystem";
    AddRemoveSystemLockType[AddRemoveSystemLockType["None"] = 0] = "None";
    AddRemoveSystemLockType[AddRemoveSystemLockType["MeasuresInterval"] = 1] = "MeasuresInterval";
})(AddRemoveSystemLockType || (AddRemoveSystemLockType = {}));
export var BracketsType;
(function (BracketsType) {
    BracketsType[BracketsType["Brackets"] = 0] = "Brackets";
    BracketsType[BracketsType["Braces"] = 1] = "Braces";
    BracketsType[BracketsType["Parentheses"] = 2] = "Parentheses";
})(BracketsType || (BracketsType = {}));
export class Tempo {
    valueBpm = 0;
    duration = DurationType.V_QUARTER;
    withDot = false;
}
export class ScoreCreateOptions {
    withTempo = false;
    tempo = new Tempo();
    globalTimesig = new Fraction(4, 4);
    timesigType = TimeSigType.NORMAL;
    key = Key.C;
    totalMeasures = 0;
    withPickupMeasure = false;
    pickupTimesig = new Fraction(1, 4);
    parts = [];
    order = new ScoreOrder();
}
export function customOrder() {
    const order = new ScoreOrder();
    order.id = 'custom';
    order.name = 'Custom';
    return order;
}
export var NoteName;
(function (NoteName) {
    NoteName[NoteName["C"] = 0] = "C";
    NoteName[NoteName["D"] = 1] = "D";
    NoteName[NoteName["E"] = 2] = "E";
    NoteName[NoteName["F"] = 3] = "F";
    NoteName[NoteName["G"] = 4] = "G";
    NoteName[NoteName["A"] = 5] = "A";
    NoteName[NoteName["B"] = 6] = "B";
})(NoteName || (NoteName = {}));
export var NoteAddingMode;
(function (NoteAddingMode) {
    NoteAddingMode[NoteAddingMode["CurrentChord"] = 0] = "CurrentChord";
    NoteAddingMode[NoteAddingMode["NextChord"] = 1] = "NextChord";
    NoteAddingMode[NoteAddingMode["InsertChord"] = 2] = "InsertChord";
})(NoteAddingMode || (NoteAddingMode = {}));
export var PastingType;
(function (PastingType) {
    PastingType[PastingType["Default"] = 0] = "Default";
    PastingType[PastingType["Half"] = 1] = "Half";
    PastingType[PastingType["Double"] = 2] = "Double";
    PastingType[PastingType["Special"] = 3] = "Special";
})(PastingType || (PastingType = {}));
/** the text styles of texts in vertical frames (title, composer, ...) */
export function isVerticalBoxTextStyle(type) {
    return [
        TextStyleType.TITLE,
        TextStyleType.SUBTITLE,
        TextStyleType.COMPOSER,
        TextStyleType.LYRICIST,
        TextStyleType.INSTRUMENT_EXCERPT,
    ].includes(type);
}
// ---- note input (tuplets, intervals) ----
export class TupletOptions {
    ratio = new Fraction(-1, -1);
    numberType = TupletNumberType.SHOW_NUMBER;
    bracketType = TupletBracketType.AUTO_BRACKET;
    autoBaseLen = false;
}
export const MIN_NOTES_INTERVAL = -10;
export const MAX_NOTES_INTERVAL = 10;
export function isNotesIntervalValid(interval) {
    return interval >= MIN_NOTES_INTERVAL && interval <= MAX_NOTES_INTERVAL
        && interval !== 0 && interval !== -1;
}
export function isMainInstrumentForPart(instrumentKey, part) {
    return instrumentKey.instrumentId === part.instrument().id() && instrumentKey.tick.eq(Part.MAIN_INSTRUMENT_TICK);
}
/** C++ formatInstrumentTitle(instrumentName, trait) */
export function formatInstrumentTitle(instrumentName, trait) {
    // Comments for translators start with //:
    switch (trait.type) {
        case TraitType.Tuning:
            //: %1=tuning ("D"), %2=name ("Tin Whistle"). Example: "D Tin Whistle"
            return arg(qtrc('notation', '%1 %2', 'Tuned instrument displayed in the UI'), trait.name, instrumentName);
        case TraitType.Transposition:
            //: %1=name ("Horn"), %2=transposition ("C alto"). Example: "Horn in C alto"
            return arg(qtrc('notation', '%1 in %2', 'Transposing instrument displayed in the UI'), instrumentName, trait.name);
        case TraitType.Course:
            //: %1=name ("Tenor Lute"), %2=course/strings ("7-course"). Example: "Tenor Lute (7-course)"
            return arg(qtrc('notation', '%1 (%2)', 'String instrument displayed in the UI'), instrumentName, trait.name);
        default:
            return instrumentName; // Example: "Flute"
    }
}
export var BoxType;
(function (BoxType) {
    BoxType[BoxType["Unknown"] = 0] = "Unknown";
    BoxType[BoxType["Vertical"] = 1] = "Vertical";
    BoxType[BoxType["Horizontal"] = 2] = "Horizontal";
    BoxType[BoxType["Measure"] = 3] = "Measure";
    BoxType[BoxType["Text"] = 4] = "Text";
    BoxType[BoxType["Fret"] = 5] = "Fret";
})(BoxType || (BoxType = {}));
export var AddBoxesTarget;
(function (AddBoxesTarget) {
    AddBoxesTarget[AddBoxesTarget["AfterSelection"] = 0] = "AfterSelection";
    AddBoxesTarget[AddBoxesTarget["BeforeSelection"] = 1] = "BeforeSelection";
    AddBoxesTarget[AddBoxesTarget["AtStartOfScore"] = 2] = "AtStartOfScore";
    AddBoxesTarget[AddBoxesTarget["AtEndOfScore"] = 3] = "AtEndOfScore";
})(AddBoxesTarget || (AddBoxesTarget = {}));
export class FilterElementsOptions {
    elementType = ElementType.INVALID;
    staffStart = -1;
    staffEnd = -1;
    voice = -1;
    system = null;
    durationTicks = new Fraction(-1, 1);
    beat = new Fraction(0, 0);
    measure = null;
    bySubtype = false;
    subtype = -1;
    isValid() {
        return this.elementType !== ElementType.INVALID;
    }
}
export class FilterNotesOptions extends FilterElementsOptions {
    pitch = -1;
    string = INVALID_STRING_INDEX;
    tpc = Tpc.TPC_INVALID;
    notehead = NoteHeadGroup.HEAD_INVALID;
    durationType = new TDuration();
    noteType = NoteType.INVALID;
}
/** C++ StaffConfig::operator== */
export function staffConfigEquals(a, b) {
    return a.visible === b.visible
        && a.userDistance.equals(b.userDistance)
        && a.cutaway === b.cutaway
        && a.hideSystemBarline === b.hideSystemBarline
        && a.mergeMatchingRests === b.mergeMatchingRests
        && a.clefTypeList.equals(b.clefTypeList)
        && a.staffType.equals(b.staffType)
        && a.reflectTranspositionInLinkedTab === b.reflectTranspositionInLinkedTab;
}
