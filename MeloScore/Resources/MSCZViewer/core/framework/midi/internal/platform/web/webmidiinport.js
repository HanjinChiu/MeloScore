/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * The MIDI input port of the browser (the Web MIDI API), the counterpart of C++ CoreMidiInPort, AlsaMidiInPort and
 * WinMidiInPort (IMidiInPort). Differences that the browser's API requires:
 * - there must be permission to use MIDI devices. Asking needs a user gesture in some browsers and should not happen
 *   by itself on every visit: init() connects only if the permission was given before, requestAccess() asks;
 * - some browsers do not have the API (Safari) or only in secure contexts: accessState() is then 'unsupported';
 * - no system exclusive messages (they need a permission of their own), so no MMC of the MIDI remote;
 * - the browser reports changes of the devices (statechange): no polling like C++ MidiDevicesListener;
 * - MIDI 1.0 only.
 */
import { MidiEvent } from '../../../midievent.js';
import { NONE_DEVICE_ID } from '../../../miditypes.js';
export class WebMidiInPort {
    m_navigator;
    m_access = null;
    m_state;
    m_devices = [{ id: NONE_DEVICE_ID, name: '' }];
    m_deviceId = '';
    m_input = null;
    m_requesting = null;
    m_accessStateChanged = new Set();
    m_availableDevicesChanged = new Set();
    m_deviceChanged = new Set();
    m_eventReceived = new Set();
    constructor(nav = navigator) {
        this.m_navigator = nav;
        this.m_state = typeof nav.requestMIDIAccess === 'function' ? 'prompt' : 'unsupported';
    }
    /** reads the permission and, if it was given before, connects without asking */
    async init() {
        if (this.m_state === 'unsupported') {
            return;
        }
        let status;
        try {
            status = await this.m_navigator.permissions.query({ name: 'midi' });
        }
        catch {
            return; // the browser does not know this permission: requestAccess() still can ask
        }
        const update = () => {
            if (status.state === 'granted') {
                void this.requestAccess();
            }
            else if (!this.m_access) {
                this.setAccessState(status.state === 'denied' ? 'denied' : 'prompt');
            }
            else if (status.state === 'denied') {
                this.releaseAccess();
            }
        };
        status.addEventListener?.('change', update);
        update();
    }
    accessState() {
        return this.m_state;
    }
    onAccessStateChanged(listener) {
        this.m_accessStateChanged.add(listener);
        return () => this.m_accessStateChanged.delete(listener);
    }
    /** gets access to the MIDI devices: the browser may ask the user (so to be called from a user gesture) */
    requestAccess() {
        if (this.m_access) {
            return Promise.resolve(true);
        }
        if (this.m_state === 'unsupported') {
            return Promise.resolve(false);
        }
        this.m_requesting ??= this.m_navigator.requestMIDIAccess({ sysex: false }).then((access) => {
            this.m_access = access;
            access.onstatechange = () => this.updateDevices();
            this.setAccessState('granted');
            this.updateDevices();
            return true;
        }, () => {
            this.setAccessState('denied');
            return false;
        }).finally(() => {
            this.m_requesting = null;
        });
        return this.m_requesting;
    }
    releaseAccess() {
        if (this.m_access) {
            this.m_access.onstatechange = null;
        }
        this.m_access = null;
        this.disconnectInput();
        this.m_deviceId = '';
        this.setAccessState('denied');
        this.updateDevices();
        this.notify(this.m_deviceChanged);
    }
    setAccessState(state) {
        if (state !== this.m_state) {
            this.m_state = state;
            this.notify(this.m_accessStateChanged);
        }
    }
    notify(listeners) {
        for (const l of [...listeners]) {
            l();
        }
    }
    // -----------------------------------------------------------------------------------------------------------------
    //   IMidiInPort
    // -----------------------------------------------------------------------------------------------------------------
    availableDevices() {
        return this.m_devices;
    }
    onAvailableDevicesChanged(listener) {
        this.m_availableDevicesChanged.add(listener);
        return () => this.m_availableDevicesChanged.delete(listener);
    }
    /** connects a device; NONE_DEVICE_ID or '' disconnects. false if there is no such device */
    connect(deviceId) {
        this.disconnectInput();
        let ok = true;
        if (deviceId && deviceId !== NONE_DEVICE_ID) {
            const input = this.m_access?.inputs.get(deviceId);
            if (input) {
                this.m_input = input;
                input.onmidimessage = (e) => {
                    const event = e.data ? MidiEvent.fromMidi10Bytes(e.data) : null;
                    if (event) {
                        for (const l of [...this.m_eventReceived]) {
                            l(e.timeStamp, event);
                        }
                    }
                };
                // C++ reports a failure of the connection only in the log
                input.open().catch(() => { });
            }
            else {
                ok = false;
            }
        }
        this.m_deviceId = ok ? deviceId : '';
        this.notify(this.m_deviceChanged);
        return ok;
    }
    disconnectInput() {
        const input = this.m_input;
        if (input) {
            this.m_input = null;
            input.onmidimessage = null;
            input.close().catch(() => { });
        }
    }
    deviceID() {
        return this.m_deviceId;
    }
    isConnected() {
        return this.m_input !== null;
    }
    onDeviceChanged(listener) {
        this.m_deviceChanged.add(listener);
        return () => this.m_deviceChanged.delete(listener);
    }
    /** the channel voice messages of the connected device (tick: the time stamp of the browser in ms) */
    onEventReceived(listener) {
        this.m_eventReceived.add(listener);
        return () => this.m_eventReceived.delete(listener);
    }
    updateDevices() {
        const devices = [{ id: NONE_DEVICE_ID, name: '' }];
        this.m_access?.inputs.forEach((input) => {
            if (input.state !== 'disconnected') {
                devices.push({ id: input.id, name: input.name ?? input.id });
            }
        });
        const changed = devices.length !== this.m_devices.length
            || devices.some((d, i) => d.id !== this.m_devices[i].id || d.name !== this.m_devices[i].name);
        if (changed) {
            this.m_devices = devices;
            this.notify(this.m_availableDevicesChanged);
        }
    }
}
