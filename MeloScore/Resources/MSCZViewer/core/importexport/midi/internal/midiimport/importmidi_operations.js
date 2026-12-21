/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/midi/internal/midiimport/importmidi_operations.h/.cpp (namespace MidiOperations and the
 * global midiImportOperations). The operations keep MuseScore's defaults (there is no MIDI import panel);
 * C++ setOperationsFromFile (the operations of an XML file given on the command line) is not ported.
 * The scoped setters CurrentTrackSetter and CurrentMidiFileSetter restore the old value with restore() (C++ destructor).
 */
import { StdMultimap, StdSet } from '../../../../framework/global/stdmap.js';
import { MidiFile } from '../midishared/midifile.js';
import { ReducedFraction, compareReducedFractions } from './importmidi_fraction.js';
import { QuantValue, Swing, TimeSigDenominator, TimeSigNumerator, VoiceCount } from './importmidi_operation.js';
import { midiImportConfiguration } from '../midiconfiguration.js';
// operation types are in importmidi_operation.ts
export class TrackOp {
    _equals;
    // <track index, operation value>
    // if track index == -1 then it's default value (for all tracks)
    _operation = new Map();
    _canRedefineDefaultLater = true;
    constructor(defaultValue, _equals = (a, b) => a === b) {
        this._equals = _equals;
        this._operation.set(-1, defaultValue);
    }
    value(trackIndex) {
        if (!this._operation.has(trackIndex)) {
            return this._operation.get(-1);
        }
        return this._operation.get(trackIndex);
    }
    setValue(trackIndex, value) {
        if (!this._equals(value, this.value(trackIndex))) {
            this._operation.set(trackIndex, value);
        }
    }
    defaultValue() {
        return this._operation.get(-1);
    }
    canRedefineDefaultLater() { return this._canRedefineDefaultLater; }
    setDefaultValue(value, canRedefineDefaultLater = true) {
        if (!this._canRedefineDefaultLater) {
            return;
        }
        this._operation.set(-1, value);
        this._canRedefineDefaultLater = canRedefineDefaultLater;
    }
    clear() {
        const defaultVal = this.defaultValue();
        this._operation.clear();
        this._operation.set(-1, defaultVal);
    }
}
export class Op {
    _value;
    _valueWasSet = false;
    _defaultValue;
    _canRedefineDefaultLater = true;
    constructor(defaultValue) {
        this._value = defaultValue;
        this._defaultValue = defaultValue;
    }
    value() {
        if (!this._valueWasSet) {
            return this._defaultValue;
        }
        return this._value;
    }
    setValue(value) {
        if (value !== this.value()) {
            this._value = value;
            this._valueWasSet = true;
        }
    }
    defaultValue() {
        return this._defaultValue;
    }
    canRedefineDefaultLater() { return this._canRedefineDefaultLater; }
    setDefaultValue(value, canRedefineDefaultLater = true) {
        if (!this._canRedefineDefaultLater) {
            return;
        }
        this._defaultValue = value;
        this._canRedefineDefaultLater = canRedefineDefaultLater;
    }
}
/** Quantize::defaultQuantValueFromPreferences: the preference io/midi/shortestNote */
function defaultQuantValueFromPreferences() {
    // Quantize::fractionToQuantValue
    const fraction = ReducedFraction.fromTicks(midiImportConfiguration().midiShortestNote());
    const values = [
        [QuantValue.Q_4, 4], [QuantValue.Q_8, 8], [QuantValue.Q_16, 16], [QuantValue.Q_32, 32], [QuantValue.Q_64, 64],
        [QuantValue.Q_128, 128], [QuantValue.Q_256, 256], [QuantValue.Q_512, 512], [QuantValue.Q_1024, 1024],
    ];
    for (const [v, d] of values) {
        if (fraction.eq(new ReducedFraction(1, d))) {
            return v;
        }
    }
    return QuantValue.Q_16;
}
function arraysEqual(a, b) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
}
// values that can be changed
export class Opers {
    // data that cannot be changed by the user
    channel = new TrackOp(0);
    staffName = new TrackOp(''); // will be converted to unicode later (a binary string, see convertToCharset)
    midiInstrName = new TrackOp('');
    msInstrList = new TrackOp([], arraysEqual);
    isDrumTrack = new TrackOp(false);
    // operations for all tracks
    isHumanPerformance = new Op(false);
    searchPickupMeasure = new Op(true);
    measureCount2xLess = new Op(false);
    showTempoText = new Op(true);
    showChordNames = new Op(true);
    timeSigNumerator = new Op(TimeSigNumerator._4);
    timeSigDenominator = new Op(TimeSigDenominator._4);
    // operations for individual tracks
    trackIndexAfterReorder = new TrackOp(0);
    doImport = new TrackOp(true);
    quantValue = new TrackOp(defaultQuantValueFromPreferences());
    searchTuplets = new TrackOp(true);
    search2plets = new TrackOp(false);
    search3plets = new TrackOp(true);
    search4plets = new TrackOp(true);
    search5plets = new TrackOp(true);
    search7plets = new TrackOp(true);
    search9plets = new TrackOp(true);
    useDots = new TrackOp(true);
    simplifyDurations = new TrackOp(true); // for drum tracks - remove rests and ties
    showStaccato = new TrackOp(true);
    doStaffSplit = new TrackOp(false); // for drum tracks - split by voices
    maxVoiceCount = new TrackOp(VoiceCount.V_4);
    changeClef = new TrackOp(true);
    swing = new TrackOp(Swing.NONE);
    removeDrumRests = new TrackOp(true);
    lyricTrackIndex = new TrackOp(-1); // empty lyric
    msInstrIndex = new TrackOp(-1); // for empty instrument list
}
export class HumanBeatData {
    beatSet = new StdSet(compareReducedFractions);
    // to adapt human beats to a different time sig, if necessary
    addedFirstBeats = 0;
    addedLastBeats = 0;
    firstChordTick = new ReducedFraction();
    lastChordTick = new ReducedFraction();
    timeSig = new ReducedFraction();
    measureCount2xLess = false;
}
export class FileData {
    midiFile = new MidiFile();
    tracks = [];
    processingsOfOpenedFile = 0;
    fileModificationTime = 0;
    hasTempoText = false;
    trackCount = 0;
    trackOpers = new Opers();
    charset = 'UTF-8'; // MidiCharset::defaultCharset()
    // after the user apply MIDI import operations
    // this value should be set to false
    // tracks of <tick, lyric fragment> from karaoke files
    // QList of lyric tracks - there can be multiple lyric tracks,
    // lyric track count != MIDI track count in general
    // (the lyric fragments are binary strings, see convertToCharset)
    lyricTracks = [];
    chordNames = new StdMultimap(compareReducedFractions);
    humanBeatData = new HumanBeatData();
}
export class Data {
    /** @internal */ _currentMidiFile = '';
    _midiOperationsFile = '';
    /** @internal */ _currentTrack = -1;
    _data = new Map(); // <file name, tracks data>
    /** the data of the current MIDI file (C++ returns nullptr if there is none, here it throws) */
    data() {
        const d = this._data.get(this._currentMidiFile);
        if (!d) {
            throw new Error('MidiOperations::Data::data: no current MIDI file');
        }
        return d;
    }
    hasData() {
        return this._data.has(this._currentMidiFile);
    }
    addNewMidiFile(fileName) {
        if (this._data.has(fileName)) {
            return;
        }
        const fileData = new FileData();
        // TODO(port): setOperationsFromFile(_midiOperationsFile, fileData.trackOpers)
        this._data.set(fileName, fileData);
    }
    currentTrack() {
        return this._currentTrack;
    }
    setMidiFileData(fileName, midiFile) {
        let d = this._data.get(fileName);
        if (!d) {
            d = new FileData();
            this._data.set(fileName, d);
        }
        d.midiFile = midiFile;
    }
    excludeMidiFile(fileName) {
        this._data.delete(fileName);
    }
    hasMidiFile(fileName) {
        return this._data.has(fileName);
    }
    midiFile(fileName) {
        return this._data.get(fileName)?.midiFile ?? null;
    }
    allMidiFiles() {
        return [...this._data.keys()].sort();
    }
    setOperationsFile(fileName) {
        this._midiOperationsFile = fileName;
    }
}
/** scoped setter of current track: call restore() at the end of the scope (C++ destructor) */
export class CurrentTrackSetter {
    _opers;
    _oldValue;
    constructor(_opers, track) {
        this._opers = _opers;
        this._oldValue = _opers._currentTrack;
        _opers._currentTrack = track;
    }
    restore() {
        this._opers._currentTrack = this._oldValue;
    }
}
/** scoped setter of current MIDI file: call restore() at the end of the scope (C++ destructor) */
export class CurrentMidiFileSetter {
    _opers;
    _oldValue;
    constructor(_opers, fileName) {
        this._opers = _opers;
        this._oldValue = _opers._currentMidiFile;
        _opers._currentMidiFile = fileName;
    }
    restore() {
        this._opers._currentMidiFile = this._oldValue;
    }
}
export const midiImportOperations = new Data();
