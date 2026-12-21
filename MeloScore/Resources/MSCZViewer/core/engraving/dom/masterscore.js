/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/masterscore.h/.cpp
 * TODO(port): playback score, the PartChannelSettingsLinks of excerpts (m_playbackSettingsLinks)
 */
import { RepeatList } from './repeatlist.js';
import { LoopBoundaryType, Score } from './score.js';
import { TimeSigMap } from './sig.js';
import { TempoMap } from './tempo.js';
import { UndoStack } from '../editing/undo.js';
import { CmdState } from '../editing/cmdstate.js';
import { PartChannelSettingsLink } from './instrument.js';
import { Fraction } from '../types/fraction.js';
import { DefaultStyle } from '../style/defaultstyle.js';
/** the "platform" meta tag of new scores (C++ Q_OS_WIN / Q_OS_MAC / Q_OS_LINUX) */
function platformName() {
    const g = globalThis;
    const p = g.process?.platform ?? g.navigator?.platform ?? g.navigator?.userAgent ?? '';
    if (/^win|windows/i.test(p)) {
        return 'Microsoft Windows';
    }
    if (/darwin|mac/i.test(p)) {
        return 'Apple Macintosh';
    }
    if (/linux/i.test(p)) {
        return 'Linux';
    }
    return 'Unknown';
}
/** C++ MidiMapping (masterscore.h) */
export class MidiMapping {
    m_part = null;
    m_articulation = null;
    m_port = 0;
    m_channel = 0;
    m_masterChannel = null;
    m_link = new PartChannelSettingsLink();
    part() { return this.m_part; }
    articulation() { return this.m_articulation; }
    port() { return this.m_port; }
    channel() { return this.m_channel; }
}
export class MasterScore extends Score {
    /** C++ m_activeMidiPitches: MIDI keys currently being held down */
    m_activeMidiPitches = [];
    activeMidiPitches() { return this.m_activeMidiPitches; }
    m_sigmap = new TimeSigMap();
    m_tempomap = new TempoMap();
    m_loopBoundaries = [new Fraction(0, 1), new Fraction(0, 1)]; // 0 - LoopIn, 1 - LoopOut
    m_loopBoundaryTickChanged = new Set();
    m_mscoreVersion = '';
    m_mscoreRevision = 0;
    m_expandRepeats = true;
    m_expandedRepeatList = new RepeatList(this);
    m_nonExpandedRepeatList = new RepeatList(this);
    m_undoStack = new UndoStack();
    m_cmdState = new CmdState(); // modified during cmd processing
    m_excerpts = [];
    m_midiMapping = [];
    m_isSimpleMidiMapping = false; // midi mapping is simple if all ports and channels don't decrease and don't have
    // 'holes' except drum tracks
    m_midiPortCount = 0; // A count of JACK/ALSA midi out ports
    constructor() {
        super();
        this.m_metaTags.set('platform', platformName());
        for (const tag of ['movementNumber', 'movementTitle', 'workNumber', 'workTitle', 'arranger', 'composer', 'lyricist',
            'translator', 'source', 'copyright']) {
            this.m_metaTags.set(tag, '');
        }
        const d = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        this.m_metaTags.set('creationDate', `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
    }
    isMaster() { return true; }
    excerpts() { return this.m_excerpts; }
    addExcerpt(ex, index = -1) {
        if (!ex.inited()) {
            this.initParts(ex);
        }
        this.m_excerpts.splice(index === -1 ? this.m_excerpts.length : index, 0, ex);
        this.setExcerptsChanged(true);
    }
    /** C++ MasterScore::initParts (excerpt.cpp) */
    initParts(excerpt) {
        let nstaves = 1; // Initialise to 1 to force writing of the first part.
        const assignedStavesIds = new Set();
        for (const excerptStaff of excerpt.excerptScore().staves()) {
            const ls = excerptStaff.links();
            if (!ls) {
                continue;
            }
            for (const le of ls) {
                if (le.score() !== this) {
                    continue;
                }
                const linkedMasterStaff = le;
                if (assignedStavesIds.has(linkedMasterStaff.id())) {
                    continue;
                }
                const excerptPart = excerptStaff.part();
                const masterPart = linkedMasterStaff.part();
                //! NOTE: parts/staves of excerpt must have the same ID as parts/staves of the master score
                //! In fact, excerpts are just viewers for the master score
                excerptStaff.setId(linkedMasterStaff.id());
                excerptPart.setId(masterPart.id());
                assignedStavesIds.add(linkedMasterStaff.id());
                // For instruments with multiple staves, every staff will point to the
                // same part. To prevent adding the same part several times to the excerpt,
                // add only the part of the first staff pointing to the part.
                if (!(--nstaves)) {
                    excerpt.parts().push(linkedMasterStaff.part());
                    nstaves = linkedMasterStaff.part().nstaves();
                }
                break;
            }
        }
        if (!excerpt.tracksMapping().length) { // SHOULDN'T HAPPEN, protected in the UI, but it happens during read-in!!!
            excerpt.updateTracksMapping();
        }
    }
    /** C++ createScore(): a part score with the base style */
    createScore() {
        const s = new Score(this);
        s.setStyle(DefaultStyle.baseStyle());
        return s;
    }
    masterScore() { return this; }
    sigmap() { return this.m_sigmap; }
    tempomap() { return this.m_tempomap; }
    setTempomap(tm) { this.m_tempomap = tm; }
    undoStack() { return this.m_undoStack; }
    cmdState() { return this.m_cmdState; }
    addLayoutFlags(val) { this.m_cmdState.layoutFlags |= val; }
    setInstrumentsChanged(val) { this.m_cmdState.instrumentsChanged = val; }
    setExcerptsChanged(val) { this.m_cmdState.excerptsChanged = val; }
    excerptsChanged() { return this.m_cmdState.excerptsChanged; }
    setPlaylistDirty() {
        this.m_expandedRepeatList.setScoreChanged();
        this.m_nonExpandedRepeatList.setScoreChanged();
    }
    expandRepeats() { return this.m_expandRepeats; }
    loopBoundaryTick(type) {
        if (type === LoopBoundaryType.Unknown) {
            return new Fraction(0, 1);
        }
        return this.m_loopBoundaries[type];
    }
    setLoopBoundaryTick(type, tick) {
        if (type === LoopBoundaryType.Unknown) {
            return;
        }
        if (tick.lt(new Fraction(0, 1))) {
            tick = new Fraction(0, 1);
        }
        const last = this.lastMeasure();
        if (last && tick.gt(last.endTick())) {
            // End Reverb may last longer than written notation, but cursor position should not
            tick = last.endTick();
        }
        this.m_loopBoundaries[type] = tick;
        // even though tick position might not have changed, layout might have
        // so we should update cursor here
        for (const l of [...this.m_loopBoundaryTickChanged]) {
            l(type, tick.ticks());
        }
    }
    /** C++ Score::loopBoundaryTickChanged() (a channel): returns a function removing the listener */
    onLoopBoundaryTickChanged(listener) {
        this.m_loopBoundaryTickChanged.add(listener);
        return () => this.m_loopBoundaryTickChanged.delete(listener);
    }
    setExpandRepeats(expand) {
        if (this.m_expandRepeats === expand) {
            return;
        }
        this.m_expandRepeats = expand;
        this.setPlaylistDirty();
    }
    /** needed for usage in Seq::processMessages */
    updateRepeatListTempo() {
        this.m_expandedRepeatList.updateTempo();
        this.m_nonExpandedRepeatList.updateTempo();
    }
    updateRepeatList() {
        this.m_expandedRepeatList.update(true);
        this.m_nonExpandedRepeatList.update(false);
    }
    repeatList(expandRepeats = this.m_expandRepeats, updateTies = true) {
        if (expandRepeats) {
            this.m_expandedRepeatList.update(true, updateTies);
            return this.m_expandedRepeatList;
        }
        this.m_nonExpandedRepeatList.update(false, updateTies);
        return this.m_nonExpandedRepeatList;
    }
    // ---------------------------------------------------------------------------------------------------------------
    //   MIDI mapping (port of src/engraving/dom/midimapping.cpp)
    // ---------------------------------------------------------------------------------------------------------------
    midiMapping() { return this.m_midiMapping; }
    midiMappingAt(channel) { return this.m_midiMapping[channel]; }
    midiPort(idx) { return this.m_midiMapping[idx].port(); }
    midiChannel(idx) { return this.m_midiMapping[idx].channel(); }
    exportMidiMapping() { return !this.m_isSimpleMidiMapping; }
    midiPortCount() { return this.m_midiPortCount; }
    setMidiPortCount(n) { this.m_midiPortCount = n; }
    rebuildMidiMapping() {
        // TODO(port): playback score (m_playbackScore)
        this.removeDeletedMidiMapping();
        const maxport = this.updateMidiMappings();
        this.reorderMidiMapping();
        this.rebuildExcerptsMidiMapping();
        this.setMidiPortCount(maxport);
    }
    //---------------------------------------------------------
    //   checkMidiMapping
    //   midi mapping is simple if all ports and channels
    //   don't decrease and don't have 'holes' except drum tracks
    //---------------------------------------------------------
    checkMidiMapping() {
        this.m_isSimpleMidiMapping = true;
        this.rebuildMidiMapping();
        const drum = [];
        for (const part of this.parts()) {
            for (const instr of part.instruments().values()) {
                for (let j = 0; j < instr.channels().length; ++j) {
                    drum.push(instr.useDrumset());
                }
            }
        }
        let lastChannel = -1; // port*16+channel
        let lastDrumPort = -1;
        let index = 0;
        for (const m of this.m_midiMapping) {
            if (index >= drum.length) {
                break;
            }
            if (drum[index]) {
                lastDrumPort++;
                if (m.port() !== lastDrumPort) {
                    this.m_isSimpleMidiMapping = false;
                    return;
                }
            }
            else {
                lastChannel++;
                if (lastChannel % 16 === 9) {
                    lastChannel++;
                }
                const p = Math.trunc(lastChannel / 16);
                const c = lastChannel % 16;
                if (m.port() !== p || m.channel() !== c) {
                    this.m_isSimpleMidiMapping = false;
                    return;
                }
            }
            index++;
        }
    }
    getNextFreeMidiMapping(occupiedMidiChannels, search, p = -1, ch = -1) {
        if (ch !== -1 && p !== -1) {
            return p * 16 + ch;
        }
        else if (ch !== -1 && p === -1) {
            for (let port = 0;; port++) {
                if (!occupiedMidiChannels.has(port * 16 + ch)) {
                    occupiedMidiChannels.add(port * 16 + ch);
                    return port * 16 + ch;
                }
            }
        }
        else if (ch === -1 && p !== -1) {
            for (let channel = 0; channel < 16; channel++) {
                if (channel !== 9 && !occupiedMidiChannels.has(p * 16 + channel)) {
                    occupiedMidiChannels.add(p * 16 + channel);
                    return p * 16 + channel;
                }
            }
        }
        for (;; search.from++) {
            if (search.from % 16 !== 9 && !occupiedMidiChannels.has(search.from)) {
                occupiedMidiChannels.add(search.from);
                return search.from;
            }
        }
    }
    getNextFreeDrumMidiMapping(occupiedMidiChannels) {
        for (let i = 0;; i++) {
            if (!occupiedMidiChannels.has(i * 16 + 9)) {
                occupiedMidiChannels.add(i * 16 + 9);
                return i * 16 + 9;
            }
        }
    }
    rebuildExcerptsMidiMapping() {
        for (const ex of this.excerpts()) {
            const excerptScore = ex.excerptScore();
            if (!excerptScore) {
                continue;
            }
            for (const p of excerptScore.parts()) {
                const masterPart = p.masterPart();
                if (!masterPart.score().isMaster()) {
                    // C++ LOGW() << "rebuildExcerptsMidiMapping: no part in master score is linked with " << p->partName()
                    continue;
                }
                for (const [tick, iMaster] of masterPart.instruments()) {
                    const iLocal = p.instrument(Fraction.fromTicks(tick));
                    const nchannels = iMaster.channels().length;
                    if (iLocal.channels().length !== nchannels) {
                        // may happen, e.g., if user changes an instrument
                        iLocal.assign(iMaster);
                        continue;
                    }
                    for (let c = 0; c < nchannels; ++c) {
                        const cLocal = iLocal.channel(c);
                        const cMaster = iMaster.channel(c);
                        cLocal.setChannel(cMaster.channel());
                    }
                }
            }
        }
    }
    //---------------------------------------------------------
    //   reorderMidiMapping
    //   Set mappings in order you see in Add->Instruments
    //---------------------------------------------------------
    reorderMidiMapping() {
        let sequenceNumber = 0;
        for (const part of this.parts()) {
            for (const instr of part.instruments().values()) {
                for (const channel of instr.channels()) {
                    if (this.m_midiMapping[sequenceNumber].part() === part
                        && this.m_midiMapping[sequenceNumber].m_masterChannel === channel) {
                        sequenceNumber++;
                        continue;
                    }
                    const shouldBe = channel.channel();
                    const tmp = this.m_midiMapping[sequenceNumber];
                    this.m_midiMapping[sequenceNumber] = this.m_midiMapping[shouldBe];
                    this.m_midiMapping[shouldBe] = tmp;
                    this.m_midiMapping[sequenceNumber].articulation().setChannel(sequenceNumber);
                    channel.setChannel(sequenceNumber);
                    this.m_midiMapping[shouldBe].articulation().setChannel(shouldBe);
                    sequenceNumber++;
                }
            }
        }
    }
    //---------------------------------------------------------
    //   removeDeletedMidiMapping
    //   Remove mappings to deleted instruments
    //---------------------------------------------------------
    removeDeletedMidiMapping() {
        let removeOffset = 0;
        const mappingSize = this.m_midiMapping.length;
        for (let index = 0; index < mappingSize; index++) {
            const part = this.m_midiMapping[index].part();
            if (!part || !this.parts().includes(part)) {
                removeOffset++;
                continue;
            }
            // Not all channels could exist
            let channelExists = false;
            for (const instr of part.instruments().values()) {
                const mm = this.m_midiMapping[index];
                channelExists = mm.articulation().channel() !== -1
                    && instr.channels().includes(mm.m_masterChannel)
                    && !(mm.port() === -1 && mm.channel() === -1);
                if (channelExists) {
                    break;
                }
            }
            if (!channelExists) {
                removeOffset++;
                continue;
            }
            // Let's do a left shift by 'removeOffset' items if necessary
            if (index !== 0 && removeOffset !== 0) {
                this.m_midiMapping[index - removeOffset] = this.m_midiMapping[index];
                const chanVal = this.m_midiMapping[index - removeOffset].articulation().channel();
                this.m_midiMapping[index - removeOffset].articulation().setChannel(chanVal - removeOffset);
            }
        }
        // We have 'removeOffset' deleted instruments, let's remove their mappings
        for (let index = 0; index < removeOffset; index++) {
            this.m_midiMapping.pop();
        }
    }
    //---------------------------------------------------------
    //   updateMidiMapping
    //   Add mappings to new instruments and repair existing ones
    //   (C++ int updateMidiMapping(), renamed: TS has no overloads)
    //---------------------------------------------------------
    updateMidiMappings() {
        const maxport = { v: 0 };
        const occupiedMidiChannels = new Set(); // each entry is port*16+channel, port range: 0-inf, channel: 0-15
        const search = { from: 0 }; // makes getting next free MIDI mapping faster
        for (const mm of this.m_midiMapping) {
            if (mm.port() === -1 || mm.channel() === -1) {
                continue;
            }
            occupiedMidiChannels.add(mm.port() * 16 + mm.channel());
            if (maxport.v < mm.port()) {
                maxport.v = mm.port();
            }
        }
        for (const part of this.parts()) {
            for (const instr of part.instruments().values()) {
                const useDrumset = instr.useDrumset();
                for (const channel of instr.channels()) {
                    this.doUpdateMidiMapping(maxport, occupiedMidiChannels, search, part, channel, useDrumset);
                }
            }
        }
        return maxport.v;
    }
    doUpdateMidiMapping(maxport, occupiedMidiChannels, search, part, channel, useDrumset) {
        let channelExists = false;
        for (const mapping of this.m_midiMapping) {
            const validChannelIndex = channel.channel() >= 0 && channel.channel() < this.m_midiMapping.length;
            if (channel === mapping.m_masterChannel && validChannelIndex) {
                channelExists = true;
                break;
            }
        }
        if (!channelExists) {
            let midiPort;
            let midiChannel;
            if (useDrumset) {
                midiPort = Math.trunc(this.getNextFreeDrumMidiMapping(occupiedMidiChannels) / 16);
                midiChannel = 9;
            }
            else {
                const nm = this.getNextFreeMidiMapping(occupiedMidiChannels, search);
                midiPort = Math.trunc(nm / 16);
                midiChannel = nm % 16;
            }
            if (midiPort > maxport.v) {
                maxport.v = midiPort;
            }
            this.addMidiMapping(channel, part, midiPort, midiChannel);
            return;
        }
        // Channel could already exist, but have unassigned port or channel...
        const mapping = this.m_midiMapping[channel.channel()];
        if (mapping.port() === -1) {
            const nm = this.getNextFreeMidiMapping(occupiedMidiChannels, search, -1, mapping.channel());
            mapping.m_port = Math.trunc(nm / 16);
            return;
        }
        if (this.m_midiMapping[channel.channel()].channel() === -1) {
            if (useDrumset) {
                mapping.m_port = Math.trunc(this.getNextFreeDrumMidiMapping(occupiedMidiChannels) / 16);
                mapping.m_channel = 9;
                return;
            }
            const nm = this.getNextFreeMidiMapping(occupiedMidiChannels, search, mapping.port());
            mapping.m_port = Math.trunc(nm / 16);
            mapping.m_channel = nm % 16;
        }
    }
    addMidiMapping(channel, part, midiPort, midiChannel) {
        if (!part.score().isMaster()) {
            return;
        }
        const mm = new MidiMapping();
        mm.m_part = part;
        mm.m_masterChannel = channel;
        mm.m_articulation = channel.clone();
        mm.m_link = new PartChannelSettingsLink(mm.articulation(), mm.m_masterChannel, /* excerpt */ false);
        mm.m_port = midiPort;
        mm.m_channel = midiChannel;
        const mscoreChannel = this.m_midiMapping.length;
        mm.m_articulation.setChannel(mscoreChannel);
        mm.m_masterChannel.setChannel(mscoreChannel);
        this.m_midiMapping.push(mm);
    }
    /** C++ updateMidiMapping(InstrChannel*, Part*, int midiPort, int midiChannel) */
    updateMidiMapping(channel, part, midiPort, midiChannel) {
        const c = channel.channel();
        if (c < 0) {
            return;
        }
        if (c >= this.m_midiMapping.length) {
            // C++ LOGD("Can't set midi channel: midiMapping is empty!")
            return;
        }
        const mm = this.m_midiMapping[c];
        if (midiChannel !== -1) {
            mm.m_channel = midiChannel;
        }
        if (midiPort !== -1) {
            mm.m_port = midiPort;
        }
        if (part) {
            mm.m_part = part.masterPart();
        }
    }
    mscoreVersion() { return this.m_mscoreVersion; }
    setMscoreVersion(v) { this.m_mscoreVersion = v; }
    mscoreRevision() { return this.m_mscoreRevision; }
    setMscoreRevision(v) { this.m_mscoreRevision = v; }
}
