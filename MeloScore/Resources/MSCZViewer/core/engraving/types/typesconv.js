/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/types/typesconv.h/.cpp
 *
 * C++ uses overloads of TConv::fromXml/toXml; here every type has its own function
 * (e.g. TConv.fromXmlAlignH). The tables are generated into typesconvdata.ts.
 */
import { SymId } from './symid.js';
import { SymNames } from './symnames.js';
import { Align, BracketType, ChangeMethod, ElementType, GlissandoStyle, LineType, MarkerType, OrnamentInterval, TextStyleType, TrillType, ArticulationTextType, ParenthesesMode, LHTappingSymbol, RHTappingSymbol, TappingHand, } from './types.js';
import * as D from './typesconvdata.js';
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
function findXmlTagByType(cont, v) {
    const it = cont.find(i => i.type === v);
    return it ? it.xml : '';
}
/** C++ findUserNameByType (the Item's userName) */
function findTUserNameByType(cont, v) {
    return TranslatableString.from(cont.find(i => i.type === v)?.tUserName);
}
/** C++ findCapitalizedUserNameByType */
function findCapitalizedUserNameByType(cont, v) {
    return TranslatableString.from(cont.find(i => i.type === v)?.tCapitalizedUserName);
}
/** tables of other structs than Item (e.g. DynamicItem) with only one translatable string */
function findSingleUserNameByType(cont, v) {
    const it = cont.find(i => i.type === v);
    return TranslatableString.from(it?.tCapitalizedUserName ?? it?.tUserName);
}
/** C++ KEY_NAMES */
const KEY_NAMES = [
    'C♭ major / A♭ minor', 'G♭ major / E♭ minor', 'D♭ major / B♭ minor', 'A♭ major / F minor', 'E♭ major / C minor',
    'B♭ major / G minor', 'F major / D minor', 'C major / A minor', 'G major / E minor', 'D major / B minor',
    'A major / F♯ minor', 'E major / C♯ minor', 'B major / G♯ minor', 'F♯ major / D♯ minor', 'C♯ major / A♯ minor',
    'Open / Atonal', 'Custom',
].map(s => new TranslatableString('engraving', s));
const ARTICULATION_TEXTS = {
    [ArticulationTextType.SLAP]: 'S',
    [ArticulationTextType.POP]: 'P',
    [ArticulationTextType.TD]: 'TD',
    [ArticulationTextType.BD]: 'BD',
    [ArticulationTextType.RT]: 'RT',
    [ArticulationTextType.PL]: 'Pl',
    [ArticulationTextType.SB]: 'SB',
    [ArticulationTextType.VIB]: 'vib.',
};
function findTypeByXmlTag(cont, tag, def) {
    const it = cont.find(i => i.xml === tag);
    return it ? it.type : def;
}
/** C++ TAPPING_HAND, LH_TAPPING_SYMBOL, RH_TAPPING_SYMBOL, PARENTHESES_MODE (not in the generated tables) */
const TAPPING_HAND = [
    { type: TappingHand.INVALID, xml: 'invalid', userName: '' },
    { type: TappingHand.LEFT, xml: 'left', userName: '' },
    { type: TappingHand.RIGHT, xml: 'right', userName: '' },
];
const LH_TAPPING_SYMBOL = [
    { type: LHTappingSymbol.DOT, xml: 'dot', userName: '' },
    { type: LHTappingSymbol.CIRCLED_T, xml: 'circledT', userName: '' },
];
const RH_TAPPING_SYMBOL = [
    { type: RHTappingSymbol.T, xml: 'T', userName: '' },
    { type: RHTappingSymbol.PLUS, xml: 'plus', userName: '' },
];
const PARENTHESES_MODE = [
    { type: ParenthesesMode.NONE, xml: 'none', userName: '' },
    { type: ParenthesesMode.BOTH, xml: 'both', userName: '' },
    { type: ParenthesesMode.LEFT, xml: 'left', userName: '' },
    { type: ParenthesesMode.RIGHT, xml: 'right', userName: '' },
];
/** muse::String::number(double, prec): fixed notation, trailing zeros (and a trailing '.') removed, no "-0" */
export function stringNumber(n, prec) {
    let s = n.toFixed(prec);
    if (s.includes('.')) {
        s = s.replace(/0+$/, '').replace(/\.$/, '');
    }
    if (s === '-0') {
        s = '0';
    }
    return s;
}
/** compatibility: old files may store enums as integers */
function compatInt(tag, def) {
    if (/^-?\d+$/.test(tag.trim())) {
        return parseInt(tag, 10);
    }
    return def;
}
const OLD_TST_TAGS = {
    'Default': TextStyleType.DEFAULT,
    'Title': TextStyleType.TITLE,
    'Subtitle': TextStyleType.SUBTITLE,
    'Composer': TextStyleType.COMPOSER,
    'Lyricist': TextStyleType.LYRICIST,
    'Translator': TextStyleType.TRANSLATOR,
    'Frame': TextStyleType.FRAME,
    'Instrument Name (Part)': TextStyleType.INSTRUMENT_EXCERPT,
    'Instrument Name (Long)': TextStyleType.INSTRUMENT_LONG,
    'Instrument Name (Short)': TextStyleType.INSTRUMENT_SHORT,
    'Instrument Change': TextStyleType.INSTRUMENT_CHANGE,
    'Header': TextStyleType.HEADER,
    'Footer': TextStyleType.FOOTER,
    'Copyright': TextStyleType.COPYRIGHT,
    'Page Number': TextStyleType.PAGE_NUMBER,
    'Measure Number': TextStyleType.MEASURE_NUMBER,
    'Multimeasure Rest Range': TextStyleType.MMREST_RANGE,
    'Tempo': TextStyleType.TEMPO,
    'Metronome': TextStyleType.METRONOME,
    'Repeat Text Left': TextStyleType.REPEAT_LEFT,
    'Repeat Text Right': TextStyleType.REPEAT_RIGHT,
    'Rehearsal Mark': TextStyleType.REHEARSAL_MARK,
    'System': TextStyleType.SYSTEM,
    'Staff': TextStyleType.STAFF,
    'Expression': TextStyleType.EXPRESSION,
    'Dynamics': TextStyleType.DYNAMICS,
    'Hairpin': TextStyleType.HAIRPIN,
    'Lyrics Odd Lines': TextStyleType.LYRICS_ODD,
    'Lyrics Even Lines': TextStyleType.LYRICS_EVEN,
    'Chord Symbol': TextStyleType.HARMONY_A,
    'Chord Symbol (Alternate)': TextStyleType.HARMONY_B,
    'Roman Numeral Analysis': TextStyleType.HARMONY_ROMAN,
    'Nashville Number': TextStyleType.HARMONY_NASHVILLE,
    'Tuplet': TextStyleType.TUPLET,
    'Sticking': TextStyleType.STICKING,
    'Fingering': TextStyleType.FINGERING,
    'LH Guitar Fingering': TextStyleType.LH_GUITAR_FINGERING,
    'RH Guitar Fingering': TextStyleType.RH_GUITAR_FINGERING,
    'String Number': TextStyleType.STRING_NUMBER,
    'Text Line': TextStyleType.TEXTLINE,
    'Note-anchored Line': TextStyleType.NOTELINE,
    'Volta': TextStyleType.VOLTA,
    'Ottava': TextStyleType.OTTAVA,
    'Glissando': TextStyleType.GLISSANDO,
    'Pedal': TextStyleType.PEDAL,
    'Bend': TextStyleType.BEND,
    'Let Ring': TextStyleType.LET_RING,
    'Palm Mute': TextStyleType.PALM_MUTE,
    'User-1': TextStyleType.USER1,
    'User-2': TextStyleType.USER2,
    'User-3': TextStyleType.USER3,
    'User-4': TextStyleType.USER4,
    'User-5': TextStyleType.USER5,
    'User-6': TextStyleType.USER6,
    'User-7': TextStyleType.USER7,
    'User-8': TextStyleType.USER8,
    'User-9': TextStyleType.USER9,
    'User-10': TextStyleType.USER10,
    'User-11': TextStyleType.USER11,
    'User-12': TextStyleType.USER12,
    'Technique': TextStyleType.EXPRESSION,
    '12': TextStyleType.DYNAMICS,
    '26': TextStyleType.STAFF,
};
/** C++ easingFactor (typesconv.cpp; float arithmetic) */
function easingFactor(x, method) {
    const f = Math.fround;
    switch (method) {
        case ChangeMethod.NORMAL:
            return x;
        case ChangeMethod.EASE_IN:
            return f(1 - Math.sqrt(1 - x * x));
        case ChangeMethod.EASE_OUT:
            return f(Math.sqrt(1 - (x - 1) * (x - 1)));
        case ChangeMethod.EASE_IN_OUT:
            if (x < 0.5) {
                return f((1 - Math.sqrt(1 - (2 * x) * (2 * x))) / 2);
            }
            else {
                return f((Math.sqrt(1 - (-2 * x + 2) * (-2 * x + 2)) + 1) / 2);
            }
        case ChangeMethod.EXPONENTIAL:
            if (Math.abs(x - 1) < 1e-6) {
                return x;
            }
            else {
                return f(1 - Math.pow(2, -10 * x));
            }
    }
    return 1;
}
/** C++ buildEasedValueCurve: tick position -> value (std::map: the first value of a position is kept) */
function buildEasedValueCurve(ticksDuration, stepsCount, amplitude, method, integral) {
    const result = new Map();
    if (stepsCount <= 0) {
        return result;
    }
    const durationStep = Math.fround(ticksDuration / stepsCount);
    for (let i = 0; i <= stepsCount; ++i) {
        const pos = Math.trunc(Math.fround(i * durationStep));
        if (!result.has(pos)) {
            const v = easingFactor(Math.fround(i / stepsCount), method) * amplitude;
            result.set(pos, integral ? Math.trunc(v) : v);
        }
    }
    return result;
}
export const TConv = {
    /** C++ TConv::easingValueCurve (int and double amplitude overloads); keys are in ascending order */
    easingValueCurve(ticksDuration, stepsCount, amplitude, method, integral = false) {
        return buildEasedValueCurve(ticksDuration, stepsCount, amplitude, method, integral);
    },
    // ElementType
    toXmlElementType: (v) => findXmlTagByType(D.ELEMENT_TYPES, v),
    fromXmlElementType: (tag, def = ElementType.INVALID) => findTypeByXmlTag(D.ELEMENT_TYPES, tag, def),
    userNameElementType: (v) => findTUserNameByType(D.ELEMENT_TYPES, v),
    capitalizedUserNameElementType: (v) => findCapitalizedUserNameByType(D.ELEMENT_TYPES, v),
    // user names (C++ TConv::userName / translatedUserName overloads)
    userNameClefType: (v) => findCapitalizedUserNameByType(D.CLEF_TYPES, v),
    translatedUserNameClefType: (v) => findCapitalizedUserNameByType(D.CLEF_TYPES, v).translated(),
    translatedUserNameStaffGroup: (v) => findCapitalizedUserNameByType(D.STAFFGROUP_TYPES, v).translated(),
    translatedUserNameNoteHeadScheme: (v) => findCapitalizedUserNameByType(D.NOTEHEAD_SCHEMES, v).translated(),
    translatedUserNameDurationType: (v) => findCapitalizedUserNameByType(D.DURATION_TYPES, v).translated(),
    userNameNoteHeadGroup: (v) => findCapitalizedUserNameByType(D.NOTEHEAD_GROUPS, v),
    userNameDynamicType: (v) => findSingleUserNameByType(D.DYNAMIC_TYPES, v),
    translatedUserNameDynamicType: (v) => findSingleUserNameByType(D.DYNAMIC_TYPES, v).translated(),
    userNameTextStyleType: (v) => findCapitalizedUserNameByType(D.TEXTSTYLE_TYPES, v),
    userNameLayoutBreakType: (v) => findCapitalizedUserNameByType(D.LAYOUTBREAK_TYPES, v),
    userNameJumpType: (v) => findCapitalizedUserNameByType(D.JUMP_TYPES, v),
    translatedUserNameJumpType: (v) => findCapitalizedUserNameByType(D.JUMP_TYPES, v).translated(),
    userNameMarkerType: (v) => findCapitalizedUserNameByType(D.MARKER_TYPES, v),
    translatedUserNameMarkerType: (v) => findCapitalizedUserNameByType(D.MARKER_TYPES, v).translated(),
    userNameTrillType: (v) => findCapitalizedUserNameByType(D.TRILL_TYPES, v),
    translatedUserNameTrillType: (v) => findCapitalizedUserNameByType(D.TRILL_TYPES, v).translated(),
    userNameTremoloType: (v) => findCapitalizedUserNameByType(D.TREMOLO_TYPES, v),
    userNameArticulationTextType: (v) => findCapitalizedUserNameByType(D.ARTICULATIONTEXT_TYPES, v),
    userNameKey: (v, isAtonal, isCustom) => isAtonal ? KEY_NAMES[15] : isCustom ? KEY_NAMES[16] : KEY_NAMES[v + 7],
    translatedUserNameKey: (v, isAtonal, isCustom) => (isAtonal ? KEY_NAMES[15] : isCustom ? KEY_NAMES[16] : KEY_NAMES[v + 7]).translated(),
    // EmbellishmentType (bagpipe embellishments: the index into EMBELLISHMENT_TYPES)
    userNameEmbellishmentType: (v) => TranslatableString.from(D.EMBELLISHMENT_TYPES[v].name),
    translatedUserNameEmbellishmentType: (v) => TranslatableString.from(D.EMBELLISHMENT_TYPES[v].name).translated(),
    toXmlEmbellishmentType: (v) => String(v),
    fromXmlEmbellishmentType(tag, def) {
        // C++ AsciiStringView::toInt
        const t = tag.trim();
        return /^[+-]?\d+$/.test(t) ? Number(t) : def;
    },
    embellishmentNotes: (v) => D.EMBELLISHMENT_TYPES[v].notes.split(' '),
    embellishmentsCount: () => D.EMBELLISHMENT_TYPES.length,
    // Align
    fromXmlAlignH: (tag, def) => findTypeByXmlTag(D.ALIGN_H, tag, def),
    fromXmlAlignV: (tag, def) => findTypeByXmlTag(D.ALIGN_V, tag, def),
    toXmlAlignH: (v) => findXmlTagByType(D.ALIGN_H, v),
    toXmlAlignV: (v) => findXmlTagByType(D.ALIGN_V, v),
    toXmlAlign: (v) => `${findXmlTagByType(D.ALIGN_H, v.horizontal)},${findXmlTagByType(D.ALIGN_V, v.vertical)}`,
    fromXmlAlign(str, def = new Align()) {
        const sl = str.split(',');
        if (sl.length !== 2) {
            return def.clone();
        }
        return new Align(findTypeByXmlTag(D.ALIGN_H, sl[0], def.horizontal), findTypeByXmlTag(D.ALIGN_V, sl[1], def.vertical));
    },
    fromXmlOrnamentInterval(str, def) {
        const sl = str.split(',');
        if (sl.length !== 2) {
            return def;
        }
        return new OrnamentInterval(findTypeByXmlTag(D.INTERVAL_STEP, sl[0], def.step), findTypeByXmlTag(D.INTERVAL_TYPE, sl[1], def.type));
    },
    fromXmlTiePlacement: (tag, def) => findTypeByXmlTag(D.TIE_PLACEMENT, tag, def),
    fromXmlTieDotsPlacement: (tag, def) => findTypeByXmlTag(D.TIE_DOTS_PLACEMENT, tag, def),
    fromXmlTimeSigPlacement: (tag, def) => findTypeByXmlTag(D.TIMESIG_PLACEMENT, tag, def),
    fromXmlTimeSigStyle: (tag, def) => findTypeByXmlTag(D.TIMESIG_STYLE, tag, def),
    fromXmlTimeSigVSMargin: (tag, def) => findTypeByXmlTag(D.TIMESIG_MARGIN, tag, def),
    fromXmlNoteSpellingType: (tag, def) => findTypeByXmlTag(D.NOTE_SPELLING_TYPE, tag, def),
    fromXmlChordStylePreset: (tag, def) => findTypeByXmlTag(D.CHORD_STYLE_PRESET, tag, def),
    fromXmlRepeatPlayCountPreset: (tag, def) => findTypeByXmlTag(D.REPEAT_COUNT_PRESET, tag, def),
    fromXmlAutoCustomHide: (tag, def) => findTypeByXmlTag(D.AUTO_CUSTOM_HIDE, tag, def),
    fromXmlVoiceAssignment: (tag, def) => findTypeByXmlTag(D.VOICE_ASSIGNMENT, tag, def),
    fromXmlAutoOnOff: (tag, def) => findTypeByXmlTag(D.AUTO_ON_OFF, tag, def),
    fromXmlPartialSpannerDirection: (tag, def) => findTypeByXmlTag(D.PARTIAL_SPANNER_DIRECTION, tag, def),
    toXmlSymId: (v) => SymNames.nameForSymId(v),
    fromXmlSymId: (tag, def = SymId.noSym) => SymNames.symIdByName(tag, def),
    fromXmlOrientation: (tag, def) => findTypeByXmlTag(D.ORIENTATION, tag, def),
    fromXmlNoteHeadType: (tag, def) => findTypeByXmlTag(D.NOTEHEAD_TYPES, tag, def),
    fromXmlNoteHeadScheme: (tag, def) => findTypeByXmlTag(D.NOTEHEAD_SCHEMES, tag, def),
    fromXmlNoteHeadGroup: (tag, def) => {
        const it = D.NOTEHEAD_GROUPS.find(i => i.xml === tag);
        return it ? it.type : compatInt(tag, def);
    },
    toXmlClefType: (v) => findXmlTagByType(D.CLEF_TYPES, v),
    fromXmlClefType: (tag, def) => {
        const it = D.CLEF_TYPES.find(i => i.xml === tag);
        return it ? it.type : compatInt(tag, def);
    },
    toXmlDynamicType: (v) => findXmlTagByType(D.DYNAMIC_TYPES, v),
    fromXmlChangeMethod: (tag, def) => findTypeByXmlTag(D.CHANGE_METHODS, tag, def),
    fromXmlTempoChangeType: (tag, def) => findTypeByXmlTag(D.TEMPO_CHANGE_TYPES, tag, def),
    fromXmlDynamicSpeed: (tag, def) => findTypeByXmlTag(D.DYNAMIC_SPEEDS, tag, def),
    fromXmlDynamicType: (tag, def) => findTypeByXmlTag(D.DYNAMIC_TYPES, tag, def),
    fromXmlHookType: (tag, def) => {
        const it = D.HOOK_TYPES.find(i => i.xml === tag);
        return it ? it.type : compatInt(tag, def);
    },
    fromXmlLineType: (tag, def) => {
        // Pre-4.0 files: Qt pen style
        if (/^\s*-?\d+\s*$/.test(tag)) {
            switch (parseInt(tag, 10)) {
                case 0: // NoPen
                    return def;
                case 1: // SolidLine
                    return LineType.SOLID;
                case 2: // DashLine
                case 4: // DashDotLine
                case 6: // CustomDashLine (muse::draw::PenStyle)
                    return LineType.DASHED;
                case 3: // DotLine
                case 5: // DashDotDotLine
                    return LineType.DOTTED;
                default:
                    break;
            }
        }
        return findTypeByXmlTag(D.LINE_TYPES, tag, def);
    },
    fromXmlKeyMode: (tag, def) => findTypeByXmlTag(D.KEY_MODES, tag, def),
    toXmlTextStyleType: (v) => findXmlTagByType(D.TEXTSTYLE_TYPES, v),
    fromXmlTextStyleType: (tag, def = TextStyleType.DEFAULT) => {
        const it = D.TEXTSTYLE_TYPES.find(i => i.xml === tag);
        if (it) {
            return it.type;
        }
        return OLD_TST_TAGS[tag] ?? def;
    },
    toXmlDurationType: (v) => findXmlTagByType(D.DURATION_TYPES, v),
    fromXmlDurationType: (tag, def) => findTypeByXmlTag(D.DURATION_TYPES, tag, def),
    fromXmlOrnamentStyle: (tag, def) => findTypeByXmlTag(D.ORNAMENTSTYLE_TYPES, tag, def),
    fromXmlPlacementV: (tag, def) => {
        const it = D.PLACEMENTV_TYPES.find(i => i.xml === tag);
        return it ? it.type : compatInt(tag, def);
    },
    fromXmlPlacementH: (tag, def) => {
        const it = D.PLACEMENTH_TYPES.find(i => i.xml === tag);
        return it ? it.type : compatInt(tag, def);
    },
    fromXmlTextPlace: (tag, def) => {
        const it = D.TEXTPLACE_TYPES.find(i => i.xml === tag) ?? D.OLD_TEXTPLACE_TYPES.find(i => i.xml === tag);
        return it ? it.type : def;
    },
    fromXmlDirectionV: (tag, def) => findTypeByXmlTag(D.DIRECTIONV_TYPES, tag, def),
    fromXmlDirectionH: (tag, def) => {
        const it = D.DIRECTIONH_TYPES.find(i => i.xml === tag);
        return it ? it.type : compatInt(tag, def);
    },
    fromXmlLayoutBreakType: (tag, def) => findTypeByXmlTag(D.LAYOUTBREAK_TYPES, tag, def),
    fromXmlVeloType: (tag, def) => findTypeByXmlTag(D.VELO_TYPES, tag, def),
    fromXmlBeamMode: (tag, def) => {
        const it = D.BEAMMODE_TYPES.find(i => i.xml === tag);
        return it ? it.type : compatInt(tag, def);
    },
    fromXmlGlissandoStyle: (tag, def) => {
        const it = D.GLISSANDOSTYLE_TYPES.find(i => i.xml === tag);
        return it ? it.type : (tag === 'Chromatic' ? GlissandoStyle.CHROMATIC : def);
    },
    toXmlBarLineType: (v) => findXmlTagByType(D.BARLINE_TYPES, v),
    fromXmlBarLineType: (tag, def) => {
        const it = D.BARLINE_TYPES.find(i => i.xml === tag);
        return it ? it.type : compatInt(tag, def);
    },
    fromXmlTremoloType: (tag, def) => findTypeByXmlTag(D.TREMOLO_TYPES, tag, def),
    fromXmlBracketType: (tag, def) => {
        const it = D.BRACKET_TYPES.find(i => i.xml === tag);
        return it ? it.type : (tag === 'Akkolade' ? BracketType.BRACE : def);
    },
    fromXmlArpeggioType: (tag, def) => findTypeByXmlTag(D.ARPEGGIO_TYPES, tag, def),
    fromXmlGlissandoType: (tag, def) => findTypeByXmlTag(D.GLISSANDO_TYPES, tag, def),
    fromXmlJumpType: (tag, def) => findTypeByXmlTag(D.JUMP_TYPES, tag, def),
    fromXmlMarkerType: (tag, def) => {
        const it = D.MARKER_TYPES.find(i => i.xml === tag);
        return it ? it.type : (tag === 'Repeat' ? MarkerType.TOCODA : def);
    },
    fromXmlStaffGroup: (tag, def) => findTypeByXmlTag(D.STAFFGROUP_TYPES, tag, def),
    fromXmlTrillType: (tag, def) => {
        const it = D.TRILL_TYPES.find(i => i.xml === tag);
        if (it) {
            return it.type;
        }
        if (tag === '0') {
            return TrillType.TRILL_LINE;
        }
        else if (tag === 'pure') {
            return TrillType.PRALLPRALL_LINE;
        }
        return def;
    },
    fromXmlVibratoType: (tag, def) => findTypeByXmlTag(D.VIBRATO_TYPES, tag, def),
    /** TConv::text(ArticulationTextType) */
    articulationText: (v) => ARTICULATION_TEXTS[v] ?? '',
    fromXmlArticulationTextType: (tag, def) => findTypeByXmlTag(D.ARTICULATIONTEXT_TYPES, tag, def),
    fromXmlLyricsSyllabic: (tag, def) => findTypeByXmlTag(D.LYRICSSYLLABIC_TYPES, tag, def),
    fromXmlLyricsDashSystemStart: (tag, def) => findTypeByXmlTag(D.LYRICS_DASH_SYSTEM_START_TYPES, tag, def),
    fromXmlMeasureNumberPlacement: (tag, def) => findTypeByXmlTag(D.MEASURE_NUMBER_MODES, tag, def),
    // ---- toXml (used by the writer) ----
    toXmlIntVec: (v) => v.map(i => String(i)).join(','),
    toXmlOrnamentInterval: (v) => `${findXmlTagByType(D.INTERVAL_STEP, v.step)},${findXmlTagByType(D.INTERVAL_TYPE, v.type)}`,
    toXmlTiePlacement: (v) => findXmlTagByType(D.TIE_PLACEMENT, v),
    toXmlTieDotsPlacement: (v) => findXmlTagByType(D.TIE_DOTS_PLACEMENT, v),
    toXmlTimeSigPlacement: (v) => findXmlTagByType(D.TIMESIG_PLACEMENT, v),
    toXmlTimeSigStyle: (v) => findXmlTagByType(D.TIMESIG_STYLE, v),
    toXmlTimeSigVSMargin: (v) => findXmlTagByType(D.TIMESIG_MARGIN, v),
    toXmlNoteSpellingType: (v) => findXmlTagByType(D.NOTE_SPELLING_TYPE, v),
    toXmlChordStylePreset: (v) => findXmlTagByType(D.CHORD_STYLE_PRESET, v),
    toXmlTappingHand: (v) => findXmlTagByType(TAPPING_HAND, v),
    fromXmlTappingHand: (tag, def) => findTypeByXmlTag(TAPPING_HAND, tag, def),
    toXmlLHTappingSymbol: (v) => findXmlTagByType(LH_TAPPING_SYMBOL, v),
    toXmlRHTappingSymbol: (v) => findXmlTagByType(RH_TAPPING_SYMBOL, v),
    toXmlParenthesesMode: (v) => findXmlTagByType(PARENTHESES_MODE, v),
    fromXmlParenthesesMode: (tag, def) => findTypeByXmlTag(PARENTHESES_MODE, tag, def),
    toXmlRepeatPlayCountPreset: (v) => findXmlTagByType(D.REPEAT_COUNT_PRESET, v),
    toXmlAutoCustomHide: (v) => findXmlTagByType(D.AUTO_CUSTOM_HIDE, v),
    toXmlVoiceAssignment: (v) => findXmlTagByType(D.VOICE_ASSIGNMENT, v),
    toXmlAutoOnOff: (v) => findXmlTagByType(D.AUTO_ON_OFF, v),
    toXmlCapoTransposeMode: (v) => findXmlTagByType(D.CAPO_TRANSPOSE_MODE, v),
    toXmlPartialSpannerDirection: (v) => findXmlTagByType(D.PARTIAL_SPANNER_DIRECTION, v),
    toXmlOrientation: (v) => findXmlTagByType(D.ORIENTATION, v),
    toXmlNoteHeadType: (v) => findXmlTagByType(D.NOTEHEAD_TYPES, v),
    toXmlNoteHeadScheme: (v) => findXmlTagByType(D.NOTEHEAD_SCHEMES, v),
    toXmlNoteHeadGroup: (v) => findXmlTagByType(D.NOTEHEAD_GROUPS, v),
    toXmlDynamicSpeed: (v) => findXmlTagByType(D.DYNAMIC_SPEEDS, v),
    toXmlHookType: (v) => String(v),
    toXmlLineType: (v) => findXmlTagByType(D.LINE_TYPES, v),
    toXmlKeyMode: (v) => findXmlTagByType(D.KEY_MODES, v),
    toXmlChangeMethod: (v) => findXmlTagByType(D.CHANGE_METHODS, v),
    toXmlAccidentalRole: (v) => String(v),
    /** TConv::toXml(BeatsPerSecond, precision): String::number(v, precision) */
    toXmlBeatsPerSecond: (v, precision) => stringNumber(v, precision),
    toXmlPlayingTechniqueType: (v) => findXmlTagByType(D.PLAY_TECH_TYPES, v),
    userNamePlayingTechniqueType: (v) => findCapitalizedUserNameByType(D.PLAY_TECH_TYPES, v),
    fromXmlPlayingTechniqueType: (tag, def) => findTypeByXmlTag(D.PLAY_TECH_TYPES, tag, def),
    toXmlGradualTempoChangeType: (v) => findXmlTagByType(D.TEMPO_CHANGE_TYPES, v),
    toXmlOrnamentStyle: (v) => findXmlTagByType(D.ORNAMENTSTYLE_TYPES, v),
    toXmlPlacementV: (v) => findXmlTagByType(D.PLACEMENTV_TYPES, v),
    toXmlPlacementH: (v) => findXmlTagByType(D.PLACEMENTH_TYPES, v),
    toXmlTextPlace: (v) => findXmlTagByType(D.TEXTPLACE_TYPES, v),
    toXmlDirectionV: (v) => findXmlTagByType(D.DIRECTIONV_TYPES, v),
    toXmlDirectionH: (v) => findXmlTagByType(D.DIRECTIONH_TYPES, v),
    toXmlLayoutBreakType: (v) => findXmlTagByType(D.LAYOUTBREAK_TYPES, v),
    toXmlVeloType: (v) => findXmlTagByType(D.VELO_TYPES, v),
    toXmlBeamMode: (v) => findXmlTagByType(D.BEAMMODE_TYPES, v),
    toXmlGlissandoStyle: (v) => findXmlTagByType(D.GLISSANDOSTYLE_TYPES, v),
    toXmlTremoloType: (v) => findXmlTagByType(D.TREMOLO_TYPES, v),
    toXmlBracketType: (v) => findXmlTagByType(D.BRACKET_TYPES, v),
    toXmlArpeggioType: (v) => findXmlTagByType(D.ARPEGGIO_TYPES, v),
    toXmlGlissandoType: (v) => findXmlTagByType(D.GLISSANDO_TYPES, v),
    toXmlJumpType: (v) => findXmlTagByType(D.JUMP_TYPES, v),
    toXmlMarkerType: (v) => findXmlTagByType(D.MARKER_TYPES, v),
    toXmlStaffGroup: (v) => findXmlTagByType(D.STAFFGROUP_TYPES, v),
    toXmlTrillType: (v) => findXmlTagByType(D.TRILL_TYPES, v),
    toXmlVibratoType: (v) => findXmlTagByType(D.VIBRATO_TYPES, v),
    toXmlArticulationTextType: (v) => findXmlTagByType(D.ARTICULATIONTEXT_TYPES, v),
    toXmlLyricsSyllabic: (v) => findXmlTagByType(D.LYRICSSYLLABIC_TYPES, v),
    toXmlLyricsDashSystemStart: (v) => findXmlTagByType(D.LYRICS_DASH_SYSTEM_START_TYPES, v),
    toXmlMeasureNumberPlacement: (v) => findXmlTagByType(D.MEASURE_NUMBER_MODES, v),
};
