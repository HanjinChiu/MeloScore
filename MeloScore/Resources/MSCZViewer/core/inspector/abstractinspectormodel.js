/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/inspector/qml/MuseScore/Inspector/abstractinspectormodel.h/.cpp
 *
 * Deviation: the models do not change the score themselves (no undo stack here yet). Setting or resetting a
 * property item returns the changes C++ would apply in one undo command (InspectorChange: the item, the property
 * and the value in element units with the property flags); the editor applies them (TODO(port): undo stack).
 * There are no notifications: the list model is updated and the properties are reloaded on every request.
 */
import { Pid, PropertyFlags, propertyType } from '../engraving/dom/property.js';
import { Sid } from '../engraving/style/styledef.js';
import { Spatium } from '../engraving/types/dimension.js';
import { Fraction } from '../engraving/types/fraction.js';
import { P_TYPE } from '../engraving/types/propertyvalue.js';
import { Align, DPMM, ElementType } from '../engraving/types/types.js';
import { Color } from '../framework/draw/types/color.js';
import { PointF, SizeF } from '../framework/draw/types/geometry.js';
import { qtrc } from '../framework/global/translation.js';
import { inspectorValueEquals, PropertyItem } from './propertyitem.js';
import { TEXT_ELEMENT_TYPES } from './types/texttypes.js';
export var InspectorSectionType;
(function (InspectorSectionType) {
    InspectorSectionType[InspectorSectionType["SECTION_UNDEFINED"] = -1] = "SECTION_UNDEFINED";
    InspectorSectionType[InspectorSectionType["SECTION_GENERAL"] = 0] = "SECTION_GENERAL";
    InspectorSectionType[InspectorSectionType["SECTION_MEASURES"] = 1] = "SECTION_MEASURES";
    InspectorSectionType[InspectorSectionType["SECTION_EMPTY_STAVES"] = 2] = "SECTION_EMPTY_STAVES";
    InspectorSectionType[InspectorSectionType["SECTION_NOTATION"] = 3] = "SECTION_NOTATION";
    InspectorSectionType[InspectorSectionType["SECTION_TEXT"] = 4] = "SECTION_TEXT";
    InspectorSectionType[InspectorSectionType["SECTION_SCORE_DISPLAY"] = 5] = "SECTION_SCORE_DISPLAY";
    InspectorSectionType[InspectorSectionType["SECTION_SCORE_APPEARANCE"] = 6] = "SECTION_SCORE_APPEARANCE";
    InspectorSectionType[InspectorSectionType["SECTION_PARTS"] = 7] = "SECTION_PARTS";
})(InspectorSectionType || (InspectorSectionType = {}));
export var InspectorModelType;
(function (InspectorModelType) {
    InspectorModelType[InspectorModelType["TYPE_UNDEFINED"] = -1] = "TYPE_UNDEFINED";
    InspectorModelType[InspectorModelType["TYPE_NOTE"] = 0] = "TYPE_NOTE";
    InspectorModelType[InspectorModelType["TYPE_CHORD"] = 1] = "TYPE_CHORD";
    InspectorModelType[InspectorModelType["TYPE_BEAM"] = 2] = "TYPE_BEAM";
    InspectorModelType[InspectorModelType["TYPE_NOTEHEAD"] = 3] = "TYPE_NOTEHEAD";
    InspectorModelType[InspectorModelType["TYPE_STEM"] = 4] = "TYPE_STEM";
    InspectorModelType[InspectorModelType["TYPE_HOOK"] = 5] = "TYPE_HOOK";
    InspectorModelType[InspectorModelType["TYPE_FERMATA"] = 6] = "TYPE_FERMATA";
    InspectorModelType[InspectorModelType["TYPE_TEMPO"] = 7] = "TYPE_TEMPO";
    InspectorModelType[InspectorModelType["TYPE_A_TEMPO"] = 8] = "TYPE_A_TEMPO";
    InspectorModelType[InspectorModelType["TYPE_TEMPO_PRIMO"] = 9] = "TYPE_TEMPO_PRIMO";
    InspectorModelType[InspectorModelType["TYPE_GLISSANDO"] = 10] = "TYPE_GLISSANDO";
    InspectorModelType[InspectorModelType["TYPE_BARLINE"] = 11] = "TYPE_BARLINE";
    InspectorModelType[InspectorModelType["TYPE_BREATH"] = 12] = "TYPE_BREATH";
    InspectorModelType[InspectorModelType["TYPE_MARKER"] = 13] = "TYPE_MARKER";
    InspectorModelType[InspectorModelType["TYPE_SECTIONBREAK"] = 14] = "TYPE_SECTIONBREAK";
    InspectorModelType[InspectorModelType["TYPE_JUMP"] = 15] = "TYPE_JUMP";
    InspectorModelType[InspectorModelType["TYPE_KEYSIGNATURE"] = 16] = "TYPE_KEYSIGNATURE";
    InspectorModelType[InspectorModelType["TYPE_ACCIDENTAL"] = 17] = "TYPE_ACCIDENTAL";
    InspectorModelType[InspectorModelType["TYPE_ARPEGGIO"] = 18] = "TYPE_ARPEGGIO";
    InspectorModelType[InspectorModelType["TYPE_CHORD_BRACKET"] = 19] = "TYPE_CHORD_BRACKET";
    InspectorModelType[InspectorModelType["TYPE_FRET_DIAGRAM"] = 20] = "TYPE_FRET_DIAGRAM";
    InspectorModelType[InspectorModelType["TYPE_PEDAL"] = 21] = "TYPE_PEDAL";
    InspectorModelType[InspectorModelType["TYPE_SPACER"] = 22] = "TYPE_SPACER";
    InspectorModelType[InspectorModelType["TYPE_CLEF"] = 23] = "TYPE_CLEF";
    InspectorModelType[InspectorModelType["TYPE_HAIRPIN"] = 24] = "TYPE_HAIRPIN";
    InspectorModelType[InspectorModelType["TYPE_OTTAVA"] = 25] = "TYPE_OTTAVA";
    InspectorModelType[InspectorModelType["TYPE_VOLTA"] = 26] = "TYPE_VOLTA";
    InspectorModelType[InspectorModelType["TYPE_VIBRATO"] = 27] = "TYPE_VIBRATO";
    InspectorModelType[InspectorModelType["TYPE_SLUR"] = 28] = "TYPE_SLUR";
    InspectorModelType[InspectorModelType["TYPE_HAMMER_ON_PULL_OFF"] = 29] = "TYPE_HAMMER_ON_PULL_OFF";
    InspectorModelType[InspectorModelType["TYPE_TIE"] = 30] = "TYPE_TIE";
    InspectorModelType[InspectorModelType["TYPE_LAISSEZ_VIB"] = 31] = "TYPE_LAISSEZ_VIB";
    InspectorModelType[InspectorModelType["TYPE_PARTIAL_TIE"] = 32] = "TYPE_PARTIAL_TIE";
    InspectorModelType[InspectorModelType["TYPE_CRESCENDO"] = 33] = "TYPE_CRESCENDO";
    InspectorModelType[InspectorModelType["TYPE_DIMINUENDO"] = 34] = "TYPE_DIMINUENDO";
    InspectorModelType[InspectorModelType["TYPE_STAFF_TYPE_CHANGES"] = 35] = "TYPE_STAFF_TYPE_CHANGES";
    InspectorModelType[InspectorModelType["TYPE_TEXT_FRAME"] = 36] = "TYPE_TEXT_FRAME";
    InspectorModelType[InspectorModelType["TYPE_VERTICAL_FRAME"] = 37] = "TYPE_VERTICAL_FRAME";
    InspectorModelType[InspectorModelType["TYPE_HORIZONTAL_FRAME"] = 38] = "TYPE_HORIZONTAL_FRAME";
    InspectorModelType[InspectorModelType["TYPE_FRET_FRAME"] = 39] = "TYPE_FRET_FRAME";
    InspectorModelType[InspectorModelType["TYPE_FRET_FRAME_CHORDS"] = 40] = "TYPE_FRET_FRAME_CHORDS";
    InspectorModelType[InspectorModelType["TYPE_FRET_FRAME_SETTINGS"] = 41] = "TYPE_FRET_FRAME_SETTINGS";
    InspectorModelType[InspectorModelType["TYPE_ARTICULATION"] = 42] = "TYPE_ARTICULATION";
    InspectorModelType[InspectorModelType["TYPE_ORNAMENT"] = 43] = "TYPE_ORNAMENT";
    InspectorModelType[InspectorModelType["TYPE_TAPPING"] = 44] = "TYPE_TAPPING";
    InspectorModelType[InspectorModelType["TYPE_AMBITUS"] = 45] = "TYPE_AMBITUS";
    InspectorModelType[InspectorModelType["TYPE_IMAGE"] = 46] = "TYPE_IMAGE";
    InspectorModelType[InspectorModelType["TYPE_CHORD_SYMBOL"] = 47] = "TYPE_CHORD_SYMBOL";
    InspectorModelType[InspectorModelType["TYPE_BRACKET"] = 48] = "TYPE_BRACKET";
    InspectorModelType[InspectorModelType["TYPE_TIME_SIGNATURE"] = 49] = "TYPE_TIME_SIGNATURE";
    InspectorModelType[InspectorModelType["TYPE_MMREST"] = 50] = "TYPE_MMREST";
    InspectorModelType[InspectorModelType["TYPE_BEND"] = 51] = "TYPE_BEND";
    InspectorModelType[InspectorModelType["TYPE_TREMOLOBAR"] = 52] = "TYPE_TREMOLOBAR";
    InspectorModelType[InspectorModelType["TYPE_TREMOLO"] = 53] = "TYPE_TREMOLO";
    InspectorModelType[InspectorModelType["TYPE_MEASURE_REPEAT"] = 54] = "TYPE_MEASURE_REPEAT";
    InspectorModelType[InspectorModelType["TYPE_DYNAMIC"] = 55] = "TYPE_DYNAMIC";
    InspectorModelType[InspectorModelType["TYPE_EXPRESSION"] = 56] = "TYPE_EXPRESSION";
    InspectorModelType[InspectorModelType["TYPE_TUPLET"] = 57] = "TYPE_TUPLET";
    InspectorModelType[InspectorModelType["TYPE_TEXT_LINE"] = 58] = "TYPE_TEXT_LINE";
    InspectorModelType[InspectorModelType["TYPE_GRADUAL_TEMPO_CHANGE"] = 59] = "TYPE_GRADUAL_TEMPO_CHANGE";
    InspectorModelType[InspectorModelType["TYPE_INSTRUMENT_NAME"] = 60] = "TYPE_INSTRUMENT_NAME";
    InspectorModelType[InspectorModelType["TYPE_LYRICS"] = 61] = "TYPE_LYRICS";
    InspectorModelType[InspectorModelType["TYPE_LYRICS_LINE"] = 62] = "TYPE_LYRICS_LINE";
    InspectorModelType[InspectorModelType["TYPE_PARTIAL_LYRICS_LINE"] = 63] = "TYPE_PARTIAL_LYRICS_LINE";
    InspectorModelType[InspectorModelType["TYPE_REST"] = 64] = "TYPE_REST";
    InspectorModelType[InspectorModelType["TYPE_REST_BEAM"] = 65] = "TYPE_REST_BEAM";
    InspectorModelType[InspectorModelType["TYPE_REST_REST"] = 66] = "TYPE_REST_REST";
    InspectorModelType[InspectorModelType["TYPE_STRING_TUNINGS"] = 67] = "TYPE_STRING_TUNINGS";
    InspectorModelType[InspectorModelType["TYPE_SYMBOL"] = 68] = "TYPE_SYMBOL";
    InspectorModelType[InspectorModelType["TYPE_NOTELINE"] = 69] = "TYPE_NOTELINE";
    InspectorModelType[InspectorModelType["TYPE_PLAY_COUNT_TEXT"] = 70] = "TYPE_PLAY_COUNT_TEXT";
})(InspectorModelType || (InspectorModelType = {}));
/** CommonTypes::MeasurementUnits */
export var MeasurementUnits;
(function (MeasurementUnits) {
    MeasurementUnits[MeasurementUnits["UNITS_UNKNOWN"] = -1] = "UNITS_UNKNOWN";
    MeasurementUnits[MeasurementUnits["UNITS_SPATIUM"] = 0] = "UNITS_SPATIUM";
    MeasurementUnits[MeasurementUnits["UNITS_MM"] = 1] = "UNITS_MM";
})(MeasurementUnits || (MeasurementUnits = {}));
const NOTATION_ELEMENT_MODEL_TYPES = new Map([
    [ElementType.NOTE, InspectorModelType.TYPE_NOTE],
    [ElementType.STEM, InspectorModelType.TYPE_NOTE],
    [ElementType.NOTEDOT, InspectorModelType.TYPE_NOTE],
    [ElementType.NOTEHEAD, InspectorModelType.TYPE_NOTE],
    [ElementType.NOTELINE, InspectorModelType.TYPE_NOTE],
    [ElementType.SHADOW_NOTE, InspectorModelType.TYPE_NOTE],
    [ElementType.HOOK, InspectorModelType.TYPE_NOTE],
    [ElementType.BEAM, InspectorModelType.TYPE_NOTE],
    [ElementType.GLISSANDO, InspectorModelType.TYPE_GLISSANDO],
    [ElementType.GLISSANDO_SEGMENT, InspectorModelType.TYPE_GLISSANDO],
    [ElementType.VIBRATO, InspectorModelType.TYPE_VIBRATO],
    [ElementType.VIBRATO_SEGMENT, InspectorModelType.TYPE_VIBRATO],
    [ElementType.SLUR, InspectorModelType.TYPE_SLUR],
    [ElementType.SLUR_SEGMENT, InspectorModelType.TYPE_SLUR],
    [ElementType.HAMMER_ON_PULL_OFF, InspectorModelType.TYPE_HAMMER_ON_PULL_OFF],
    [ElementType.HAMMER_ON_PULL_OFF_SEGMENT, InspectorModelType.TYPE_HAMMER_ON_PULL_OFF],
    [ElementType.TIE, InspectorModelType.TYPE_TIE],
    [ElementType.TIE_SEGMENT, InspectorModelType.TYPE_TIE],
    [ElementType.LAISSEZ_VIB, InspectorModelType.TYPE_LAISSEZ_VIB],
    [ElementType.LAISSEZ_VIB_SEGMENT, InspectorModelType.TYPE_LAISSEZ_VIB],
    [ElementType.PARTIAL_TIE, InspectorModelType.TYPE_PARTIAL_TIE],
    [ElementType.PARTIAL_TIE_SEGMENT, InspectorModelType.TYPE_PARTIAL_TIE],
    [ElementType.TEMPO_TEXT, InspectorModelType.TYPE_TEMPO],
    [ElementType.FERMATA, InspectorModelType.TYPE_FERMATA],
    [ElementType.LAYOUT_BREAK, InspectorModelType.TYPE_SECTIONBREAK],
    [ElementType.BAR_LINE, InspectorModelType.TYPE_BARLINE],
    [ElementType.PLAY_COUNT_TEXT, InspectorModelType.TYPE_PLAY_COUNT_TEXT],
    [ElementType.MARKER, InspectorModelType.TYPE_MARKER],
    [ElementType.JUMP, InspectorModelType.TYPE_JUMP],
    [ElementType.KEYSIG, InspectorModelType.TYPE_KEYSIGNATURE],
    [ElementType.ACCIDENTAL, InspectorModelType.TYPE_ACCIDENTAL],
    [ElementType.FRET_DIAGRAM, InspectorModelType.TYPE_FRET_DIAGRAM],
    [ElementType.PEDAL, InspectorModelType.TYPE_PEDAL],
    [ElementType.PEDAL_SEGMENT, InspectorModelType.TYPE_PEDAL],
    [ElementType.SPACER, InspectorModelType.TYPE_SPACER],
    [ElementType.CLEF, InspectorModelType.TYPE_CLEF],
    [ElementType.HAIRPIN, InspectorModelType.TYPE_HAIRPIN],
    [ElementType.HAIRPIN_SEGMENT, InspectorModelType.TYPE_HAIRPIN],
    [ElementType.OTTAVA, InspectorModelType.TYPE_OTTAVA],
    [ElementType.OTTAVA_SEGMENT, InspectorModelType.TYPE_OTTAVA],
    [ElementType.VOLTA, InspectorModelType.TYPE_VOLTA],
    [ElementType.VOLTA_SEGMENT, InspectorModelType.TYPE_VOLTA],
    [ElementType.STAFFTYPE_CHANGE, InspectorModelType.TYPE_STAFF_TYPE_CHANGES],
    [ElementType.TBOX, InspectorModelType.TYPE_TEXT_FRAME],
    [ElementType.VBOX, InspectorModelType.TYPE_VERTICAL_FRAME],
    [ElementType.HBOX, InspectorModelType.TYPE_HORIZONTAL_FRAME],
    [ElementType.FBOX, InspectorModelType.TYPE_FRET_FRAME],
    [ElementType.ARTICULATION, InspectorModelType.TYPE_ARTICULATION],
    [ElementType.TAPPING, InspectorModelType.TYPE_TAPPING],
    [ElementType.TAPPING_HALF_SLUR_SEGMENT, InspectorModelType.TYPE_TAPPING],
    [ElementType.ORNAMENT, InspectorModelType.TYPE_ORNAMENT],
    [ElementType.TRILL, InspectorModelType.TYPE_ORNAMENT],
    [ElementType.TRILL_SEGMENT, InspectorModelType.TYPE_ORNAMENT],
    [ElementType.IMAGE, InspectorModelType.TYPE_IMAGE],
    [ElementType.HARMONY, InspectorModelType.TYPE_CHORD_SYMBOL],
    [ElementType.AMBITUS, InspectorModelType.TYPE_AMBITUS],
    [ElementType.BRACKET, InspectorModelType.TYPE_BRACKET],
    [ElementType.TIMESIG, InspectorModelType.TYPE_TIME_SIGNATURE],
    [ElementType.MMREST, InspectorModelType.TYPE_MMREST],
    [ElementType.BEND, InspectorModelType.TYPE_BEND],
    [ElementType.GUITAR_BEND, InspectorModelType.TYPE_BEND],
    [ElementType.GUITAR_BEND_SEGMENT, InspectorModelType.TYPE_BEND],
    [ElementType.GUITAR_BEND_HOLD, InspectorModelType.TYPE_BEND],
    [ElementType.GUITAR_BEND_HOLD_SEGMENT, InspectorModelType.TYPE_BEND],
    [ElementType.TREMOLOBAR, InspectorModelType.TYPE_TREMOLOBAR],
    [ElementType.TREMOLO_SINGLECHORD, InspectorModelType.TYPE_TREMOLO],
    [ElementType.TREMOLO_TWOCHORD, InspectorModelType.TYPE_TREMOLO],
    [ElementType.MEASURE_REPEAT, InspectorModelType.TYPE_MEASURE_REPEAT],
    [ElementType.TUPLET, InspectorModelType.TYPE_TUPLET],
    [ElementType.TEXTLINE, InspectorModelType.TYPE_TEXT_LINE],
    [ElementType.TEXTLINE_SEGMENT, InspectorModelType.TYPE_TEXT_LINE],
    [ElementType.PALM_MUTE, InspectorModelType.TYPE_TEXT_LINE],
    [ElementType.PALM_MUTE_SEGMENT, InspectorModelType.TYPE_TEXT_LINE],
    [ElementType.LET_RING, InspectorModelType.TYPE_TEXT_LINE],
    [ElementType.LET_RING_SEGMENT, InspectorModelType.TYPE_TEXT_LINE],
    [ElementType.WHAMMY_BAR, InspectorModelType.TYPE_TEXT_LINE],
    [ElementType.WHAMMY_BAR_SEGMENT, InspectorModelType.TYPE_TEXT_LINE],
    // C++ QMap: the later NOTELINE entries replace the TYPE_NOTE one above
    [ElementType.NOTELINE, InspectorModelType.TYPE_NOTELINE],
    [ElementType.NOTELINE_SEGMENT, InspectorModelType.TYPE_NOTELINE],
    [ElementType.GRADUAL_TEMPO_CHANGE, InspectorModelType.TYPE_GRADUAL_TEMPO_CHANGE],
    [ElementType.GRADUAL_TEMPO_CHANGE_SEGMENT, InspectorModelType.TYPE_GRADUAL_TEMPO_CHANGE],
    [ElementType.INSTRUMENT_NAME, InspectorModelType.TYPE_INSTRUMENT_NAME],
    [ElementType.LYRICS, InspectorModelType.TYPE_LYRICS],
    [ElementType.LYRICSLINE, InspectorModelType.TYPE_LYRICS_LINE],
    [ElementType.LYRICSLINE_SEGMENT, InspectorModelType.TYPE_LYRICS_LINE],
    [ElementType.PARTIAL_LYRICSLINE, InspectorModelType.TYPE_PARTIAL_LYRICS_LINE],
    [ElementType.PARTIAL_LYRICSLINE_SEGMENT, InspectorModelType.TYPE_PARTIAL_LYRICS_LINE],
    [ElementType.REST, InspectorModelType.TYPE_REST],
    [ElementType.DYNAMIC, InspectorModelType.TYPE_DYNAMIC],
    [ElementType.EXPRESSION, InspectorModelType.TYPE_EXPRESSION],
    [ElementType.STRING_TUNINGS, InspectorModelType.TYPE_STRING_TUNINGS],
    [ElementType.SYMBOL, InspectorModelType.TYPE_SYMBOL],
    [ElementType.SYSTEM_DIVIDER, InspectorModelType.TYPE_SYMBOL],
    [ElementType.CHORD_BRACKET, InspectorModelType.TYPE_CHORD_BRACKET],
]);
const HAIRPIN_ELEMENT_MODEL_TYPES = new Map([
    [0 /* CRESC_HAIRPIN */, InspectorModelType.TYPE_HAIRPIN],
    [1 /* DIM_HAIRPIN */, InspectorModelType.TYPE_HAIRPIN],
    [2 /* CRESC_LINE */, InspectorModelType.TYPE_CRESCENDO],
    [3 /* DIM_LINE */, InspectorModelType.TYPE_DIMINUENDO],
]);
const LAYOUT_BREAK_ELEMENT_MODEL_TYPES = new Map([
    [2 /* LayoutBreakType::SECTION */, InspectorModelType.TYPE_SECTIONBREAK],
]);
const TEMPO_TEXT_ELEMENT_MODEL_TYPES = new Map([
    [0 /* NORMAL */, InspectorModelType.TYPE_TEMPO],
    [1 /* A_TEMPO */, InspectorModelType.TYPE_A_TEMPO],
    [2 /* TEMPO_PRIMO */, InspectorModelType.TYPE_TEMPO_PRIMO],
]);
/** muse::DataFormatter::roundDouble (2 decimals) */
export function roundDouble(v, decimals = 2) {
    const f = 10 ** decimals;
    return Math.round(v * f) / f;
}
/** AbstractInspectorModel's formatDoubleFunc */
export const formatDoubleFunc = (v) => roundDouble(Number(v));
function isPureDynamics(selectedElementList) {
    if (!selectedElementList.length) {
        return false;
    }
    for (const item of selectedElementList) {
        if (!item.isTextBase()) {
            continue;
        }
        if (!item.isDynamic()) {
            return false;
        }
        if (item.hasCustomText()) {
            return false;
        }
    }
    return true;
}
function hasValidTextLineBaseSegment(selectedElementList) {
    for (const item of selectedElementList) {
        if (!item.isTextLineBaseSegment()) {
            continue;
        }
        const tlb = item.textLineBase();
        if (tlb && (tlb.beginText() || tlb.continueText() || tlb.endText())) {
            return true;
        }
    }
    return false;
}
export class AbstractInspectorModel {
    m_repository;
    m_elementList = [];
    m_title = '';
    m_icon = '';
    m_sectionType = InspectorSectionType.SECTION_UNDEFINED;
    m_modelType = InspectorModelType.TYPE_UNDEFINED;
    m_elementType = ElementType.INVALID;
    m_measurementUnits = MeasurementUnits.UNITS_UNKNOWN;
    m_isSystemObjectBelowBottomStaff = false;
    constructor(m_repository, elementType = ElementType.INVALID) {
        this.m_repository = m_repository;
        this.m_elementType = elementType;
    }
    /** further state of the model for the UI (other Q_PROPERTYs, e.g. availability flags, option lists) */
    flags() { return {}; }
    title() { return this.m_title; }
    icon() { return this.m_icon; }
    sectionType() { return this.m_sectionType; }
    modelType() { return this.m_modelType; }
    measurementUnits() { return this.m_measurementUnits; }
    isSystemObjectBelowBottomStaff() { return this.m_isSystemObjectBelowBottomStaff; }
    setTitle(title) { this.m_title = title; }
    /** an IconCode name (muse::ui::IconCode::Code) */
    setIcon(icon) { this.m_icon = icon; }
    setSectionType(t) { this.m_sectionType = t; }
    setModelType(t) { this.m_modelType = t; }
    setElementType(t) { this.m_elementType = t; }
    isEmpty() {
        return this.m_elementList.length === 0;
    }
    elementList() {
        return this.m_elementList;
    }
    /** AbstractInspectorModel::updateProperties (on elementsUpdated) */
    updateProperties() {
        this.requestElements();
        if (!this.isEmpty()) {
            this.loadProperties();
        }
    }
    requestElements() {
        if (this.m_elementType !== ElementType.INVALID) {
            this.m_elementList = this.m_repository.findElementsByType(this.m_elementType);
        }
    }
    /** "Reset all" (requestResetToDefaults): the resets of all property items */
    requestResetToDefaults() {
        return Object.values(this.properties()).flatMap(p => p.resetToDefault());
    }
    // ---- static helpers ----
    static makeKey(item) {
        if (item.type() === ElementType.TEMPO_TEXT) {
            return { type: ElementType.TEMPO_TEXT, subtype: item.tempoTextType() };
        }
        return { type: item.type(), subtype: item.subtype() };
    }
    static modelTypeByElementKey(key) {
        if (key.type === ElementType.HAIRPIN || key.type === ElementType.HAIRPIN_SEGMENT) {
            return HAIRPIN_ELEMENT_MODEL_TYPES.get(key.subtype) ?? InspectorModelType.TYPE_UNDEFINED;
        }
        if (key.type === ElementType.LAYOUT_BREAK) {
            return LAYOUT_BREAK_ELEMENT_MODEL_TYPES.get(key.subtype) ?? InspectorModelType.TYPE_UNDEFINED;
        }
        if (key.type === ElementType.TEMPO_TEXT) {
            return TEMPO_TEXT_ELEMENT_MODEL_TYPES.get(key.subtype) ?? InspectorModelType.TYPE_UNDEFINED;
        }
        return NOTATION_ELEMENT_MODEL_TYPES.get(key.type) ?? InspectorModelType.TYPE_UNDEFINED;
    }
    static modelTypesByElementKeys(keys) {
        return new Set(keys.map(k => AbstractInspectorModel.modelTypeByElementKey(k)));
    }
    static sectionTypesByElementKeys(keys, isRange, selectedElementList) {
        const types = new Set();
        for (const key of keys) {
            if (NOTATION_ELEMENT_MODEL_TYPES.has(key.type)
                && AbstractInspectorModel.modelTypeByElementKey(key) !== InspectorModelType.TYPE_UNDEFINED) {
                types.add(InspectorSectionType.SECTION_NOTATION);
            }
            // Don't show the "Text" inspector panel for "pure" dynamics (i.e. without custom text)
            // TODO(port): barlineWithPlayText (no PlayCountText yet)
            if (TEXT_ELEMENT_TYPES.includes(key.type) && !isPureDynamics(selectedElementList)) {
                types.add(InspectorSectionType.SECTION_TEXT);
            }
            if (hasValidTextLineBaseSegment(selectedElementList)) {
                types.add(InspectorSectionType.SECTION_TEXT);
            }
            if (key.type !== ElementType.INSTRUMENT_NAME) {
                types.add(InspectorSectionType.SECTION_GENERAL);
            }
        }
        if (isRange) {
            types.add(InspectorSectionType.SECTION_MEASURES);
            // TODO(port): SECTION_EMPTY_STAVES (EmptyStavesVisibilitySettingsModel)
        }
        if (AbstractInspectorModel.showPartsSection(selectedElementList)) {
            types.add(InspectorSectionType.SECTION_PARTS);
        }
        return types;
    }
    static showPartsSection(selectedElementList) {
        const noAvailableChangePartsSettingsTypes = [ElementType.LAYOUT_BREAK, ElementType.ACCIDENTAL, ElementType.SOUND_FLAG];
        for (const element of selectedElementList) {
            if ((!element.score().isMaster() && !noAvailableChangePartsSettingsTypes.includes(element.type()))
                || element.canBeExcludedFromOtherParts()) {
                return true;
            }
        }
        return false;
    }
    // ---- properties ----
    /** C++ buildPropertyItem: the default callbacks change/reset the property of all elements of the model */
    buildPropertyItem(pid, onModified, onReset) {
        const item = new PropertyItem(pid);
        item.onModified = onModified ? (v) => onModified(pid, v) : (v) => this.onPropertyValueChanged(pid, v);
        item.onReset = onReset ? () => onReset(pid) : () => this.onPropertyValueReset(pid);
        return item;
    }
    /** buildPointFPropertyItem: a point item ({x, y} values) */
    buildPointFPropertyItem(pid, onModified, onReset) {
        return this.buildPropertyItem(pid, onModified, onReset);
    }
    onPropertyValueChanged(pid, newValue) {
        return this.setPropertyValue(this.m_elementList, pid, newValue);
    }
    setPropertyValue(items, pid, newValue) {
        const changes = [];
        for (const item of items) {
            let ps = item.propertyFlags(pid);
            if (ps === PropertyFlags.STYLED) {
                ps = PropertyFlags.UNSTYLED;
            }
            changes.push({ item, pid, value: this.valueToElementUnits(pid, newValue, item), flags: ps });
        }
        return changes;
    }
    onPropertyValueReset(pid) {
        return this.resetPropertyValue(this.m_elementList, pid);
    }
    resetPropertyValue(items, pid) {
        return items.map(item => ({ item, pid, reset: true }));
    }
    styleIdByPropertyId(pid) {
        for (const element of this.m_elementList) {
            const result = element.getPropertyStyle(pid);
            if (result !== Sid.NOSTYLE) {
                return result;
            }
        }
        return Sid.NOSTYLE;
    }
    /** AbstractInspectorModel::valueToElementUnits */
    valueToElementUnits(pid, value, element) {
        if (pid === Pid.VERSE) {
            return Number(value) - 1;
        }
        switch (propertyType(pid)) {
            case P_TYPE.POINT: {
                const p = value;
                const f = (pid === Pid.OFFSET ? element.offsetIsSpatiumDependent() : element.sizeIsSpatiumDependent()) ? element.spatium() : DPMM;
                return new PointF(p.x * f, p.y * f);
            }
            case P_TYPE.MILLIMETRE:
                return Number(value) * element.spatium();
            case P_TYPE.SPATIUM:
                return new Spatium(Number(value));
            case P_TYPE.TEMPO:
                return Number(value) / 60;
            case P_TYPE.INT_VEC:
                return String(value).split(',').map(s => parseInt(s.trim(), 10)).filter(i => !Number.isNaN(i));
            case P_TYPE.COLOR:
                return Color.fromString(String(value));
            case P_TYPE.ALIGN: {
                const a = value;
                return new Align(a[0], a[1]);
            }
            case P_TYPE.SCALE:
            case P_TYPE.SIZE: {
                const a = value;
                return new SizeF(a[0], a[1]);
            }
            default:
                return value;
        }
    }
    /** AbstractInspectorModel::valueFromElementUnits; undefined: the element does not support the property */
    valueFromElementUnits(pid, value, element) {
        if (value === undefined || value === null) {
            return undefined;
        }
        if (pid === Pid.VERSE) {
            return Number(value) + 1;
        }
        switch (propertyType(pid)) {
            case P_TYPE.POINT: {
                const p = value;
                const f = (pid === Pid.OFFSET ? element.offsetIsSpatiumDependent() : element.sizeIsSpatiumDependent()) ? element.spatium() : DPMM;
                return { x: p.x() / f, y: p.y() / f };
            }
            case P_TYPE.MILLIMETRE:
                return Number(value) / element.spatium();
            case P_TYPE.SPATIUM:
                return value instanceof Spatium ? value.val() : Number(value);
            case P_TYPE.TEMPO:
                return Number(value) * 60;
            case P_TYPE.INT_VEC:
                return value.join(',');
            default:
                break;
        }
        if (value instanceof Color) {
            return value.a >= 255 ? value.toString() : `#${value.a.toString(16).padStart(2, '0')}${value.toString().slice(1)}`;
        }
        if (value instanceof SizeF) {
            return [value.width(), value.height()];
        }
        if (value instanceof Align) {
            return [value.horizontal, value.vertical];
        }
        if (value instanceof Spatium) {
            return value.val();
        }
        if (value instanceof Fraction) {
            return value.toString();
        }
        if (value instanceof PointF) {
            return { x: value.x(), y: value.y() };
        }
        if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string') {
            return value;
        }
        if (Array.isArray(value)) {
            return value;
        }
        return String(value);
    }
    loadPropertyItem(propertyItem, elementsOrConvert, convert) {
        const elements = Array.isArray(elementsOrConvert) ? elementsOrConvert : this.m_elementList;
        const convertFunc = typeof elementsOrConvert === 'function' ? elementsOrConvert : convert;
        if (!elements.length) {
            propertyItem.setIsEnabled(false);
            return;
        }
        const pid = propertyItem.propertyId();
        propertyItem.setStyleId(this.styleIdByPropertyId(pid));
        let propertyValue;
        let valid = false;
        let isUndefined = false;
        let isModified = false;
        for (const element of elements) {
            let current = this.valueFromElementUnits(pid, element.getProperty(pid), element);
            let def = this.valueFromElementUnits(pid, element.propertyDefault(pid), element);
            if (current === undefined) {
                continue; // the property is not supported by the element
            }
            if (convertFunc) {
                current = convertFunc(current);
                def = def !== undefined ? convertFunc(def) : undefined;
            }
            if (!valid) {
                propertyValue = current;
                valid = true;
            }
            if (!isUndefined && !inspectorValueEquals(propertyValue, current)) {
                isUndefined = true;
            }
            if (!isModified && (element.propertyFlags(pid) === PropertyFlags.UNSTYLED || !inspectorValueEquals(current, def))) {
                isModified = true;
            }
            if (isUndefined && isModified) {
                break;
            }
        }
        // Some elements may support the property, some don't
        propertyItem.setIsEnabled(valid);
        propertyItem.updateCurrentValue(isUndefined ? undefined : propertyValue);
        propertyItem.setIsModified(isModified);
    }
    updateIsSystemObjectBelowBottomStaff() {
        this.m_isSystemObjectBelowBottomStaff = this.m_elementList.some(e => e.isSystemObjectBelowBottomStaff());
    }
    updatemeasurementUnits() {
        let result = MeasurementUnits.UNITS_UNKNOWN;
        for (const item of this.m_elementList) {
            const itemUnits = item.offsetIsSpatiumDependent() ? MeasurementUnits.UNITS_SPATIUM : MeasurementUnits.UNITS_MM;
            if (result !== MeasurementUnits.UNITS_UNKNOWN && itemUnits !== result) {
                result = MeasurementUnits.UNITS_UNKNOWN;
                break;
            }
            result = itemUnits;
        }
        this.m_measurementUnits = result;
    }
    isMasterNotation() {
        return this.m_elementList[0]?.score().isMaster() ?? true;
    }
    static tr(key, disambiguation = '') {
        return qtrc('inspector', key, disambiguation);
    }
}
