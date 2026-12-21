/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notation/internal/notationmidiinput.h/.cpp. The events of a MIDI device arrive with onMidiEventReceived;
 * onNoteOns (not in MuseScore) enters the notes detected from the microphone: they have no note offs, and the notes
 * added to the score are not played (the instrument is heard).
 */
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
import { Opcode } from '../../framework/midi/midievent.js';
import { MODWHEEL_CONTROLLER, SUSTAIN_PEDAL_CONTROLLER } from '../../framework/midi/miditypes.js';
import { NoteEntryMethod } from '../../engraving/dom/input.js';
import { scoreDummy } from '../../engraving/compat/dummyelement.js';
import { Factory } from '../../engraving/dom/factory.js';
import { ElementType } from '../../engraving/types/types.js';
import { ControllerChangeType, INFINITE_DURATION, playbackController } from '../../playback/iplaybackcontroller.js';
import '../../engraving/editing/edit.js';
/** C++ NotationConfiguration::delayBetweenNotesInRealTimeModeMilliseconds() (default) */
export const REALTIME_DELAY_MS = 750;
const PROCESS_INTERVAL = 20;
/** the defaults of NotationConfiguration */
let s_configuration = {
    startNoteInputAtSelectedNoteRestWhenPressingMidiKey: () => true,
    useMidiVelocityAndDurationDuringNoteInput: () => true,
    isPlayPreviewNotesInInputByDuration: () => true,
    delayBetweenNotesInRealTimeModeMilliseconds: () => REALTIME_DELAY_MS,
    midiUseWrittenPitch: () => true,
    isMetronomeEnabled: () => false,
    toggleMetronome: () => { },
    isShiftPressed: () => false,
};
export function setMidiInputConfiguration(configuration) {
    s_configuration = { ...s_configuration, ...configuration };
}
function configuration() {
    return s_configuration;
}
function makeNoteOnParams(infiniteDuration) {
    return { flushSound: !infiniteDuration, duration: infiniteDuration ? INFINITE_DURATION : undefined, midiEvent: true };
}
function makeNoteOffParams() {
    return { flushSound: false, duration: 0, midiEvent: true };
}
export class NotationMidiInput {
    m_getScore;
    m_notationInteraction;
    m_undoStack;
    m_dispatch;
    m_eventsQueue = [];
    m_processTimer = null;
    m_realtimeTimer = null;
    m_extendNoteTimer = null;
    m_allowRealtimeRests = true;
    m_shouldDisableMetronome = false;
    m_holdingNotesInInputByDuration = false;
    /** C++ m_playingNotes: by the pitch of the note */
    m_playingNotes = new Map();
    constructor(getScore, notationInteraction, undoStack, dispatch) {
        this.m_getScore = getScore;
        this.m_notationInteraction = notationInteraction;
        this.m_undoStack = undoStack;
        this.m_dispatch = dispatch;
    }
    onMidiEventReceived(event) {
        const opcode = event.opcode();
        if (opcode === Opcode.NoteOn || opcode === Opcode.NoteOff || opcode === Opcode.ControlChange || opcode === Opcode.PitchBend) {
            this.m_eventsQueue.push(event);
            if (this.m_processTimer === null) {
                this.m_processTimer = setTimeout(() => this.doProcessEvents(), PROCESS_INTERVAL);
            }
        }
    }
    onRealtimeAdvance() {
        if (!this.isNoteInputMode()) {
            return;
        }
        if (this.isRealtimeManual()) {
            this.m_allowRealtimeRests = true;
            this.enableMetronome();
            this.doRealtimeAdvance();
        }
        else if (this.isRealtimeAuto()) {
            if (this.isRealtimeTimerActive()) {
                this.stopRealtime();
                this.disableMetronome();
            }
            else {
                this.m_allowRealtimeRests = true;
                this.enableMetronome();
                this.runRealtime();
            }
        }
    }
    /** the timer of the automatic real-time mode runs */
    isRealtimeTimerActive() {
        return this.m_realtimeTimer !== null;
    }
    score() {
        return this.m_getScore();
    }
    doProcessEvents() {
        const events = this.m_eventsQueue;
        this.m_eventsQueue = [];
        this.m_processTimer = null;
        const sc = this.score();
        if (!events.length || !sc || sc.nstaves() === 0) {
            return;
        }
        const notesOn = [];
        const notesOff = [];
        const controllers = new Map();
        this.startNoteInputIfNeed(events);
        const isNoteInput = this.isNoteInputMode();
        const isSoundPreview = !isNoteInput;
        if (isNoteInput && this.isInputByDuration()) {
            this.addNoteEventsToInputState(events);
            return;
        }
        const useDurationAndVelocity = isSoundPreview || configuration().useMidiVelocityAndDurationDuringNoteInput();
        events.forEach((event, i) => {
            const opcode = event.opcode();
            if (opcode === Opcode.ControlChange || opcode === Opcode.PitchBend) {
                controllers.set(opcode, event); // keep only last received to prevent spam
                return;
            }
            const note = isNoteInput ? this.addNoteToScore(event) : this.makePreviewNote(event);
            if (note) {
                if (useDurationAndVelocity) {
                    note.setUserVelocity(event.velocity7());
                    this.m_playingNotes.set(note.pitch(), { isPreview: isSoundPreview, note });
                }
                notesOn.push(note);
            }
            const chord = i !== 0;
            const noteOn = opcode === Opcode.NoteOn;
            if (!chord && noteOn && !this.isRealtimeTimerActive() && this.isRealtimeAuto()) {
                this.startExtendNoteTimer();
                this.enableMetronome();
                this.doRealtimeAdvance();
            }
            const noteOff = opcode === Opcode.NoteOff;
            if (useDurationAndVelocity && noteOff) {
                notesOff.push(event.note());
            }
        });
        if (controllers.size) {
            this.triggerControllers(controllers);
        }
        if (notesOn.length) {
            if (isNoteInput) {
                playbackController()?.seekElement(notesOn[0], !useDurationAndVelocity /*flushSound*/);
            }
            playbackController()?.playElements(notesOn, makeNoteOnParams(useDurationAndVelocity), true);
        }
        if (notesOff.length) {
            this.releasePlayingNotes(notesOff);
        }
        if (isNoteInput) {
            this.m_notationInteraction.notifyAboutNotationChanged();
        }
    }
    startNoteInputIfNeed(events) {
        if (this.isNoteInputMode()) {
            return;
        }
        if (configuration().startNoteInputAtSelectedNoteRestWhenPressingMidiKey()) {
            if (this.score().selection().elementsSelected([ElementType.NOTE, ElementType.REST])
                && events.some(e => e.opcode() === Opcode.NoteOn)) {
                this.m_dispatch('note-input');
            }
        }
    }
    addNoteEventsToInputState(events) {
        const noteInput = this.m_notationInteraction.noteInput();
        const state = noteInput.state();
        const staffIdx = state.staffIdx();
        const useWrittenPitch = configuration().midiUseWrittenPitch();
        const playPreviewNotes = configuration().isPlayPreviewNotesInInputByDuration();
        const useVelocityAndDuration = playPreviewNotes && configuration().useMidiVelocityAndDurationDuringNoteInput();
        let notesOn = [];
        const notesOff = [];
        if (this.m_holdingNotesInInputByDuration) {
            notesOn = [...state.notes()];
        }
        const controllers = new Map();
        for (const event of events) {
            const opcode = event.opcode();
            if (opcode === Opcode.NoteOn) {
                const nval = this.score().noteVal(event.note(), staffIdx, useWrittenPitch);
                nval.velocityOverride = event.velocity7();
                notesOn.push(nval);
                this.m_holdingNotesInInputByDuration = true;
            }
            else if (opcode === Opcode.NoteOff) {
                if (useVelocityAndDuration) {
                    notesOff.push(this.score().noteVal(event.note(), staffIdx, useWrittenPitch));
                }
                this.m_holdingNotesInInputByDuration = false;
            }
            else if (opcode === Opcode.ControlChange || opcode === Opcode.PitchBend) {
                if (playPreviewNotes) {
                    controllers.set(opcode, event); // keep only last received to prevent spam
                }
            }
        }
        if (controllers.size) {
            this.triggerControllers(controllers);
        }
        const segment = state.segment();
        if (notesOff.length && segment) {
            playbackController()?.playNotes(notesOff, staffIdx, segment, makeNoteOffParams());
        }
        const current = state.notes();
        if (notesOn.length && !(notesOn.length === current.length && notesOn.every((n, i) => n.equals(current[i])))) {
            noteInput.setRestMode(false);
            noteInput.setInputNotes(notesOn);
            if (playPreviewNotes && segment) {
                playbackController()?.playNotes(notesOn, staffIdx, segment, makeNoteOnParams(useVelocityAndDuration));
            }
            this.m_notationInteraction.notifyAboutNotationChanged();
        }
    }
    addNoteToScore(e) {
        const sc = this.score();
        const pitch = e.note();
        const active = sc.activeMidiPitches();
        for (let i = active.length - 1; i >= 0; --i) {
            if (active[i].pitch === pitch) {
                active.splice(i, 1);
            }
        }
        const is = sc.inputState();
        if (!is.noteEntryMode() || !is.isValid()) {
            return null;
        }
        this.m_undoStack.prepareChanges(new TranslatableString('undoableAction', 'Enter note'));
        let note = null;
        try {
            if (e.opcode() === Opcode.NoteOff) {
                if (this.isRealtime()) {
                    const cr = is.cr();
                    const n = cr?.isChord() ? cr.findNote(pitch) : null;
                    if (n) {
                        sc.deleteItem(n.tieBack());
                        sc.deleteItem(n);
                    }
                }
                return null;
            }
            let chord = active.length !== 0;
            // holding shift while inputting midi will add the new pitch to the prior existing chord
            if (configuration().isShiftPressed()) {
                const cr = is.lastSegment()?.element(is.track());
                if (cr && cr.isChord()) {
                    chord = true;
                }
            }
            note = sc.addMidiPitch(pitch, chord, configuration().midiUseWrittenPitch());
            active.push({ pitch, chord, velocity: e.velocity7() });
        }
        finally {
            this.m_undoStack.commitChanges();
        }
        const cr = is.cr();
        if (cr) {
            this.m_notationInteraction.showItem(cr);
        }
        return note;
    }
    makePreviewNote(e) {
        if (e.opcode() === Opcode.NoteOff) {
            return null;
        }
        const score = this.score();
        const inputState = score.inputState();
        const seg = inputState.lastSegment() ?? scoreDummy(score).segment();
        const chord = Factory.createItem(ElementType.CHORD, seg);
        chord.setParent(seg);
        const cr = inputState.cr();
        const staffIdx = cr ? cr.staffIdx() : 0;
        // C++ sets the staff of the note only: the sound of the note is found through the chord here
        chord.setStaffIdx(staffIdx);
        const note = Factory.createItem(ElementType.NOTE, chord);
        note.setParent(chord);
        note.setStaffIdx(staffIdx);
        note.setNval(score.noteVal(e.note(), staffIdx, configuration().midiUseWrittenPitch()));
        return note;
    }
    triggerControllers(events) {
        const controllers = [];
        for (const [opcode, e] of events) {
            if (opcode === Opcode.PitchBend) {
                controllers.push({ type: ControllerChangeType.PitchBend, val: e.pitchBend14() / 16383 });
            }
            else if (e.index() === MODWHEEL_CONTROLLER) {
                controllers.push({ type: ControllerChangeType.Modulation, val: e.data() / 127 });
            }
            else if (e.index() === SUSTAIN_PEDAL_CONTROLLER) {
                controllers.push({ type: ControllerChangeType.SustainPedalOnOff, val: e.data() / 127 });
            }
        }
        const is = this.score().inputState();
        playbackController()?.triggerControllers(controllers, is.staffIdx(), is.tick().ticks());
    }
    releasePlayingNotes(pitches) {
        const notesOff = [];
        const staffIdx = this.score().inputState().staffIdx();
        const useWrittenPitch = configuration().midiUseWrittenPitch();
        for (const pitch of pitches) {
            const nval = this.score().noteVal(pitch, staffIdx, useWrittenPitch);
            const playing = this.m_playingNotes.get(nval.pitch);
            if (!playing) {
                continue;
            }
            playing.note.setUserVelocity(0);
            notesOff.push(playing.note);
            this.m_playingNotes.delete(nval.pitch);
        }
        playbackController()?.playElements(notesOff, makeNoteOffParams(), true);
    }
    enableMetronome() {
        if (configuration().isMetronomeEnabled()) {
            return;
        }
        configuration().toggleMetronome();
        this.m_shouldDisableMetronome = true;
    }
    disableMetronome() {
        if (!this.m_shouldDisableMetronome) {
            return;
        }
        configuration().toggleMetronome();
        this.m_shouldDisableMetronome = false;
    }
    runRealtime() {
        this.stopRealtime();
        this.m_realtimeTimer = setInterval(() => this.doRealtimeAdvance(), configuration().delayBetweenNotesInRealTimeModeMilliseconds());
    }
    stopRealtime() {
        if (this.m_realtimeTimer !== null) {
            clearInterval(this.m_realtimeTimer);
            this.m_realtimeTimer = null;
        }
    }
    startExtendNoteTimer() {
        if (this.m_extendNoteTimer !== null) {
            clearTimeout(this.m_extendNoteTimer);
        }
        this.m_extendNoteTimer = setTimeout(() => {
            this.m_extendNoteTimer = null;
            this.doExtendCurrentNote();
        }, configuration().delayBetweenNotesInRealTimeModeMilliseconds());
    }
    doRealtimeAdvance() {
        if (!this.isRealtime() || !this.isNoteInputMode() || (!this.m_allowRealtimeRests && this.score().activeMidiPitches().length === 0)) {
            if (this.isRealtimeTimerActive()) {
                this.stopRealtime();
            }
            this.disableMetronome();
            this.m_allowRealtimeRests = true;
            return;
        }
        const is = this.score().inputState();
        playbackController()?.playMetronome(is.tick().ticks());
        setTimeout(() => {
            // C++ advances here even after the end of the note input (then Score::realtimeAdvance does nothing)
            if (!this.isNoteInputMode()) {
                return;
            }
            this.m_undoStack.prepareChanges(new TranslatableString('undoableAction', 'Realtime advance'));
            this.score().realtimeAdvance(configuration().midiUseWrittenPitch());
            this.m_undoStack.commitChanges();
            this.m_notationInteraction.notifyAboutNotationChanged();
        }, 100);
        if (this.isRealtimeManual()) {
            const metronomeDuration = 500;
            setTimeout(() => this.disableMetronome(), metronomeDuration);
        }
    }
    doExtendCurrentNote() {
        if (!this.isNoteInputMode() || this.isRealtimeTimerActive()) {
            return;
        }
        this.m_allowRealtimeRests = false;
        this.runRealtime();
        this.doRealtimeAdvance();
    }
    /**
     * the notes detected from the microphone (not in MuseScore): notes played together (the first one starts a new
     * chord, the others are added to it); returns the notes added. Only in note input mode.
     */
    onNoteOns(pitches) {
        const sc = this.score();
        if (!sc || sc.nstaves() === 0 || !pitches.length || !this.isNoteInputMode()) {
            return [];
        }
        if (this.isInputByDuration()) {
            const noteInput = this.m_notationInteraction.noteInput();
            const staffIdx = noteInput.state().staffIdx();
            noteInput.setRestMode(false);
            const notes = pitches.map(p => sc.noteVal(p, staffIdx, false));
            noteInput.setInputNotes(notes);
            const segment = noteInput.state().segment();
            if (segment) {
                playbackController()?.playNotes(notes, staffIdx, segment);
            }
            return [];
        }
        const is = sc.inputState();
        const notesOn = [];
        pitches.forEach((pitch, i) => {
            if (!is.noteEntryMode() || !is.isValid()) {
                return;
            }
            this.m_undoStack.prepareChanges(new TranslatableString('undoableAction', 'Enter note'));
            const note = sc.addMidiPitch(pitch, i !== 0, false);
            this.m_undoStack.commitChanges();
            const cr = is.cr();
            if (cr) {
                this.m_notationInteraction.showItem(cr);
            }
            if (note) {
                notesOn.push(note);
            }
            if (i === 0 && !this.isRealtimeTimerActive() && this.isRealtimeAuto()) {
                this.startExtendNoteTimer();
                this.enableMetronome();
                this.doRealtimeAdvance();
            }
        });
        if (notesOn.length) {
            playbackController()?.seekElement(notesOn[0], true /*flushSound*/);
            this.m_notationInteraction.notifyAboutNotationChanged();
        }
        return notesOn;
    }
    noteInputMethod() {
        return this.m_notationInteraction.noteInput().state().noteEntryMethod();
    }
    isRealtime() {
        return this.isRealtimeAuto() || this.isRealtimeManual();
    }
    isRealtimeAuto() {
        return this.noteInputMethod() === NoteEntryMethod.REALTIME_AUTO;
    }
    isRealtimeManual() {
        return this.noteInputMethod() === NoteEntryMethod.REALTIME_MANUAL;
    }
    isInputByDuration() {
        return this.noteInputMethod() === NoteEntryMethod.BY_DURATION;
    }
    isNoteInputMode() {
        return this.m_notationInteraction.noteInput().isNoteInputMode();
    }
}
