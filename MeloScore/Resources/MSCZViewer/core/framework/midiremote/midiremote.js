/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/framework/midiremote: midiremotetypes.h, internal/midiremote.cpp (the actions of MIDI keys and controllers)
 * and allMidiActions() of mididevicemappingmodel.cpp. The mappings are stored by the application (C++: midi_mappings.xml).
 * TODO(port): MMC (play, pause, stop, locate): it comes as system exclusive messages, which need a permission of their
 * own in the browser.
 */
import { Opcode } from '../midi/midievent.js';
export var RemoteEventType;
(function (RemoteEventType) {
    RemoteEventType[RemoteEventType["Undefined"] = 0] = "Undefined";
    RemoteEventType[RemoteEventType["Note"] = 1] = "Note";
    RemoteEventType[RemoteEventType["Controller"] = 2] = "Controller";
})(RemoteEventType || (RemoteEventType = {}));
export function noRemoteEvent() {
    return { type: RemoteEventType.Undefined, value: -1 };
}
export function isValidRemoteEvent(e) {
    return e.type !== RemoteEventType.Undefined && e.value !== -1;
}
export function remoteEventFromMidiEvent(midiEvent) {
    const opcode = midiEvent.opcode();
    if (opcode === Opcode.NoteOff || opcode === Opcode.NoteOn) {
        return { type: RemoteEventType.Note, value: midiEvent.note() };
    }
    if (opcode === Opcode.ControlChange) {
        return { type: RemoteEventType.Controller, value: midiEvent.index() };
    }
    return noRemoteEvent();
}
const sameEvent = (a, b) => a.type === b.type && a.value === b.value;
const REALTIME_ADVANCE_ACTION_NAME = 'realtime-advance';
/** C++ allMidiActions(): the actions that can be mapped */
export const ALL_MIDI_ACTIONS = [
    'rewind', 'loop', 'play', 'stop', 'note-input',
    'pad-note-1', 'pad-note-2', 'pad-note-4', 'pad-note-8', 'pad-note-16', 'pad-note-32', 'pad-note-64',
    'action://notation/undo', 'rest', 'pad-rest', 'tie', 'pad-dot', 'pad-dot2', 'realtime-advance',
];
export class MidiRemote {
    m_configuration;
    m_dispatch;
    m_midiMappings = [];
    m_isSettingMode = false;
    constructor(m_configuration, m_dispatch) {
        this.m_configuration = m_configuration;
        this.m_dispatch = m_dispatch;
    }
    midiMappings() {
        return this.m_midiMappings;
    }
    setMidiMappings(midiMappings) {
        this.m_midiMappings = midiMappings.filter(m => m.action && isValidRemoteEvent(m.event));
    }
    setIsSettingMode(arg) {
        this.m_isSettingMode = arg;
    }
    isSettingMode() {
        return this.m_isSettingMode;
    }
    /** true if the event was a command; otherwise it is passed further (C++: Ret::Code::Undefined) */
    process(ev) {
        if (this.needIgnoreEvent(ev)) {
            return false;
        }
        const event = remoteEventFromMidiEvent(ev);
        for (const midiMapping of this.m_midiMappings) {
            if (sameEvent(midiMapping.event, event)) {
                this.m_dispatch(midiMapping.action);
                return true;
            }
        }
        return false;
    }
    needIgnoreEvent(event) {
        if (this.isSettingMode()) {
            return true;
        }
        const opcode = event.opcode();
        if (opcode !== Opcode.NoteOn && opcode !== Opcode.NoteOff && opcode !== Opcode.ControlChange) {
            return true;
        }
        const release = opcode === Opcode.NoteOff || (opcode === Opcode.ControlChange && event.data() === 0);
        if (release) {
            if (!this.m_configuration.advanceToNextNoteOnKeyRelease()) {
                return true;
            }
            const realtimeEvent = this.remoteEvent(REALTIME_ADVANCE_ACTION_NAME);
            if (!isValidRemoteEvent(realtimeEvent) || !sameEvent(remoteEventFromMidiEvent(event), realtimeEvent)) {
                return true;
            }
        }
        return false;
    }
    remoteEvent(action) {
        return this.m_midiMappings.find(m => m.action === action)?.event ?? noRemoteEvent();
    }
}
