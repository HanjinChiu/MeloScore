/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/gtp/gpnote.h
 */
export var GPNoteTieType;
(function (GPNoteTieType) {
    GPNoteTieType[GPNoteTieType["None"] = 0] = "None";
    GPNoteTieType[GPNoteTieType["Start"] = 1] = "Start";
    GPNoteTieType[GPNoteTieType["Mediate"] = 2] = "Mediate";
    GPNoteTieType[GPNoteTieType["End"] = 3] = "End";
})(GPNoteTieType || (GPNoteTieType = {}));
export var GPNoteVibratoType;
(function (GPNoteVibratoType) {
    GPNoteVibratoType[GPNoteVibratoType["None"] = 0] = "None";
    GPNoteVibratoType[GPNoteVibratoType["Slight"] = 1] = "Slight";
    GPNoteVibratoType[GPNoteVibratoType["Wide"] = 2] = "Wide";
})(GPNoteVibratoType || (GPNoteVibratoType = {}));
export var GPNoteOrnament;
(function (GPNoteOrnament) {
    GPNoteOrnament[GPNoteOrnament["None"] = 0] = "None";
    GPNoteOrnament[GPNoteOrnament["LowerMordent"] = 1] = "LowerMordent";
    GPNoteOrnament[GPNoteOrnament["UpperMordent"] = 2] = "UpperMordent";
    GPNoteOrnament[GPNoteOrnament["InvertedTurn"] = 3] = "InvertedTurn";
    GPNoteOrnament[GPNoteOrnament["Turn"] = 4] = "Turn";
})(GPNoteOrnament || (GPNoteOrnament = {}));
export var GPNoteHammerOn;
(function (GPNoteHammerOn) {
    GPNoteHammerOn[GPNoteHammerOn["None"] = 0] = "None";
    GPNoteHammerOn[GPNoteHammerOn["Start"] = 1] = "Start";
    GPNoteHammerOn[GPNoteHammerOn["End"] = 2] = "End";
})(GPNoteHammerOn || (GPNoteHammerOn = {}));
export var GPNotePickScrape;
(function (GPNotePickScrape) {
    GPNotePickScrape[GPNotePickScrape["None"] = 0] = "None";
    GPNotePickScrape[GPNotePickScrape["Down"] = 1] = "Down";
    GPNotePickScrape[GPNotePickScrape["Up"] = 2] = "Up";
})(GPNotePickScrape || (GPNotePickScrape = {}));
export var GPNoteHarmonicType;
(function (GPNoteHarmonicType) {
    GPNoteHarmonicType[GPNoteHarmonicType["None"] = 0] = "None";
    GPNoteHarmonicType[GPNoteHarmonicType["Natural"] = 1] = "Natural";
    GPNoteHarmonicType[GPNoteHarmonicType["Artificial"] = 2] = "Artificial";
    GPNoteHarmonicType[GPNoteHarmonicType["Pinch"] = 3] = "Pinch";
    GPNoteHarmonicType[GPNoteHarmonicType["Tap"] = 4] = "Tap";
    GPNoteHarmonicType[GPNoteHarmonicType["Semi"] = 5] = "Semi";
    GPNoteHarmonicType[GPNoteHarmonicType["FeedBack"] = 6] = "FeedBack";
    GPNoteHarmonicType[GPNoteHarmonicType["Types"] = 7] = "Types";
})(GPNoteHarmonicType || (GPNoteHarmonicType = {}));
export class GPNoteHarmonic {
    fret = 0;
    type = GPNoteHarmonicType.None;
    static isArtificial(type) {
        return type === GPNoteHarmonicType.Artificial
            || type === GPNoteHarmonicType.Pinch
            || type === GPNoteHarmonicType.Tap
            || type === GPNoteHarmonicType.Semi
            || type === GPNoteHarmonicType.FeedBack;
    }
}
export class GPNoteMidiPitch {
    midi = -1;
    string = -1;
    fret = -1;
    octave = -1;
    tone = 0;
    element = 0;
    variation = -1;
}
export class GPNoteBend {
    destinationOffset = -1;
    destinationValue = -1;
    middleOffset1 = -1;
    middleOffset2 = -1;
    middleValue = -1;
    originOffset = -1;
    originValue = -1;
    isEmpty() {
        return this.destinationValue === -1
            && this.destinationOffset === -1
            && this.middleValue === -1
            && this.middleOffset1 === -1
            && this.middleOffset2 === -1
            && this.originOffset === -1
            && this.originValue === -1;
    }
}
export class GPNote {
    static invalidAccidental = -10;
    _id = -1;
    _tie = GPNoteTieType.None;
    _properties = new Set();
    _midiPitch = new GPNoteMidiPitch();
    _accidental = GPNote.invalidAccidental;
    _harmonic = new GPNoteHarmonic();
    _bend = null;
    _letRing = false;
    _palmMuted = false;
    _ghostNote = false;
    _muted = false;
    // [0] - staccato, [1] - unknown, [2] - heavily accidental, [3] - accidental
    _accent = [false, false, false, false];
    // [0] shifSlide, [1] - legatoSlide, [2] - slideDownWard, [3] - slidewUpWard, [4] - slideInFormBelow, [5] - slideInFormAbove,
    _slides = [false, false, false, false, false, false];
    _leftFingering = '';
    _rightFingering = '';
    _vibrato = GPNoteVibratoType.None;
    _trill = { auxillaryFret: -1, speed: -1 };
    _ornament = GPNoteOrnament.None;
    _rightHandTapping = false;
    _leftHandTapped = false;
    _hammer = GPNoteHammerOn.None;
    _pickScrape = GPNotePickScrape.None;
    m_showStringNumber = false;
    addProperties(pr) { this._properties = pr; }
    setTieType(t) { this._tie = t; }
    setMidi(m) { this._midiPitch.midi = m; }
    midi() { return this._midiPitch.midi; }
    setString(s) { this._midiPitch.string = s; }
    string() { return this._midiPitch.string; }
    setFret(f) { this._midiPitch.fret = f; }
    fret() { return this._midiPitch.fret; }
    setOctave(o) { this._midiPitch.octave = o; }
    setTone(t) { this._midiPitch.tone = t; }
    setVariation(t) { this._midiPitch.variation = t; }
    setElement(t) { this._midiPitch.element = t; }
    setAccidental(acc) { this._accidental = acc; }
    accidental() { return this._accidental; }
    setHarmonicFret(f) { this._harmonic.fret = f; }
    setHarmonicType(t) { this._harmonic.type = t; }
    harmonic() { return this._harmonic; }
    setLetRing(lr) { this._letRing = lr; }
    letRing() { return this._letRing; }
    setPalmMute(pm) { this._palmMuted = pm; }
    palmMute() { return this._palmMuted; }
    midiPitch() { return this._midiPitch; }
    tieType() { return this._tie; }
    setBend(b) { this._bend = b; }
    bend() { return this._bend; }
    setGhostNote(b) { this._ghostNote = b; }
    ghostNote() { return this._ghostNote; }
    setMute(m) { this._muted = m; }
    /** muted = dead note */
    muted() { return this._muted; }
    setRightHandTapping(t) { this._rightHandTapping = t; }
    rightHandTapping() { return this._rightHandTapping; }
    setLeftHandTapped(v) { this._leftHandTapped = v; }
    leftHandTapped() { return this._leftHandTapped; }
    setAccent(b) { this._accent = b.slice(); }
    accents() { return this._accent; }
    setSlides(s) { this._slides = s.slice(); }
    slides() { return this._slides; }
    setLeftFingering(ch) { this._leftFingering = ch; }
    leftFingering() { return this._leftFingering; }
    setRightFingering(ch) { this._rightFingering = ch; }
    rightFingering() { return this._rightFingering; }
    setShowStringNumber(show) { this.m_showStringNumber = show; }
    showStringNumber() { return this.m_showStringNumber; }
    setVibratoType(v) { this._vibrato = v; }
    vibratoType() { return this._vibrato; }
    setTrillFret(fr) { this._trill.auxillaryFret = fr; }
    setTrillSpeed(tr) { this._trill.speed = tr; }
    trill() { return { ...this._trill }; }
    setOrnament(o) { this._ornament = o; }
    ornament() { return this._ornament; }
    setHammerOn(h) { this._hammer = h; }
    hammerOn() { return this._hammer; }
    setPickScrape(p) { this._pickScrape = p; }
    pickScrape() { return this._pickScrape; }
    setId(id) { this._id = id; }
    id() { return this._id; }
    properties() { return this._properties; }
}
