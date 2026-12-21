/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/types/propertyvalue.h
 *
 * In TypeScript a PropertyValue is just the value itself; the P_TYPE is kept
 * separately (style definitions, property tables) where it is needed.
 */
import { Spatium } from './dimension.js';
import { RealIsEqual } from '../../framework/global/realfn.js';
import { Fraction } from './fraction.js';
export var P_TYPE;
(function (P_TYPE) {
    P_TYPE[P_TYPE["UNDEFINED"] = 0] = "UNDEFINED";
    P_TYPE[P_TYPE["BOOL"] = 1] = "BOOL";
    P_TYPE[P_TYPE["INT"] = 2] = "INT";
    P_TYPE[P_TYPE["INT_VEC"] = 3] = "INT_VEC";
    P_TYPE[P_TYPE["SIZE_T"] = 4] = "SIZE_T";
    P_TYPE[P_TYPE["REAL"] = 5] = "REAL";
    P_TYPE[P_TYPE["STRING"] = 6] = "STRING";
    P_TYPE[P_TYPE["POINT"] = 7] = "POINT";
    P_TYPE[P_TYPE["SIZE"] = 8] = "SIZE";
    P_TYPE[P_TYPE["DRAW_PATH"] = 9] = "DRAW_PATH";
    P_TYPE[P_TYPE["SCALE"] = 10] = "SCALE";
    P_TYPE[P_TYPE["SPATIUM"] = 11] = "SPATIUM";
    P_TYPE[P_TYPE["MILLIMETRE"] = 12] = "MILLIMETRE";
    P_TYPE[P_TYPE["PAIR_REAL"] = 13] = "PAIR_REAL";
    P_TYPE[P_TYPE["SYMID"] = 14] = "SYMID";
    P_TYPE[P_TYPE["COLOR"] = 15] = "COLOR";
    P_TYPE[P_TYPE["ORNAMENT_STYLE"] = 16] = "ORNAMENT_STYLE";
    P_TYPE[P_TYPE["ORNAMENT_INTERVAL"] = 17] = "ORNAMENT_INTERVAL";
    P_TYPE[P_TYPE["ORNAMENT_SHOW_ACCIDENTAL"] = 18] = "ORNAMENT_SHOW_ACCIDENTAL";
    P_TYPE[P_TYPE["GLISS_STYLE"] = 19] = "GLISS_STYLE";
    P_TYPE[P_TYPE["GLISS_TYPE"] = 20] = "GLISS_TYPE";
    P_TYPE[P_TYPE["ALIGN"] = 21] = "ALIGN";
    P_TYPE[P_TYPE["ALIGN_H"] = 22] = "ALIGN_H";
    P_TYPE[P_TYPE["PLACEMENT_V"] = 23] = "PLACEMENT_V";
    P_TYPE[P_TYPE["PLACEMENT_H"] = 24] = "PLACEMENT_H";
    P_TYPE[P_TYPE["TEXT_PLACE"] = 25] = "TEXT_PLACE";
    P_TYPE[P_TYPE["DIRECTION_V"] = 26] = "DIRECTION_V";
    P_TYPE[P_TYPE["DIRECTION_H"] = 27] = "DIRECTION_H";
    P_TYPE[P_TYPE["ORIENTATION"] = 28] = "ORIENTATION";
    P_TYPE[P_TYPE["BEAM_MODE"] = 29] = "BEAM_MODE";
    P_TYPE[P_TYPE["ACCIDENTAL_ROLE"] = 30] = "ACCIDENTAL_ROLE";
    P_TYPE[P_TYPE["TIE_PLACEMENT"] = 31] = "TIE_PLACEMENT";
    P_TYPE[P_TYPE["TIE_DOTS_PLACEMENT"] = 32] = "TIE_DOTS_PLACEMENT";
    P_TYPE[P_TYPE["TIMESIG_PLACEMENT"] = 33] = "TIMESIG_PLACEMENT";
    P_TYPE[P_TYPE["TIMESIG_STYLE"] = 34] = "TIMESIG_STYLE";
    P_TYPE[P_TYPE["TIMESIG_MARGIN"] = 35] = "TIMESIG_MARGIN";
    P_TYPE[P_TYPE["NOTE_SPELLING_TYPE"] = 36] = "NOTE_SPELLING_TYPE";
    P_TYPE[P_TYPE["CHORD_PRESET_TYPE"] = 37] = "CHORD_PRESET_TYPE";
    P_TYPE[P_TYPE["PARENTHESES_MODE"] = 38] = "PARENTHESES_MODE";
    P_TYPE[P_TYPE["PLAY_COUNT_PRESET"] = 39] = "PLAY_COUNT_PRESET";
    P_TYPE[P_TYPE["FRACTION"] = 40] = "FRACTION";
    P_TYPE[P_TYPE["DURATION_TYPE_WITH_DOTS"] = 41] = "DURATION_TYPE_WITH_DOTS";
    P_TYPE[P_TYPE["CHANGE_METHOD"] = 42] = "CHANGE_METHOD";
    P_TYPE[P_TYPE["PITCH_VALUES"] = 43] = "PITCH_VALUES";
    P_TYPE[P_TYPE["TEMPO"] = 44] = "TEMPO";
    P_TYPE[P_TYPE["LAYOUTBREAK_TYPE"] = 45] = "LAYOUTBREAK_TYPE";
    P_TYPE[P_TYPE["VELO_TYPE"] = 46] = "VELO_TYPE";
    P_TYPE[P_TYPE["BARLINE_TYPE"] = 47] = "BARLINE_TYPE";
    P_TYPE[P_TYPE["NOTEHEAD_TYPE"] = 48] = "NOTEHEAD_TYPE";
    P_TYPE[P_TYPE["NOTEHEAD_SCHEME"] = 49] = "NOTEHEAD_SCHEME";
    P_TYPE[P_TYPE["NOTEHEAD_GROUP"] = 50] = "NOTEHEAD_GROUP";
    P_TYPE[P_TYPE["CLEF_TYPE"] = 51] = "CLEF_TYPE";
    P_TYPE[P_TYPE["CLEF_TO_BARLINE_POS"] = 52] = "CLEF_TO_BARLINE_POS";
    P_TYPE[P_TYPE["DYNAMIC_TYPE"] = 53] = "DYNAMIC_TYPE";
    P_TYPE[P_TYPE["DYNAMIC_SPEED"] = 54] = "DYNAMIC_SPEED";
    P_TYPE[P_TYPE["LINE_TYPE"] = 55] = "LINE_TYPE";
    P_TYPE[P_TYPE["HOOK_TYPE"] = 56] = "HOOK_TYPE";
    P_TYPE[P_TYPE["KEY_MODE"] = 57] = "KEY_MODE";
    P_TYPE[P_TYPE["TEXT_STYLE"] = 58] = "TEXT_STYLE";
    P_TYPE[P_TYPE["PLAYTECH_TYPE"] = 59] = "PLAYTECH_TYPE";
    P_TYPE[P_TYPE["TEMPOCHANGE_TYPE"] = 60] = "TEMPOCHANGE_TYPE";
    P_TYPE[P_TYPE["SLUR_STYLE_TYPE"] = 61] = "SLUR_STYLE_TYPE";
    P_TYPE[P_TYPE["NOTELINE_PLACEMENT_TYPE"] = 62] = "NOTELINE_PLACEMENT_TYPE";
    P_TYPE[P_TYPE["LYRICS_DASH_SYSTEM_START_TYPE"] = 63] = "LYRICS_DASH_SYSTEM_START_TYPE";
    P_TYPE[P_TYPE["PARTIAL_SPANNER_DIRECTION"] = 64] = "PARTIAL_SPANNER_DIRECTION";
    P_TYPE[P_TYPE["MARKER_TYPE"] = 65] = "MARKER_TYPE";
    P_TYPE[P_TYPE["LH_TAPPING_SYMBOL"] = 66] = "LH_TAPPING_SYMBOL";
    P_TYPE[P_TYPE["RH_TAPPING_SYMBOL"] = 67] = "RH_TAPPING_SYMBOL";
    P_TYPE[P_TYPE["VIBRATO_LINE_TYPE"] = 68] = "VIBRATO_LINE_TYPE";
    P_TYPE[P_TYPE["VOICE_ASSIGNMENT"] = 69] = "VOICE_ASSIGNMENT";
    P_TYPE[P_TYPE["AUTO_ON_OFF"] = 70] = "AUTO_ON_OFF";
    P_TYPE[P_TYPE["AUTO_CUSTOM_HIDE"] = 71] = "AUTO_CUSTOM_HIDE";
    P_TYPE[P_TYPE["MEASURE_NUMBER_PLACEMENT"] = 72] = "MEASURE_NUMBER_PLACEMENT";
    P_TYPE[P_TYPE["CAPO_TRANSPOSE_MODE"] = 73] = "CAPO_TRANSPOSE_MODE";
    P_TYPE[P_TYPE["GROUPS"] = 74] = "GROUPS";
})(P_TYPE || (P_TYPE = {}));
/** PropertyValue::operator== */
export function propertyValueEquals(a, b) {
    if (a === b) {
        return true;
    }
    if (a === undefined || b === undefined || a === null || b === null) {
        return false;
    }
    //! C++ HACK Temporary hack for bool comparisons (maybe one type is bool and another type is int)
    if (typeof a === 'boolean' || typeof b === 'boolean') {
        return (typeof a === 'boolean' || typeof a === 'number') && (typeof b === 'boolean' || typeof b === 'number')
            && Boolean(a) === Boolean(b);
    }
    //! C++ HACK Temporary hack for Spatium comparisons (maybe one type is Spatium and another type is real)
    const isSpatium = (v) => v instanceof Spatium;
    if ((isSpatium(a) || typeof a === 'number') && (isSpatium(b) || typeof b === 'number')) {
        const x = isSpatium(a) ? a.val() : a;
        const y = isSpatium(b) ? b.val() : b;
        return x === y || RealIsEqual(x, y);
    }
    if (typeof a !== 'object' || typeof b !== 'object') {
        return false;
    }
    if (a instanceof Fraction && b instanceof Fraction) {
        return a.identical(b); // like C++ PropertyValue::operator== ("HACK Temporary hack for Fraction comparisons")
    }
    if (Array.isArray(a) && Array.isArray(b)) {
        return a.length === b.length && a.every((v, i) => propertyValueEquals(v, b[i]));
    }
    const eq = a.equals;
    if (typeof eq === 'function') {
        return eq.call(a, b);
    }
    const aeq = a.eq;
    if (typeof aeq === 'function') {
        return aeq.call(a, b);
    }
    return false;
}
