/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/gtp/gpbeat.h/.cpp
 */
export var GPBeatDynamicType;
(function (GPBeatDynamicType) {
    GPBeatDynamicType[GPBeatDynamicType["FFF"] = 0] = "FFF";
    GPBeatDynamicType[GPBeatDynamicType["FF"] = 1] = "FF";
    GPBeatDynamicType[GPBeatDynamicType["F"] = 2] = "F";
    GPBeatDynamicType[GPBeatDynamicType["MF"] = 3] = "MF";
    GPBeatDynamicType[GPBeatDynamicType["MP"] = 4] = "MP";
    GPBeatDynamicType[GPBeatDynamicType["P"] = 5] = "P";
    GPBeatDynamicType[GPBeatDynamicType["PP"] = 6] = "PP";
    GPBeatDynamicType[GPBeatDynamicType["PPP"] = 7] = "PPP";
})(GPBeatDynamicType || (GPBeatDynamicType = {}));
export var GPBeatLegatoType;
(function (GPBeatLegatoType) {
    GPBeatLegatoType[GPBeatLegatoType["None"] = 0] = "None";
    GPBeatLegatoType[GPBeatLegatoType["Start"] = 1] = "Start";
    GPBeatLegatoType[GPBeatLegatoType["Mediate"] = 2] = "Mediate";
    GPBeatLegatoType[GPBeatLegatoType["End"] = 3] = "End";
})(GPBeatLegatoType || (GPBeatLegatoType = {}));
export var GPBeatArpeggio;
(function (GPBeatArpeggio) {
    GPBeatArpeggio[GPBeatArpeggio["None"] = 0] = "None";
    GPBeatArpeggio[GPBeatArpeggio["Up"] = 1] = "Up";
    GPBeatArpeggio[GPBeatArpeggio["Down"] = 2] = "Down";
})(GPBeatArpeggio || (GPBeatArpeggio = {}));
export var GPBeatBrush;
(function (GPBeatBrush) {
    GPBeatBrush[GPBeatBrush["None"] = 0] = "None";
    GPBeatBrush[GPBeatBrush["Up"] = 1] = "Up";
    GPBeatBrush[GPBeatBrush["Down"] = 2] = "Down";
})(GPBeatBrush || (GPBeatBrush = {}));
export var GPBeatGraceNotes;
(function (GPBeatGraceNotes) {
    GPBeatGraceNotes[GPBeatGraceNotes["None"] = 0] = "None";
    GPBeatGraceNotes[GPBeatGraceNotes["OnBeat"] = 1] = "OnBeat";
    GPBeatGraceNotes[GPBeatGraceNotes["BeforeBeat"] = 2] = "BeforeBeat";
})(GPBeatGraceNotes || (GPBeatGraceNotes = {}));
export var GPBeatVibratoWTremBar;
(function (GPBeatVibratoWTremBar) {
    GPBeatVibratoWTremBar[GPBeatVibratoWTremBar["None"] = 0] = "None";
    GPBeatVibratoWTremBar[GPBeatVibratoWTremBar["Slight"] = 1] = "Slight";
    GPBeatVibratoWTremBar[GPBeatVibratoWTremBar["Wide"] = 2] = "Wide";
})(GPBeatVibratoWTremBar || (GPBeatVibratoWTremBar = {}));
export var GPBeatVibratoLeftHand;
(function (GPBeatVibratoLeftHand) {
    GPBeatVibratoLeftHand[GPBeatVibratoLeftHand["None"] = 0] = "None";
    GPBeatVibratoLeftHand[GPBeatVibratoLeftHand["Slight"] = 1] = "Slight";
    GPBeatVibratoLeftHand[GPBeatVibratoLeftHand["Wide"] = 2] = "Wide";
})(GPBeatVibratoLeftHand || (GPBeatVibratoLeftHand = {}));
export var GPBeatFadding;
(function (GPBeatFadding) {
    GPBeatFadding[GPBeatFadding["None"] = 0] = "None";
    GPBeatFadding[GPBeatFadding["FadeIn"] = 1] = "FadeIn";
    GPBeatFadding[GPBeatFadding["FadeOut"] = 2] = "FadeOut";
    GPBeatFadding[GPBeatFadding["VolumeSwell"] = 3] = "VolumeSwell";
})(GPBeatFadding || (GPBeatFadding = {}));
export var GPBeatHairpin;
(function (GPBeatHairpin) {
    GPBeatHairpin[GPBeatHairpin["None"] = 0] = "None";
    GPBeatHairpin[GPBeatHairpin["Crescendo"] = 1] = "Crescendo";
    GPBeatHairpin[GPBeatHairpin["Decrescendo"] = 2] = "Decrescendo";
})(GPBeatHairpin || (GPBeatHairpin = {}));
export var GPBeatPickStroke;
(function (GPBeatPickStroke) {
    GPBeatPickStroke[GPBeatPickStroke["None"] = 0] = "None";
    GPBeatPickStroke[GPBeatPickStroke["Up"] = 1] = "Up";
    GPBeatPickStroke[GPBeatPickStroke["Down"] = 2] = "Down";
})(GPBeatPickStroke || (GPBeatPickStroke = {}));
export var GPBeatWah;
(function (GPBeatWah) {
    GPBeatWah[GPBeatWah["None"] = 0] = "None";
    GPBeatWah[GPBeatWah["Open"] = 1] = "Open";
    GPBeatWah[GPBeatWah["Closed"] = 2] = "Closed";
})(GPBeatWah || (GPBeatWah = {}));
export var GPBeatGolpe;
(function (GPBeatGolpe) {
    GPBeatGolpe[GPBeatGolpe["None"] = 0] = "None";
    GPBeatGolpe[GPBeatGolpe["Finger"] = 1] = "Finger";
    GPBeatGolpe[GPBeatGolpe["Thumb"] = 2] = "Thumb";
})(GPBeatGolpe || (GPBeatGolpe = {}));
export var GPBeatTappingHand;
(function (GPBeatTappingHand) {
    GPBeatTappingHand[GPBeatTappingHand["None"] = 0] = "None";
    GPBeatTappingHand[GPBeatTappingHand["Right"] = 1] = "Right";
    GPBeatTappingHand[GPBeatTappingHand["Left"] = 2] = "Left";
})(GPBeatTappingHand || (GPBeatTappingHand = {}));
export var GPBeatRasgueado;
(function (GPBeatRasgueado) {
    GPBeatRasgueado[GPBeatRasgueado["None"] = 0] = "None";
    GPBeatRasgueado[GPBeatRasgueado["II_1"] = 1] = "II_1";
    GPBeatRasgueado[GPBeatRasgueado["MII_1"] = 2] = "MII_1";
    GPBeatRasgueado[GPBeatRasgueado["MII_2"] = 3] = "MII_2";
    GPBeatRasgueado[GPBeatRasgueado["PMP_1"] = 4] = "PMP_1";
    GPBeatRasgueado[GPBeatRasgueado["PMP_2"] = 5] = "PMP_2";
    GPBeatRasgueado[GPBeatRasgueado["PEI_1"] = 6] = "PEI_1";
    GPBeatRasgueado[GPBeatRasgueado["PEI_2"] = 7] = "PEI_2";
    GPBeatRasgueado[GPBeatRasgueado["PAI_1"] = 8] = "PAI_1";
    GPBeatRasgueado[GPBeatRasgueado["PAI_2"] = 9] = "PAI_2";
    GPBeatRasgueado[GPBeatRasgueado["AMI_1"] = 10] = "AMI_1";
    GPBeatRasgueado[GPBeatRasgueado["AMI_2"] = 11] = "AMI_2";
    GPBeatRasgueado[GPBeatRasgueado["PPP_1"] = 12] = "PPP_1";
    GPBeatRasgueado[GPBeatRasgueado["AMII_1"] = 13] = "AMII_1";
    GPBeatRasgueado[GPBeatRasgueado["AMIP_1"] = 14] = "AMIP_1";
    GPBeatRasgueado[GPBeatRasgueado["EAMI_1"] = 15] = "EAMI_1";
    GPBeatRasgueado[GPBeatRasgueado["EAMII_1"] = 16] = "EAMII_1";
    GPBeatRasgueado[GPBeatRasgueado["PEAMI_1"] = 17] = "PEAMI_1";
})(GPBeatRasgueado || (GPBeatRasgueado = {}));
export var GPBeatOttavaType;
(function (GPBeatOttavaType) {
    GPBeatOttavaType[GPBeatOttavaType["None"] = 0] = "None";
    GPBeatOttavaType[GPBeatOttavaType["ma15"] = 1] = "ma15";
    GPBeatOttavaType[GPBeatOttavaType["va8"] = 2] = "va8";
    GPBeatOttavaType[GPBeatOttavaType["vb8"] = 3] = "vb8";
    GPBeatOttavaType[GPBeatOttavaType["mb15"] = 4] = "mb15";
})(GPBeatOttavaType || (GPBeatOttavaType = {}));
export var GPBeatHarmonicMarkType;
(function (GPBeatHarmonicMarkType) {
    GPBeatHarmonicMarkType[GPBeatHarmonicMarkType["None"] = 0] = "None";
    GPBeatHarmonicMarkType[GPBeatHarmonicMarkType["Artificial"] = 1] = "Artificial";
    GPBeatHarmonicMarkType[GPBeatHarmonicMarkType["Pinch"] = 2] = "Pinch";
    GPBeatHarmonicMarkType[GPBeatHarmonicMarkType["Tap"] = 3] = "Tap";
    GPBeatHarmonicMarkType[GPBeatHarmonicMarkType["Semi"] = 4] = "Semi";
    GPBeatHarmonicMarkType[GPBeatHarmonicMarkType["FeedBack"] = 5] = "FeedBack";
})(GPBeatHarmonicMarkType || (GPBeatHarmonicMarkType = {}));
export class GPBeatHarmonicMarkInfo {
    artificial = false;
    pinch = false;
    tap = false;
    semi = false;
    feedback = false;
}
export class GPBeatStemOrientation {
    up = false; // taken in consideration only if userDefined == true
    userDefined = false;
}
export var GPBeatBeamMode;
(function (GPBeatBeamMode) {
    GPBeatBeamMode[GPBeatBeamMode["AUTO"] = 0] = "AUTO";
    GPBeatBeamMode[GPBeatBeamMode["JOINED"] = 1] = "JOINED";
    GPBeatBeamMode[GPBeatBeamMode["BROKEN"] = 2] = "BROKEN";
    GPBeatBeamMode[GPBeatBeamMode["BROKEN2"] = 3] = "BROKEN2";
    GPBeatBeamMode[GPBeatBeamMode["BROKEN2_JOINED"] = 4] = "BROKEN2_JOINED";
})(GPBeatBeamMode || (GPBeatBeamMode = {}));
/** GPBeat::Key (trackId, mbarId) as a map key */
function beatKey(ti, mi) {
    return `${ti},${mi}`;
}
export class GPBeat {
    _id = -1;
    _notes = [];
    _lyrics = new Map();
    _diagramIdx = new Map();
    _rhythm = null;
    _dynamic = GPBeatDynamicType.MF;
    _legato = GPBeatLegatoType.None;
    _ottavaType = GPBeatOttavaType.None;
    _letRing = false;
    _palmMute = false;
    _trill = false;
    _tappingHand = GPBeatTappingHand.None;
    _slapped = false;
    _popped = false;
    _harmonicMarkInfo = new GPBeatHarmonicMarkInfo();
    _arpeggio = GPBeatArpeggio.None;
    _brush = GPBeatBrush.None;
    _graceNotes = GPBeatGraceNotes.None;
    _time = -1;
    _freeText = '';
    _vibratoWTremBar = GPBeatVibratoWTremBar.None;
    _vibratoLeftHand = GPBeatVibratoLeftHand.None;
    _fadding = GPBeatFadding.None;
    _hairpin = GPBeatHairpin.None;
    _rasgueado = GPBeatRasgueado.None;
    _pickStroke = GPBeatPickStroke.None;
    _tremolo = { numerator: -1, denominator: -1 };
    _wah = GPBeatWah.None;
    m_golpe = GPBeatGolpe.None;
    _barre = { fret: -1, string: -1 };
    _arpeggioStretch = 0.0;
    m_dive = false; // TODO-gp: implement dives
    m_pickScrape = false;
    m_deadSlapped = false;
    m_stemOrientation = new GPBeatStemOrientation();
    m_beamMode = GPBeatBeamMode.AUTO;
    /** C++ comparePitch: higher pitch first */
    static comparePitch(a, b) {
        const aPitch = a.midiPitch().octave * 12 + a.midiPitch().tone;
        const bPitch = b.midiPitch().octave * 12 + b.midiPitch().tone;
        return aPitch > bPitch;
    }
    addGPNote(n) { this._notes.push(n); }
    sortGPNotes() {
        // std::sort is not stable; a stable sort gives the same result for distinct pitches
        this._notes.sort((a, b) => (GPBeat.comparePitch(a, b) ? -1 : GPBeat.comparePitch(b, a) ? 1 : 0));
    }
    addGPRhythm(n) { this._rhythm = n; }
    setDynamic(t) { this._dynamic = t; }
    setLegatoType(t) { this._legato = t; }
    setOttavaType(ottavaType) { this._ottavaType = ottavaType; }
    ottavaType() { return this._ottavaType; }
    isRest() { return this._notes.length === 0; }
    dynamic() { return this._dynamic; }
    legatoType() { return this._legato; }
    /** [dotCount, rhythm type] */
    lenth() { return this._rhythm.length(); }
    tuplet() { return this._rhythm.tuplet(); }
    setLetRing(letRing) { this._letRing = letRing; }
    letRing() { return this._letRing; }
    setPalmMute(palmMute) { this._palmMute = palmMute; }
    palmMute() { return this._palmMute; }
    setTrill(trill) { this._trill = trill; }
    trill() { return this._trill; }
    addHarmonicMarkType(type) {
        switch (type) {
            case GPBeatHarmonicMarkType.Artificial:
                this._harmonicMarkInfo.artificial = true;
                break;
            case GPBeatHarmonicMarkType.Pinch:
                this._harmonicMarkInfo.pinch = true;
                break;
            case GPBeatHarmonicMarkType.Tap:
                this._harmonicMarkInfo.tap = true;
                break;
            case GPBeatHarmonicMarkType.Semi:
                this._harmonicMarkInfo.semi = true;
                break;
            case GPBeatHarmonicMarkType.FeedBack:
                this._harmonicMarkInfo.feedback = true;
                break;
            case GPBeatHarmonicMarkType.None:
                break;
        }
    }
    harmonicMarkArtificial() { return this._harmonicMarkInfo.artificial; }
    harmonicMarkPinch() { return this._harmonicMarkInfo.pinch; }
    harmonicMarkTap() { return this._harmonicMarkInfo.tap; }
    harmonicMarkSemi() { return this._harmonicMarkInfo.semi; }
    harmonicMarkFeedback() { return this._harmonicMarkInfo.feedback; }
    setTappingHand(hand) { this._tappingHand = hand; }
    tappingHand() { return this._tappingHand; }
    setSlapped(s) { this._slapped = s; }
    slapped() { return this._slapped; }
    setPopped(s) { this._popped = s; }
    popped() { return this._popped; }
    setArpeggio(ar) { this._arpeggio = ar; }
    arpeggio() { return this._arpeggio; }
    setArpeggioStretch(arpeggioStretch) { this._arpeggioStretch = arpeggioStretch; }
    arpeggioStretch() { return this._arpeggioStretch; }
    setBrush(br) { this._brush = br; }
    brush() { return this._brush; }
    setGraceNotes(gn) { this._graceNotes = gn; }
    graceNotes() { return this._graceNotes; }
    setFreeText(s) { this._freeText = s; }
    freeText() { return this._freeText; }
    setTime(t) { this._time = t; }
    time() { return this._time; }
    setVibratoWTremBar(v) { this._vibratoWTremBar = v; }
    vibratoWTremBar() { return this._vibratoWTremBar; }
    setVibratoLeftHand(v) { this._vibratoLeftHand = v; }
    vibratoLeftHand() { return this._vibratoLeftHand; }
    setFadding(f) { this._fadding = f; }
    fadding() { return this._fadding; }
    setHairpin(h) { this._hairpin = h; }
    hairpin() { return this._hairpin; }
    setRasgueado(r) { this._rasgueado = r; }
    rasgueado() { return this._rasgueado; }
    setPickStroke(p) { this._pickStroke = p; }
    pickStroke() { return this._pickStroke; }
    setTremolo(tr) { this._tremolo = { ...tr }; }
    tremolo() { return { ...this._tremolo }; }
    setWah(w) { this._wah = w; }
    wah() { return this._wah; }
    setGolpe(g) { this.m_golpe = g; }
    golpe() { return this.m_golpe; }
    setBarreFret(v) { this._barre.fret = v; }
    setBarreString(v) { this._barre.string = v; }
    barre() { return { ...this._barre }; }
    setId(id) { this._id = id; }
    id() { return this._id; }
    setDive(dive) { this.m_dive = dive; }
    dive() { return this.m_dive; }
    setPickScrape(pickScrape) { this.m_pickScrape = pickScrape; }
    pickScrape() { return this.m_pickScrape; }
    setDeadSlapped(deadSlapped) { this.m_deadSlapped = deadSlapped; }
    deadSlapped() { return this.m_deadSlapped; }
    setStemOrientationUp(up) { this.m_stemOrientation.up = up; }
    setStemOrientationUserDefined(userDefined) { this.m_stemOrientation.userDefined = userDefined; }
    stemOrientationUp() { return this.m_stemOrientation.up; }
    stemOrientationUserDefined() { return this.m_stemOrientation.userDefined; }
    setBeamMode(mode) { this.m_beamMode = mode; }
    beamMode() { return this.m_beamMode; }
    notes() { return this._notes; }
    /**
     * NOTE In GP version 6.2.0+ already arranged lyrics are written into bits, so the lyrics field of the beat is enough.
     * In earlier versions of GP, the same beat can be used in different bars with different lyrics, so the lyrics are
     * keyed by the track and the master bar (-1, -1 = the beat's own lyrics).
     * C++ setLyrics(ly) and setLyrics(ti, mi, ly)
     */
    setLyrics(ti, mi, ly) {
        if (typeof ti === 'string') {
            this._lyrics.set(beatKey(-1, -1), ti);
        }
        else {
            this._lyrics.set(beatKey(ti, mi), ly);
        }
    }
    lyrics(ti = -1, mi = -1) {
        const v = this._lyrics.get(beatKey(ti, mi));
        if (v === undefined) {
            if (ti !== -1 && mi !== -1) {
                return this.lyrics(-1, -1);
            }
            return '';
        }
        return v;
    }
    /** NOTE Same problem as with lyrics; C++ setDiagramIdx(idx) and setDiagramIdx(ti, mi, idx) */
    setDiagramIdx(ti, mi, idx) {
        if (mi === undefined) {
            this._diagramIdx.set(beatKey(-1, -1), ti);
        }
        else {
            this._diagramIdx.set(beatKey(ti, mi), idx);
        }
    }
    diagramIdx(ti = -1, mi = -1) {
        const v = this._diagramIdx.get(beatKey(ti, mi));
        if (v === undefined) {
            if (ti !== -1 && mi !== -1) {
                return this.diagramIdx(-1, -1);
            }
            return -1;
        }
        return v;
    }
}
