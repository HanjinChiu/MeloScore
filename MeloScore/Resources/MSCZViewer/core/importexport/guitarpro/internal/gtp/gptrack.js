/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/gtp/gptrack.h/.cpp
 */
export class GPTrackRSE {
    pan = 0;
    volume = 0;
    chorus = 0;
    reverb = 0;
    phase = 0;
    tremolo = 0;
}
export class GPTrackStaffProperty {
    fretCount = 24;
    capoFret = 0;
    tunning = [];
    useFlats = false;
    ignoreFlats = false;
}
export class GPTrackDiagram {
    id = 0;
    name = '';
    stringCount = 0;
    fretCount = 0;
    baseFret = 0;
    /** string -> fret (C++ unordered_map) */
    frets = new Map();
}
export class GPTrackSound {
    programm = 0;
    name = '';
    label = '';
    path = '';
    role = '';
}
export class GPTrackSoundAutomation {
    type = '';
    value = '';
    bar = 0;
    linear = false;
    position = 0;
}
export class GPTrack {
    _name = '';
    _shortName = '';
    _instrument = '';
    _rse = new GPTrackRSE();
    _programm = 0;
    _midiChannel = 0;
    _isGuitar = false;
    _idx = -1;
    _staffCount = 1;
    _staffProperty = [];
    _sounds = new Map();
    /** C++ std::map<SoundAutomationPos, SoundAutomation>: keyed by "bar;pos", sorted in soundAutomations() */
    _automations = new Map();
    _transpose = 0;
    _diagrams = new Map();
    _lyrics = '';
    _lyricsOffset = 0;
    _lineCount = 5; // for percussion lines
    constructor(idx) {
        this._idx = idx;
    }
    setName(n) { this._name = n; }
    name() { return this._name; }
    setShortName(s) { this._shortName = s; }
    shortName() { return this._shortName; }
    setInstrument(s) { this._instrument = s; }
    instrument() { return this._instrument; }
    setRSE(r) { this._rse = r; }
    rse() { return this._rse; }
    setProgramm(pr) { this._programm = pr; }
    programm() { return this._programm; }
    setMidiChannel(ch) { this._midiChannel = ch; }
    midiChannel() { return this._midiChannel; }
    setIsGuitar(arg) { this._isGuitar = arg; }
    isGuitar() { return this._isGuitar; }
    addStaffProperty(st) { this._staffProperty.push(st); }
    staffProperty() { return this._staffProperty; }
    addSound(sound) {
        const key = sound.path + ';' + sound.name + ';' + sound.role;
        if (!this._sounds.has(key)) { // std::unordered_map::insert does not replace
            this._sounds.set(key, sound);
        }
    }
    addSoundAutomation(val) {
        const key = `${val.bar};${val.position}`;
        if (!this._automations.has(key)) { // std::map::insert does not replace
            this._automations.set(key, [{ bar: val.bar, pos: val.position }, val]);
        }
    }
    sounds() { return this._sounds; }
    /** sorted by (bar, pos) like the C++ std::map */
    soundAutomations() {
        return [...this._automations.values()].sort((a, b) => (a[0].bar - b[0].bar) || (a[0].pos - b[0].pos));
    }
    strings() {
        const ss = [];
        if (this._staffProperty.length === 0) {
            return ss;
        }
        const sp = this._staffProperty[0];
        for (let i = 0; i < sp.tunning.length; ++i) {
            ss.push({ num: i + 1, tunning: sp.tunning[i] });
        }
        return ss;
    }
    setStaffCount(n) { this._staffCount = n; }
    staffCount() { return this._staffCount; }
    setTranspose(t) { this._transpose = t; }
    transpose() { return this._transpose; }
    addDiagram(d) {
        if (!this._diagrams.has(d[0])) {
            this._diagrams.set(d[0], d[1]);
        }
    }
    diagram() { return this._diagrams; }
    setLyrics(l) { this._lyrics = l; }
    lyrics() { return this._lyrics; }
    setLyricsOffset(n) { this._lyricsOffset = n; }
    lyricsOffset() { return this._lyricsOffset; }
    setLineCount(n) { this._lineCount = n; }
    lineCount() { return this._lineCount; }
    idx() { return this._idx; }
}
export class GP6Track extends GPTrack {
}
export class GP7Track extends GPTrack {
}
