/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/instrument.h/.cpp (only what is needed for engraving and for reading/writing files:
 * names, clefs, transposition, the MIDI data of the channels; no playback state)
 */
import { TextBase } from './textbase.js';
import { SortedMap } from '../../framework/global/sortedmap.js';
import { GlissandoStyle } from '../types/types.js';
import { ClefTypeList } from './clefinfo.js';
import { CTRL_CHORUS_SEND, CTRL_HBANK, CTRL_LBANK, CTRL_PANPOT, CTRL_PROGRAM, CTRL_REVERB_SEND, CTRL_VOLUME, ME_CONTROLLER, MidiCoreEvent } from '../compat/midi/midicoreevent.js';
import { Interval } from './interval.js';
import { StringData } from './stringdata.js';
import { smDrumset } from './drumset.js';
import { instrumentGroups, searchTemplate, searchTemplateForInstrNameList, searchTemplateForMidiProgram, } from './instrtemplate.js';
export class StaffName {
    m_name;
    m_pos;
    // html string; even number -> between staves
    constructor(m_name = '', m_pos = 0) {
        this.m_name = m_name;
        this.m_pos = m_pos;
        this.m_name = TextBase.validateText(m_name) ?? m_name; // enforce HTML encoding
    }
    name() { return this.m_name; }
    setName(n) { this.m_name = n; }
    pos() { return this.m_pos; }
    setPos(p) { this.m_pos = p; }
    toPlainText() {
        return this.m_name.replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    }
}
export var TraitType;
(function (TraitType) {
    TraitType[TraitType["Unknown"] = 0] = "Unknown";
    TraitType[TraitType["Tuning"] = 1] = "Tuning";
    TraitType[TraitType["Transposition"] = 2] = "Transposition";
    TraitType[TraitType["Course"] = 3] = "Course";
})(TraitType || (TraitType = {}));
export class Trait {
    name = '';
    type = TraitType.Unknown;
    isDefault = false;
    isHiddenOnScore = false;
    isValid() { return this.name.length > 0; }
    clone() { return Object.assign(new Trait(), this); }
}
/** C++ InstrChannel::Prop */
export var InstrChannelProp;
(function (InstrChannelProp) {
    InstrChannelProp[InstrChannelProp["VOLUME"] = 0] = "VOLUME";
    InstrChannelProp[InstrChannelProp["PAN"] = 1] = "PAN";
    InstrChannelProp[InstrChannelProp["CHORUS"] = 2] = "CHORUS";
    InstrChannelProp[InstrChannelProp["REVERB"] = 3] = "REVERB";
    InstrChannelProp[InstrChannelProp["NAME"] = 4] = "NAME";
    InstrChannelProp[InstrChannelProp["PROGRAM"] = 5] = "PROGRAM";
    InstrChannelProp[InstrChannelProp["BANK"] = 6] = "BANK";
    InstrChannelProp[InstrChannelProp["COLOR"] = 7] = "COLOR";
    InstrChannelProp[InstrChannelProp["SYNTI"] = 8] = "SYNTI";
    InstrChannelProp[InstrChannelProp["CHANNEL"] = 9] = "CHANNEL";
    InstrChannelProp[InstrChannelProp["USER_BANK_CONTROL"] = 10] = "USER_BANK_CONTROL";
})(InstrChannelProp || (InstrChannelProp = {}));
/** C++ InstrChannel (without playback state: mute/solo) */
export class InstrChannel {
    static DEFAULT_NAME = 'normal';
    static HARMONY_NAME = 'harmony';
    static PALM_MUTE_NAME = 'palmmute';
    static DEFAULT_COLOR = 0x3399ff;
    static defaultVolume = 100;
    // the indices of the init list (C++ enum class A)
    static A_HBANK = 0;
    static A_LBANK = 1;
    static A_PROGRAM = 2;
    static A_VOLUME = 3;
    static A_PAN = 4;
    static A_CHORUS = 5;
    static A_REVERB = 6;
    static A_INIT_COUNT = 7;
    m_name = '';
    m_program = -1;
    m_bank = 0;
    m_synti = 'Fluid'; // default synthesizer
    m_color = InstrChannel.DEFAULT_COLOR;
    m_volume = InstrChannel.defaultVolume;
    m_pan = 64; // actually 63.5 for center
    m_chorus = 0;
    m_reverb = 0;
    m_userBankController = false;
    m_init = Array.from({ length: InstrChannel.A_INIT_COUNT }, () => new MidiCoreEvent());
    m_mustUpdateInit = true;
    m_channel = -1; // mscore channel number, mapped to midi port/channel
    midiActions = [];
    articulation = [];
    // C++ Notifier<InstrChannel::Prop> m_notifier (not copied with the channel)
    m_listeners = [];
    m_notifyAboutChangedEnabled = true;
    addListener(l) {
        if (!this.m_listeners.includes(l)) {
            this.m_listeners.push(l);
        }
    }
    removeListener(l) {
        const i = this.m_listeners.indexOf(l);
        if (i >= 0) {
            this.m_listeners.splice(i, 1);
        }
    }
    setNotifyAboutChangedEnabled(arg) { this.m_notifyAboutChangedEnabled = arg; }
    firePropertyChanged(prop) {
        if (this.m_notifyAboutChangedEnabled) {
            for (const l of [...this.m_listeners]) {
                l.propertyChanged(prop);
            }
        }
    }
    name() { return this.m_name; }
    setName(n) {
        if (this.m_name !== n) {
            this.m_name = n;
            this.firePropertyChanged(InstrChannelProp.NAME);
        }
    }
    channel() { return this.m_channel; }
    setChannel(v) {
        if (this.m_channel !== v) {
            this.m_channel = v;
            this.firePropertyChanged(InstrChannelProp.CHANNEL);
        }
    }
    program() { return this.m_program; }
    setProgram(v) {
        if (this.m_program !== v) {
            this.m_program = v;
            this.firePropertyChanged(InstrChannelProp.PROGRAM);
        }
        this.m_mustUpdateInit = true;
    }
    bank() { return this.m_bank; }
    setBank(v) {
        if (this.m_bank !== v) {
            this.m_bank = v;
            this.firePropertyChanged(InstrChannelProp.BANK);
        }
        this.m_mustUpdateInit = true;
    }
    synti() { return this.m_synti; }
    setSynti(v) {
        if (this.m_synti !== v) {
            this.m_synti = v;
            this.firePropertyChanged(InstrChannelProp.SYNTI);
        }
    }
    color() { return this.m_color; }
    setColor(v) {
        if (this.m_color !== v) {
            this.m_color = v;
            this.firePropertyChanged(InstrChannelProp.COLOR);
        }
    }
    volume() { return this.m_volume; }
    setVolume(v) {
        if (this.m_volume !== v) {
            this.m_volume = v;
            this.firePropertyChanged(InstrChannelProp.VOLUME);
        }
        this.m_mustUpdateInit = true;
    }
    pan() { return this.m_pan; }
    setPan(v) {
        if (this.m_pan !== v) {
            this.m_pan = v;
            this.firePropertyChanged(InstrChannelProp.PAN);
        }
        this.m_mustUpdateInit = true;
    }
    chorus() { return this.m_chorus; }
    setChorus(v) {
        if (this.m_chorus !== v) {
            this.m_chorus = v;
            this.firePropertyChanged(InstrChannelProp.CHORUS);
        }
        this.m_mustUpdateInit = true;
    }
    reverb() { return this.m_reverb; }
    setReverb(v) {
        if (this.m_reverb !== v) {
            this.m_reverb = v;
            this.firePropertyChanged(InstrChannelProp.REVERB);
        }
        this.m_mustUpdateInit = true;
    }
    userBankController() { return this.m_userBankController; }
    setUserBankController(v) {
        if (this.m_userBankController !== v) {
            this.m_userBankController = v;
            this.firePropertyChanged(InstrChannelProp.USER_BANK_CONTROL);
        }
    }
    setMustUpdateInit(v) { this.m_mustUpdateInit = v; }
    addToInit(e) { this.m_init.push(e); }
    initList() {
        if (this.m_mustUpdateInit) {
            this.updateInitList();
            this.m_mustUpdateInit = false;
        }
        return this.m_init;
    }
    updateInitList() {
        if (this.m_program !== -1) {
            this.m_init[InstrChannel.A_PROGRAM] = new MidiCoreEvent(ME_CONTROLLER, 0, CTRL_PROGRAM, this.m_program);
        }
        this.m_init[InstrChannel.A_HBANK] = new MidiCoreEvent(ME_CONTROLLER, 0, CTRL_HBANK, (this.m_bank >> 7) & 0x7f);
        this.m_init[InstrChannel.A_LBANK] = new MidiCoreEvent(ME_CONTROLLER, 0, CTRL_LBANK, this.m_bank & 0x7f);
        this.m_init[InstrChannel.A_VOLUME] = new MidiCoreEvent(ME_CONTROLLER, 0, CTRL_VOLUME, this.m_volume);
        this.m_init[InstrChannel.A_PAN] = new MidiCoreEvent(ME_CONTROLLER, 0, CTRL_PANPOT, this.m_pan);
        this.m_init[InstrChannel.A_CHORUS] = new MidiCoreEvent(ME_CONTROLLER, 0, CTRL_CHORUS_SEND, this.m_chorus);
        this.m_init[InstrChannel.A_REVERB] = new MidiCoreEvent(ME_CONTROLLER, 0, CTRL_REVERB_SEND, this.m_reverb);
    }
    clone() {
        const c = Object.assign(new InstrChannel(), this);
        c.m_listeners = []; // C++ Notifier: do not copy listeners list
        c.m_init = this.m_init.map(e => e.clone());
        c.midiActions = this.midiActions.map(a => ({ ...a, events: a.events.map(e => e.clone()) }));
        c.articulation = this.articulation.map(a => ({ ...a }));
        return c;
    }
}
/**
 * C++ PartChannelSettingsLink: the settings of the main channel (the playback channel of a MidiMapping) are applied to
 * the bound channel (the channel of the instrument)
 */
export class PartChannelSettingsLink {
    m_main = null;
    m_bound = null;
    m_excerpt = false;
    constructor(main = null, bound = null, excerpt = false) {
        this.m_main = main;
        this.m_bound = bound;
        this.m_excerpt = excerpt;
        // Maybe it would be good to assign common properties if the link
        // is constructed in non-excerpt mode. But it is not currently
        // necessary as playback channels are currently recreated on each
        // MIDI remapping.
        main?.addListener(this);
    }
    static applyProperty(p, from, to) {
        switch (p) {
            case InstrChannelProp.VOLUME:
                to.setVolume(from.volume());
                break;
            case InstrChannelProp.PAN:
                to.setPan(from.pan());
                break;
            case InstrChannelProp.CHORUS:
                to.setChorus(from.chorus());
                break;
            case InstrChannelProp.REVERB:
                to.setReverb(from.reverb());
                break;
            case InstrChannelProp.NAME:
                to.setName(from.name());
                break;
            case InstrChannelProp.PROGRAM:
                to.setProgram(from.program());
                break;
            case InstrChannelProp.BANK:
                to.setBank(from.bank());
                break;
            case InstrChannelProp.COLOR:
                to.setColor(from.color());
                break;
            case InstrChannelProp.SYNTI:
                to.setSynti(from.synti());
                break;
            case InstrChannelProp.CHANNEL:
                to.setChannel(from.channel());
                break;
            case InstrChannelProp.USER_BANK_CONTROL:
                to.setUserBankController(from.userBankController());
                break;
        }
    }
    propertyChanged(p) {
        PartChannelSettingsLink.applyProperty(p, this.m_main, this.m_bound);
    }
}
export class Instrument {
    m_id;
    m_longNames = [];
    m_shortNames = [];
    m_trackName = '';
    m_transpose = new Interval();
    m_useDrumset = false;
    m_clefType = [];
    m_minPitchA = 0;
    m_maxPitchA = 127;
    m_minPitchP = 0;
    m_maxPitchP = 127;
    m_instrumentId = '';
    m_musicXmlId = '';
    m_soundId = '';
    m_drumset = null;
    m_channel = [];
    m_midiActions = [];
    m_articulation = [];
    m_stringData = new StringData();
    m_singleNoteDynamics = true;
    m_isPrimary = false;
    m_trait = new Trait();
    m_glissandoStyle = GlissandoStyle.CHROMATIC;
    constructor(m_id = '') {
        this.m_id = m_id;
        // C++ Instrument(String id): a default channel
        const a = new InstrChannel();
        a.setName(InstrChannel.DEFAULT_NAME);
        this.m_channel.push(a);
    }
    static fromTemplate(templ) {
        const instrument = new Instrument(templ.id);
        instrument.setSoundId(templ.soundId);
        instrument.setAmateurPitchRange(templ.minPitchA, templ.maxPitchA);
        instrument.setProfessionalPitchRange(templ.minPitchP, templ.maxPitchP);
        for (const sn of templ.longNames) {
            instrument.addLongName(new StaffName(sn.name(), sn.pos()));
        }
        for (const sn of templ.shortNames) {
            instrument.addShortName(new StaffName(sn.name(), sn.pos()));
        }
        instrument.setTrackName(templ.trackName);
        instrument.setTranspose(templ.transpose.clone());
        instrument.setMusicXmlId(templ.musicXmlId);
        instrument.m_useDrumset = templ.useDrumset;
        if (templ.useDrumset) {
            instrument.setDrumset(templ.drumset ? templ.drumset : smDrumset());
        }
        for (let i = 0; i < templ.staffCount; ++i) {
            instrument.setClefType(i, templ.clefTypes[i].clone());
        }
        // TODO(port): MIDI actions (the templates have none)
        instrument.m_articulation = templ.midiArticulations.map(a => ({ ...a }));
        instrument.m_channel = [];
        for (const c of templ.channel) {
            const ch = new InstrChannel();
            ch.setName(c.name);
            ch.setBank(c.bank);
            // C++ TRead of the template's <controller ctrl="0"/"32"> sets the user bank controller; all bank
            // controllers of instruments.xml have non-zero values, so this is the case for a bank != 0
            ch.setUserBankController(c.bank !== 0);
            ch.setProgram(c.program);
            instrument.m_channel.push(ch);
        }
        if (instrument.m_channel.length === 0) {
            const fallbackChannel = new InstrChannel();
            fallbackChannel.setName(InstrChannel.DEFAULT_NAME);
            fallbackChannel.setProgram(instrument.recognizeMidiProgram());
            instrument.m_channel.push(fallbackChannel);
        }
        instrument.setStringData(templ.stringData.clone());
        instrument.setSingleNoteDynamics(templ.singleNoteDynamics);
        instrument.setTrait(templ.trait.clone());
        instrument.m_glissandoStyle = templ.glissandoStyle;
        return instrument;
    }
    /** C++ Instrument::operator=() / copy constructor */
    assign(i) {
        const isPrimary = this.m_isPrimary; // not copied in C++
        Object.assign(this, i);
        this.m_isPrimary = isPrimary;
        this.m_longNames = [...i.m_longNames];
        this.m_shortNames = [...i.m_shortNames];
        this.m_transpose = i.m_transpose.clone();
        this.m_clefType = i.m_clefType.map(c => c.clone());
        this.m_drumset = i.m_drumset ? i.m_drumset.clone() : null;
        this.m_channel = i.m_channel.map(c => c.clone());
        this.m_midiActions = i.m_midiActions.map(a => ({ ...a, events: a.events.map(e => e.clone()) }));
        this.m_articulation = i.m_articulation.map(a => ({ ...a }));
        this.m_stringData = i.m_stringData.clone();
        this.m_trait = i.m_trait.clone();
    }
    cleffTypeCount() { return this.m_clefType.length; }
    recognizeMidiProgram() {
        const tp = searchTemplate(this.m_id);
        if (tp && tp.channel.length && tp.channel[0].program >= 0) {
            return tp.channel[0].program;
        }
        return 0;
    }
    channel(idx) { return this.m_channel[idx] ?? null; }
    /** C++ channel() (the list) */
    channels() { return this.m_channel; }
    appendChannel(c) { this.m_channel.push(c); }
    clearChannels() { this.m_channel = []; }
    removeChannel(c) {
        const i = this.m_channel.indexOf(c);
        if (i >= 0) {
            this.m_channel.splice(i, 1);
        }
    }
    midiActions() { return this.m_midiActions; }
    addMidiAction(a) { this.m_midiActions.push(a); }
    articulation() { return this.m_articulation; }
    addMidiArticulation(a) { this.m_articulation.push(a); }
    setArticulation(l) { this.m_articulation = l.map(a => ({ ...a })); }
    midiAction(s, channelIdx) {
        // first look in channel list
        for (const a of this.m_channel[channelIdx].midiActions) {
            if (s === a.name) {
                return a;
            }
        }
        for (const a of this.m_midiActions) {
            if (s === a.name) {
                return a;
            }
        }
        return null;
    }
    getVelocityMultiplier(name) {
        for (const a of this.m_articulation) {
            if (a.name === name) {
                return a.velocity / 100;
            }
        }
        return 1;
    }
    /** C++ Instrument::updateGateTime(int* gateTime, name): returns the new gate time */
    updateGateTime(gateTime, name) {
        for (const a of this.m_articulation) {
            if (a.name === name) {
                // Imagine ["staccato", "accent"] articulations
                // accent will override the gate time,
                // so we have to take the minimum value from all articulations
                gateTime = Math.min(gateTime, a.gateTime);
                break;
            }
        }
        return gateTime;
    }
    channelIdx(s) {
        let idx = 0;
        for (const a of this.m_channel) {
            if (!a.name() && s === InstrChannel.DEFAULT_NAME) {
                return idx;
            }
            if (s === a.name()) {
                return idx;
            }
            ++idx;
        }
        return -1;
    }
    /** Return a MusicXML "Sound ID", which is essentially an instrument ID */
    recognizeMusicXmlId() {
        // See https://github.com/w3c/musicxml/blob/gh-pages/schema/sounds.xml
        const defaultMusicXmlId = 'keyboard.piano';
        const defaultMusicXmlPercussionId = 'drum.group'; // our General MIDI Percussion
        const nameList = [this.m_trackName, ...this.m_longNames.map(n => n.name()), ...this.m_shortNames.map(n => n.name())];
        const tmplByName = searchTemplateForInstrNameList(nameList, this.m_useDrumset);
        if (tmplByName && tmplByName.musicXmlId) {
            return tmplByName.musicXmlId;
        }
        const channel = this.channel(0);
        if (!channel) {
            return defaultMusicXmlId;
        }
        const tmplMidiProgram = searchTemplateForMidiProgram(channel.bank(), channel.program(), this.m_useDrumset);
        if (tmplMidiProgram && tmplMidiProgram.musicXmlId) {
            return tmplMidiProgram.musicXmlId;
        }
        return this.m_useDrumset ? defaultMusicXmlPercussionId : defaultMusicXmlId;
    }
    /**
     * When reading a score created with pre-3.6, MuseScore's instrument ID isn't saved in the score file, so we must
     * try to guess the ID based on the MusicXML ID, which is saved. However, MusicXML IDs are not unique, so we must
     * also consider other data to find the best match, preferring more generic instruments when there's a tie.
     */
    recognizeId() {
        // In these cases, the best and/or most generic match is already known,
        // and we don't want to risk returning something else.
        if (this.m_musicXmlId === 'drum.group') {
            return 'percussion-synthesizer'; // General MIDI Percussion (most generic kit)
        }
        else if (this.m_musicXmlId === 'drum.group.set') {
            return 'drumset'; // Large Drum Kit (most generic drum kit)
        }
        else if (this.m_musicXmlId.startsWith('mdl.')) {
            // Use fixed mapping for MDL1 instruments to ensure we get the
            // marching versions (e.g. "marching-snare" and not "snare-drum").
            switch (this.m_musicXmlId) {
                case 'mdl.drum.snare-drum': return 'marching-snare';
                case 'mdl.drum.tenor-drum': return 'marching-tenor-drums';
                case 'mdl.drum.bass-drum': return 'marching-bass-drums';
                case 'mdl.metal.cymbal.crash': return 'marching-cymbals';
                case 'mdl.drum.group.set': return 'drumset';
                default: break;
            }
        }
        // Several instruments have MusicXML ID "strings.group". Let's use the
        // value of controller 32 of the "arco" channel to distinguish them.
        const arco = 'arco';
        const groupHack = this.m_musicXmlId === 'strings.group';
        const idxref = this.channelIdx(arco);
        const val32ref = idxref < 0 ? -1 : this.channel(idxref).bank();
        // For other instruments, consider how closely the instrument data
        // matches each of our templates. Use the ID that gives the best match.
        let fallback = ''; // ID that gave the best match so far
        let bestMatchStrength = 0; // higher when ID is a better match
        for (const g of instrumentGroups()) {
            for (const it of g.instrumentTemplates) {
                if (it.musicXmlId !== this.m_musicXmlId) {
                    continue;
                }
                if (groupHack) {
                    if (!fallback) {
                        // Instrument "Strings" doesn't have bank defined so
                        // if no "strings.group" instrument with requested bank
                        // is found, assume "Strings".
                        fallback = it.id;
                    }
                    for (const chan of it.channel) {
                        if (chan.name === arco && chan.bank === val32ref) {
                            return it.id;
                        }
                    }
                }
                else {
                    const matchStrength = 0
                        + (this.minPitchP() === it.minPitchP ? 1 : 0)
                        + (this.minPitchA() === it.minPitchA ? 1 : 0)
                        + (this.maxPitchA() === it.maxPitchA ? 1 : 0)
                        + (this.maxPitchP() === it.maxPitchP ? 1 : 0);
                    const perfectMatchStrength = 4;
                    if (!fallback || matchStrength > bestMatchStrength) {
                        // Set a fallback ID or update it because we've found a better one.
                        fallback = it.id;
                        bestMatchStrength = matchStrength;
                        if (bestMatchStrength === perfectMatchStrength) {
                            break; // stop looking for matches (in this group)
                        }
                    }
                    else if (matchStrength === bestMatchStrength && it.id.length < fallback.length) {
                        // Update fallback ID because we've found a shorter one that is equally good.
                        // Shorter IDs tend to correspond to more generic instruments (e.g. "piano"
                        // vs. "grand-piano") so it's better to use a shorter one if unsure.
                        fallback = it.id;
                    }
                }
            }
        }
        if (fallback) {
            return fallback;
        }
        return this.m_useDrumset
            ? 'percussion-synthesizer' // General MIDI Percussion (most generic kit)
            : 'piano';
    }
    updateInstrumentId() {
        if (!this.m_musicXmlId) {
            this.m_musicXmlId = this.recognizeMusicXmlId();
        }
        if (!this.m_id) {
            this.m_id = this.recognizeId();
        }
    }
    id() { return this.m_id; }
    stringData() { return this.m_stringData; }
    setStringData(d) { this.m_stringData.set(d); }
    singleNoteDynamics() { return this.m_singleNoteDynamics; }
    isPrimary() { return this.m_isPrimary; }
    setIsPrimary(isPrimary) { this.m_isPrimary = isPrimary; }
    setSingleNoteDynamics(v) { this.m_singleNoteDynamics = v; }
    trait() { return this.m_trait; }
    setTrait(t) { this.m_trait = t; }
    glissandoStyle() { return this.m_glissandoStyle; }
    setGlissandoStyle(v) { this.m_glissandoStyle = v; }
    getSingleNoteDynamicsFromTemplate() {
        const templateName = this.trackName().toLowerCase().replace(/ /g, '-').replace(/♭/g, 'b');
        const tp = searchTemplate(templateName);
        if (tp) {
            return tp.singleNoteDynamics;
        }
        return true;
    }
    setSingleNoteDynamicsFromTemplate() {
        this.setSingleNoteDynamics(this.getSingleNoteDynamicsFromTemplate());
    }
    hasStrings() { return this.m_stringData.strings() > 0; }
    setId(id) { this.m_id = id; }
    instrumentId() { return this.m_instrumentId; }
    setInstrumentId(id) { this.m_instrumentId = id; }
    longNames() { return this.m_longNames; }
    shortNames() { return this.m_shortNames; }
    setLongNames(l) { this.m_longNames = l; }
    setShortNames(l) { this.m_shortNames = l; }
    setLongName(f) {
        this.m_longNames = [];
        if (f.length) {
            this.m_longNames.push(new StaffName(f, 0));
        }
    }
    setShortName(f) {
        this.m_shortNames = [];
        if (f.length) {
            this.m_shortNames.push(new StaffName(f, 0));
        }
    }
    appendLongName(n) { this.m_longNames.push(n); }
    appendShortName(n) { this.m_shortNames.push(n); }
    addLongName(n) { this.m_longNames.push(n); }
    addShortName(n) { this.m_shortNames.push(n); }
    musicXmlId() { return this.m_musicXmlId; }
    setMusicXmlId(id) { this.m_musicXmlId = id; }
    soundId() { return this.m_soundId; }
    setSoundId(id) { this.m_soundId = id; }
    trackName() { return this.m_trackName; }
    nameAsPlainText() {
        return this.m_longNames.length ? this.m_longNames[0].toPlainText() : '';
    }
    abbreviatureAsPlainText() {
        return this.m_shortNames.length ? this.m_shortNames[0].toPlainText() : '';
    }
    /** C++ operator== (the midi actions, articulations and channels are compared by their content) */
    equals(i) {
        const names = (a, b) => a.length === b.length && a.every((n, k) => n.name() === b[k].name() && n.pos() === b[k].pos());
        let equal = names(i.m_longNames, this.m_longNames);
        equal &&= names(i.m_shortNames, this.m_shortNames);
        equal &&= i.m_trackName === this.m_trackName;
        equal &&= i.m_id === this.m_id;
        equal &&= i.m_soundId === this.m_soundId;
        equal &&= i.m_musicXmlId === this.m_musicXmlId;
        equal &&= i.m_minPitchA === this.m_minPitchA;
        equal &&= i.m_maxPitchA === this.m_maxPitchA;
        equal &&= i.m_minPitchP === this.m_minPitchP;
        equal &&= i.m_maxPitchP === this.m_maxPitchP;
        equal &&= i.m_transpose.diatonic === this.m_transpose.diatonic;
        equal &&= i.m_transpose.chromatic === this.m_transpose.chromatic;
        equal &&= i.m_useDrumset === this.m_useDrumset;
        equal &&= JSON.stringify(i.m_drumset) === JSON.stringify(this.m_drumset);
        equal &&= i.m_stringData.frets() === this.m_stringData.frets()
            && i.m_stringData.stringList().length === this.m_stringData.stringList().length
            && i.m_stringData.stringList().every((s, k) => s.equals(this.m_stringData.stringList()[k]));
        equal &&= JSON.stringify(i.m_midiActions) === JSON.stringify(this.m_midiActions);
        equal &&= JSON.stringify(i.m_articulation) === JSON.stringify(this.m_articulation);
        // the cached midi init events of the channels are not compared
        const channelJson = (c) => JSON.stringify(c, (k, v) => k === 'm_init' || k === 'm_mustUpdateInit' ? undefined : v);
        equal &&= channelJson(i.m_channel) === channelJson(this.m_channel);
        equal &&= i.m_clefType.length === this.m_clefType.length && i.m_clefType.every((c, k) => c.equals(this.m_clefType[k]));
        equal &&= i.m_singleNoteDynamics === this.m_singleNoteDynamics;
        return equal;
    }
    setTrackName(s) { this.m_trackName = s; }
    transpose() { return this.m_transpose; }
    setTranspose(v) { this.m_transpose = v; }
    useDrumset() { return this.m_useDrumset; }
    setUseDrumset(val) {
        this.m_useDrumset = val;
        if (val && !this.m_drumset) {
            this.m_drumset = smDrumset().clone();
        }
    }
    drumset() { return this.m_drumset; }
    /** the family of the instrument template (instruments.xml) */
    family() {
        return searchTemplate(this.m_id)?.familyId() ?? '';
    }
    isVocalInstrument() {
        const instrumentFamily = this.family();
        return instrumentFamily === 'voices' || instrumentFamily === 'voice-groups';
    }
    isNormallyMultiStaveInstrument() {
        const instrumentFamily = this.family();
        return instrumentFamily === 'keyboards'
            || instrumentFamily === 'organs'
            || instrumentFamily === 'keyboard-percussion'
            || instrumentFamily === 'harps'
            || instrumentFamily === 'accordions';
    }
    setDrumset(ds) {
        if (ds) {
            this.m_useDrumset = true;
            this.m_drumset = ds.clone();
        }
        else {
            this.m_useDrumset = false;
            this.m_drumset = null;
        }
    }
    clefType(staffIdx) {
        if (staffIdx >= this.m_clefType.length) {
            if (this.m_clefType.length === 0) {
                return new ClefTypeList();
            }
            return this.m_clefType[0];
        }
        return this.m_clefType[staffIdx];
    }
    setClefType(staffIdx, c) {
        while (this.m_clefType.length <= staffIdx) {
            this.m_clefType.push(new ClefTypeList());
        }
        this.m_clefType[staffIdx] = c;
    }
    minPitchA() { return this.m_minPitchA; }
    maxPitchA() { return this.m_maxPitchA; }
    minPitchP() { return this.m_minPitchP; }
    maxPitchP() { return this.m_maxPitchP; }
    setMinPitchA(v) { this.m_minPitchA = v; }
    setMaxPitchA(v) { this.m_maxPitchA = v; }
    setMinPitchP(v) { this.m_minPitchP = v; }
    setMaxPitchP(v) { this.m_maxPitchP = v; }
    setAmateurPitchRange(a, b) { this.m_minPitchA = a; this.m_maxPitchA = b; }
    setProfessionalPitchRange(a, b) { this.m_minPitchP = a; this.m_maxPitchP = b; }
}
const defaultInstrument = new Instrument();
export class InstrumentList extends SortedMap {
    instrument(tick) {
        if (this.empty()) {
            return defaultInstrument;
        }
        let i = this.upperBound(tick);
        if (i === 0) {
            return defaultInstrument;
        }
        --i;
        return this.valueAt(i);
    }
    setInstrument(instr, tick) {
        this.set(tick, instr);
    }
}
