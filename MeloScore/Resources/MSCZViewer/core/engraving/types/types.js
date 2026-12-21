/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/types/types.h and the constants of src/engraving/dom/mscore.h
 */
/** muse::nidx (invalid index) */
export const nidx = -1;
export var ElementType;
(function (ElementType) {
    ElementType[ElementType["INVALID"] = 0] = "INVALID";
    ElementType[ElementType["BRACKET_ITEM"] = 1] = "BRACKET_ITEM";
    ElementType[ElementType["PART"] = 2] = "PART";
    ElementType[ElementType["STAFF"] = 3] = "STAFF";
    ElementType[ElementType["SCORE"] = 4] = "SCORE";
    ElementType[ElementType["TEXT"] = 5] = "TEXT";
    ElementType[ElementType["LAYOUT_BREAK"] = 6] = "LAYOUT_BREAK";
    ElementType[ElementType["MEASURE_NUMBER"] = 7] = "MEASURE_NUMBER";
    ElementType[ElementType["MMREST_RANGE"] = 8] = "MMREST_RANGE";
    ElementType[ElementType["INSTRUMENT_NAME"] = 9] = "INSTRUMENT_NAME";
    ElementType[ElementType["BAR_LINE"] = 10] = "BAR_LINE";
    ElementType[ElementType["STAFF_LINES"] = 11] = "STAFF_LINES";
    ElementType[ElementType["SYSTEM_DIVIDER"] = 12] = "SYSTEM_DIVIDER";
    ElementType[ElementType["SLUR"] = 13] = "SLUR";
    ElementType[ElementType["SLUR_SEGMENT"] = 14] = "SLUR_SEGMENT";
    ElementType[ElementType["TIE"] = 15] = "TIE";
    ElementType[ElementType["TIE_SEGMENT"] = 16] = "TIE_SEGMENT";
    ElementType[ElementType["LAISSEZ_VIB"] = 17] = "LAISSEZ_VIB";
    ElementType[ElementType["LAISSEZ_VIB_SEGMENT"] = 18] = "LAISSEZ_VIB_SEGMENT";
    ElementType[ElementType["PARTIAL_TIE"] = 19] = "PARTIAL_TIE";
    ElementType[ElementType["PARTIAL_TIE_SEGMENT"] = 20] = "PARTIAL_TIE_SEGMENT";
    ElementType[ElementType["STEM_SLASH"] = 21] = "STEM_SLASH";
    ElementType[ElementType["ARPEGGIO"] = 22] = "ARPEGGIO";
    ElementType[ElementType["CHORD_BRACKET"] = 23] = "CHORD_BRACKET";
    ElementType[ElementType["ACCIDENTAL"] = 24] = "ACCIDENTAL";
    ElementType[ElementType["LEDGER_LINE"] = 25] = "LEDGER_LINE";
    ElementType[ElementType["STEM"] = 26] = "STEM";
    ElementType[ElementType["HOOK"] = 27] = "HOOK";
    ElementType[ElementType["NOTE"] = 28] = "NOTE";
    ElementType[ElementType["CLEF"] = 29] = "CLEF";
    ElementType[ElementType["KEYSIG"] = 30] = "KEYSIG";
    ElementType[ElementType["AMBITUS"] = 31] = "AMBITUS";
    ElementType[ElementType["TIMESIG"] = 32] = "TIMESIG";
    ElementType[ElementType["REST"] = 33] = "REST";
    ElementType[ElementType["MMREST"] = 34] = "MMREST";
    ElementType[ElementType["DEAD_SLAPPED"] = 35] = "DEAD_SLAPPED";
    ElementType[ElementType["SYMBOL"] = 36] = "SYMBOL";
    ElementType[ElementType["BREATH"] = 37] = "BREATH";
    ElementType[ElementType["MEASURE_REPEAT"] = 38] = "MEASURE_REPEAT";
    ElementType[ElementType["ARTICULATION"] = 39] = "ARTICULATION";
    ElementType[ElementType["ORNAMENT"] = 40] = "ORNAMENT";
    ElementType[ElementType["FERMATA"] = 41] = "FERMATA";
    ElementType[ElementType["CHORDLINE"] = 42] = "CHORDLINE";
    ElementType[ElementType["DYNAMIC"] = 43] = "DYNAMIC";
    ElementType[ElementType["EXPRESSION"] = 44] = "EXPRESSION";
    ElementType[ElementType["BEAM"] = 45] = "BEAM";
    ElementType[ElementType["LYRICS"] = 46] = "LYRICS";
    ElementType[ElementType["FIGURED_BASS"] = 47] = "FIGURED_BASS";
    ElementType[ElementType["FIGURED_BASS_ITEM"] = 48] = "FIGURED_BASS_ITEM";
    ElementType[ElementType["MARKER"] = 49] = "MARKER";
    ElementType[ElementType["JUMP"] = 50] = "JUMP";
    ElementType[ElementType["FINGERING"] = 51] = "FINGERING";
    ElementType[ElementType["TUPLET"] = 52] = "TUPLET";
    ElementType[ElementType["TEMPO_TEXT"] = 53] = "TEMPO_TEXT";
    ElementType[ElementType["STAFF_TEXT"] = 54] = "STAFF_TEXT";
    ElementType[ElementType["SYSTEM_TEXT"] = 55] = "SYSTEM_TEXT";
    ElementType[ElementType["SOUND_FLAG"] = 56] = "SOUND_FLAG";
    ElementType[ElementType["PLAY_COUNT_TEXT"] = 57] = "PLAY_COUNT_TEXT";
    ElementType[ElementType["PLAYTECH_ANNOTATION"] = 58] = "PLAYTECH_ANNOTATION";
    ElementType[ElementType["CAPO"] = 59] = "CAPO";
    ElementType[ElementType["STRING_TUNINGS"] = 60] = "STRING_TUNINGS";
    ElementType[ElementType["TRIPLET_FEEL"] = 61] = "TRIPLET_FEEL";
    ElementType[ElementType["REHEARSAL_MARK"] = 62] = "REHEARSAL_MARK";
    ElementType[ElementType["INSTRUMENT_CHANGE"] = 63] = "INSTRUMENT_CHANGE";
    ElementType[ElementType["STAFFTYPE_CHANGE"] = 64] = "STAFFTYPE_CHANGE";
    ElementType[ElementType["FRET_DIAGRAM"] = 65] = "FRET_DIAGRAM";
    ElementType[ElementType["HARMONY"] = 66] = "HARMONY";
    ElementType[ElementType["HARP_DIAGRAM"] = 67] = "HARP_DIAGRAM";
    ElementType[ElementType["BEND"] = 68] = "BEND";
    ElementType[ElementType["TREMOLOBAR"] = 69] = "TREMOLOBAR";
    ElementType[ElementType["VOLTA"] = 70] = "VOLTA";
    ElementType[ElementType["VOLTA_SEGMENT"] = 71] = "VOLTA_SEGMENT";
    ElementType[ElementType["HAIRPIN"] = 72] = "HAIRPIN";
    ElementType[ElementType["HAIRPIN_SEGMENT"] = 73] = "HAIRPIN_SEGMENT";
    ElementType[ElementType["OTTAVA"] = 74] = "OTTAVA";
    ElementType[ElementType["OTTAVA_SEGMENT"] = 75] = "OTTAVA_SEGMENT";
    ElementType[ElementType["TRILL"] = 76] = "TRILL";
    ElementType[ElementType["TRILL_SEGMENT"] = 77] = "TRILL_SEGMENT";
    ElementType[ElementType["LET_RING"] = 78] = "LET_RING";
    ElementType[ElementType["LET_RING_SEGMENT"] = 79] = "LET_RING_SEGMENT";
    ElementType[ElementType["GRADUAL_TEMPO_CHANGE"] = 80] = "GRADUAL_TEMPO_CHANGE";
    ElementType[ElementType["GRADUAL_TEMPO_CHANGE_SEGMENT"] = 81] = "GRADUAL_TEMPO_CHANGE_SEGMENT";
    ElementType[ElementType["VIBRATO"] = 82] = "VIBRATO";
    ElementType[ElementType["VIBRATO_SEGMENT"] = 83] = "VIBRATO_SEGMENT";
    ElementType[ElementType["PALM_MUTE"] = 84] = "PALM_MUTE";
    ElementType[ElementType["PALM_MUTE_SEGMENT"] = 85] = "PALM_MUTE_SEGMENT";
    ElementType[ElementType["WHAMMY_BAR"] = 86] = "WHAMMY_BAR";
    ElementType[ElementType["WHAMMY_BAR_SEGMENT"] = 87] = "WHAMMY_BAR_SEGMENT";
    ElementType[ElementType["RASGUEADO"] = 88] = "RASGUEADO";
    ElementType[ElementType["RASGUEADO_SEGMENT"] = 89] = "RASGUEADO_SEGMENT";
    ElementType[ElementType["HARMONIC_MARK"] = 90] = "HARMONIC_MARK";
    ElementType[ElementType["HARMONIC_MARK_SEGMENT"] = 91] = "HARMONIC_MARK_SEGMENT";
    ElementType[ElementType["PICK_SCRAPE"] = 92] = "PICK_SCRAPE";
    ElementType[ElementType["PICK_SCRAPE_SEGMENT"] = 93] = "PICK_SCRAPE_SEGMENT";
    ElementType[ElementType["TEXTLINE"] = 94] = "TEXTLINE";
    ElementType[ElementType["TEXTLINE_SEGMENT"] = 95] = "TEXTLINE_SEGMENT";
    ElementType[ElementType["PEDAL"] = 96] = "PEDAL";
    ElementType[ElementType["PEDAL_SEGMENT"] = 97] = "PEDAL_SEGMENT";
    ElementType[ElementType["LYRICSLINE"] = 98] = "LYRICSLINE";
    ElementType[ElementType["LYRICSLINE_SEGMENT"] = 99] = "LYRICSLINE_SEGMENT";
    ElementType[ElementType["PARTIAL_LYRICSLINE"] = 100] = "PARTIAL_LYRICSLINE";
    ElementType[ElementType["PARTIAL_LYRICSLINE_SEGMENT"] = 101] = "PARTIAL_LYRICSLINE_SEGMENT";
    ElementType[ElementType["GLISSANDO"] = 102] = "GLISSANDO";
    ElementType[ElementType["GLISSANDO_SEGMENT"] = 103] = "GLISSANDO_SEGMENT";
    ElementType[ElementType["NOTELINE"] = 104] = "NOTELINE";
    ElementType[ElementType["NOTELINE_SEGMENT"] = 105] = "NOTELINE_SEGMENT";
    ElementType[ElementType["STAFF_VISIBILITY_INDICATOR"] = 106] = "STAFF_VISIBILITY_INDICATOR";
    ElementType[ElementType["SYSTEM_LOCK_INDICATOR"] = 107] = "SYSTEM_LOCK_INDICATOR";
    ElementType[ElementType["SPACER"] = 108] = "SPACER";
    ElementType[ElementType["STAFF_STATE"] = 109] = "STAFF_STATE";
    ElementType[ElementType["NOTEHEAD"] = 110] = "NOTEHEAD";
    ElementType[ElementType["NOTEDOT"] = 111] = "NOTEDOT";
    ElementType[ElementType["IMAGE"] = 112] = "IMAGE";
    ElementType[ElementType["MEASURE"] = 113] = "MEASURE";
    ElementType[ElementType["SELECTION"] = 114] = "SELECTION";
    ElementType[ElementType["LASSO"] = 115] = "LASSO";
    ElementType[ElementType["SHADOW_NOTE"] = 116] = "SHADOW_NOTE";
    ElementType[ElementType["TAB_DURATION_SYMBOL"] = 117] = "TAB_DURATION_SYMBOL";
    ElementType[ElementType["FSYMBOL"] = 118] = "FSYMBOL";
    ElementType[ElementType["PAGE"] = 119] = "PAGE";
    ElementType[ElementType["TEXTLINE_BASE"] = 120] = "TEXTLINE_BASE";
    ElementType[ElementType["BRACKET"] = 121] = "BRACKET";
    ElementType[ElementType["SEGMENT"] = 122] = "SEGMENT";
    ElementType[ElementType["SYSTEM"] = 123] = "SYSTEM";
    ElementType[ElementType["CHORD"] = 124] = "CHORD";
    ElementType[ElementType["HBOX"] = 125] = "HBOX";
    ElementType[ElementType["VBOX"] = 126] = "VBOX";
    ElementType[ElementType["TBOX"] = 127] = "TBOX";
    ElementType[ElementType["FBOX"] = 128] = "FBOX";
    ElementType[ElementType["ACTION_ICON"] = 129] = "ACTION_ICON";
    ElementType[ElementType["BAGPIPE_EMBELLISHMENT"] = 130] = "BAGPIPE_EMBELLISHMENT";
    ElementType[ElementType["STICKING"] = 131] = "STICKING";
    ElementType[ElementType["GRACE_NOTES_GROUP"] = 132] = "GRACE_NOTES_GROUP";
    ElementType[ElementType["GUITAR_BEND"] = 133] = "GUITAR_BEND";
    ElementType[ElementType["GUITAR_BEND_SEGMENT"] = 134] = "GUITAR_BEND_SEGMENT";
    ElementType[ElementType["GUITAR_BEND_HOLD"] = 135] = "GUITAR_BEND_HOLD";
    ElementType[ElementType["GUITAR_BEND_HOLD_SEGMENT"] = 136] = "GUITAR_BEND_HOLD_SEGMENT";
    ElementType[ElementType["GUITAR_BEND_TEXT"] = 137] = "GUITAR_BEND_TEXT";
    ElementType[ElementType["TREMOLO_TWOCHORD"] = 138] = "TREMOLO_TWOCHORD";
    ElementType[ElementType["TREMOLO_SINGLECHORD"] = 139] = "TREMOLO_SINGLECHORD";
    ElementType[ElementType["TIME_TICK_ANCHOR"] = 140] = "TIME_TICK_ANCHOR";
    ElementType[ElementType["PARENTHESIS"] = 141] = "PARENTHESIS";
    ElementType[ElementType["HAMMER_ON_PULL_OFF"] = 142] = "HAMMER_ON_PULL_OFF";
    ElementType[ElementType["HAMMER_ON_PULL_OFF_SEGMENT"] = 143] = "HAMMER_ON_PULL_OFF_SEGMENT";
    ElementType[ElementType["HAMMER_ON_PULL_OFF_TEXT"] = 144] = "HAMMER_ON_PULL_OFF_TEXT";
    ElementType[ElementType["TAPPING"] = 145] = "TAPPING";
    ElementType[ElementType["TAPPING_HALF_SLUR"] = 146] = "TAPPING_HALF_SLUR";
    ElementType[ElementType["TAPPING_HALF_SLUR_SEGMENT"] = 147] = "TAPPING_HALF_SLUR_SEGMENT";
    ElementType[ElementType["TAPPING_TEXT"] = 148] = "TAPPING_TEXT";
    ElementType[ElementType["ROOT_ITEM"] = 149] = "ROOT_ITEM";
    ElementType[ElementType["DUMMY"] = 150] = "DUMMY";
    ElementType[ElementType["MAXTYPE"] = 151] = "MAXTYPE";
})(ElementType || (ElementType = {}));
export var OrnamentStyle;
(function (OrnamentStyle) {
    OrnamentStyle[OrnamentStyle["DEFAULT"] = 0] = "DEFAULT";
    OrnamentStyle[OrnamentStyle["BAROQUE"] = 1] = "BAROQUE";
})(OrnamentStyle || (OrnamentStyle = {}));
export var GlissandoStyle;
(function (GlissandoStyle) {
    GlissandoStyle[GlissandoStyle["CHROMATIC"] = 0] = "CHROMATIC";
    GlissandoStyle[GlissandoStyle["WHITE_KEYS"] = 1] = "WHITE_KEYS";
    GlissandoStyle[GlissandoStyle["BLACK_KEYS"] = 2] = "BLACK_KEYS";
    GlissandoStyle[GlissandoStyle["DIATONIC"] = 3] = "DIATONIC";
    GlissandoStyle[GlissandoStyle["PORTAMENTO"] = 4] = "PORTAMENTO";
})(GlissandoStyle || (GlissandoStyle = {}));
export var AlignV;
(function (AlignV) {
    AlignV[AlignV["TOP"] = 0] = "TOP";
    AlignV[AlignV["VCENTER"] = 1] = "VCENTER";
    AlignV[AlignV["BOTTOM"] = 2] = "BOTTOM";
    AlignV[AlignV["BASELINE"] = 3] = "BASELINE";
})(AlignV || (AlignV = {}));
export var AlignH;
(function (AlignH) {
    AlignH[AlignH["LEFT"] = 0] = "LEFT";
    AlignH[AlignH["RIGHT"] = 1] = "RIGHT";
    AlignH[AlignH["HCENTER"] = 2] = "HCENTER";
    AlignH[AlignH["JUSTIFY"] = 3] = "JUSTIFY";
})(AlignH || (AlignH = {}));
export var PlacementV;
(function (PlacementV) {
    PlacementV[PlacementV["ABOVE"] = 0] = "ABOVE";
    PlacementV[PlacementV["BELOW"] = 1] = "BELOW";
})(PlacementV || (PlacementV = {}));
export var PlacementH;
(function (PlacementH) {
    PlacementH[PlacementH["LEFT"] = 0] = "LEFT";
    PlacementH[PlacementH["CENTER"] = 1] = "CENTER";
    PlacementH[PlacementH["RIGHT"] = 2] = "RIGHT";
})(PlacementH || (PlacementH = {}));
export var TextPlace;
(function (TextPlace) {
    TextPlace[TextPlace["AUTO"] = 0] = "AUTO";
    TextPlace[TextPlace["ABOVE"] = 1] = "ABOVE";
    TextPlace[TextPlace["BELOW"] = 2] = "BELOW";
    TextPlace[TextPlace["LEFT"] = 3] = "LEFT";
})(TextPlace || (TextPlace = {}));
export var DirectionV;
(function (DirectionV) {
    DirectionV[DirectionV["AUTO"] = 0] = "AUTO";
    DirectionV[DirectionV["UP"] = 1] = "UP";
    DirectionV[DirectionV["DOWN"] = 2] = "DOWN";
})(DirectionV || (DirectionV = {}));
export var DirectionH;
(function (DirectionH) {
    DirectionH[DirectionH["AUTO"] = 0] = "AUTO";
    DirectionH[DirectionH["LEFT"] = 1] = "LEFT";
    DirectionH[DirectionH["RIGHT"] = 2] = "RIGHT";
})(DirectionH || (DirectionH = {}));
export var Orientation;
(function (Orientation) {
    Orientation[Orientation["VERTICAL"] = 0] = "VERTICAL";
    Orientation[Orientation["HORIZONTAL"] = 1] = "HORIZONTAL";
})(Orientation || (Orientation = {}));
export var AutoOnOff;
(function (AutoOnOff) {
    AutoOnOff[AutoOnOff["AUTO"] = 0] = "AUTO";
    AutoOnOff[AutoOnOff["ON"] = 1] = "ON";
    AutoOnOff[AutoOnOff["OFF"] = 2] = "OFF";
})(AutoOnOff || (AutoOnOff = {}));
export var AutoCustomHide;
(function (AutoCustomHide) {
    AutoCustomHide[AutoCustomHide["AUTO"] = 0] = "AUTO";
    AutoCustomHide[AutoCustomHide["CUSTOM"] = 1] = "CUSTOM";
    AutoCustomHide[AutoCustomHide["HIDE"] = 2] = "HIDE";
})(AutoCustomHide || (AutoCustomHide = {}));
export var VoiceAssignment;
(function (VoiceAssignment) {
    VoiceAssignment[VoiceAssignment["ALL_VOICE_IN_INSTRUMENT"] = 0] = "ALL_VOICE_IN_INSTRUMENT";
    VoiceAssignment[VoiceAssignment["ALL_VOICE_IN_STAFF"] = 1] = "ALL_VOICE_IN_STAFF";
    VoiceAssignment[VoiceAssignment["CURRENT_VOICE_ONLY"] = 2] = "CURRENT_VOICE_ONLY";
})(VoiceAssignment || (VoiceAssignment = {}));
export var BeamMode;
(function (BeamMode) {
    BeamMode[BeamMode["INVALID"] = -1] = "INVALID";
    BeamMode[BeamMode["AUTO"] = 0] = "AUTO";
    BeamMode[BeamMode["NONE"] = 1] = "NONE";
    BeamMode[BeamMode["BEGIN"] = 2] = "BEGIN";
    BeamMode[BeamMode["BEGIN16"] = 3] = "BEGIN16";
    BeamMode[BeamMode["BEGIN32"] = 4] = "BEGIN32";
    BeamMode[BeamMode["MID"] = 5] = "MID";
    BeamMode[BeamMode["END"] = 6] = "END";
})(BeamMode || (BeamMode = {}));
export var DurationType;
(function (DurationType) {
    DurationType[DurationType["V_LONG"] = 0] = "V_LONG";
    DurationType[DurationType["V_BREVE"] = 1] = "V_BREVE";
    DurationType[DurationType["V_WHOLE"] = 2] = "V_WHOLE";
    DurationType[DurationType["V_HALF"] = 3] = "V_HALF";
    DurationType[DurationType["V_QUARTER"] = 4] = "V_QUARTER";
    DurationType[DurationType["V_EIGHTH"] = 5] = "V_EIGHTH";
    DurationType[DurationType["V_16TH"] = 6] = "V_16TH";
    DurationType[DurationType["V_32ND"] = 7] = "V_32ND";
    DurationType[DurationType["V_64TH"] = 8] = "V_64TH";
    DurationType[DurationType["V_128TH"] = 9] = "V_128TH";
    DurationType[DurationType["V_256TH"] = 10] = "V_256TH";
    DurationType[DurationType["V_512TH"] = 11] = "V_512TH";
    DurationType[DurationType["V_1024TH"] = 12] = "V_1024TH";
    DurationType[DurationType["V_ZERO"] = 13] = "V_ZERO";
    DurationType[DurationType["V_MEASURE"] = 14] = "V_MEASURE";
    DurationType[DurationType["V_INVALID"] = 15] = "V_INVALID";
})(DurationType || (DurationType = {}));
export var LayoutBreakType;
(function (LayoutBreakType) {
    LayoutBreakType[LayoutBreakType["PAGE"] = 0] = "PAGE";
    LayoutBreakType[LayoutBreakType["LINE"] = 1] = "LINE";
    LayoutBreakType[LayoutBreakType["SECTION"] = 2] = "SECTION";
    LayoutBreakType[LayoutBreakType["NOBREAK"] = 3] = "NOBREAK";
})(LayoutBreakType || (LayoutBreakType = {}));
export var VeloType;
(function (VeloType) {
    VeloType[VeloType["OFFSET_VAL"] = 0] = "OFFSET_VAL";
    VeloType[VeloType["USER_VAL"] = 1] = "USER_VAL";
})(VeloType || (VeloType = {}));
export var BarLineType;
(function (BarLineType) {
    BarLineType[BarLineType["NORMAL"] = 1] = "NORMAL";
    BarLineType[BarLineType["SINGLE"] = 1] = "SINGLE";
    BarLineType[BarLineType["DOUBLE"] = 2] = "DOUBLE";
    BarLineType[BarLineType["START_REPEAT"] = 4] = "START_REPEAT";
    BarLineType[BarLineType["LEFT_REPEAT"] = 4] = "LEFT_REPEAT";
    BarLineType[BarLineType["END_REPEAT"] = 8] = "END_REPEAT";
    BarLineType[BarLineType["RIGHT_REPEAT"] = 8] = "RIGHT_REPEAT";
    BarLineType[BarLineType["BROKEN"] = 16] = "BROKEN";
    BarLineType[BarLineType["DASHED"] = 16] = "DASHED";
    BarLineType[BarLineType["END"] = 32] = "END";
    BarLineType[BarLineType["FINAL"] = 32] = "FINAL";
    BarLineType[BarLineType["END_START_REPEAT"] = 64] = "END_START_REPEAT";
    BarLineType[BarLineType["LEFT_RIGHT_REPEAT"] = 64] = "LEFT_RIGHT_REPEAT";
    BarLineType[BarLineType["DOTTED"] = 128] = "DOTTED";
    BarLineType[BarLineType["REVERSE_END"] = 256] = "REVERSE_END";
    BarLineType[BarLineType["REVERSE_FINALE"] = 256] = "REVERSE_FINALE";
    BarLineType[BarLineType["HEAVY"] = 512] = "HEAVY";
    BarLineType[BarLineType["DOUBLE_HEAVY"] = 1024] = "DOUBLE_HEAVY";
})(BarLineType || (BarLineType = {}));
export var MeasureNumberPlacement;
(function (MeasureNumberPlacement) {
    MeasureNumberPlacement[MeasureNumberPlacement["ABOVE_SYSTEM"] = 0] = "ABOVE_SYSTEM";
    MeasureNumberPlacement[MeasureNumberPlacement["BELOW_SYSTEM"] = 1] = "BELOW_SYSTEM";
    MeasureNumberPlacement[MeasureNumberPlacement["ON_SYSTEM_OBJECT_STAVES"] = 2] = "ON_SYSTEM_OBJECT_STAVES";
    MeasureNumberPlacement[MeasureNumberPlacement["ON_ALL_STAVES"] = 3] = "ON_ALL_STAVES";
})(MeasureNumberPlacement || (MeasureNumberPlacement = {}));
export var NoteHeadType;
(function (NoteHeadType) {
    NoteHeadType[NoteHeadType["HEAD_AUTO"] = -1] = "HEAD_AUTO";
    NoteHeadType[NoteHeadType["HEAD_WHOLE"] = 0] = "HEAD_WHOLE";
    NoteHeadType[NoteHeadType["HEAD_HALF"] = 1] = "HEAD_HALF";
    NoteHeadType[NoteHeadType["HEAD_QUARTER"] = 2] = "HEAD_QUARTER";
    NoteHeadType[NoteHeadType["HEAD_BREVIS"] = 3] = "HEAD_BREVIS";
    NoteHeadType[NoteHeadType["HEAD_TYPES"] = 4] = "HEAD_TYPES";
})(NoteHeadType || (NoteHeadType = {}));
export var NoteHeadScheme;
(function (NoteHeadScheme) {
    NoteHeadScheme[NoteHeadScheme["HEAD_AUTO"] = -1] = "HEAD_AUTO";
    NoteHeadScheme[NoteHeadScheme["HEAD_NORMAL"] = 0] = "HEAD_NORMAL";
    NoteHeadScheme[NoteHeadScheme["HEAD_PITCHNAME"] = 1] = "HEAD_PITCHNAME";
    NoteHeadScheme[NoteHeadScheme["HEAD_PITCHNAME_NO_ACCIDENTALS"] = 2] = "HEAD_PITCHNAME_NO_ACCIDENTALS";
    NoteHeadScheme[NoteHeadScheme["HEAD_PITCHNAME_GERMAN"] = 3] = "HEAD_PITCHNAME_GERMAN";
    NoteHeadScheme[NoteHeadScheme["HEAD_PITCHNAME_GERMAN_NO_ACCIDENTALS"] = 4] = "HEAD_PITCHNAME_GERMAN_NO_ACCIDENTALS";
    NoteHeadScheme[NoteHeadScheme["HEAD_SOLFEGE"] = 5] = "HEAD_SOLFEGE";
    NoteHeadScheme[NoteHeadScheme["HEAD_SOLFEGE_FIXED"] = 6] = "HEAD_SOLFEGE_FIXED";
    NoteHeadScheme[NoteHeadScheme["HEAD_SHAPE_NOTE_4"] = 7] = "HEAD_SHAPE_NOTE_4";
    NoteHeadScheme[NoteHeadScheme["HEAD_SHAPE_NOTE_7_AIKIN"] = 8] = "HEAD_SHAPE_NOTE_7_AIKIN";
    NoteHeadScheme[NoteHeadScheme["HEAD_SHAPE_NOTE_7_FUNK"] = 9] = "HEAD_SHAPE_NOTE_7_FUNK";
    NoteHeadScheme[NoteHeadScheme["HEAD_SHAPE_NOTE_7_WALKER"] = 10] = "HEAD_SHAPE_NOTE_7_WALKER";
    NoteHeadScheme[NoteHeadScheme["HEAD_SCHEMES"] = 11] = "HEAD_SCHEMES";
})(NoteHeadScheme || (NoteHeadScheme = {}));
export var NoteHeadGroup;
(function (NoteHeadGroup) {
    NoteHeadGroup[NoteHeadGroup["HEAD_NORMAL"] = 0] = "HEAD_NORMAL";
    NoteHeadGroup[NoteHeadGroup["HEAD_CROSS"] = 1] = "HEAD_CROSS";
    NoteHeadGroup[NoteHeadGroup["HEAD_PLUS"] = 2] = "HEAD_PLUS";
    NoteHeadGroup[NoteHeadGroup["HEAD_XCIRCLE"] = 3] = "HEAD_XCIRCLE";
    NoteHeadGroup[NoteHeadGroup["HEAD_WITHX"] = 4] = "HEAD_WITHX";
    NoteHeadGroup[NoteHeadGroup["HEAD_TRIANGLE_UP"] = 5] = "HEAD_TRIANGLE_UP";
    NoteHeadGroup[NoteHeadGroup["HEAD_TRIANGLE_DOWN"] = 6] = "HEAD_TRIANGLE_DOWN";
    NoteHeadGroup[NoteHeadGroup["HEAD_SLASHED1"] = 7] = "HEAD_SLASHED1";
    NoteHeadGroup[NoteHeadGroup["HEAD_SLASHED2"] = 8] = "HEAD_SLASHED2";
    NoteHeadGroup[NoteHeadGroup["HEAD_DIAMOND"] = 9] = "HEAD_DIAMOND";
    NoteHeadGroup[NoteHeadGroup["HEAD_DIAMOND_OLD"] = 10] = "HEAD_DIAMOND_OLD";
    NoteHeadGroup[NoteHeadGroup["HEAD_CIRCLED"] = 11] = "HEAD_CIRCLED";
    NoteHeadGroup[NoteHeadGroup["HEAD_CIRCLED_LARGE"] = 12] = "HEAD_CIRCLED_LARGE";
    NoteHeadGroup[NoteHeadGroup["HEAD_LARGE_ARROW"] = 13] = "HEAD_LARGE_ARROW";
    NoteHeadGroup[NoteHeadGroup["HEAD_BREVIS_ALT"] = 14] = "HEAD_BREVIS_ALT";
    NoteHeadGroup[NoteHeadGroup["HEAD_SLASH"] = 15] = "HEAD_SLASH";
    NoteHeadGroup[NoteHeadGroup["HEAD_LARGE_DIAMOND"] = 16] = "HEAD_LARGE_DIAMOND";
    NoteHeadGroup[NoteHeadGroup["HEAD_SOL"] = 17] = "HEAD_SOL";
    NoteHeadGroup[NoteHeadGroup["HEAD_LA"] = 18] = "HEAD_LA";
    NoteHeadGroup[NoteHeadGroup["HEAD_FA"] = 19] = "HEAD_FA";
    NoteHeadGroup[NoteHeadGroup["HEAD_MI"] = 20] = "HEAD_MI";
    NoteHeadGroup[NoteHeadGroup["HEAD_DO"] = 21] = "HEAD_DO";
    NoteHeadGroup[NoteHeadGroup["HEAD_RE"] = 22] = "HEAD_RE";
    NoteHeadGroup[NoteHeadGroup["HEAD_TI"] = 23] = "HEAD_TI";
    NoteHeadGroup[NoteHeadGroup["HEAD_HEAVY_CROSS"] = 24] = "HEAD_HEAVY_CROSS";
    NoteHeadGroup[NoteHeadGroup["HEAD_HEAVY_CROSS_HAT"] = 25] = "HEAD_HEAVY_CROSS_HAT";
    NoteHeadGroup[NoteHeadGroup["HEAD_DO_WALKER"] = 26] = "HEAD_DO_WALKER";
    NoteHeadGroup[NoteHeadGroup["HEAD_RE_WALKER"] = 27] = "HEAD_RE_WALKER";
    NoteHeadGroup[NoteHeadGroup["HEAD_TI_WALKER"] = 28] = "HEAD_TI_WALKER";
    NoteHeadGroup[NoteHeadGroup["HEAD_DO_FUNK"] = 29] = "HEAD_DO_FUNK";
    NoteHeadGroup[NoteHeadGroup["HEAD_RE_FUNK"] = 30] = "HEAD_RE_FUNK";
    NoteHeadGroup[NoteHeadGroup["HEAD_TI_FUNK"] = 31] = "HEAD_TI_FUNK";
    NoteHeadGroup[NoteHeadGroup["HEAD_DO_NAME"] = 32] = "HEAD_DO_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_DI_NAME"] = 33] = "HEAD_DI_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_RA_NAME"] = 34] = "HEAD_RA_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_RE_NAME"] = 35] = "HEAD_RE_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_RI_NAME"] = 36] = "HEAD_RI_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_ME_NAME"] = 37] = "HEAD_ME_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_MI_NAME"] = 38] = "HEAD_MI_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_FA_NAME"] = 39] = "HEAD_FA_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_FI_NAME"] = 40] = "HEAD_FI_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_SE_NAME"] = 41] = "HEAD_SE_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_SOL_NAME"] = 42] = "HEAD_SOL_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_LE_NAME"] = 43] = "HEAD_LE_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_LA_NAME"] = 44] = "HEAD_LA_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_LI_NAME"] = 45] = "HEAD_LI_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_TE_NAME"] = 46] = "HEAD_TE_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_TI_NAME"] = 47] = "HEAD_TI_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_SI_NAME"] = 48] = "HEAD_SI_NAME";
    NoteHeadGroup[NoteHeadGroup["HEAD_A_SHARP"] = 49] = "HEAD_A_SHARP";
    NoteHeadGroup[NoteHeadGroup["HEAD_A"] = 50] = "HEAD_A";
    NoteHeadGroup[NoteHeadGroup["HEAD_A_FLAT"] = 51] = "HEAD_A_FLAT";
    NoteHeadGroup[NoteHeadGroup["HEAD_B_SHARP"] = 52] = "HEAD_B_SHARP";
    NoteHeadGroup[NoteHeadGroup["HEAD_B"] = 53] = "HEAD_B";
    NoteHeadGroup[NoteHeadGroup["HEAD_B_FLAT"] = 54] = "HEAD_B_FLAT";
    NoteHeadGroup[NoteHeadGroup["HEAD_C_SHARP"] = 55] = "HEAD_C_SHARP";
    NoteHeadGroup[NoteHeadGroup["HEAD_C"] = 56] = "HEAD_C";
    NoteHeadGroup[NoteHeadGroup["HEAD_C_FLAT"] = 57] = "HEAD_C_FLAT";
    NoteHeadGroup[NoteHeadGroup["HEAD_D_SHARP"] = 58] = "HEAD_D_SHARP";
    NoteHeadGroup[NoteHeadGroup["HEAD_D"] = 59] = "HEAD_D";
    NoteHeadGroup[NoteHeadGroup["HEAD_D_FLAT"] = 60] = "HEAD_D_FLAT";
    NoteHeadGroup[NoteHeadGroup["HEAD_E_SHARP"] = 61] = "HEAD_E_SHARP";
    NoteHeadGroup[NoteHeadGroup["HEAD_E"] = 62] = "HEAD_E";
    NoteHeadGroup[NoteHeadGroup["HEAD_E_FLAT"] = 63] = "HEAD_E_FLAT";
    NoteHeadGroup[NoteHeadGroup["HEAD_F_SHARP"] = 64] = "HEAD_F_SHARP";
    NoteHeadGroup[NoteHeadGroup["HEAD_F"] = 65] = "HEAD_F";
    NoteHeadGroup[NoteHeadGroup["HEAD_F_FLAT"] = 66] = "HEAD_F_FLAT";
    NoteHeadGroup[NoteHeadGroup["HEAD_G_SHARP"] = 67] = "HEAD_G_SHARP";
    NoteHeadGroup[NoteHeadGroup["HEAD_G"] = 68] = "HEAD_G";
    NoteHeadGroup[NoteHeadGroup["HEAD_G_FLAT"] = 69] = "HEAD_G_FLAT";
    NoteHeadGroup[NoteHeadGroup["HEAD_H"] = 70] = "HEAD_H";
    NoteHeadGroup[NoteHeadGroup["HEAD_H_SHARP"] = 71] = "HEAD_H_SHARP";
    NoteHeadGroup[NoteHeadGroup["HEAD_SWISS_RUDIMENTS_FLAM"] = 72] = "HEAD_SWISS_RUDIMENTS_FLAM";
    NoteHeadGroup[NoteHeadGroup["HEAD_SWISS_RUDIMENTS_DOUBLE"] = 73] = "HEAD_SWISS_RUDIMENTS_DOUBLE";
    NoteHeadGroup[NoteHeadGroup["HEAD_CUSTOM"] = 74] = "HEAD_CUSTOM";
    NoteHeadGroup[NoteHeadGroup["HEAD_GROUPS"] = 75] = "HEAD_GROUPS";
    NoteHeadGroup[NoteHeadGroup["HEAD_INVALID"] = -1] = "HEAD_INVALID";
})(NoteHeadGroup || (NoteHeadGroup = {}));
export var ClefType;
(function (ClefType) {
    ClefType[ClefType["INVALID"] = -1] = "INVALID";
    ClefType[ClefType["G"] = 0] = "G";
    ClefType[ClefType["G15_MB"] = 1] = "G15_MB";
    ClefType[ClefType["G8_VB"] = 2] = "G8_VB";
    ClefType[ClefType["G8_VA"] = 3] = "G8_VA";
    ClefType[ClefType["G15_MA"] = 4] = "G15_MA";
    ClefType[ClefType["G8_VB_O"] = 5] = "G8_VB_O";
    ClefType[ClefType["G8_VB_P"] = 6] = "G8_VB_P";
    ClefType[ClefType["G_1"] = 7] = "G_1";
    ClefType[ClefType["C1"] = 8] = "C1";
    ClefType[ClefType["C2"] = 9] = "C2";
    ClefType[ClefType["C3"] = 10] = "C3";
    ClefType[ClefType["C4"] = 11] = "C4";
    ClefType[ClefType["C5"] = 12] = "C5";
    ClefType[ClefType["C_19C"] = 13] = "C_19C";
    ClefType[ClefType["C1_F18C"] = 14] = "C1_F18C";
    ClefType[ClefType["C3_F18C"] = 15] = "C3_F18C";
    ClefType[ClefType["C4_F18C"] = 16] = "C4_F18C";
    ClefType[ClefType["C1_F20C"] = 17] = "C1_F20C";
    ClefType[ClefType["C3_F20C"] = 18] = "C3_F20C";
    ClefType[ClefType["C4_F20C"] = 19] = "C4_F20C";
    ClefType[ClefType["F"] = 20] = "F";
    ClefType[ClefType["F15_MB"] = 21] = "F15_MB";
    ClefType[ClefType["F8_VB"] = 22] = "F8_VB";
    ClefType[ClefType["F_8VA"] = 23] = "F_8VA";
    ClefType[ClefType["F_15MA"] = 24] = "F_15MA";
    ClefType[ClefType["F_B"] = 25] = "F_B";
    ClefType[ClefType["F_C"] = 26] = "F_C";
    ClefType[ClefType["F_F18C"] = 27] = "F_F18C";
    ClefType[ClefType["F_19C"] = 28] = "F_19C";
    ClefType[ClefType["PERC"] = 29] = "PERC";
    ClefType[ClefType["PERC2"] = 30] = "PERC2";
    ClefType[ClefType["TAB"] = 31] = "TAB";
    ClefType[ClefType["TAB4"] = 32] = "TAB4";
    ClefType[ClefType["TAB_SERIF"] = 33] = "TAB_SERIF";
    ClefType[ClefType["TAB4_SERIF"] = 34] = "TAB4_SERIF";
    ClefType[ClefType["C4_8VB"] = 35] = "C4_8VB";
    ClefType[ClefType["G8_VB_C"] = 36] = "G8_VB_C";
    ClefType[ClefType["MAX"] = 37] = "MAX";
})(ClefType || (ClefType = {}));
export var ClefToBarlinePosition;
(function (ClefToBarlinePosition) {
    ClefToBarlinePosition[ClefToBarlinePosition["AUTO"] = 0] = "AUTO";
    ClefToBarlinePosition[ClefToBarlinePosition["BEFORE"] = 1] = "BEFORE";
    ClefToBarlinePosition[ClefToBarlinePosition["AFTER"] = 2] = "AFTER";
})(ClefToBarlinePosition || (ClefToBarlinePosition = {}));
export var DynamicType;
(function (DynamicType) {
    DynamicType[DynamicType["OTHER"] = 0] = "OTHER";
    DynamicType[DynamicType["PPPPPP"] = 1] = "PPPPPP";
    DynamicType[DynamicType["PPPPP"] = 2] = "PPPPP";
    DynamicType[DynamicType["PPPP"] = 3] = "PPPP";
    DynamicType[DynamicType["PPP"] = 4] = "PPP";
    DynamicType[DynamicType["PP"] = 5] = "PP";
    DynamicType[DynamicType["P"] = 6] = "P";
    DynamicType[DynamicType["MP"] = 7] = "MP";
    DynamicType[DynamicType["MF"] = 8] = "MF";
    DynamicType[DynamicType["F"] = 9] = "F";
    DynamicType[DynamicType["FF"] = 10] = "FF";
    DynamicType[DynamicType["FFF"] = 11] = "FFF";
    DynamicType[DynamicType["FFFF"] = 12] = "FFFF";
    DynamicType[DynamicType["FFFFF"] = 13] = "FFFFF";
    DynamicType[DynamicType["FFFFFF"] = 14] = "FFFFFF";
    DynamicType[DynamicType["FP"] = 15] = "FP";
    DynamicType[DynamicType["PF"] = 16] = "PF";
    DynamicType[DynamicType["SF"] = 17] = "SF";
    DynamicType[DynamicType["SFZ"] = 18] = "SFZ";
    DynamicType[DynamicType["SFF"] = 19] = "SFF";
    DynamicType[DynamicType["SFFZ"] = 20] = "SFFZ";
    DynamicType[DynamicType["SFFF"] = 21] = "SFFF";
    DynamicType[DynamicType["SFFFZ"] = 22] = "SFFFZ";
    DynamicType[DynamicType["SFP"] = 23] = "SFP";
    DynamicType[DynamicType["SFPP"] = 24] = "SFPP";
    DynamicType[DynamicType["RFZ"] = 25] = "RFZ";
    DynamicType[DynamicType["RF"] = 26] = "RF";
    DynamicType[DynamicType["FZ"] = 27] = "FZ";
    DynamicType[DynamicType["M"] = 28] = "M";
    DynamicType[DynamicType["R"] = 29] = "R";
    DynamicType[DynamicType["S"] = 30] = "S";
    DynamicType[DynamicType["Z"] = 31] = "Z";
    DynamicType[DynamicType["N"] = 32] = "N";
    DynamicType[DynamicType["LAST"] = 33] = "LAST";
})(DynamicType || (DynamicType = {}));
export var DynamicSpeed;
(function (DynamicSpeed) {
    DynamicSpeed[DynamicSpeed["SLOW"] = 0] = "SLOW";
    DynamicSpeed[DynamicSpeed["NORMAL"] = 1] = "NORMAL";
    DynamicSpeed[DynamicSpeed["FAST"] = 2] = "FAST";
})(DynamicSpeed || (DynamicSpeed = {}));
export var LineType;
(function (LineType) {
    LineType[LineType["SOLID"] = 0] = "SOLID";
    LineType[LineType["DASHED"] = 1] = "DASHED";
    LineType[LineType["DOTTED"] = 2] = "DOTTED";
})(LineType || (LineType = {}));
export var HookType;
(function (HookType) {
    HookType[HookType["NONE"] = 0] = "NONE";
    HookType[HookType["HOOK_90"] = 1] = "HOOK_90";
    HookType[HookType["HOOK_45"] = 2] = "HOOK_45";
    HookType[HookType["HOOK_90T"] = 3] = "HOOK_90T";
    HookType[HookType["ARROW"] = 4] = "ARROW";
    HookType[HookType["ARROW_FILLED"] = 5] = "ARROW_FILLED";
    HookType[HookType["ROSETTE"] = 6] = "ROSETTE";
})(HookType || (HookType = {}));
export var KeyMode;
(function (KeyMode) {
    KeyMode[KeyMode["UNKNOWN"] = -1] = "UNKNOWN";
    KeyMode[KeyMode["NONE"] = 0] = "NONE";
    KeyMode[KeyMode["MAJOR"] = 1] = "MAJOR";
    KeyMode[KeyMode["MINOR"] = 2] = "MINOR";
    KeyMode[KeyMode["DORIAN"] = 3] = "DORIAN";
    KeyMode[KeyMode["PHRYGIAN"] = 4] = "PHRYGIAN";
    KeyMode[KeyMode["LYDIAN"] = 5] = "LYDIAN";
    KeyMode[KeyMode["MIXOLYDIAN"] = 6] = "MIXOLYDIAN";
    KeyMode[KeyMode["AEOLIAN"] = 7] = "AEOLIAN";
    KeyMode[KeyMode["IONIAN"] = 8] = "IONIAN";
    KeyMode[KeyMode["LOCRIAN"] = 9] = "LOCRIAN";
})(KeyMode || (KeyMode = {}));
export var ArpeggioType;
(function (ArpeggioType) {
    ArpeggioType[ArpeggioType["NORMAL"] = 0] = "NORMAL";
    ArpeggioType[ArpeggioType["UP"] = 1] = "UP";
    ArpeggioType[ArpeggioType["DOWN"] = 2] = "DOWN";
    ArpeggioType[ArpeggioType["BRACKET"] = 3] = "BRACKET";
    ArpeggioType[ArpeggioType["UP_STRAIGHT"] = 4] = "UP_STRAIGHT";
    ArpeggioType[ArpeggioType["DOWN_STRAIGHT"] = 5] = "DOWN_STRAIGHT";
})(ArpeggioType || (ArpeggioType = {}));
export var IntervalStep;
(function (IntervalStep) {
    IntervalStep[IntervalStep["UNISON"] = 0] = "UNISON";
    IntervalStep[IntervalStep["SECOND"] = 1] = "SECOND";
    IntervalStep[IntervalStep["THIRD"] = 2] = "THIRD";
    IntervalStep[IntervalStep["FOURTH"] = 3] = "FOURTH";
    IntervalStep[IntervalStep["FIFTH"] = 4] = "FIFTH";
    IntervalStep[IntervalStep["SIXTH"] = 5] = "SIXTH";
    IntervalStep[IntervalStep["SEVENTH"] = 6] = "SEVENTH";
    IntervalStep[IntervalStep["OCTAVE"] = 7] = "OCTAVE";
})(IntervalStep || (IntervalStep = {}));
export var IntervalType;
(function (IntervalType) {
    IntervalType[IntervalType["AUTO"] = 0] = "AUTO";
    IntervalType[IntervalType["AUGMENTED"] = 1] = "AUGMENTED";
    IntervalType[IntervalType["MAJOR"] = 2] = "MAJOR";
    IntervalType[IntervalType["PERFECT"] = 3] = "PERFECT";
    IntervalType[IntervalType["MINOR"] = 4] = "MINOR";
    IntervalType[IntervalType["DIMINISHED"] = 5] = "DIMINISHED";
})(IntervalType || (IntervalType = {}));
export var InstrumentLabelVisibility;
(function (InstrumentLabelVisibility) {
    InstrumentLabelVisibility[InstrumentLabelVisibility["LONG"] = 0] = "LONG";
    InstrumentLabelVisibility[InstrumentLabelVisibility["SHORT"] = 1] = "SHORT";
    InstrumentLabelVisibility[InstrumentLabelVisibility["HIDE"] = 2] = "HIDE";
})(InstrumentLabelVisibility || (InstrumentLabelVisibility = {}));
export var OrnamentShowAccidental;
(function (OrnamentShowAccidental) {
    OrnamentShowAccidental[OrnamentShowAccidental["DEFAULT"] = 0] = "DEFAULT";
    OrnamentShowAccidental[OrnamentShowAccidental["ANY_ALTERATION"] = 1] = "ANY_ALTERATION";
    OrnamentShowAccidental[OrnamentShowAccidental["ALWAYS"] = 2] = "ALWAYS";
})(OrnamentShowAccidental || (OrnamentShowAccidental = {}));
export var PartialSpannerDirection;
(function (PartialSpannerDirection) {
    PartialSpannerDirection[PartialSpannerDirection["NONE"] = -1] = "NONE";
    PartialSpannerDirection[PartialSpannerDirection["INCOMING"] = 0] = "INCOMING";
    PartialSpannerDirection[PartialSpannerDirection["OUTGOING"] = 1] = "OUTGOING";
    PartialSpannerDirection[PartialSpannerDirection["BOTH"] = 2] = "BOTH";
})(PartialSpannerDirection || (PartialSpannerDirection = {}));
export var ChordStylePreset;
(function (ChordStylePreset) {
    ChordStylePreset[ChordStylePreset["STANDARD"] = 0] = "STANDARD";
    ChordStylePreset[ChordStylePreset["JAZZ"] = 1] = "JAZZ";
    ChordStylePreset[ChordStylePreset["LEGACY"] = 2] = "LEGACY";
    ChordStylePreset[ChordStylePreset["CUSTOM"] = 3] = "CUSTOM";
})(ChordStylePreset || (ChordStylePreset = {}));
export var DisplayCapoChordType;
(function (DisplayCapoChordType) {
    DisplayCapoChordType[DisplayCapoChordType["CONCERT"] = 0] = "CONCERT";
    DisplayCapoChordType[DisplayCapoChordType["BOTH"] = 1] = "BOTH";
    DisplayCapoChordType[DisplayCapoChordType["TRANSPOSED"] = 2] = "TRANSPOSED";
})(DisplayCapoChordType || (DisplayCapoChordType = {}));
export var ParenthesesMode;
(function (ParenthesesMode) {
    ParenthesesMode[ParenthesesMode["NONE"] = 0] = "NONE";
    ParenthesesMode[ParenthesesMode["LEFT"] = 1] = "LEFT";
    ParenthesesMode[ParenthesesMode["RIGHT"] = 2] = "RIGHT";
    ParenthesesMode[ParenthesesMode["BOTH"] = 3] = "BOTH";
})(ParenthesesMode || (ParenthesesMode = {}));
export var RepeatPlayCountPreset;
(function (RepeatPlayCountPreset) {
    RepeatPlayCountPreset[RepeatPlayCountPreset["X_N"] = 0] = "X_N";
    RepeatPlayCountPreset[RepeatPlayCountPreset["N_X"] = 1] = "N_X";
    RepeatPlayCountPreset[RepeatPlayCountPreset["PLAY_N_TIMES"] = 2] = "PLAY_N_TIMES";
    RepeatPlayCountPreset[RepeatPlayCountPreset["N_REPEATS"] = 3] = "N_REPEATS";
})(RepeatPlayCountPreset || (RepeatPlayCountPreset = {}));
export var TextStyleType;
(function (TextStyleType) {
    TextStyleType[TextStyleType["DEFAULT"] = 0] = "DEFAULT";
    TextStyleType[TextStyleType["TITLE"] = 1] = "TITLE";
    TextStyleType[TextStyleType["SUBTITLE"] = 2] = "SUBTITLE";
    TextStyleType[TextStyleType["COMPOSER"] = 3] = "COMPOSER";
    TextStyleType[TextStyleType["LYRICIST"] = 4] = "LYRICIST";
    TextStyleType[TextStyleType["TRANSLATOR"] = 5] = "TRANSLATOR";
    TextStyleType[TextStyleType["FRAME"] = 6] = "FRAME";
    TextStyleType[TextStyleType["INSTRUMENT_EXCERPT"] = 7] = "INSTRUMENT_EXCERPT";
    TextStyleType[TextStyleType["INSTRUMENT_LONG"] = 8] = "INSTRUMENT_LONG";
    TextStyleType[TextStyleType["INSTRUMENT_SHORT"] = 9] = "INSTRUMENT_SHORT";
    TextStyleType[TextStyleType["INSTRUMENT_CHANGE"] = 10] = "INSTRUMENT_CHANGE";
    TextStyleType[TextStyleType["HEADER"] = 11] = "HEADER";
    TextStyleType[TextStyleType["FOOTER"] = 12] = "FOOTER";
    TextStyleType[TextStyleType["COPYRIGHT"] = 13] = "COPYRIGHT";
    TextStyleType[TextStyleType["PAGE_NUMBER"] = 14] = "PAGE_NUMBER";
    TextStyleType[TextStyleType["MEASURE_NUMBER"] = 15] = "MEASURE_NUMBER";
    TextStyleType[TextStyleType["MEASURE_NUMBER_ALTERNATE"] = 16] = "MEASURE_NUMBER_ALTERNATE";
    TextStyleType[TextStyleType["MMREST_RANGE"] = 17] = "MMREST_RANGE";
    TextStyleType[TextStyleType["TEMPO"] = 18] = "TEMPO";
    TextStyleType[TextStyleType["TEMPO_CHANGE"] = 19] = "TEMPO_CHANGE";
    TextStyleType[TextStyleType["METRONOME"] = 20] = "METRONOME";
    TextStyleType[TextStyleType["REPEAT_PLAY_COUNT"] = 21] = "REPEAT_PLAY_COUNT";
    TextStyleType[TextStyleType["REPEAT_LEFT"] = 22] = "REPEAT_LEFT";
    TextStyleType[TextStyleType["REPEAT_RIGHT"] = 23] = "REPEAT_RIGHT";
    TextStyleType[TextStyleType["REHEARSAL_MARK"] = 24] = "REHEARSAL_MARK";
    TextStyleType[TextStyleType["SYSTEM"] = 25] = "SYSTEM";
    TextStyleType[TextStyleType["STAFF"] = 26] = "STAFF";
    TextStyleType[TextStyleType["EXPRESSION"] = 27] = "EXPRESSION";
    TextStyleType[TextStyleType["DYNAMICS"] = 28] = "DYNAMICS";
    TextStyleType[TextStyleType["HAIRPIN"] = 29] = "HAIRPIN";
    TextStyleType[TextStyleType["LYRICS_ODD"] = 30] = "LYRICS_ODD";
    TextStyleType[TextStyleType["LYRICS_EVEN"] = 31] = "LYRICS_EVEN";
    TextStyleType[TextStyleType["HARMONY_A"] = 32] = "HARMONY_A";
    TextStyleType[TextStyleType["HARMONY_B"] = 33] = "HARMONY_B";
    TextStyleType[TextStyleType["HARMONY_ROMAN"] = 34] = "HARMONY_ROMAN";
    TextStyleType[TextStyleType["HARMONY_NASHVILLE"] = 35] = "HARMONY_NASHVILLE";
    TextStyleType[TextStyleType["TUPLET"] = 36] = "TUPLET";
    TextStyleType[TextStyleType["ARTICULATION"] = 37] = "ARTICULATION";
    TextStyleType[TextStyleType["STICKING"] = 38] = "STICKING";
    TextStyleType[TextStyleType["FINGERING"] = 39] = "FINGERING";
    TextStyleType[TextStyleType["TAB_FRET_NUMBER"] = 40] = "TAB_FRET_NUMBER";
    TextStyleType[TextStyleType["LH_GUITAR_FINGERING"] = 41] = "LH_GUITAR_FINGERING";
    TextStyleType[TextStyleType["RH_GUITAR_FINGERING"] = 42] = "RH_GUITAR_FINGERING";
    TextStyleType[TextStyleType["HAMMER_ON_PULL_OFF"] = 43] = "HAMMER_ON_PULL_OFF";
    TextStyleType[TextStyleType["STRING_NUMBER"] = 44] = "STRING_NUMBER";
    TextStyleType[TextStyleType["STRING_TUNINGS"] = 45] = "STRING_TUNINGS";
    TextStyleType[TextStyleType["FRET_DIAGRAM_FINGERING"] = 46] = "FRET_DIAGRAM_FINGERING";
    TextStyleType[TextStyleType["FRET_DIAGRAM_FRET_NUMBER"] = 47] = "FRET_DIAGRAM_FRET_NUMBER";
    TextStyleType[TextStyleType["HARP_PEDAL_DIAGRAM"] = 48] = "HARP_PEDAL_DIAGRAM";
    TextStyleType[TextStyleType["HARP_PEDAL_TEXT_DIAGRAM"] = 49] = "HARP_PEDAL_TEXT_DIAGRAM";
    TextStyleType[TextStyleType["TEXTLINE"] = 50] = "TEXTLINE";
    TextStyleType[TextStyleType["SYSTEM_TEXTLINE"] = 51] = "SYSTEM_TEXTLINE";
    TextStyleType[TextStyleType["NOTELINE"] = 52] = "NOTELINE";
    TextStyleType[TextStyleType["VOLTA"] = 53] = "VOLTA";
    TextStyleType[TextStyleType["OTTAVA"] = 54] = "OTTAVA";
    TextStyleType[TextStyleType["GLISSANDO"] = 55] = "GLISSANDO";
    TextStyleType[TextStyleType["PEDAL"] = 56] = "PEDAL";
    TextStyleType[TextStyleType["BEND"] = 57] = "BEND";
    TextStyleType[TextStyleType["LET_RING"] = 58] = "LET_RING";
    TextStyleType[TextStyleType["WHAMMY_BAR"] = 59] = "WHAMMY_BAR";
    TextStyleType[TextStyleType["PALM_MUTE"] = 60] = "PALM_MUTE";
    TextStyleType[TextStyleType["USER1"] = 61] = "USER1";
    TextStyleType[TextStyleType["USER2"] = 62] = "USER2";
    TextStyleType[TextStyleType["USER3"] = 63] = "USER3";
    TextStyleType[TextStyleType["USER4"] = 64] = "USER4";
    TextStyleType[TextStyleType["USER5"] = 65] = "USER5";
    TextStyleType[TextStyleType["USER6"] = 66] = "USER6";
    TextStyleType[TextStyleType["USER7"] = 67] = "USER7";
    TextStyleType[TextStyleType["USER8"] = 68] = "USER8";
    TextStyleType[TextStyleType["USER9"] = 69] = "USER9";
    TextStyleType[TextStyleType["USER10"] = 70] = "USER10";
    TextStyleType[TextStyleType["USER11"] = 71] = "USER11";
    TextStyleType[TextStyleType["USER12"] = 72] = "USER12";
    TextStyleType[TextStyleType["TEXT_TYPES"] = 73] = "TEXT_TYPES";
    TextStyleType[TextStyleType["IGNORED_TYPES"] = 74] = "IGNORED_TYPES";
})(TextStyleType || (TextStyleType = {}));
export var FontStyle;
(function (FontStyle) {
    FontStyle[FontStyle["Undefined"] = -1] = "Undefined";
    FontStyle[FontStyle["Normal"] = 0] = "Normal";
    FontStyle[FontStyle["Bold"] = 1] = "Bold";
    FontStyle[FontStyle["Italic"] = 2] = "Italic";
    FontStyle[FontStyle["Underline"] = 4] = "Underline";
    FontStyle[FontStyle["Strike"] = 8] = "Strike";
})(FontStyle || (FontStyle = {}));
export var PlayingTechniqueType;
(function (PlayingTechniqueType) {
    PlayingTechniqueType[PlayingTechniqueType["Undefined"] = -1] = "Undefined";
    PlayingTechniqueType[PlayingTechniqueType["Natural"] = 0] = "Natural";
    PlayingTechniqueType[PlayingTechniqueType["Pizzicato"] = 1] = "Pizzicato";
    PlayingTechniqueType[PlayingTechniqueType["Open"] = 2] = "Open";
    PlayingTechniqueType[PlayingTechniqueType["Mute"] = 3] = "Mute";
    PlayingTechniqueType[PlayingTechniqueType["Tremolo"] = 4] = "Tremolo";
    PlayingTechniqueType[PlayingTechniqueType["Detache"] = 5] = "Detache";
    PlayingTechniqueType[PlayingTechniqueType["Martele"] = 6] = "Martele";
    PlayingTechniqueType[PlayingTechniqueType["ColLegno"] = 7] = "ColLegno";
    PlayingTechniqueType[PlayingTechniqueType["SulPonticello"] = 8] = "SulPonticello";
    PlayingTechniqueType[PlayingTechniqueType["SulTasto"] = 9] = "SulTasto";
    PlayingTechniqueType[PlayingTechniqueType["Vibrato"] = 10] = "Vibrato";
    PlayingTechniqueType[PlayingTechniqueType["Legato"] = 11] = "Legato";
    PlayingTechniqueType[PlayingTechniqueType["Distortion"] = 12] = "Distortion";
    PlayingTechniqueType[PlayingTechniqueType["Overdrive"] = 13] = "Overdrive";
    PlayingTechniqueType[PlayingTechniqueType["Harmonics"] = 14] = "Harmonics";
    PlayingTechniqueType[PlayingTechniqueType["JazzTone"] = 15] = "JazzTone";
    PlayingTechniqueType[PlayingTechniqueType["HandbellsSwing"] = 16] = "HandbellsSwing";
    PlayingTechniqueType[PlayingTechniqueType["HandbellsSwingUp"] = 17] = "HandbellsSwingUp";
    PlayingTechniqueType[PlayingTechniqueType["HandbellsSwingDown"] = 18] = "HandbellsSwingDown";
    PlayingTechniqueType[PlayingTechniqueType["HandbellsEcho1"] = 19] = "HandbellsEcho1";
    PlayingTechniqueType[PlayingTechniqueType["HandbellsEcho2"] = 20] = "HandbellsEcho2";
    PlayingTechniqueType[PlayingTechniqueType["HandbellsDamp"] = 21] = "HandbellsDamp";
    PlayingTechniqueType[PlayingTechniqueType["HandbellsLV"] = 22] = "HandbellsLV";
    PlayingTechniqueType[PlayingTechniqueType["HandbellsR"] = 23] = "HandbellsR";
})(PlayingTechniqueType || (PlayingTechniqueType = {}));
export var GradualTempoChangeType;
(function (GradualTempoChangeType) {
    GradualTempoChangeType[GradualTempoChangeType["Undefined"] = -1] = "Undefined";
    GradualTempoChangeType[GradualTempoChangeType["Accelerando"] = 0] = "Accelerando";
    GradualTempoChangeType[GradualTempoChangeType["Allargando"] = 1] = "Allargando";
    GradualTempoChangeType[GradualTempoChangeType["Calando"] = 2] = "Calando";
    GradualTempoChangeType[GradualTempoChangeType["Lentando"] = 3] = "Lentando";
    GradualTempoChangeType[GradualTempoChangeType["Morendo"] = 4] = "Morendo";
    GradualTempoChangeType[GradualTempoChangeType["Precipitando"] = 5] = "Precipitando";
    GradualTempoChangeType[GradualTempoChangeType["Rallentando"] = 6] = "Rallentando";
    GradualTempoChangeType[GradualTempoChangeType["Ritardando"] = 7] = "Ritardando";
    GradualTempoChangeType[GradualTempoChangeType["Smorzando"] = 8] = "Smorzando";
    GradualTempoChangeType[GradualTempoChangeType["Sostenuto"] = 9] = "Sostenuto";
    GradualTempoChangeType[GradualTempoChangeType["Stringendo"] = 10] = "Stringendo";
})(GradualTempoChangeType || (GradualTempoChangeType = {}));
export var ChangeMethod;
(function (ChangeMethod) {
    ChangeMethod[ChangeMethod["NORMAL"] = 0] = "NORMAL";
    ChangeMethod[ChangeMethod["EXPONENTIAL"] = 1] = "EXPONENTIAL";
    ChangeMethod[ChangeMethod["EASE_IN"] = 2] = "EASE_IN";
    ChangeMethod[ChangeMethod["EASE_OUT"] = 3] = "EASE_OUT";
    ChangeMethod[ChangeMethod["EASE_IN_OUT"] = 4] = "EASE_IN_OUT";
})(ChangeMethod || (ChangeMethod = {}));
export var ChangeDirection;
(function (ChangeDirection) {
    ChangeDirection[ChangeDirection["INCREASING"] = 0] = "INCREASING";
    ChangeDirection[ChangeDirection["DECREASING"] = 1] = "DECREASING";
})(ChangeDirection || (ChangeDirection = {}));
export var AccidentalRole;
(function (AccidentalRole) {
    AccidentalRole[AccidentalRole["AUTO"] = 0] = "AUTO";
    AccidentalRole[AccidentalRole["USER"] = 1] = "USER";
})(AccidentalRole || (AccidentalRole = {}));
export var AccidentalVal;
(function (AccidentalVal) {
    AccidentalVal[AccidentalVal["SHARP3"] = 3] = "SHARP3";
    AccidentalVal[AccidentalVal["SHARP2"] = 2] = "SHARP2";
    AccidentalVal[AccidentalVal["SHARP"] = 1] = "SHARP";
    AccidentalVal[AccidentalVal["NATURAL"] = 0] = "NATURAL";
    AccidentalVal[AccidentalVal["FLAT"] = -1] = "FLAT";
    AccidentalVal[AccidentalVal["FLAT2"] = -2] = "FLAT2";
    AccidentalVal[AccidentalVal["FLAT3"] = -3] = "FLAT3";
    AccidentalVal[AccidentalVal["MIN"] = -3] = "MIN";
    AccidentalVal[AccidentalVal["MAX"] = 3] = "MAX";
})(AccidentalVal || (AccidentalVal = {}));
export var KeySigNatural;
(function (KeySigNatural) {
    KeySigNatural[KeySigNatural["NONE"] = 0] = "NONE";
    KeySigNatural[KeySigNatural["BEFORE"] = 1] = "BEFORE";
    KeySigNatural[KeySigNatural["AFTER"] = 2] = "AFTER";
})(KeySigNatural || (KeySigNatural = {}));
export var CourtesyBarlineMode;
(function (CourtesyBarlineMode) {
    CourtesyBarlineMode[CourtesyBarlineMode["ALWAYS_SINGLE"] = 0] = "ALWAYS_SINGLE";
    CourtesyBarlineMode[CourtesyBarlineMode["ALWAYS_DOUBLE"] = 1] = "ALWAYS_DOUBLE";
    CourtesyBarlineMode[CourtesyBarlineMode["DOUBLE_BEFORE_COURTESY"] = 2] = "DOUBLE_BEFORE_COURTESY";
})(CourtesyBarlineMode || (CourtesyBarlineMode = {}));
export var FermataType;
(function (FermataType) {
    FermataType[FermataType["Undefined"] = -1] = "Undefined";
    FermataType[FermataType["VeryShort"] = 0] = "VeryShort";
    FermataType[FermataType["Short"] = 1] = "Short";
    FermataType[FermataType["ShortHenze"] = 2] = "ShortHenze";
    FermataType[FermataType["Normal"] = 3] = "Normal";
    FermataType[FermataType["Long"] = 4] = "Long";
    FermataType[FermataType["LongHenze"] = 5] = "LongHenze";
    FermataType[FermataType["VeryLong"] = 6] = "VeryLong";
})(FermataType || (FermataType = {}));
export var ChordLineType;
(function (ChordLineType) {
    ChordLineType[ChordLineType["NOTYPE"] = 0] = "NOTYPE";
    ChordLineType[ChordLineType["FALL"] = 1] = "FALL";
    ChordLineType[ChordLineType["DOIT"] = 2] = "DOIT";
    ChordLineType[ChordLineType["PLOP"] = 3] = "PLOP";
    ChordLineType[ChordLineType["SCOOP"] = 4] = "SCOOP";
})(ChordLineType || (ChordLineType = {}));
export var SlurStyleType;
(function (SlurStyleType) {
    SlurStyleType[SlurStyleType["Undefined"] = -1] = "Undefined";
    SlurStyleType[SlurStyleType["Solid"] = 0] = "Solid";
    SlurStyleType[SlurStyleType["Dotted"] = 1] = "Dotted";
    SlurStyleType[SlurStyleType["Dashed"] = 2] = "Dashed";
    SlurStyleType[SlurStyleType["WideDashed"] = 3] = "WideDashed";
})(SlurStyleType || (SlurStyleType = {}));
export var TappingHand;
(function (TappingHand) {
    TappingHand[TappingHand["INVALID"] = -1] = "INVALID";
    TappingHand[TappingHand["LEFT"] = 0] = "LEFT";
    TappingHand[TappingHand["RIGHT"] = 1] = "RIGHT";
})(TappingHand || (TappingHand = {}));
export var LHTappingSymbol;
(function (LHTappingSymbol) {
    LHTappingSymbol[LHTappingSymbol["DOT"] = 0] = "DOT";
    LHTappingSymbol[LHTappingSymbol["CIRCLED_T"] = 1] = "CIRCLED_T";
})(LHTappingSymbol || (LHTappingSymbol = {}));
export var RHTappingSymbol;
(function (RHTappingSymbol) {
    RHTappingSymbol[RHTappingSymbol["T"] = 0] = "T";
    RHTappingSymbol[RHTappingSymbol["PLUS"] = 1] = "PLUS";
})(RHTappingSymbol || (RHTappingSymbol = {}));
export var LHTappingShowItems;
(function (LHTappingShowItems) {
    LHTappingShowItems[LHTappingShowItems["HALF_SLUR"] = 0] = "HALF_SLUR";
    LHTappingShowItems[LHTappingShowItems["SYMBOL"] = 1] = "SYMBOL";
    LHTappingShowItems[LHTappingShowItems["BOTH"] = 2] = "BOTH";
})(LHTappingShowItems || (LHTappingShowItems = {}));
export var TremoloType;
(function (TremoloType) {
    TremoloType[TremoloType["INVALID_TREMOLO"] = -1] = "INVALID_TREMOLO";
    TremoloType[TremoloType["R8"] = 0] = "R8";
    TremoloType[TremoloType["R16"] = 1] = "R16";
    TremoloType[TremoloType["R32"] = 2] = "R32";
    TremoloType[TremoloType["R64"] = 3] = "R64";
    TremoloType[TremoloType["BUZZ_ROLL"] = 4] = "BUZZ_ROLL";
    TremoloType[TremoloType["C8"] = 5] = "C8";
    TremoloType[TremoloType["C16"] = 6] = "C16";
    TremoloType[TremoloType["C32"] = 7] = "C32";
    TremoloType[TremoloType["C64"] = 8] = "C64";
})(TremoloType || (TremoloType = {}));
export var TremoloStyle;
(function (TremoloStyle) {
    TremoloStyle[TremoloStyle["DEFAULT"] = 0] = "DEFAULT";
    TremoloStyle[TremoloStyle["TRADITIONAL"] = 1] = "TRADITIONAL";
    TremoloStyle[TremoloStyle["TRADITIONAL_ALTERNATE"] = 2] = "TRADITIONAL_ALTERNATE";
})(TremoloStyle || (TremoloStyle = {}));
export var TremoloChordType;
(function (TremoloChordType) {
    TremoloChordType[TremoloChordType["TremoloNone"] = 0] = "TremoloNone";
    TremoloChordType[TremoloChordType["TremoloSingle"] = 1] = "TremoloSingle";
    TremoloChordType[TremoloChordType["TremoloFirstChord"] = 2] = "TremoloFirstChord";
    TremoloChordType[TremoloChordType["TremoloSecondChord"] = 3] = "TremoloSecondChord";
})(TremoloChordType || (TremoloChordType = {}));
export var BracketType;
(function (BracketType) {
    BracketType[BracketType["NORMAL"] = 0] = "NORMAL";
    BracketType[BracketType["BRACE"] = 1] = "BRACE";
    BracketType[BracketType["SQUARE"] = 2] = "SQUARE";
    BracketType[BracketType["LINE"] = 3] = "LINE";
    BracketType[BracketType["NO_BRACKET"] = -1] = "NO_BRACKET";
})(BracketType || (BracketType = {}));
export var GlissandoType;
(function (GlissandoType) {
    GlissandoType[GlissandoType["STRAIGHT"] = 0] = "STRAIGHT";
    GlissandoType[GlissandoType["WAVY"] = 1] = "WAVY";
})(GlissandoType || (GlissandoType = {}));
export var JumpType;
(function (JumpType) {
    JumpType[JumpType["DC"] = 0] = "DC";
    JumpType[JumpType["DC_AL_FINE"] = 1] = "DC_AL_FINE";
    JumpType[JumpType["DC_AL_CODA"] = 2] = "DC_AL_CODA";
    JumpType[JumpType["DS_AL_CODA"] = 3] = "DS_AL_CODA";
    JumpType[JumpType["DS_AL_FINE"] = 4] = "DS_AL_FINE";
    JumpType[JumpType["DS"] = 5] = "DS";
    JumpType[JumpType["DC_AL_DBLCODA"] = 6] = "DC_AL_DBLCODA";
    JumpType[JumpType["DS_AL_DBLCODA"] = 7] = "DS_AL_DBLCODA";
    JumpType[JumpType["DSS"] = 8] = "DSS";
    JumpType[JumpType["DSS_AL_CODA"] = 9] = "DSS_AL_CODA";
    JumpType[JumpType["DSS_AL_DBLCODA"] = 10] = "DSS_AL_DBLCODA";
    JumpType[JumpType["DSS_AL_FINE"] = 11] = "DSS_AL_FINE";
    JumpType[JumpType["USER"] = 12] = "USER";
})(JumpType || (JumpType = {}));
export var MarkerType;
(function (MarkerType) {
    MarkerType[MarkerType["SEGNO"] = 0] = "SEGNO";
    MarkerType[MarkerType["VARSEGNO"] = 1] = "VARSEGNO";
    MarkerType[MarkerType["CODA"] = 2] = "CODA";
    MarkerType[MarkerType["VARCODA"] = 3] = "VARCODA";
    MarkerType[MarkerType["CODETTA"] = 4] = "CODETTA";
    MarkerType[MarkerType["FINE"] = 5] = "FINE";
    MarkerType[MarkerType["TOCODA"] = 6] = "TOCODA";
    MarkerType[MarkerType["TOCODASYM"] = 7] = "TOCODASYM";
    MarkerType[MarkerType["DA_CODA"] = 8] = "DA_CODA";
    MarkerType[MarkerType["DA_DBLCODA"] = 9] = "DA_DBLCODA";
    MarkerType[MarkerType["USER"] = 10] = "USER";
})(MarkerType || (MarkerType = {}));
export var StaffGroup;
(function (StaffGroup) {
    StaffGroup[StaffGroup["STANDARD"] = 0] = "STANDARD";
    StaffGroup[StaffGroup["PERCUSSION"] = 1] = "PERCUSSION";
    StaffGroup[StaffGroup["TAB"] = 2] = "TAB";
})(StaffGroup || (StaffGroup = {}));
// C++ dom/guitarbend.h
export var GuitarBendType;
(function (GuitarBendType) {
    GuitarBendType[GuitarBendType["BEND"] = 0] = "BEND";
    GuitarBendType[GuitarBendType["PRE_BEND"] = 1] = "PRE_BEND";
    GuitarBendType[GuitarBendType["GRACE_NOTE_BEND"] = 2] = "GRACE_NOTE_BEND";
    GuitarBendType[GuitarBendType["SLIGHT_BEND"] = 3] = "SLIGHT_BEND";
    GuitarBendType[GuitarBendType["DIVE"] = 4] = "DIVE";
    GuitarBendType[GuitarBendType["PRE_DIVE"] = 5] = "PRE_DIVE";
    GuitarBendType[GuitarBendType["DIP"] = 6] = "DIP";
    GuitarBendType[GuitarBendType["SCOOP"] = 7] = "SCOOP";
})(GuitarBendType || (GuitarBendType = {}));
// C++ dom/guitarbend.h
export var GuitarBendShowHoldLine;
(function (GuitarBendShowHoldLine) {
    GuitarBendShowHoldLine[GuitarBendShowHoldLine["AUTO"] = 0] = "AUTO";
    GuitarBendShowHoldLine[GuitarBendShowHoldLine["SHOW"] = 1] = "SHOW";
    GuitarBendShowHoldLine[GuitarBendShowHoldLine["HIDE"] = 2] = "HIDE";
})(GuitarBendShowHoldLine || (GuitarBendShowHoldLine = {}));
export var TrillType;
(function (TrillType) {
    TrillType[TrillType["TRILL_LINE"] = 0] = "TRILL_LINE";
    TrillType[TrillType["UPPRALL_LINE"] = 1] = "UPPRALL_LINE";
    TrillType[TrillType["DOWNPRALL_LINE"] = 2] = "DOWNPRALL_LINE";
    TrillType[TrillType["PRALLPRALL_LINE"] = 3] = "PRALLPRALL_LINE";
})(TrillType || (TrillType = {}));
export var VibratoType;
(function (VibratoType) {
    VibratoType[VibratoType["NONE"] = -1] = "NONE";
    VibratoType[VibratoType["GUITAR_VIBRATO"] = 0] = "GUITAR_VIBRATO";
    VibratoType[VibratoType["GUITAR_VIBRATO_WIDE"] = 1] = "GUITAR_VIBRATO_WIDE";
    VibratoType[VibratoType["VIBRATO_SAWTOOTH"] = 2] = "VIBRATO_SAWTOOTH";
    VibratoType[VibratoType["VIBRATO_SAWTOOTH_WIDE"] = 3] = "VIBRATO_SAWTOOTH_WIDE";
})(VibratoType || (VibratoType = {}));
export var ArticulationTextType;
(function (ArticulationTextType) {
    ArticulationTextType[ArticulationTextType["NO_TEXT"] = 0] = "NO_TEXT";
    ArticulationTextType[ArticulationTextType["SLAP"] = 1] = "SLAP";
    ArticulationTextType[ArticulationTextType["POP"] = 2] = "POP";
    ArticulationTextType[ArticulationTextType["TD"] = 3] = "TD";
    ArticulationTextType[ArticulationTextType["BD"] = 4] = "BD";
    ArticulationTextType[ArticulationTextType["RT"] = 5] = "RT";
    ArticulationTextType[ArticulationTextType["PL"] = 6] = "PL";
    ArticulationTextType[ArticulationTextType["SB"] = 7] = "SB";
    ArticulationTextType[ArticulationTextType["VIB"] = 8] = "VIB";
})(ArticulationTextType || (ArticulationTextType = {}));
export var LyricsSyllabic;
(function (LyricsSyllabic) {
    LyricsSyllabic[LyricsSyllabic["SINGLE"] = 0] = "SINGLE";
    LyricsSyllabic[LyricsSyllabic["BEGIN"] = 1] = "BEGIN";
    LyricsSyllabic[LyricsSyllabic["END"] = 2] = "END";
    LyricsSyllabic[LyricsSyllabic["MIDDLE"] = 3] = "MIDDLE";
})(LyricsSyllabic || (LyricsSyllabic = {}));
export var LyricsDashSystemStart;
(function (LyricsDashSystemStart) {
    LyricsDashSystemStart[LyricsDashSystemStart["STANDARD"] = 0] = "STANDARD";
    LyricsDashSystemStart[LyricsDashSystemStart["UNDER_HEADER"] = 1] = "UNDER_HEADER";
    LyricsDashSystemStart[LyricsDashSystemStart["UNDER_FIRST_NOTE"] = 2] = "UNDER_FIRST_NOTE";
})(LyricsDashSystemStart || (LyricsDashSystemStart = {}));
export var NoteLineEndPlacement;
(function (NoteLineEndPlacement) {
    NoteLineEndPlacement[NoteLineEndPlacement["LEFT_EDGE"] = 0] = "LEFT_EDGE";
    NoteLineEndPlacement[NoteLineEndPlacement["OFFSET_ENDS"] = 1] = "OFFSET_ENDS";
})(NoteLineEndPlacement || (NoteLineEndPlacement = {}));
export var SpannerSegmentType;
(function (SpannerSegmentType) {
    SpannerSegmentType[SpannerSegmentType["SINGLE"] = 0] = "SINGLE";
    SpannerSegmentType[SpannerSegmentType["BEGIN"] = 1] = "BEGIN";
    SpannerSegmentType[SpannerSegmentType["MIDDLE"] = 2] = "MIDDLE";
    SpannerSegmentType[SpannerSegmentType["END"] = 3] = "END";
})(SpannerSegmentType || (SpannerSegmentType = {}));
export var TiePlacement;
(function (TiePlacement) {
    TiePlacement[TiePlacement["AUTO"] = 0] = "AUTO";
    TiePlacement[TiePlacement["INSIDE"] = 1] = "INSIDE";
    TiePlacement[TiePlacement["OUTSIDE"] = 2] = "OUTSIDE";
})(TiePlacement || (TiePlacement = {}));
export var TieDotsPlacement;
(function (TieDotsPlacement) {
    TieDotsPlacement[TieDotsPlacement["AUTO"] = 0] = "AUTO";
    TieDotsPlacement[TieDotsPlacement["BEFORE_DOTS"] = 1] = "BEFORE_DOTS";
    TieDotsPlacement[TieDotsPlacement["AFTER_DOTS"] = 2] = "AFTER_DOTS";
})(TieDotsPlacement || (TieDotsPlacement = {}));
export var TimeSigPlacement;
(function (TimeSigPlacement) {
    TimeSigPlacement[TimeSigPlacement["NORMAL"] = 0] = "NORMAL";
    TimeSigPlacement[TimeSigPlacement["ABOVE_STAVES"] = 1] = "ABOVE_STAVES";
    TimeSigPlacement[TimeSigPlacement["ACROSS_STAVES"] = 2] = "ACROSS_STAVES";
})(TimeSigPlacement || (TimeSigPlacement = {}));
export var TimeSigStyle;
(function (TimeSigStyle) {
    TimeSigStyle[TimeSigStyle["NORMAL"] = 0] = "NORMAL";
    TimeSigStyle[TimeSigStyle["NARROW"] = 1] = "NARROW";
    TimeSigStyle[TimeSigStyle["LARGE"] = 2] = "LARGE";
})(TimeSigStyle || (TimeSigStyle = {}));
export var TimeSigVSMargin;
(function (TimeSigVSMargin) {
    TimeSigVSMargin[TimeSigVSMargin["HANG_INTO_MARGIN"] = 0] = "HANG_INTO_MARGIN";
    TimeSigVSMargin[TimeSigVSMargin["RIGHT_ALIGN_TO_BARLINE"] = 1] = "RIGHT_ALIGN_TO_BARLINE";
    TimeSigVSMargin[TimeSigVSMargin["CREATE_SPACE"] = 2] = "CREATE_SPACE";
})(TimeSigVSMargin || (TimeSigVSMargin = {}));
export var NoteSpellingType;
(function (NoteSpellingType) {
    NoteSpellingType[NoteSpellingType["STANDARD"] = 0] = "STANDARD";
    NoteSpellingType[NoteSpellingType["GERMAN"] = 1] = "GERMAN";
    NoteSpellingType[NoteSpellingType["GERMAN_PURE"] = 2] = "GERMAN_PURE";
    NoteSpellingType[NoteSpellingType["SOLFEGGIO"] = 3] = "SOLFEGGIO";
    NoteSpellingType[NoteSpellingType["FRENCH"] = 4] = "FRENCH";
})(NoteSpellingType || (NoteSpellingType = {}));
export var Key;
(function (Key) {
    Key[Key["C_B"] = -7] = "C_B";
    Key[Key["G_B"] = -6] = "G_B";
    Key[Key["D_B"] = -5] = "D_B";
    Key[Key["A_B"] = -4] = "A_B";
    Key[Key["E_B"] = -3] = "E_B";
    Key[Key["B_B"] = -2] = "B_B";
    Key[Key["F"] = -1] = "F";
    Key[Key["C"] = 0] = "C";
    Key[Key["G"] = 1] = "G";
    Key[Key["D"] = 2] = "D";
    Key[Key["A"] = 3] = "A";
    Key[Key["E"] = 4] = "E";
    Key[Key["B"] = 5] = "B";
    Key[Key["F_S"] = 6] = "F_S";
    Key[Key["C_S"] = 7] = "C_S";
    Key[Key["MIN"] = -7] = "MIN";
    Key[Key["MAX"] = 7] = "MAX";
    Key[Key["INVALID"] = -8] = "INVALID";
    Key[Key["NUM_OF"] = 15] = "NUM_OF";
    Key[Key["DELTA_ENHARMONIC"] = 12] = "DELTA_ENHARMONIC";
})(Key || (Key = {}));
export var PreferSharpFlat;
(function (PreferSharpFlat) {
    PreferSharpFlat[PreferSharpFlat["NONE"] = 0] = "NONE";
    PreferSharpFlat[PreferSharpFlat["SHARPS"] = 1] = "SHARPS";
    PreferSharpFlat[PreferSharpFlat["FLATS"] = 2] = "FLATS";
    PreferSharpFlat[PreferSharpFlat["AUTO"] = 3] = "AUTO";
})(PreferSharpFlat || (PreferSharpFlat = {}));
export var CapoTransposeMode;
(function (CapoTransposeMode) {
    CapoTransposeMode[CapoTransposeMode["PLAYBACK_ONLY"] = 0] = "PLAYBACK_ONLY";
    CapoTransposeMode[CapoTransposeMode["STANDARD_ONLY"] = 1] = "STANDARD_ONLY";
    CapoTransposeMode[CapoTransposeMode["TAB_ONLY"] = 2] = "TAB_ONLY";
})(CapoTransposeMode || (CapoTransposeMode = {}));
/** C++ CapoParams (a value type: copy with clone()) */
export class CapoParams {
    ignoredStrings = new Set();
    fretPosition = 0;
    transposeMode = CapoTransposeMode.PLAYBACK_ONLY;
    active = false;
    clone() {
        const p = new CapoParams();
        p.ignoredStrings = new Set(this.ignoredStrings);
        p.fretPosition = this.fretPosition;
        p.transposeMode = this.transposeMode;
        p.active = this.active;
        return p;
    }
}
// ========================================
// Structs
// ========================================
export class Align {
    horizontal;
    vertical;
    constructor(horizontal = AlignH.LEFT, vertical = AlignV.TOP) {
        this.horizontal = horizontal;
        this.vertical = vertical;
    }
    clone() { return new Align(this.horizontal, this.vertical); }
    equals(a) { return a.horizontal === this.horizontal && a.vertical === this.vertical; }
}
export class DurationTypeWithDots {
    type;
    dots;
    constructor(type = DurationType.V_INVALID, dots = 0) {
        this.type = type;
        this.dots = dots;
    }
    equals(o) { return o.type === this.type && o.dots === this.dots; }
}
export class OrnamentInterval {
    step;
    type;
    constructor(step = IntervalStep.SECOND, type = IntervalType.AUTO) {
        this.step = step;
        this.type = type;
    }
    equals(o) { return o.step === this.step && o.type === this.type; }
    static isPerfectStep(step) {
        return step === IntervalStep.UNISON || step === IntervalStep.FOURTH || step === IntervalStep.FIFTH || step === IntervalStep.OCTAVE;
    }
    isPerfect() { return OrnamentInterval.isPerfectStep(this.step); }
}
export function isTremoloTwoChord(type) {
    return type >= TremoloType.C8;
}
export const STAFF_GROUP_MAX = StaffGroup.TAB + 1;
// FontStyle flag helpers
export function fontStyleHas(a, b) { return (a & b) !== 0; }
export function fontStyleAdd(a, b) { return (a | b); }
export function fontStyleRemove(a, b) { return (a & ~b); }
// ========================================
// mscore.h
// ========================================
export const VOICES = 4;
export function staff2track(staffIdx, voiceIdx = 0) {
    return staffIdx !== nidx ? staffIdx * VOICES + voiceIdx : nidx;
}
export function track2staff(track) {
    return track !== nidx ? Math.trunc(track / VOICES) : nidx;
}
export function track2voice(track) {
    return track !== nidx ? track % VOICES : nidx;
}
export function trackZeroVoice(track) {
    return track !== nidx ? Math.trunc(track / VOICES) * VOICES : nidx;
}
export function isUpVoice(voiceIdx) { return !(voiceIdx & 1); }
export function isDownVoice(voiceIdx) { return (voiceIdx & 1) !== 0; }
export const MAX_HEADERS = 3;
export const MAX_FOOTERS = 3;
export const INCH = 25.4; // millimitres per inch
export const PPI = 72.0; // typographical points per inch
export const DPI = 1200;
export const DPMM = DPI / INCH;
export const MAX_STAVES = 4;
export const INVALID_STRING_INDEX = -1;
export const INVALID_FRET_INDEX = -1;
export var OffsetType;
(function (OffsetType) {
    OffsetType[OffsetType["ABS"] = 0] = "ABS";
    OffsetType[OffsetType["SPATIUM"] = 1] = "SPATIUM";
})(OffsetType || (OffsetType = {}));
/** C++ TransposeMode (dom/mscore.h) */
export var TransposeMode;
(function (TransposeMode) {
    TransposeMode[TransposeMode["TO_KEY"] = 0] = "TO_KEY";
    TransposeMode[TransposeMode["BY_INTERVAL"] = 1] = "BY_INTERVAL";
    TransposeMode[TransposeMode["DIATONICALLY"] = 2] = "DIATONICALLY";
    TransposeMode[TransposeMode["UNKNOWN"] = 3] = "UNKNOWN";
})(TransposeMode || (TransposeMode = {}));
export var TransposeDirection;
(function (TransposeDirection) {
    TransposeDirection[TransposeDirection["UP"] = 0] = "UP";
    TransposeDirection[TransposeDirection["DOWN"] = 1] = "DOWN";
    TransposeDirection[TransposeDirection["CLOSEST"] = 2] = "CLOSEST";
    TransposeDirection[TransposeDirection["UNKNOWN"] = 3] = "UNKNOWN";
})(TransposeDirection || (TransposeDirection = {}));
export var UpdateMode;
(function (UpdateMode) {
    UpdateMode[UpdateMode["DoNothing"] = 0] = "DoNothing";
    UpdateMode[UpdateMode["Update"] = 1] = "Update";
    UpdateMode[UpdateMode["UpdateAll"] = 2] = "UpdateAll";
    UpdateMode[UpdateMode["Layout"] = 3] = "Layout";
})(UpdateMode || (UpdateMode = {}));
/** LayoutFlag bits */
export var LayoutFlag;
(function (LayoutFlag) {
    LayoutFlag[LayoutFlag["NO_FLAGS"] = 0] = "NO_FLAGS";
    LayoutFlag[LayoutFlag["PLAY_EVENTS"] = 2] = "PLAY_EVENTS";
    LayoutFlag[LayoutFlag["REBUILD_MIDI_MAPPING"] = 4] = "REBUILD_MIDI_MAPPING";
})(LayoutFlag || (LayoutFlag = {}));
