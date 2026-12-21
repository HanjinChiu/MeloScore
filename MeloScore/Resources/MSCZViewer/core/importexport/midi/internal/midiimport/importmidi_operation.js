/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/midi/internal/midiimport/importmidi_operation.h (namespace MidiOperations: the enums)
 */
// all enums below should have default indexes like 0, 1, 2...
// text names for enum items are in TracksModel class
export var QuantValue;
(function (QuantValue) {
    QuantValue[QuantValue["Q_4"] = 0] = "Q_4";
    QuantValue[QuantValue["Q_8"] = 1] = "Q_8";
    QuantValue[QuantValue["Q_16"] = 2] = "Q_16";
    QuantValue[QuantValue["Q_32"] = 3] = "Q_32";
    QuantValue[QuantValue["Q_64"] = 4] = "Q_64";
    QuantValue[QuantValue["Q_128"] = 5] = "Q_128";
    QuantValue[QuantValue["Q_256"] = 6] = "Q_256";
    QuantValue[QuantValue["Q_512"] = 7] = "Q_512";
    QuantValue[QuantValue["Q_1024"] = 8] = "Q_1024";
    QuantValue[QuantValue["Q_INVALID"] = -1] = "Q_INVALID";
})(QuantValue || (QuantValue = {}));
export var VoiceCount;
(function (VoiceCount) {
    VoiceCount[VoiceCount["V_1"] = 0] = "V_1";
    VoiceCount[VoiceCount["V_2"] = 1] = "V_2";
    VoiceCount[VoiceCount["V_3"] = 2] = "V_3";
    VoiceCount[VoiceCount["V_4"] = 3] = "V_4";
})(VoiceCount || (VoiceCount = {}));
export var Swing;
(function (Swing) {
    Swing[Swing["NONE"] = 0] = "NONE";
    Swing[Swing["SWING"] = 1] = "SWING";
    Swing[Swing["SHUFFLE"] = 2] = "SHUFFLE";
})(Swing || (Swing = {}));
export var TimeSigNumerator;
(function (TimeSigNumerator) {
    TimeSigNumerator[TimeSigNumerator["_2"] = 0] = "_2";
    TimeSigNumerator[TimeSigNumerator["_3"] = 1] = "_3";
    TimeSigNumerator[TimeSigNumerator["_4"] = 2] = "_4";
    TimeSigNumerator[TimeSigNumerator["_5"] = 3] = "_5";
    TimeSigNumerator[TimeSigNumerator["_6"] = 4] = "_6";
    TimeSigNumerator[TimeSigNumerator["_7"] = 5] = "_7";
    TimeSigNumerator[TimeSigNumerator["_9"] = 6] = "_9";
    TimeSigNumerator[TimeSigNumerator["_12"] = 7] = "_12";
    TimeSigNumerator[TimeSigNumerator["_15"] = 8] = "_15";
    TimeSigNumerator[TimeSigNumerator["_21"] = 9] = "_21";
})(TimeSigNumerator || (TimeSigNumerator = {}));
export var TimeSigDenominator;
(function (TimeSigDenominator) {
    TimeSigDenominator[TimeSigDenominator["_2"] = 0] = "_2";
    TimeSigDenominator[TimeSigDenominator["_4"] = 1] = "_4";
    TimeSigDenominator[TimeSigDenominator["_8"] = 2] = "_8";
    TimeSigDenominator[TimeSigDenominator["_16"] = 3] = "_16";
    TimeSigDenominator[TimeSigDenominator["_32"] = 4] = "_32";
})(TimeSigDenominator || (TimeSigDenominator = {}));
