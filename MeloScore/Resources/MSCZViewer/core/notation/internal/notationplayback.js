/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notation/internal/notationplayback.h/.cpp without the mpe PlaybackModel: loop boundaries, play position
 * <-> time, tempo, beats, the total play time.
 * Deviation: MuseScore 4 renders the sound with its PlaybackModel (mpe events for Muse Sounds / FluidSynth). Here the
 * events come from MuseScore's MIDI renderer (compat/midi, used by the MIDI export): renderMidiEvents(), the metronome
 * and count-in clicks (PlaybackEventsRenderer::renderMetronome / renderCountIn, as wood block notes of a GM drum kit)
 * and the preview notes of triggerEventsForItems().
 */
import { Fraction } from '../../engraving/types/fraction.js';
import { Constants } from '../../engraving/types/constants.js';
import { VOICES } from '../../engraving/types/types.js';
import { CompatMidiRender } from '../../engraving/compat/midi/compatmidirender.js';
import { Context, HarmonyChannelSetting } from '../../engraving/compat/midi/compatmidirenderinternal.js';
import { EventsHolder } from '../../engraving/compat/midi/event.js';
import { ME_CONTROLLER, ME_NOTEON, ME_PITCHBEND } from '../../engraving/compat/midi/midicoreevent.js';
import { LoopBoundaryType } from '../../engraving/dom/score.js';
import { ticks_beat } from '../../engraving/dom/sig.js';
import { InstrChannel } from '../../engraving/dom/instrument.js';
import { PlaybackSetupDataResolver } from '../../engraving/playback/playbacksetupdataresolver.js';
import { articulationSounds, findPrograms } from '../../framework/audio/fluidsynth/soundmapping.js';
const PLAYBACK_TAIL_SECS = 3;
/** INotationPlayback::BoundaryTick */
export var BoundaryTick;
(function (BoundaryTick) {
    BoundaryTick[BoundaryTick["FirstScoreTick"] = 0] = "FirstScoreTick";
    BoundaryTick[BoundaryTick["SelectedNoteTick"] = 1] = "SelectedNoteTick";
    BoundaryTick[BoundaryTick["LastScoreTick"] = 2] = "LastScoreTick";
})(BoundaryTick || (BoundaryTick = {}));
/** PlaybackModel's track ids (playbackmodel.cpp): the metronome track and the chord symbols track of a part */
export const METRONOME_INSTRUMENT_ID = 'metronome';
export const METRONOME_PART_ID = '999';
export const CHORD_SYMBOLS_INSTRUMENT_ID = 'chord_symbols';
/** the MuseScore channel of the metronome (after the channels of the score) */
export const METRONOME_CHANNEL_NAME = 'metronome';
/**
 * the ArticulationType of the sound of an instrument channel; the channels of the MIDI renderer replace the
 * articulations of the mpe events (ChannelMap::resolveChannelForEvent)
 */
const CHANNEL_ARTICULATIONS = new Map([
    ['pizzicato', 'Pizzicato'],
    ['mute', 'Mute'],
    [InstrChannel.PALM_MUTE_NAME, 'PalmMute'],
    ['tremolo', 'Tremolo16th'],
    ['jazz', 'JazzTone'],
    ['harmonics', 'Harmonic'],
    ['flageoletti', 'Harmonic'],
    ['distortion', 'Distortion'],
    ['overdriven', 'Overdrive'],
    ['slap', 'Slap'],
    ['pop', 'Pop'],
]);
/** the drum kits are in bank 128 of the soundfont */
const PERCUSSION_BANK = 128;
/**
 * the synthesizer channel of a voice of a MuseScore channel: like MuseScore 4's Fluid synth (ChannelMap of
 * soundmapping.h) each voice has its own channel (the articulations have their MuseScore channels), so that the pitch
 * bends and pedals of a voice do not affect the others
 */
export function synthChannel(instrumentChannel, voice) {
    return instrumentChannel * VOICES + voice;
}
const HIGH_WOOD_BLOCK = 76; // pitchLevel(PitchClass::E, 5)
const LOW_WOOD_BLOCK = 77; // pitchLevel(PitchClass::F, 5)
const METRONOME_VELOCITY = 80; // dynamicLevelFromType(mpe::DynamicType::mf)
/** C++ findBeat (dom/utils.cpp) */
export function findBeat(score, tick) {
    const measureBeat = { measureIndex: 0, maxMeasureIndex: 0, beat: 0, maxBeatIndex: 0 };
    if (!score.firstMeasure()) {
        return measureBeat;
    }
    const [measureIndex, beatIndex, ticks] = score.sigmap().tickValues(tick);
    measureBeat.measureIndex = measureIndex;
    const timeSig = score.sigmap().timesig(Fraction.fromTicks(tick)).timesig();
    const ticksB = ticks_beat(timeSig.denominator());
    measureBeat.beat = beatIndex + Math.fround(ticks / ticksB);
    measureBeat.maxMeasureIndex = score.measures().size() - 1;
    measureBeat.maxBeatIndex = timeSig.numerator() - 1;
    return measureBeat;
}
export class NotationPlayback {
    m_score;
    m_loopBoundaries = { loopInTick: new Fraction(0, 1), loopOutTick: new Fraction(0, 1), enabled: false };
    m_loopBoundariesChanged = new Set();
    m_removeLoopListener = null;
    /** NotationConfiguration::isPlayRepeatsEnabled */
    playRepeats = true;
    /** NotationConfiguration::isPlayChordSymbolsEnabled */
    playChordSymbols = true;
    constructor(m_score) {
        this.m_score = m_score;
        this.m_removeLoopListener = m_score.onLoopBoundaryTickChanged(() => this.updateLoopBoundaries());
    }
    score() { return this.m_score; }
    dispose() {
        this.m_removeLoopListener?.();
    }
    /** the MIDI events of the whole score, ordered by time (TODO(port): mpe PlaybackModel) */
    renderMidiEvents() {
        const score = this.m_score;
        const events = new EventsHolder();
        const ctx = new Context();
        ctx.eachStringHasChannel = false;
        ctx.instrumentsHaveEffects = false;
        ctx.harmonyChannelSetting = this.playChordSymbols ? HarmonyChannelSetting.DEFAULT : HarmonyChannelSetting.DISABLED;
        ctx.sndController = CompatMidiRender.getControllerForSnd(score, -1);
        ctx.useDefaultArticulations = false;
        ctx.applyCaesuras = false;
        ctx.eachVoiceHasChannel = true;
        ctx.renderMidiActions = false;

        // Resolve each MuseScore instrument channel back to its owning Part and
        // Instrument. A Part may have multiple articulation channels, but those
        // channels will be grouped under the same Staff/Voice mixer row below.
        const instrumentInfoByChannel = new Map();
        const partIndexByObject = new Map();
        for (const [partIndex, part] of score.parts().entries()) {
            partIndexByObject.set(part, partIndex);
            for (const instr of part.instruments().values()) {
                for (const instrChannel of instr.channels()) {
                    instrumentInfoByChannel.set(instrChannel.channel(), { part, instr, instrChannel, partIndex });
                }
            }
        }

        let instrumentChannels = score.midiMapping().length;
        for (const part of score.parts()) {
            for (const instr of part.instruments().values()) {
                for (const instrChannel of instr.channels()) {
                    instrumentChannels = Math.max(instrumentChannels, instrChannel.channel() + 1);
                }
            }
        }
        ctx.channels.maxChannel = instrumentChannels;
        if (score.firstMeasure()) {
            CompatMidiRender.renderScore(score, events, ctx, this.playRepeats);
        }

        const toSynthChannel = new Map();
        const channelDefinitions = [];
        let nextSynthChannel = 0;

        const humanizeInstrumentID = (value) => String(value || 'Instrument')
            .split(/[.\-_]/)
            .filter(Boolean)
            .map(part => part.charAt(0).toUpperCase() + part.slice(1))
            .join(' ');

        const makeChannelDefinition = (instrumentChannel, lookupData = {}, rendererChannel = instrumentChannel) => {
            const info = instrumentInfoByChannel.get(instrumentChannel);
            const globalStaffIndex = Number.isInteger(lookupData.staffIdx) ? lookupData.staffIdx : 0;
            const staff = score.staff(globalStaffIndex);
            const part = staff?.part?.() || info?.part || null;
            const instr = info?.instr || part?.instrument?.() || null;
            const instrChannel = info?.instrChannel
                || instr?.channels?.()?.find(item => item.channel() === instrumentChannel)
                || instr?.channel?.(0)
                || null;
            const instrumentID = instr?.id?.() || 'instrument';
            const instrumentName = String(instr?.trackName?.() || part?.instrumentName?.() || humanizeInstrumentID(instrumentID)).trim();
            const partStaves = part?.staves?.() || [];
            const localStaffIndexFound = staff ? partStaves.indexOf(staff) : -1;
            const localStaffIndex = localStaffIndexFound >= 0 ? localStaffIndexFound : Math.max(0, globalStaffIndex);
            const voice = Math.max(0, Math.min(VOICES - 1, Math.trunc(Number(lookupData.voice) || 0)));
            const isHarmony = Boolean(lookupData.harmony) || instrChannel?.name?.() === InstrChannel.HARMONY_NAME;
            const partIDValue = part?.id?.();
            const fallbackPartIndex = partIndexByObject.get(part) ?? info?.partIndex ?? globalStaffIndex;
            const partID = String(partIDValue || `part-${fallbackPartIndex}`);
            const mixerRowID = isHarmony
                ? '__chord_symbols__'
                : `${partID}|staff:${localStaffIndex}|voice:${voice}`;

            const setupData = instr ? PlaybackSetupDataResolver.resolveSetupData(instr) : null;
            const standardProgram = (setupData && findPrograms(setupData)[0]) || { bank: 0, program: 0 };
            const articulations = setupData ? articulationSounds(setupData) : new Map();
            let preset = standardProgram;
            if (instrChannel?.name?.() === InstrChannel.HARMONY_NAME) {
                preset = instr
                    ? (findPrograms(PlaybackSetupDataResolver.resolveChordSymbolsSetupData(instr))[0] || standardProgram)
                    : standardProgram;
            } else {
                const articulation = articulations.get(CHANNEL_ARTICULATIONS.get(instrChannel?.name?.() ?? '') ?? '');
                if (articulation) preset = { bank: articulation[0], program: articulation[1] };
            }
            preset = preset || { bank: 0, program: 0 };
            const idx = Number.isFinite(Number(instrumentChannel)) ? Number(instrumentChannel) : 0;
            const mapping = score.midiMapping()[idx];
            const hasMultipleStaves = (part?.nstaves?.() || 1) > 1;

            return {
                channel: nextSynthChannel++,
                rendererChannel,
                instrumentChannel: idx,
                staffIdx: globalStaffIndex,
                staffNumber: localStaffIndex + 1,
                voice,
                partId: partID,
                instrumentId: isHarmony ? CHORD_SYMBOLS_INSTRUMENT_ID : instrumentID,
                instrumentName: isHarmony ? 'Chord Symbols' : instrumentName,
                instrumentGroupId: isHarmony ? '__chord_symbols__' : partID,
                mixerRowId: mixerRowID,
                mixerVoiceLabel: isHarmony
                    ? 'Chords'
                    : (hasMultipleStaves
                        ? `Staff ${localStaffIndex + 1} · Voice ${voice + 1}`
                        : `Voice ${voice + 1}`),
                midiPort: mapping ? mapping.port() : 0,
                midiChannel: mapping ? mapping.channel() : idx % 16,
                program: preset.program,
                bank: preset.bank,
                volume: instrChannel?.volume?.() ?? 100,
                pan: instrChannel?.pan?.() ?? 64,
                reverb: instrChannel?.reverb?.() ?? 0,
                chorus: instrChannel?.chorus?.() ?? 0,
                drum: preset.bank >= PERCUSSION_BANK,
                muted: part ? !part.show() : false,
            };
        };

        // ChannelLookup keys contain instrument channel + staff + effect + voice.
        // Use one synth channel per route, then group articulation channels that
        // belong to the same Part/Staff/Voice into one visible Mixer row.
        for (const [instrumentChannel, lookups] of ctx.channels.channelsMap) {
            for (const [lookupData, rendererChannel] of lookups) {
                const definition = makeChannelDefinition(instrumentChannel, lookupData, rendererChannel);
                toSynthChannel.set(rendererChannel, definition.channel);
                channelDefinitions.push(definition);
            }
        }

        const channelOf = (event) => {
            const rendererChannel = event.channel();
            const existing = toSynthChannel.get(rendererChannel);
            if (existing !== undefined) return existing;

            // Harmony and a few controller-only events can remain on the original
            // MuseScore instrument channel instead of a ChannelLookup route.
            const staffIndex = typeof event.getOriginatingStaff === 'function'
                ? event.getOriginatingStaff()
                : 0;
            const definition = makeChannelDefinition(
                rendererChannel,
                { staffIdx: staffIndex, voice: 0, harmony: false },
                rendererChannel
            );
            toSynthChannel.set(rendererChannel, definition.channel);
            channelDefinitions.push(definition);
            return definition.channel;
        };

        const repeatList = score.repeatList(this.playRepeats);
        const out = [];
        for (const map of events.channels()) {
            for (const [utick, event] of map) {
                const type = event.type();
                if (type === ME_NOTEON) {
                    if (event.discard() && event.velo() === 0) continue;
                    if (event.discard() && event.velo() > 0) {
                        out.push({ utick, time: 0, type, channel: channelOf(event), dataA: event.pitch(), dataB: 0, staffIdx: event.getOriginatingStaff() });
                    }
                } else if (type !== ME_CONTROLLER && type !== ME_PITCHBEND) {
                    continue;
                }
                out.push({ utick, time: 0, type, channel: channelOf(event), dataA: event.dataA(), dataB: event.dataB(), staffIdx: event.getOriginatingStaff() });
            }
        }
        for (const event of out) event.time = repeatList.utick2utime(event.utick);
        out.sort((a, b) => a.utick - b.utick);

        const endUtick = repeatList.ticks();
        const usedChannels = new Set(out.map(event => event.channel));
        const channels = channelDefinitions.filter(definition => usedChannels.has(definition.channel));
        const instrumentsByID = new Map();

        for (const definition of channels) {
            if (!definition.instrumentGroupId || definition.mixerRowId === '__global__') continue;
            let instrument = instrumentsByID.get(definition.instrumentGroupId);
            if (!instrument) {
                instrument = { id: definition.instrumentGroupId, name: definition.instrumentName, voices: [] };
                instrumentsByID.set(definition.instrumentGroupId, instrument);
            }
            if (!instrument.voices.some(voice => voice.id === definition.mixerRowId)) {
                instrument.voices.push({
                    id: definition.mixerRowId,
                    label: definition.mixerVoiceLabel,
                    isMuted: Boolean(definition.muted),
                    isSolo: false,
                    volumeDb: 0,
                    staffNumber: definition.staffNumber,
                    voice: definition.voice,
                });
            }
        }

        const mixerInstruments = Array.from(instrumentsByID.values())
            .sort((a, b) => {
                // Chord Symbols must always be the first (leftmost) mixer section.
                if (a.id === '__chord_symbols__') return -1;
                if (b.id === '__chord_symbols__') return 1;
                return 0;
            })
            .map(instrument => ({
                ...instrument,
                voices: instrument.voices.sort((a, b) => a.staffNumber - b.staffNumber || a.voice - b.voice),
            }));
        return { events: out, channels, mixerInstruments, totalPlayTime: this.totalPlayTime(), endUtick };
    }
    /**
     * the sounds of the synthesizer channels (the voices of the MuseScore channels of all instruments of all parts):
     * the presets of MuseScore 4's Fluid synth (PlaybackSetupDataResolver + soundmapping.h), not the bank and program
     * of the channel
     */
    channels() {
        const score = this.m_score;
        const result = [];
        for (const part of score.parts()) {
            for (const instr of part.instruments().values()) {
                const setupData = PlaybackSetupDataResolver.resolveSetupData(instr);
                const standardProgram = findPrograms(setupData)[0];
                const articulations = articulationSounds(setupData);
                for (const c of instr.channels()) {
                    let preset;
                    if (c.name() === InstrChannel.HARMONY_NAME) {
                        preset = findPrograms(PlaybackSetupDataResolver.resolveChordSymbolsSetupData(instr))[0];
                    }
                    else {
                        const articulation = articulations.get(CHANNEL_ARTICULATIONS.get(c.name()) ?? '');
                        preset = articulation ? { bank: articulation[0], program: articulation[1] } : standardProgram;
                    }
                    const idx = c.channel();
                    const mapping = score.midiMapping()[idx];
                    for (let voice = 0; voice < VOICES; ++voice) {
                        result.push({
                            channel: synthChannel(idx, voice),
                            instrumentChannel: idx,
                            voice,
                            midiPort: mapping ? mapping.port() : 0,
                            midiChannel: mapping ? mapping.channel() : idx % 16,
                            program: preset.program,
                            bank: preset.bank,
                            volume: c.volume(),
                            pan: c.pan(),
                            reverb: c.reverb(),
                            chorus: c.chorus(),
                            drum: preset.bank >= PERCUSSION_BANK,
                            partId: part.id(),
                            instrumentId: c.name() === InstrChannel.HARMONY_NAME ? CHORD_SYMBOLS_INSTRUMENT_ID : instr.id(),
                            name: c.name(),
                            muted: !part.show(),
                        });
                    }
                }
            }
        }
        result.sort((a, b) => a.channel - b.channel);
        return result;
    }
    /** the preset of the metronome (resolveMetronomeSetupData) */
    metronomeProgram() {
        return findPrograms(PlaybackSetupDataResolver.resolveMetronomeSetupData())[0];
    }
    /** PlaybackEventsRenderer::renderMetronome for all measures of the repeat list (note on/off pairs; channel -1) */
    metronomeEvents() {
        const score = this.m_score;
        const repeatList = score.repeatList(this.playRepeats);
        const out = [];
        for (const rs of repeatList) {
            const tickPositionOffset = rs.utick - rs.tick;
            for (const measure of rs.measureList()) {
                this.renderMetronome(measure, tickPositionOffset, out);
            }
        }
        for (const e of out) {
            e.time = repeatList.utick2utime(e.utick);
        }
        return out;
    }
    renderMetronome(measure, ticksPositionOffset, result) {
        const score = this.m_score;
        const measureStartTick = measure.tick().ticks();
        const measureEndTick = measure.endTick().ticks();
        const timeSignatureFraction = score.sigmap().timesig(measureStartTick).nominal();
        const bps = score.tempomap().multipliedTempo(measureStartTick);
        const step = timeSignatureFraction.isBeatedCompound(bps)
            ? timeSignatureFraction.beatTicks() : timeSignatureFraction.dUnitTicks();
        let startTick = measureStartTick;
        let rtick = 0;
        if (measure.isAnacrusis()) {
            const remainingTicks = measure.ticks().ticks() % step;
            startTick += remainingTicks;
            rtick = remainingTicks + timeSignatureFraction.ticksPerMeasure() - measure.ticks().ticks();
        }
        const ticksPerBeat = Math.trunc(timeSignatureFraction.ticks() / timeSignatureFraction.numerator());
        for (let tick = startTick; tick < measureEndTick; tick += step, rtick += step) {
            const beatType = timeSignatureFraction.rtick2beatType(rtick);
            const pitch = beatType === 0 /* BeatType::DOWNBEAT */ ? HIGH_WOOD_BLOCK : LOW_WOOD_BLOCK;
            const utick = tick + ticksPositionOffset;
            result.push({ utick, time: 0, type: ME_NOTEON, channel: -1, dataA: pitch, dataB: METRONOME_VELOCITY, staffIdx: -1 });
            result.push({ utick: utick + ticksPerBeat, time: 0, type: ME_NOTEON, channel: -1, dataA: pitch, dataB: 0, staffIdx: -1 });
        }
    }
    /**
     * PlaybackEventsRenderer::renderCountIn: the clicks before playing from tick (raw tick of the score);
     * times relative to the start of the count-in; the count-in duration in seconds
     */
    countInEvents(startTick) {
        const score = this.m_score;
        const result = [];
        const measure = score.tick2measure(Fraction.fromTicks(startTick));
        if (!measure) {
            return { events: result, duration: 0 };
        }
        const measureStartTick = measure.tick().ticks();
        const timeSignatureFraction = score.sigmap().timesig(measureStartTick).nominal();
        const bps = score.tempomap().multipliedTempo(measureStartTick);
        const ticksPerMeasure = timeSignatureFraction.ticksPerMeasure();
        const step = timeSignatureFraction.isBeatedCompound(bps)
            ? timeSignatureFraction.beatTicks() : timeSignatureFraction.dUnitTicks();
        const durationFromTempoAndTicks = (ticks) => ticks / (bps * Constants.DIVISION);
        const stepDuration = durationFromTempoAndTicks(step);
        // Add extra clicks if...
        let endTick = ticksPerMeasure + (startTick - measureStartTick); // ... not starting playback at beginning of measure
        let remainingTicks = 0;
        if (measure.isAnacrusis()) { // ... measure is incomplete (anacrusis)
            const measureTicks = measure.ticks().ticks();
            endTick += ticksPerMeasure - measureTicks;
            remainingTicks = measureTicks % step;
        }
        const measureBeat = findBeat(score, startTick);
        const closestMainBeatTick = score.sigmap().bar2tick(measureBeat.measureIndex, Math.ceil(measureBeat.beat));
        remainingTicks += closestMainBeatTick - startTick;
        const ticksPerBeat = Math.trunc(timeSignatureFraction.ticks() / timeSignatureFraction.numerator());
        const beatDuration = durationFromTempoAndTicks(ticksPerBeat);
        let eventTimestamp = 0;
        for (let tick = 0; tick < endTick; tick += step) {
            const rtick = tick % ticksPerMeasure;
            const beatType = timeSignatureFraction.rtick2beatType(rtick);
            const pitch = beatType === 0 /* BeatType::DOWNBEAT */ ? HIGH_WOOD_BLOCK : LOW_WOOD_BLOCK;
            result.push({ utick: -1, time: eventTimestamp, type: ME_NOTEON, channel: -1, dataA: pitch, dataB: METRONOME_VELOCITY, staffIdx: -1 });
            result.push({ utick: -1, time: eventTimestamp + beatDuration, type: ME_NOTEON, channel: -1, dataA: pitch, dataB: 0, staffIdx: -1 });
            eventTimestamp += stepDuration;
        }
        let countInDuration = eventTimestamp;
        if (remainingTicks > 0) {
            countInDuration -= durationFromTempoAndTicks(remainingTicks);
        }
        return { events: result, duration: countInDuration };
    }
    /**
     * the notes of the items (notes, chords, chord symbols) to play now (C++ triggerEventsForItems: PlaybackModel);
     * duration in seconds
     */
    triggerEventsForItems(items, duration, useScoreDynamics = false) {
        const result = [];
        const natural = 80; // mpe::DynamicType::Natural
        let velocity = natural;
        if (useScoreDynamics && items.length) {
            velocity = this.dynamicVelocityAt(items[0]) ?? natural;
        }
        const addNote = (note) => {
            if (!note.play()) {
                return;
            }
            const chord = note.chord();
            const instr = chord.part().instrument(chord.tick());
            const c = instr.channel(note.subchannel()) ?? instr.channel(0);
            if (!c) {
                return;
            }
            const pitch = Math.min(Math.max(note.ppitch(), 0), 127);
            // C++ PlaybackModel: the velocity of a MIDI key instead of the dynamics (RenderingContext::userVelocityFraction)
            const noteVelocity = note.userVelocity() > 0 ? note.userVelocity() : velocity;
            result.push({ channel: synthChannel(c.channel(), note.voice()), pitch, velocity: noteVelocity, duration });
        };
        for (const item of items) {
            if (item.isNote()) {
                addNote(item);
            }
            else if (item.isChord()) {
                for (const n of item.notes()) {
                    addNote(n);
                }
            }
            else if (item.isHarmony()) {
                const h = item;
                const c = h.part()?.harmonyChannel();
                if (!h.isRealizable() || !c) {
                    continue;
                }
                for (const [pitch] of h.getRealizedHarmony().notes()) {
                    result.push({ channel: synthChannel(c.channel(), 0), pitch, velocity, duration });
                }
            }
        }
        return result;
    }
    /**
     * the velocity of the last dynamic before the item on its staff (C++ PlaybackContext::appliableDynamicLevel;
     * TODO(port): hairpins)
     */
    dynamicVelocityAt(item) {
        const staffIdx = item.staffIdx();
        const tick = item.tick();
        const first = this.m_score.firstMeasure();
        if (!first) {
            return null;
        }
        let result = null;
        for (let s = first.first(); s && s.tick().le(tick); s = s.next1()) {
            for (const e of s.annotations()) {
                if (e.isDynamic() && e.staffIdx() === staffIdx) {
                    const v = e.velocity();
                    if (v > 0) {
                        result = Math.min(Math.max(v, 1), 127);
                    }
                }
            }
        }
        return result;
    }
    /**
     * the notes of the note input to play now (C++ PlaybackController::playNotes creates temporary notes on the
     * segment with these note values and plays them)
     */
    /** the synthesizer channel of a staff at a tick (the sound of the note input); -1 if there is none */
    channelOfStaff(staffIdx, tick) {
        const staff = this.m_score.staff(staffIdx);
        const f = Fraction.fromTicks(tick);
        const instr = staff?.part().instrument(f);
        const c = staff && instr ? instr.channel(staff.channel(f, 0)) ?? instr.channel(0) : null;
        return c ? synthChannel(c.channel(), 0) : -1;
    }
    previewNotesForNoteVals(notes, staffIdx, segment, duration) {
        const staff = this.m_score.staff(staffIdx);
        if (!staff) {
            return [];
        }
        const tick = segment.tick();
        const instr = staff.part().instrument(tick);
        const c = instr.channel(staff.channel(tick, 0)) ?? instr.channel(0);
        if (!c) {
            return [];
        }
        const result = [];
        for (const nval of notes) {
            if (nval.pitch < 0) {
                continue;
            }
            const pitch = Math.min(Math.max(nval.pitch + staff.pitchOffset(tick), 0), 127);
            result.push({ channel: synthChannel(c.channel(), 0), pitch, velocity: nval.velocityOverride > 0 ? nval.velocityOverride : 80, duration });
        }
        return result;
    }
    // ------------------------------------------------------------------------------------------------------------
    //   positions and times (NotationPlayback)
    // ------------------------------------------------------------------------------------------------------------
    totalPlayTime() {
        const lastTick = this.m_score.repeatList(this.playRepeats).ticks();
        return this.m_score.repeatList(this.playRepeats).utick2utime(lastTick) + PLAYBACK_TAIL_SECS;
    }
    playedTickToSec(tick) {
        return this.m_score.repeatList(this.playRepeats).utick2utime(tick);
    }
    secToPlayedTick(sec) {
        return this.m_score.repeatList(this.playRepeats).utime2utick(sec);
    }
    secToTick(sec) {
        const utick = this.secToPlayedTick(sec);
        return this.m_score.repeatList(this.playRepeats).utick2tick(utick);
    }
    playPositionTickByRawTick(tick) {
        return this.m_score.repeatList(this.playRepeats).tick2utick(tick);
    }
    playPositionTickByElement(element) {
        return this.playPositionTickByRawTick(element.tick().ticks());
    }
    // ------------------------------------------------------------------------------------------------------------
    //   loop boundaries
    // ------------------------------------------------------------------------------------------------------------
    updateLoopBoundaries() {
        const newBoundaries = {
            loopInTick: this.m_score.loopInTick(),
            loopOutTick: this.m_score.loopOutTick(),
            enabled: this.m_loopBoundaries.enabled,
        };
        if (!newBoundaries.loopInTick.eq(this.m_loopBoundaries.loopInTick) || !newBoundaries.loopOutTick.eq(this.m_loopBoundaries.loopOutTick)) {
            this.m_loopBoundaries = newBoundaries;
            this.notifyLoopBoundariesChanged();
        }
    }
    addLoopBoundary(boundaryType, tick) {
        const first = this.m_score.firstMeasure();
        const last = this.m_score.lastMeasure();
        if (!first || !last) {
            return;
        }
        if (tick === BoundaryTick.FirstScoreTick) {
            tick = first.tick().ticks();
        }
        else if (tick === BoundaryTick.LastScoreTick) {
            tick = last.endTick().ticks();
        }
        switch (boundaryType) {
            case LoopBoundaryType.LoopIn:
                this.addLoopIn(tick);
                break;
            case LoopBoundaryType.LoopOut:
                this.addLoopOut(tick);
                break;
            case LoopBoundaryType.Unknown:
                break;
        }
    }
    addLoopIn(_tick) {
        const score = this.m_score;
        let tick = Fraction.fromTicks(_tick);
        if (_tick === BoundaryTick.SelectedNoteTick) {
            tick = score.pos();
        }
        if (tick.ge(score.loopOutTick())) { // If In pos >= Out pos, reset Out pos to end of score
            score.setLoopOutTick(score.lastMeasure().endTick());
        }
        score.setLoopInTick(tick);
    }
    addLoopOut(_tick) {
        const score = this.m_score;
        let tick = Fraction.fromTicks(_tick);
        if (_tick === BoundaryTick.SelectedNoteTick) {
            tick = score.pos().plus(score.inputState().ticks());
        }
        if (tick.le(score.loopInTick())) { // If Out pos <= In pos, reset In pos to beginning of score
            score.setLoopInTick(new Fraction(0, 1));
        }
        else {
            if (tick.gt(score.lastMeasure().endTick())) {
                tick = score.lastMeasure().endTick();
            }
        }
        score.setLoopOutTick(tick);
    }
    setLoopBoundariesEnabled(enabled) {
        if (this.m_loopBoundaries.enabled === enabled) {
            return;
        }
        this.m_loopBoundaries = { ...this.m_loopBoundaries, enabled };
        this.notifyLoopBoundariesChanged();
    }
    isLoopEnabled() {
        const b = this.m_loopBoundaries;
        return !(b.loopInTick.isZero() && b.loopOutTick.isZero()) && b.enabled;
    }
    loopBoundaries() { return this.m_loopBoundaries; }
    loopBoundariesIsNull() {
        return this.m_loopBoundaries.loopInTick.isZero() && this.m_loopBoundaries.loopOutTick.isZero();
    }
    onLoopBoundariesChanged(listener) {
        this.m_loopBoundariesChanged.add(listener);
        return () => this.m_loopBoundariesChanged.delete(listener);
    }
    notifyLoopBoundariesChanged() {
        for (const l of [...this.m_loopBoundariesChanged]) {
            l();
        }
    }
    // ------------------------------------------------------------------------------------------------------------
    //   tempo and beats
    // ------------------------------------------------------------------------------------------------------------
    /** the tempo (rounded beats per minute of a quarter note) at a raw tick */
    multipliedTempo(tick) {
        return Math.round(this.m_score.tempomap().multipliedTempo(tick) * 60);
    }
    beat(tick) {
        return findBeat(this.m_score, tick);
    }
    beatToRawTick(measureIndex, beatIndex) {
        return this.m_score.sigmap().bar2tick(measureIndex, beatIndex);
    }
    tempoMultiplier() {
        return this.m_score.tempomap().tempoMultiplier();
    }
    setTempoMultiplier(multiplier) {
        if (!this.m_score.tempomap().setTempoMultiplier(multiplier)) {
            return;
        }
        this.m_score.masterScore().updateRepeatListTempo();
    }
}
