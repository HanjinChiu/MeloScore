/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of parts of src/engraving/dom/mscore.h/.cpp (UpDownMode, the error state: MsError, MScore::setError)
 */
export var UpDownMode;
(function (UpDownMode) {
    UpDownMode[UpDownMode["CHROMATIC"] = 0] = "CHROMATIC";
    UpDownMode[UpDownMode["OCTAVE"] = 1] = "OCTAVE";
    UpDownMode[UpDownMode["DIATONIC"] = 2] = "DIATONIC";
})(UpDownMode || (UpDownMode = {}));
export var MsError;
(function (MsError) {
    MsError[MsError["MS_NO_ERROR"] = 0] = "MS_NO_ERROR";
    MsError[MsError["NO_NOTE_SELECTED"] = 1] = "NO_NOTE_SELECTED";
    MsError[MsError["NO_CHORD_REST_SELECTED"] = 2] = "NO_CHORD_REST_SELECTED";
    MsError[MsError["NO_LYRICS_SELECTED"] = 3] = "NO_LYRICS_SELECTED";
    MsError[MsError["NO_NOTE_REST_SELECTED"] = 4] = "NO_NOTE_REST_SELECTED";
    MsError[MsError["NO_FLIPPABLE_SELECTED"] = 5] = "NO_FLIPPABLE_SELECTED";
    MsError[MsError["NO_MEASURE_SELECTED"] = 6] = "NO_MEASURE_SELECTED";
    MsError[MsError["NO_STAFF_SELECTED"] = 7] = "NO_STAFF_SELECTED";
    MsError[MsError["NO_NOTE_FIGUREDBASS_SELECTED"] = 8] = "NO_NOTE_FIGUREDBASS_SELECTED";
    MsError[MsError["NO_NOTE_REST_HARMONY_SELECTED"] = 9] = "NO_NOTE_REST_HARMONY_SELECTED";
    MsError[MsError["CANNOT_INSERT_TUPLET"] = 10] = "CANNOT_INSERT_TUPLET";
    MsError[MsError["CANNOT_SPLIT_TUPLET"] = 11] = "CANNOT_SPLIT_TUPLET";
    MsError[MsError["CANNOT_SPLIT_MEASURE_FIRST_BEAT"] = 12] = "CANNOT_SPLIT_MEASURE_FIRST_BEAT";
    MsError[MsError["CANNOT_SPLIT_MEASURE_TUPLET"] = 13] = "CANNOT_SPLIT_MEASURE_TUPLET";
    MsError[MsError["INSUFFICIENT_MEASURES"] = 14] = "INSUFFICIENT_MEASURES";
    MsError[MsError["CANNOT_SPLIT_MEASURE_REPEAT"] = 15] = "CANNOT_SPLIT_MEASURE_REPEAT";
    MsError[MsError["CANNOT_SPLIT_MEASURE_TOO_SHORT"] = 16] = "CANNOT_SPLIT_MEASURE_TOO_SHORT";
    MsError[MsError["CANNOT_REMOVE_TIME_TUPLET"] = 17] = "CANNOT_REMOVE_TIME_TUPLET";
    MsError[MsError["CANNOT_REMOVE_TIME_MEASURE_REPEAT"] = 18] = "CANNOT_REMOVE_TIME_MEASURE_REPEAT";
    MsError[MsError["NO_DEST"] = 19] = "NO_DEST";
    MsError[MsError["SOURCE_PARTIAL_TUPLET"] = 20] = "SOURCE_PARTIAL_TUPLET";
    MsError[MsError["DEST_TUPLET"] = 21] = "DEST_TUPLET";
    MsError[MsError["TUPLET_CROSSES_BAR"] = 22] = "TUPLET_CROSSES_BAR";
    MsError[MsError["DEST_LOCAL_TIME_SIGNATURE"] = 23] = "DEST_LOCAL_TIME_SIGNATURE";
    MsError[MsError["SOURCE_PARTIAL_TREMOLO"] = 24] = "SOURCE_PARTIAL_TREMOLO";
    MsError[MsError["DEST_TREMOLO"] = 25] = "DEST_TREMOLO";
    MsError[MsError["NO_MIME"] = 26] = "NO_MIME";
    MsError[MsError["DEST_NO_CR"] = 27] = "DEST_NO_CR";
    MsError[MsError["CANNOT_CHANGE_LOCAL_TIMESIG_MEASURE_NOT_EMPTY"] = 28] = "CANNOT_CHANGE_LOCAL_TIMESIG_MEASURE_NOT_EMPTY";
    MsError[MsError["CANNOT_CHANGE_LOCAL_TIMESIG_HAS_EXCERPTS"] = 29] = "CANNOT_CHANGE_LOCAL_TIMESIG_HAS_EXCERPTS";
    MsError[MsError["CORRUPTED_MEASURE"] = 30] = "CORRUPTED_MEASURE";
    MsError[MsError["CANNOT_REMOVE_KEY_SIG"] = 31] = "CANNOT_REMOVE_KEY_SIG";
    MsError[MsError["CANNOT_JOIN_MEASURE_STAFFTYPE_CHANGE"] = 32] = "CANNOT_JOIN_MEASURE_STAFFTYPE_CHANGE";
    MsError[MsError["CANNOT_REPEAT_SELECTION"] = 33] = "CANNOT_REPEAT_SELECTION";
    MsError[MsError["TRANSPOSE_NO_FRET_DIAGRAM"] = 34] = "TRANSPOSE_NO_FRET_DIAGRAM";
    MsError[MsError["CANNOT_EXPLODE_IMPLODE_LOCAL_TIMESIG"] = 35] = "CANNOT_EXPLODE_IMPLODE_LOCAL_TIMESIG";
})(MsError || (MsError = {}));
/** the clipboard formats (C++ mscore.h) */
export const mimeSymbolFormat = 'application/musescore/symbol';
export const mimeSymbolListFormat = 'application/musescore/symbollist';
export const mimeStaffListFormat = 'application/musescore/stafflist';
export class MScore {
    // engravingmodule.cpp: MScore::setNudgeStep(0.1) etc.
    static nudgeStep = 0.1; // cursor key (default 0.1)
    static pedalEventsMinTicks = 1; // set by EngravingModule::onInit
    static nudgeStep10 = 1.0; // Ctrl + cursor key (default 1.0)
    static nudgeStep50 = 0.01; // Alt  + cursor key (default 0.01)
    /** MuseScore's engraving tests: e.g. the excerpts are written into the main file */
    static testMode = false;
    /** test mode: the master score's style is written into the score (WriteScoreHook::onWriteStyle302) */
    static testWriteStyleToScore = true;
    /** C++ MScore::debugMode (e.g. the MusicXML export writes a fixed software/date and no miscellaneous fields) */
    static debugMode = false;
    // the snap-to-grid raster (NotationConfiguration: horizontal/vertical grid size, default 2 per spatium)
    static s_hRaster = 2;
    static s_vRaster = 2;
    static hRaster() { return MScore.s_hRaster; }
    static vRaster() { return MScore.s_vRaster; }
    static setHRaster(val) { MScore.s_hRaster = val; }
    static setVRaster(val) { MScore.s_vRaster = val; }
    static s_error = MsError.MS_NO_ERROR;
    static s_errorIsWarning = false;
    static setError(e, warning = false) {
        MScore.s_error = e;
        MScore.s_errorIsWarning = warning;
    }
    /** C++ MScore::_error */
    static errorValue() { return MScore.s_error; }
    /** C++ MScore::_errorIsWarning */
    static errorIsWarning() { return MScore.s_errorIsWarning; }
}
