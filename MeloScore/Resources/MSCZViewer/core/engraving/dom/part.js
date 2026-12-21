/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/part.h/.cpp (engraving relevant parts)
 */
import { Fraction } from '../types/fraction.js';
import { AutoOnOff, ElementType, PreferSharpFlat, VOICES, nidx } from '../types/types.js';
import { EngravingObject } from './engravingobject.js';
import { InstrChannel, Instrument, InstrumentList } from './instrument.js';
import { SegmentType } from './segment.js';
import { Pid } from './property.js';
import { SortedMap } from '../../framework/global/sortedmap.js';
export class Part extends EngravingObject {
    static MAIN_INSTRUMENT_TICK = new Fraction(-1, 1);
    static DEFAULT_COLOR = 0x3399ff;
    m_partName = ''; // used in tracklist (mixer)
    m_instruments = new InstrumentList();
    m_staves = [];
    m_id = '';
    m_show = true; // show part in partitur if true
    m_soloist = false;
    m_color = Part.DEFAULT_COLOR;
    m_hideWhenEmpty = AutoOnOff.AUTO;
    m_hideStavesWhenIndividuallyEmpty = false;
    m_preferSharpFlat = PreferSharpFlat.AUTO;
    m_capoFret = 0;
    m_stringTunings = new SortedMap();
    /** C++ public member harpDiagrams */
    harpDiagrams = new SortedMap();
    constructor(score) {
        super(ElementType.PART, score);
        this.m_instruments.setInstrument(new Instrument(), -1); // default instrument
    }
    /** C++ Part::clone (the copy constructor: the staves and instruments are shared with this part, not copied) */
    clone() {
        const p = new Part(this.score());
        p.m_partName = this.m_partName;
        p.m_instruments = new InstrumentList();
        for (let i = 0; i < this.m_instruments.size(); ++i) {
            p.m_instruments.set(this.m_instruments.keyAt(i), this.m_instruments.valueAt(i));
        }
        p.m_staves = [...this.m_staves];
        p.m_id = this.m_id;
        p.m_show = this.m_show;
        p.m_soloist = this.m_soloist;
        p.m_color = this.m_color;
        p.m_hideWhenEmpty = this.m_hideWhenEmpty;
        p.m_hideStavesWhenIndividuallyEmpty = this.m_hideStavesWhenIndividuallyEmpty;
        p.m_preferSharpFlat = this.m_preferSharpFlat;
        p.m_stringTunings = new SortedMap();
        for (let i = 0; i < this.m_stringTunings.size(); ++i) {
            p.m_stringTunings.set(this.m_stringTunings.keyAt(i), this.m_stringTunings.valueAt(i));
        }
        p.harpDiagrams = new SortedMap();
        for (let i = 0; i < this.harpDiagrams.size(); ++i) {
            p.harpDiagrams.set(this.harpDiagrams.keyAt(i), this.harpDiagrams.valueAt(i));
        }
        return p;
    }
    id() { return this.m_id; }
    setId(id) { this.m_id = id; }
    nstaves() { return this.m_staves.length; }
    staves() { return this.m_staves; }
    appendStaff(staff) { this.m_staves.push(staff); }
    insertStaff(staff, idx) {
        if (idx >= this.m_staves.length) {
            idx = this.m_staves.length;
        }
        this.m_staves.splice(idx, 0, staff);
        staff.setPart(this);
    }
    removeStaff(staff) {
        const i = this.m_staves.indexOf(staff);
        if (i >= 0) {
            this.m_staves.splice(i, 1);
        }
    }
    clearStaves() { this.m_staves = []; }
    staff(idx) { return this.m_staves[idx] ?? null; }
    startTrack() {
        if (!this.m_staves.length) {
            return nidx;
        }
        return this.m_staves[0].idx() * VOICES;
    }
    endTrack() {
        if (!this.m_staves.length) {
            return nidx;
        }
        return this.m_staves[this.m_staves.length - 1].idx() * VOICES + VOICES;
    }
    stringData(tick, staffIdx) {
        const instrument = this.instrument(tick);
        let reflectTranspositionInLinkedTab = true;
        const staff = staffIdx !== nidx ? this.score().staff(staffIdx) : null;
        if (staff && staff.isTabStaff(tick)) {
            const primaryStaff = staff.primaryStaff();
            if (primaryStaff) {
                reflectTranspositionInLinkedTab = primaryStaff.reflectTranspositionInLinkedTab();
            }
        }
        let stringTunings = null;
        if (reflectTranspositionInLinkedTab) {
            const i = this.m_stringTunings.upperBound(tick.ticks()) - 1; // muse::findLessOrEqual
            if (i >= 0) {
                stringTunings = this.m_stringTunings.valueAt(i);
            }
        }
        if (stringTunings) {
            //!NOTE: if there is string tunings element between current instrument and current tick,
            //! then return string data from string tunings element
            const stringTuningsInstrument = this.instrument(stringTunings.tick());
            if (instrument === stringTuningsInstrument) {
                return stringTunings.stringData();
            }
        }
        return instrument.stringData();
    }
    stringTunings() { return this.m_stringTunings; }
    addStringTunings(stringTunings) {
        this.m_stringTunings.set(stringTunings.segment().tick().ticks(), stringTunings);
    }
    removeStringTunings(stringTunings) {
        const t = stringTunings.segment().tick().ticks();
        if (this.m_stringTunings.get(t) === stringTunings) {
            this.m_stringTunings.erase(t);
        }
    }
    addHarpDiagram(harpDiagram) {
        this.harpDiagrams.set(harpDiagram.segment().tick().ticks(), harpDiagram);
    }
    removeHarpDiagram(harpDiagram) {
        const t = harpDiagram.segment().tick().ticks();
        if (this.harpDiagrams.get(t) === harpDiagram) {
            this.harpDiagrams.erase(t);
        }
    }
    clearHarpDiagrams() {
        this.harpDiagrams.clear();
    }
    currentHarpDiagram(tick) {
        let i = this.harpDiagrams.upperBound(tick.ticks());
        if (i !== 0) {
            --i;
        }
        if (i === this.harpDiagrams.size()) {
            return null;
        }
        else if (tick.lt(Fraction.fromTicks(this.harpDiagrams.keyAt(i)))) {
            return null;
        }
        return this.harpDiagrams.valueAt(i);
    }
    nextHarpDiagram(tick) {
        const i = this.harpDiagrams.upperBound(tick.ticks());
        return i === this.harpDiagrams.size() ? null : this.harpDiagrams.valueAt(i);
    }
    prevHarpDiagram(tick) {
        const i = this.harpDiagrams.lowerBound(tick.ticks());
        if (i === 0) {
            return null;
        }
        return this.harpDiagrams.valueAt(i - 1);
    }
    currentHarpDiagramTick(tick) {
        if (this.harpDiagrams.empty()) {
            return new Fraction(0, 1);
        }
        const i = this.harpDiagrams.upperBound(tick.ticks());
        if (i === 0) {
            return new Fraction(0, 1);
        }
        return Fraction.fromTicks(this.harpDiagrams.keyAt(i - 1));
    }
    /** C++ Part::masterPart() */
    masterPart() {
        if (this.score().isMaster()) {
            return this;
        }
        if (!this.m_staves.length) {
            return this;
        }
        const st = this.m_staves[0];
        const links = st.links();
        if (!links) {
            return this;
        }
        for (const le of links) {
            if (le.isStaff() && le.score().isMaster()) {
                const p = le.part();
                if (p) {
                    return p;
                }
            }
        }
        return this;
    }
    instrument(tick = new Fraction(-1, 1)) {
        return this.m_instruments.instrument(tick.ticks());
    }
    instruments() { return this.m_instruments; }
    setInstruments(instruments) { this.m_instruments = instruments; }
    /** the number of chord symbols (also of fret diagrams) of the part */
    harmonyCount() {
        if (!this.score()) {
            return 0;
        }
        const firstM = this.score().firstMeasure();
        if (!firstM) {
            return 0;
        }
        const st = SegmentType.ChordRest;
        let count = 0;
        for (let seg = firstM.first(st); seg; seg = seg.next1(st)) {
            for (const e of seg.annotations()) {
                if ((e.isHarmony() || (e.isFretDiagram() && e.harmony())) && e.track() >= this.startTrack()
                    && e.track() < this.endTrack()) {
                    count++;
                }
            }
        }
        return count;
    }
    /** adds the "harmony" channel (chord symbol playback) to the instrument if there are chord symbols, removes it if not */
    updateHarmonyChannels(isDoOnInstrumentChanged, checkRemoval = false) {
        const onInstrumentChanged = () => {
            this.masterScore().rebuildMidiMapping();
            this.masterScore().updateChannel();
            this.score().masterScore().setInstrumentsChanged(true);
            this.score().setLayoutAll(); //do we need this?
        };
        // usage of harmony count is okay even if expensive since checking harmony channel will shortcircuit if existent
        // harmonyCount will only be called on loading of a score (where it will need to be scanned for harmony anyway)
        // or when the first harmony of a score is just added
        if (checkRemoval) {
            //may be a bit expensive since it gets called after every single delete or undo, but it should be okay for now
            //~OPTIM~
            if (this.harmonyCount() === 0) {
                const instr = this.instrument();
                const hChIdx = instr.channelIdx(InstrChannel.HARMONY_NAME);
                if (hChIdx !== -1) {
                    const hChan = instr.channel(hChIdx);
                    instr.removeChannel(hChan);
                    if (isDoOnInstrumentChanged) {
                        onInstrumentChanged();
                    }
                    return;
                }
            }
        }
        if (!this.harmonyChannel() && this.harmonyCount() > 0) {
            const instr = this.instrument();
            const c = instr.channel(0).clone();
            // default to program 0, which is piano in General MIDI
            c.setProgram(0);
            if (c.bank() === 128) { // drumset?
                c.setBank(0);
            }
            c.setName(InstrChannel.HARMONY_NAME);
            instr.appendChannel(c);
            onInstrumentChanged();
        }
    }
    harmonyChannel() {
        const instr = this.instrument();
        if (!instr) {
            return null;
        }
        const chanIdx = instr.channelIdx(InstrChannel.HARMONY_NAME);
        if (chanIdx === -1) {
            return null;
        }
        return instr.channel(chanIdx);
    }
    hasChordSymbol() {
        return this.harmonyChannel() !== null;
    }
    setInstrument(i, tick = new Fraction(-1, 1)) {
        this.m_instruments.setInstrument(i, tick.ticks());
    }
    insertTime(tick, len) {
        if (len.isZero()) {
            return;
        }
        // move all instruments
        if (len.lt(new Fraction(0, 1))) {
            // remove instruments between tickpos >= tick and tickpos < (tick+len)
            // ownership goes back to class InstrumentChange()
            this.m_instruments.eraseRange(this.m_instruments.lowerBound(tick.ticks()), this.m_instruments.lowerBound(tick.minus(len).ticks()));
            // remove harp pedal diagrams between tickpo >= tick
            this.harpDiagrams.eraseRange(this.harpDiagrams.lowerBound(tick.ticks()), this.harpDiagrams.lowerBound(tick.minus(len).ticks()));
        }
        const il = [];
        for (let i = this.m_instruments.lowerBound(tick.ticks()); i < this.m_instruments.size();) {
            il.push([this.m_instruments.keyAt(i) + len.ticks(), this.m_instruments.valueAt(i)]);
            this.m_instruments.eraseAt(i);
        }
        for (const [t, instrument] of il) {
            if (!this.m_instruments.has(t)) { // std::map::insert: existing keys are kept
                this.m_instruments.set(t, instrument);
            }
        }
        const hd2 = [];
        for (let h = this.harpDiagrams.lowerBound(tick.ticks()); h < this.harpDiagrams.size();) {
            hd2.push([this.harpDiagrams.keyAt(h) + len.ticks(), this.harpDiagrams.valueAt(h)]);
            this.harpDiagrams.eraseAt(h);
        }
        for (const [t, diagram] of hd2) {
            this.harpDiagrams.insert(t, diagram);
        }
    }
    removeInstrument(tick) {
        this.m_instruments.erase(tick.ticks());
    }
    longNames(tick = new Fraction(-1, 1)) { return this.instrument(tick).longNames(); }
    shortNames(tick = new Fraction(-1, 1)) { return this.instrument(tick).shortNames(); }
    longName(tick = new Fraction(-1, 1)) {
        const nl = this.longNames(tick);
        return nl.length ? nl[0].name() : '';
    }
    shortName(tick = new Fraction(-1, 1)) {
        const nl = this.shortNames(tick);
        return nl.length ? nl[0].name() : '';
    }
    setLongNames(name, tick = new Fraction(-1, 1)) { this.instrument(tick).setLongNames(name); }
    setShortNames(name, tick = new Fraction(-1, 1)) { this.instrument(tick).setShortNames(name); }
    setLongName(s) { this.instrument().setLongName(s); }
    setShortName(s) { this.instrument().setShortName(s); }
    setMidiProgram(program, bank = 0) {
        const c = this.instrument().channel(0);
        c.setProgram(program);
        c.setBank(bank);
    }
    /** C++ setPlainLongName: setLongName(XmlWriter::xmlString(s)) */
    setPlainLongName(s) { this.setLongName(xmlString(s)); }
    /** C++ setPlainShortName: setShortName(XmlWriter::xmlString(s)) */
    setPlainShortName(s) { this.setShortName(xmlString(s)); }
    setLongNameAll(s) {
        for (const instrument of this.m_instruments.values()) {
            instrument.setLongName(s);
        }
    }
    setShortNameAll(s) {
        for (const instrument of this.m_instruments.values()) {
            instrument.setShortName(s);
        }
    }
    setPlainLongNameAll(s) { this.setLongNameAll(xmlString(s)); }
    setPlainShortNameAll(s) { this.setShortNameAll(xmlString(s)); }
    instrumentName(tick = new Fraction(-1, 1)) { return this.instrument(tick).trackName(); }
    instrumentId(tick = new Fraction(-1, 1)) { return this.instrument(tick).id(); }
    show() { return this.m_show; }
    setShow(val) { this.m_show = val; }
    isVisible() { return this.m_show; }
    soloist() { return this.m_soloist; }
    setSoloist(val) { this.m_soloist = val; }
    /** C++ initFromInstrTemplate(const InstrumentTemplate*) */
    initFromInstrTemplate(t) {
        this.m_partName = t.longNames.length ? t.longNames[0].name() : t.trackName;
        this.setInstrument(Instrument.fromTemplate(t));
    }
    partName() { return this.m_partName; }
    setPartName(s) { this.m_partName = s; }
    midiChannel() { return this.masterScore().midiChannel(this.instrument().channel(0).channel()); }
    midiPort() { return this.masterScore().midiPort(this.instrument().channel(0).channel()); }
    capoFret() { return this.m_capoFret; }
    setCapoFret(capoFret) { this.m_capoFret = capoFret; }
    /** C++ setMidiChannel(int ch, int port = -1, const Fraction& tick = { -1, 1 }) (tick != -1 for InstrumentChange) */
    setMidiChannel(ch, port = -1, tick = new Fraction(-1, 1)) {
        const channel = this.instrument(tick).channel(0);
        if (channel.channel() === -1) {
            this.masterScore().addMidiMapping(channel, this, port, ch);
        }
        else {
            this.masterScore().updateMidiMapping(channel, this, port, ch);
        }
    }
    color() { return this.m_color; }
    setColor(v) { this.m_color = v; }
    hideWhenEmpty() { return this.m_hideWhenEmpty; }
    setHideWhenEmpty(v) { this.m_hideWhenEmpty = v; }
    hideStavesWhenIndividuallyEmpty() { return this.m_hideStavesWhenIndividuallyEmpty; }
    setHideStavesWhenIndividuallyEmpty(v) { this.m_hideStavesWhenIndividuallyEmpty = v; }
    preferSharpFlat() { return this.m_preferSharpFlat; }
    setPreferSharpFlat(v) { this.m_preferSharpFlat = v; }
    hasPitchedStaff() { return this.m_staves.some(s => s.isPitchedStaff(new Fraction(0, 1))); }
    hasTabStaff() { return this.m_staves.some(s => s.isTabStaff(new Fraction(0, 1))); }
    hasDrumStaff() { return this.m_staves.some(s => s.isDrumStaff(new Fraction(0, 1))); }
    getProperty(id) {
        switch (id) {
            case Pid.VISIBLE:
                return this.m_show;
            case Pid.HIDE_WHEN_EMPTY:
                return this.m_hideWhenEmpty;
            case Pid.HIDE_STAVES_WHEN_INDIVIDUALLY_EMPTY:
                return this.m_hideStavesWhenIndividuallyEmpty;
            case Pid.USE_DRUMSET:
                return this.instrument().useDrumset();
            case Pid.PREFER_SHARP_FLAT:
                return this.preferSharpFlat();
            default:
                return undefined;
        }
    }
    setProperty(id, v) {
        switch (id) {
            case Pid.VISIBLE:
                this.setShow(!!v);
                break;
            case Pid.HIDE_WHEN_EMPTY:
                this.setHideWhenEmpty(v);
                break;
            case Pid.HIDE_STAVES_WHEN_INDIVIDUALLY_EMPTY:
                this.setHideStavesWhenIndividuallyEmpty(!!v);
                break;
            case Pid.USE_DRUMSET:
                this.instrument().setUseDrumset(!!v);
                break;
            case Pid.PREFER_SHARP_FLAT:
                this.setPreferSharpFlat(v);
                break;
            default:
                return false;
        }
        this.score().setLayoutAll();
        return true;
    }
}
/** C++ XmlWriter::xmlString (not imported to avoid an import cycle) */
function xmlString(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
