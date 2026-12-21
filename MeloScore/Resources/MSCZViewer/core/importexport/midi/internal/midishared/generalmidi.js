/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/midi/internal/midishared/generalmidi.h/.cpp
 */
/** General MIDI Level 1 program numbers */
export var GM1Program;
(function (GM1Program) {
    // 0-7: Piano
    GM1Program[GM1Program["AcousticGrandPiano"] = 0] = "AcousticGrandPiano";
    GM1Program[GM1Program["BrightAcousticPiano"] = 1] = "BrightAcousticPiano";
    GM1Program[GM1Program["ElectricGrandPiano"] = 2] = "ElectricGrandPiano";
    GM1Program[GM1Program["HonkyTonkPiano"] = 3] = "HonkyTonkPiano";
    GM1Program[GM1Program["ElectricPiano1"] = 4] = "ElectricPiano1";
    GM1Program[GM1Program["ElectricPiano2"] = 5] = "ElectricPiano2";
    GM1Program[GM1Program["Harpsichord"] = 6] = "Harpsichord";
    GM1Program[GM1Program["Clavi"] = 7] = "Clavi";
    // 8-15: Chromatic Percussion
    GM1Program[GM1Program["Celesta"] = 8] = "Celesta";
    GM1Program[GM1Program["Glockenspiel"] = 9] = "Glockenspiel";
    GM1Program[GM1Program["MusicBox"] = 10] = "MusicBox";
    GM1Program[GM1Program["Vibraphone"] = 11] = "Vibraphone";
    GM1Program[GM1Program["Marimba"] = 12] = "Marimba";
    GM1Program[GM1Program["Xylophone"] = 13] = "Xylophone";
    GM1Program[GM1Program["TubularBells"] = 14] = "TubularBells";
    GM1Program[GM1Program["Dulcimer"] = 15] = "Dulcimer";
    // 16-23: Organ
    GM1Program[GM1Program["DrawbarOrgan"] = 16] = "DrawbarOrgan";
    GM1Program[GM1Program["PercussiveOrgan"] = 17] = "PercussiveOrgan";
    GM1Program[GM1Program["RockOrgan"] = 18] = "RockOrgan";
    GM1Program[GM1Program["ChurchOrgan"] = 19] = "ChurchOrgan";
    GM1Program[GM1Program["ReedOrgan"] = 20] = "ReedOrgan";
    GM1Program[GM1Program["Accordion"] = 21] = "Accordion";
    GM1Program[GM1Program["Harmonica"] = 22] = "Harmonica";
    GM1Program[GM1Program["TangoAccordion"] = 23] = "TangoAccordion";
    // 24-31: Guitar
    GM1Program[GM1Program["AcousticGuitarNylon"] = 24] = "AcousticGuitarNylon";
    GM1Program[GM1Program["AcousticGuitarSteel"] = 25] = "AcousticGuitarSteel";
    GM1Program[GM1Program["ElectricGuitarJazz"] = 26] = "ElectricGuitarJazz";
    GM1Program[GM1Program["ElectricGuitarClean"] = 27] = "ElectricGuitarClean";
    GM1Program[GM1Program["ElectricGuitarMuted"] = 28] = "ElectricGuitarMuted";
    GM1Program[GM1Program["OverdrivenGuitar"] = 29] = "OverdrivenGuitar";
    GM1Program[GM1Program["DistortionGuitar"] = 30] = "DistortionGuitar";
    GM1Program[GM1Program["GuitarHarmonics"] = 31] = "GuitarHarmonics";
    // 32-39: Bass
    GM1Program[GM1Program["AcousticBass"] = 32] = "AcousticBass";
    GM1Program[GM1Program["ElectricBassFinger"] = 33] = "ElectricBassFinger";
    GM1Program[GM1Program["ElectricBassPick"] = 34] = "ElectricBassPick";
    GM1Program[GM1Program["FretlessBass"] = 35] = "FretlessBass";
    GM1Program[GM1Program["SlapBass1"] = 36] = "SlapBass1";
    GM1Program[GM1Program["SlapBass2"] = 37] = "SlapBass2";
    GM1Program[GM1Program["SynthBass1"] = 38] = "SynthBass1";
    GM1Program[GM1Program["SynthBass2"] = 39] = "SynthBass2";
    // 40-47: Strings
    GM1Program[GM1Program["Violin"] = 40] = "Violin";
    GM1Program[GM1Program["Viola"] = 41] = "Viola";
    GM1Program[GM1Program["Cello"] = 42] = "Cello";
    GM1Program[GM1Program["Contrabass"] = 43] = "Contrabass";
    GM1Program[GM1Program["TremoloStrings"] = 44] = "TremoloStrings";
    GM1Program[GM1Program["PizzicatoStrings"] = 45] = "PizzicatoStrings";
    GM1Program[GM1Program["OrchestralHarp"] = 46] = "OrchestralHarp";
    GM1Program[GM1Program["Timpani"] = 47] = "Timpani";
    // 48-55: Ensemble
    GM1Program[GM1Program["StringEnsemble1"] = 48] = "StringEnsemble1";
    GM1Program[GM1Program["StringEnsemble2"] = 49] = "StringEnsemble2";
    GM1Program[GM1Program["SynthStrings1"] = 50] = "SynthStrings1";
    GM1Program[GM1Program["SynthStrings2"] = 51] = "SynthStrings2";
    GM1Program[GM1Program["ChoirAahs"] = 52] = "ChoirAahs";
    GM1Program[GM1Program["VoiceOohs"] = 53] = "VoiceOohs";
    GM1Program[GM1Program["SynthVoice"] = 54] = "SynthVoice";
    GM1Program[GM1Program["OrchestraHit"] = 55] = "OrchestraHit";
    // 56-63: Brass
    GM1Program[GM1Program["Trumpet"] = 56] = "Trumpet";
    GM1Program[GM1Program["Trombone"] = 57] = "Trombone";
    GM1Program[GM1Program["Tuba"] = 58] = "Tuba";
    GM1Program[GM1Program["MutedTrumpet"] = 59] = "MutedTrumpet";
    GM1Program[GM1Program["FrenchHorn"] = 60] = "FrenchHorn";
    GM1Program[GM1Program["BrassSection"] = 61] = "BrassSection";
    GM1Program[GM1Program["SynthBrass1"] = 62] = "SynthBrass1";
    GM1Program[GM1Program["SynthBrass2"] = 63] = "SynthBrass2";
    // 64-71: Reed
    GM1Program[GM1Program["SopranoSax"] = 64] = "SopranoSax";
    GM1Program[GM1Program["AltoSax"] = 65] = "AltoSax";
    GM1Program[GM1Program["TenorSax"] = 66] = "TenorSax";
    GM1Program[GM1Program["BaritoneSax"] = 67] = "BaritoneSax";
    GM1Program[GM1Program["Oboe"] = 68] = "Oboe";
    GM1Program[GM1Program["EnglishHorn"] = 69] = "EnglishHorn";
    GM1Program[GM1Program["Bassoon"] = 70] = "Bassoon";
    GM1Program[GM1Program["Clarinet"] = 71] = "Clarinet";
    // 72-79: Pipe
    GM1Program[GM1Program["Piccolo"] = 72] = "Piccolo";
    GM1Program[GM1Program["Flute"] = 73] = "Flute";
    GM1Program[GM1Program["Recorder"] = 74] = "Recorder";
    GM1Program[GM1Program["PanFlute"] = 75] = "PanFlute";
    GM1Program[GM1Program["BlownBottle"] = 76] = "BlownBottle";
    GM1Program[GM1Program["Shakuhachi"] = 77] = "Shakuhachi";
    GM1Program[GM1Program["Whistle"] = 78] = "Whistle";
    GM1Program[GM1Program["Ocarina"] = 79] = "Ocarina";
    // 80-87: Synth Lead
    GM1Program[GM1Program["Lead1Square"] = 80] = "Lead1Square";
    GM1Program[GM1Program["Lead2Sawtooth"] = 81] = "Lead2Sawtooth";
    GM1Program[GM1Program["Lead3Calliope"] = 82] = "Lead3Calliope";
    GM1Program[GM1Program["Lead4Chiff"] = 83] = "Lead4Chiff";
    GM1Program[GM1Program["Lead5Charang"] = 84] = "Lead5Charang";
    GM1Program[GM1Program["Lead6Voice"] = 85] = "Lead6Voice";
    GM1Program[GM1Program["Lead7Fifths"] = 86] = "Lead7Fifths";
    GM1Program[GM1Program["Lead8BassAndLead"] = 87] = "Lead8BassAndLead";
    // 88-95: Synth Pad
    GM1Program[GM1Program["Pad1NewAge"] = 88] = "Pad1NewAge";
    GM1Program[GM1Program["Pad2Warm"] = 89] = "Pad2Warm";
    GM1Program[GM1Program["Pad3Polysynth"] = 90] = "Pad3Polysynth";
    GM1Program[GM1Program["Pad4Choir"] = 91] = "Pad4Choir";
    GM1Program[GM1Program["Pad5Bowed"] = 92] = "Pad5Bowed";
    GM1Program[GM1Program["Pad6Metallic"] = 93] = "Pad6Metallic";
    GM1Program[GM1Program["Pad7Halo"] = 94] = "Pad7Halo";
    GM1Program[GM1Program["Pad8Sweep"] = 95] = "Pad8Sweep";
    // 96-103: Synth Effects
    GM1Program[GM1Program["FX1Rain"] = 96] = "FX1Rain";
    GM1Program[GM1Program["FX2Soundtrack"] = 97] = "FX2Soundtrack";
    GM1Program[GM1Program["FX3Crystal"] = 98] = "FX3Crystal";
    GM1Program[GM1Program["FX4Atmosphere"] = 99] = "FX4Atmosphere";
    GM1Program[GM1Program["FX5Brightness"] = 100] = "FX5Brightness";
    GM1Program[GM1Program["FX6Goblins"] = 101] = "FX6Goblins";
    GM1Program[GM1Program["FX7Echoes"] = 102] = "FX7Echoes";
    GM1Program[GM1Program["FX8SciFi"] = 103] = "FX8SciFi";
    // 104-111: Ethnic
    GM1Program[GM1Program["Sitar"] = 104] = "Sitar";
    GM1Program[GM1Program["Banjo"] = 105] = "Banjo";
    GM1Program[GM1Program["Shamisen"] = 106] = "Shamisen";
    GM1Program[GM1Program["Koto"] = 107] = "Koto";
    GM1Program[GM1Program["Kalimba"] = 108] = "Kalimba";
    GM1Program[GM1Program["BagPipe"] = 109] = "BagPipe";
    GM1Program[GM1Program["Fiddle"] = 110] = "Fiddle";
    GM1Program[GM1Program["Shanai"] = 111] = "Shanai";
    // 112-119: Percussive
    GM1Program[GM1Program["TinkleBell"] = 112] = "TinkleBell";
    GM1Program[GM1Program["Agogo"] = 113] = "Agogo";
    GM1Program[GM1Program["SteelDrums"] = 114] = "SteelDrums";
    GM1Program[GM1Program["Woodblock"] = 115] = "Woodblock";
    GM1Program[GM1Program["TaikoDrum"] = 116] = "TaikoDrum";
    GM1Program[GM1Program["MelodicTom"] = 117] = "MelodicTom";
    GM1Program[GM1Program["SynthDrum"] = 118] = "SynthDrum";
    GM1Program[GM1Program["ReverseCymbal"] = 119] = "ReverseCymbal";
    // 120-127: Sound Effects
    GM1Program[GM1Program["GuitarFretNoise"] = 120] = "GuitarFretNoise";
    GM1Program[GM1Program["BreathNoise"] = 121] = "BreathNoise";
    GM1Program[GM1Program["Seashore"] = 122] = "Seashore";
    GM1Program[GM1Program["BirdTweet"] = 123] = "BirdTweet";
    GM1Program[GM1Program["TelephoneRing"] = 124] = "TelephoneRing";
    GM1Program[GM1Program["Helicopter"] = 125] = "Helicopter";
    GM1Program[GM1Program["Applause"] = 126] = "Applause";
    GM1Program[GM1Program["Gunshot"] = 127] = "Gunshot";
})(GM1Program || (GM1Program = {}));
/** std::optional<GM1Program>: null if the value is not a GM1 program */
export function toGm1Program(v) {
    v &= 0xff;
    if (v > 127) {
        return null;
    }
    return v;
}
export function toMidiData(p) {
    return p & 0xff;
}
const GM1_PROGRAM_DATA = [
    "Grand Piano", // AcousticGrandPiano
    "Bright Piano", // BrightAcousticPiano
    "E.Grand", // ElectricGrandPiano
    "Honky-tonk", // HonkyTonkPiano
    "E.Piano", // ElectricPiano1
    "E.Piano 2", // ElectricPiano2
    "Harpsichord", // Harpsichord
    "Clav.", // Clavi
    "Celesta", // Celesta
    "Glockenspiel", // Glockenspiel
    "Music Box", // MusicBox
    "Vibraphone", // Vibraphone
    "Marimba", // Marimba
    "Xylophone", // Xylophone
    "Tubular Bells", // TubularBells
    "Dulcimer", // Dulcimer
    "Drawbar Organ", // DrawbarOrgan
    "Perc. Organ", // PercussiveOrgan
    "Rock Organ", // RockOrgan
    "Church Organ", // ChurchOrgan
    "Reed Organ", // ReedOrgan
    "Akkordion", // Accordion
    "Harmonica", // Harmonica
    "Bandoneon", // TangoAccordion
    "Nylon Gtr.", // AcousticGuitarNylon
    "Steel Gtr.", // AcousticGuitarSteel
    "Jazz Guitar", // ElectricGuitarJazz
    "Clean Guitar", // ElectricGuitarClean
    "Muted Guitar", // ElectricGuitarMuted
    "Overdrive Gtr", // OverdrivenGuitar
    "DistortionGtr", // DistortionGuitar
    "Gtr.Harmonics", // GuitarHarmonics
    "Acoustic Bass", // AcousticBass
    "Fingered Bass", // ElectricBassFinger
    "Picked Bass", // ElectricBassPick
    "Fretless Bass", // FretlessBass
    "Slap Bass 1", // SlapBass1
    "Slap Bass 2", // SlapBass2
    "Synth Bass 1", // SynthBass1
    "Synth Bass 2", // SynthBass2
    "Violin", // Violin
    "Viola", // Viola
    "Cello", // Cello
    "Contrabass", // Contrabass
    "Tremolo Str.", // TremoloStrings
    "PizzicatoStr.", // PizzicatoStrings
    "Harp", // OrchestralHarp
    "Timpani", // Timpani
    "Strings 1", // StringEnsemble1
    "Strings 2", // StringEnsemble2
    "Syn.Strings 1", // SynthStrings1
    "Syn.Strings 2", // SynthStrings2
    "Choir Aahs", // ChoirAahs
    "Voice Oohs", // VoiceOohs
    "Synth Voice", // SynthVoice
    "Orchestra Hit", // OrchestraHit
    "Trumpet", // Trumpet
    "Trombone", // Trombone
    "Tuba", // Tuba
    "Muted Trumpet", // MutedTrumpet
    "French Horn", // FrenchHorn
    "Brass Section", // BrassSection
    "Synth Brass 1", // SynthBrass1
    "Synth Brass 2", // SynthBrass2
    "Soprano Sax", // SopranoSax
    "Alto Sax", // AltoSax
    "Tenor Sax", // TenorSax
    "Baritone Sax", // BaritoneSax
    "Oboe", // Oboe
    "English Horn", // EnglishHorn
    "Bassoon", // Bassoon
    "Clarinet", // Clarinet
    "Piccolo", // Piccolo
    "Flute", // Flute
    "Recorder", // Recorder
    "Pan Flute", // PanFlute
    "Blown Bottle", // BlownBottle
    "Shakuhachi", // Shakuhachi
    "Whistle", // Whistle
    "Ocarina", // Ocarina
    "Square Wave", // Lead1Square
    "Saw Wave", // Lead2Sawtooth
    "Calliope", // Lead3Calliope
    "Chiffer Lead", // Lead4Chiff
    "Charang", // Lead5Charang
    "Solo Vox", // Lead6Voice
    "Fifth Saw", // Lead7Fifths
    "Bass Lead", // Lead8BassAndLead
    "New Age Pad", // Pad1NewAge
    "Warm Pad", // Pad2Warm
    "Polysynth Pad", // Pad3Polysynth
    "Choir Pad", // Pad4Choir
    "Bowed Pad", // Pad5Bowed
    "Metallic Pad", // Pad6Metallic
    "Halo Pad", // Pad7Halo
    "Sweep Pad", // Pad8Sweep
    "Rain", // FX1Rain
    "Soundtrack", // FX2Soundtrack
    "Crystal", // FX3Crystal
    "Athmosphere", // FX4Atmosphere
    "Brightness", // FX5Brightness
    "Goblins", // FX6Goblins
    "Echoes", // FX7Echoes
    "Sci-Fi", // FX8SciFi
    "Sitar", // Sitar
    "Banjo", // Banjo
    "Shamisen", // Shamisen
    "Koto", // Koto
    "Kalimba", // Kalimba
    "Bagpipe", // BagPipe
    "Fiddle", // Fiddle
    "Shanai", // Shanai
    "Tinkle Bell", // TinkleBell
    "Agogo", // Agogo
    "Steel Drums", // SteelDrums
    "Woodblock", // Woodblock
    "Taiko Drum", // TaikoDrum
    "Melodic Drum", // MelodicTom
    "Synth Drum", // SynthDrum
    "Rev. Cymbal", // ReverseCymbal
    "GtrFret Noise", // GuitarFretNoise
    "Breath Noise", // BreathNoise
    "Seashore", // Seashore
    "Bird Tweed", // BirdTweet
    "Telephone", // TelephoneRing
    "Helicopter", // Helicopter
    "Applaus", // Applause
    "Gunshot", // Gunshot
];
export function getMidiName(program) {
    return GM1_PROGRAM_DATA[program];
}
