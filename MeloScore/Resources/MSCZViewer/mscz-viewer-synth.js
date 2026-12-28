/*
 * MeloScore offline SoundFont playback adapter.
 *
 * All score instruments (including acoustic piano and chord symbols) are rendered
 * by SpessaSynth using the bundled MuseScore General HQ v0.2 SoundFont (SF3).
 * No Salamander samples, remote audio assets, or oscillator fallback are used.
 *
 * spessasynth_lib 4.4.12 / spessasynth_core 4.4.15: Apache-2.0
 * MS-Basic.sf3 (internal name MuseScore_General_HQ v0.2): MIT
 */

const SPESSASYNTH_VERSION = "4.4.12";
const SPESSASYNTH_CORE_VERSION = "4.4.15";
const DEFAULT_SPESSASYNTH_MODULE_URL = "./vendor/spessasynth_lib.js";
const DEFAULT_SPESSASYNTH_WORKLET_URL = "./vendor/spessasynth_processor.min.js";
const DEFAULT_SOUNDFONT_URL = "./vendor/MS-Basic.sf3";
const CC_BANK_MSB = 0;
const CC_BANK_LSB = 32;
const CC_VOLUME = 7;
const CC_PAN = 10;
const CC_REVERB = 91;
const CC_CHORUS = 93;
const CC_SUSTAIN = 64;
const CTRL_PROGRAM = 0x81;
const RESET_CONTROLLER_VALUES = new Map([
    [7, 100], [8, 64], [10, 64], [11, 127],
    [71, 64], [72, 64], [73, 64], [74, 64], [75, 64], [76, 64],
    [77, 64], [78, 64], [81, 64], [83, 64],
]);
const CONTROLLERS_NOT_RESET = new Set([6, 38, 84, 98, 99, 100, 101]);

let spessaModulePromise = null;
let spessaModuleUrl = "";
let soundFontPromise = null;

function resolveUrl(value, base = import.meta.url) {
    return new URL(value, base).href;
}

async function loadSpessaModule(options = {}) {
    const url = resolveUrl(options.spessaModuleUrl || DEFAULT_SPESSASYNTH_MODULE_URL);
    if (!spessaModulePromise || spessaModuleUrl !== url) {
        spessaModuleUrl = url;
        spessaModulePromise = import(/* webpackIgnore: true */ url).then(module => {
            if (typeof module.WorkletSynthesizer !== "function") {
                throw new Error("SpessaSynth bundle does not export WorkletSynthesizer.");
            }
            return module;
        }).catch(error => {
            spessaModulePromise = null;
            spessaModuleUrl = "";
            throw error;
        });
    }
    return spessaModulePromise;
}

async function loadSoundFont(url, options = {}) {
    const absoluteURL = resolveUrl(url, document.baseURI);
    if (!soundFontPromise || options.reloadSoundFont === true) {
        soundFontPromise = fetch(absoluteURL, {
            mode: "cors",
            credentials: "omit",
            cache: "force-cache",
        }).then(async response => {
            if (!response.ok) {
                throw new Error(`Cannot read bundled MS Basic SoundFont (HTTP ${response.status}).`);
            }
            const bytes = await response.arrayBuffer();
            if (bytes.byteLength < 12) throw new Error("The bundled SoundFont is empty or truncated.");
            const signature = new TextDecoder().decode(new Uint8Array(bytes, 0, 4));
            const form = new TextDecoder().decode(new Uint8Array(bytes, 8, 4));
            if (signature !== "RIFF" || form !== "sfbk") {
                throw new Error("The bundled audio bank is not a valid SF2/SF3 SoundFont file.");
            }
            return bytes;
        }).catch(error => {
            soundFontPromise = null;
            throw error;
        });
    }
    return soundFontPromise;
}

function resetAddedChannel(synth, channel) {
    for (let controller = 0; controller < 120; controller += 1) {
        if (!CONTROLLERS_NOT_RESET.has(controller)) {
            synth.controllerChange(channel, controller, RESET_CONTROLLER_VALUES.get(controller) ?? 0);
        }
    }
    synth.controllerChange(channel, 101, 127);
    synth.controllerChange(channel, 100, 127);
}

async function ensureSynthChannels(synth, definitions) {
    const maximumChannel = (definitions || []).reduce((max, definition) => {
        const channel = Math.max(0, Math.trunc(Number(definition.channel) || 0));
        return Math.max(max, channel);
    }, 15);
    const requiredCount = maximumChannel + 1;
    if (synth.midiChannels.length >= requiredCount) return;

    const eventID = `score-sheet-channel-init-${Date.now()}-${Math.random()}`;
    await new Promise((resolve, reject) => {
        let finished = false;
        const finish = error => {
            if (finished) return;
            finished = true;
            clearTimeout(timeout);
            synth.eventHandler.removeEvent("channelAdded", eventID);
            if (error) reject(error); else resolve();
        };
        let resetThrough = synth.midiChannels.length;
        const check = () => {
            while (resetThrough < synth.midiChannels.length) {
                resetAddedChannel(synth, resetThrough);
                resetThrough += 1;
            }
            if (synth.midiChannels.length >= requiredCount) finish();
        };
        const timeout = setTimeout(() => finish(new Error("SpessaSynth did not initialize all MIDI channels in time.")), 8000);
        synth.eventHandler.addEvent("channelAdded", eventID, check);
        const missing = requiredCount - synth.midiChannels.length;
        for (let index = 0; index < missing; index += 1) synth.addNewChannel();
        check();
    });
}

/** Convert a Mixer dB value to a linear channel gain. -60 dB is treated as silence. */
function mixerDbToGain(value) {
    const db = Number(value);
    if (!Number.isFinite(db) || db <= -60) return 0;
    return Math.pow(10, Math.min(12, db) / 20);
}

/** Adapt MuseScore MIDI events to SpessaSynth with independent mixer rows. */
export function createCoreSynthAdapter(synth, channelDefinitions = [], audioContext = null) {
    const knownChannels = new Set();
    const configuredChannels = new Set();
    const definitionsByChannel = new Map();
    const rowByChannel = new Map();
    const rowStates = new Map();
    const baseVolumeByChannel = new Map();
    const settledGainByChannel = new Map();
    const activeFades = new Map();
    let fadeTimer = null;
    const GLOBAL_ROW_ID = '__global__';

    const normalizeState = (raw = {}, fallbackMuted = false) => ({
        isSolo: Boolean(raw.isSolo ?? false),
        isMuted: Boolean(raw.isMuted ?? fallbackMuted),
        volumeDb: Math.max(-60, Math.min(12, Number.isFinite(Number(raw.volumeDb)) ? Number(raw.volumeDb) : 0)),
    });

    for (const definition of channelDefinitions || []) {
        const channel = Math.max(0, Math.trunc(Number(definition.channel) || 0));
        const rowID = typeof definition.mixerRowId === 'string' && definition.mixerRowId.length
            ? definition.mixerRowId
            : GLOBAL_ROW_ID;
        definitionsByChannel.set(channel, definition);
        knownChannels.add(channel);
        rowByChannel.set(channel, rowID);
        baseVolumeByChannel.set(channel, Math.max(0, Math.min(127, Math.trunc(Number(definition.volume ?? 100) || 0))));
        if (!rowStates.has(rowID)) {
            rowStates.set(rowID, normalizeState(definition.mixerState || {}, Boolean(definition.muted)));
        } else if (definition.muted) {
            rowStates.get(rowID).isMuted = true;
        }
    }
    if (!rowStates.has(GLOBAL_ROW_ID)) rowStates.set(GLOBAL_ROW_ID, normalizeState());

    function hasSolo() {
        for (const value of rowStates.values()) if (value.isSolo) return true;
        return false;
    }

    function targetGain(rowID) {
        const state = rowStates.get(rowID) || rowStates.get(GLOBAL_ROW_ID);
        if (!state || state.isMuted) return 0;
        if (hasSolo() && !state.isSolo) return 0;
        return mixerDbToGain(state.volumeDb);
    }

    function gainAt(channel, time = audioContext?.currentTime || 0) {
        const fade = activeFades.get(channel);
        if (!fade) return settledGainByChannel.get(channel) ?? targetGain(rowByChannel.get(channel) || GLOBAL_ROW_ID);
        if (time <= fade.start) return fade.from;
        if (time >= fade.end) return fade.to;
        const progress = Math.max(0, Math.min(1, (time - fade.start) / Math.max(0.001, fade.end - fade.start)));
        return fade.from + (fade.to - fade.from) * progress;
    }

    function writeVolume(channel, gain, when = null) {
        const base = baseVolumeByChannel.get(channel) ?? 100;
        const value = Math.max(0, Math.min(127, Math.round(base * Math.max(0, Math.min(4, gain)))));
        if (Number.isFinite(when)) synth.controllerChange(channel, CC_VOLUME, value, { time: when });
        else synth.controllerChange(channel, CC_VOLUME, value);
    }

    function stopFadeTimerIfIdle() {
        if (!activeFades.size && fadeTimer !== null) {
            clearInterval(fadeTimer);
            fadeTimer = null;
        }
    }

    function tickFades() {
        if (!activeFades.size) {
            stopFadeTimerIfIdle();
            return;
        }
        const now = audioContext?.currentTime || 0;
        for (const [channel, fade] of Array.from(activeFades.entries())) {
            writeVolume(channel, gainAt(channel, now), now + 0.004);
            if (now >= fade.end) {
                settledGainByChannel.set(channel, fade.to);
                activeFades.delete(channel);
            }
        }
        stopFadeTimerIfIdle();
    }

    function recomputeTargets(durationSeconds = 0.3) {
        const canFade = audioContext?.state === 'running' && Number(durationSeconds) > 0;
        const now = audioContext?.currentTime || 0;
        const start = now + 0.006;
        const duration = canFade ? Math.max(0.02, Math.min(0.3, Number(durationSeconds))) : 0;
        for (const channel of knownChannels) {
            const rowID = rowByChannel.get(channel) || GLOBAL_ROW_ID;
            const from = gainAt(channel, now);
            const to = targetGain(rowID);
            if (!duration || Math.abs(from - to) < 0.0005) {
                activeFades.delete(channel);
                settledGainByChannel.set(channel, to);
                writeVolume(channel, to, canFade ? start : null);
            } else {
                activeFades.set(channel, { from, to, start, end: start + duration });
            }
        }
        if (activeFades.size && fadeTimer === null) fadeTimer = setInterval(tickFades, 20);
        tickFades();
    }

    function setupChannel(channel) {
        if (configuredChannels.has(channel)) return;
        const definition = definitionsByChannel.get(channel) || {};
        const drum = Boolean(definition.drum) || Number(definition.bank) >= 128;
        const bank = Math.max(0, Math.trunc(Number(definition.bank) || 0));
        const program = Math.max(0, Math.min(127, Math.trunc(Number(definition.program) || 0)));
        synth.midiChannels[channel]?.setDrums?.(drum);
        if (!drum) {
            synth.controllerChange(channel, CC_BANK_MSB, bank & 0x7f);
            synth.controllerChange(channel, CC_BANK_LSB, 0);
        }
        synth.programChange(channel, program);
        synth.pitchWheelRange(channel, 12);
        const rowID = rowByChannel.get(channel) || GLOBAL_ROW_ID;
        const initialGain = targetGain(rowID);
        settledGainByChannel.set(channel, initialGain);
        writeVolume(channel, initialGain);
        synth.controllerChange(channel, 11, Number(definition.expression ?? 127) & 0x7f);
        synth.controllerChange(channel, CC_PAN, Number(definition.pan ?? 64) & 0x7f);
        synth.controllerChange(channel, CC_REVERB, Number(definition.reverb ?? 0) & 0x7f);
        synth.controllerChange(channel, CC_CHORUS, Number(definition.chorus ?? 0) & 0x7f);
        configuredChannels.add(channel);
    }

    function ensureChannel(channelValue) {
        const channel = Math.max(0, Math.trunc(Number(channelValue) || 0));
        if (!rowByChannel.has(channel)) {
            rowByChannel.set(channel, GLOBAL_ROW_ID);
            baseVolumeByChannel.set(channel, 100);
            knownChannels.add(channel);
        }
        setupChannel(channel);
        return channel;
    }

    for (const channel of knownChannels) setupChannel(channel);

    function processEvent(event, when) {
        if (!event) return;
        const channel = ensureChannel(event.channel);
        const at = Number.isFinite(when) ? { time: when } : undefined;
        if (event.type === 0x90) {
            if (event.dataB > 0) synth.noteOn(channel, event.dataA, event.dataB, at);
            else synth.noteOff(channel, event.dataA, at);
        } else if (event.type === 0x80) {
            synth.noteOff(channel, event.dataA, at);
        } else if (event.type === 0xc0) {
            synth.programChange(channel, event.dataA & 0x7f, at);
        } else if (event.type === 0xb0) {
            if (event.dataA === CTRL_PROGRAM) {
                synth.programChange(channel, event.dataB & 0x7f, at);
            } else if (event.dataA === CC_VOLUME) {
                // Keep score-authored dynamics/controller automation and multiply
                // it by the user's Mixer gain rather than replacing it.
                baseVolumeByChannel.set(channel, event.dataB & 0x7f);
                writeVolume(channel, gainAt(channel, Number.isFinite(when) ? when : (audioContext?.currentTime || 0)), when);
            } else {
                synth.controllerChange(channel, event.dataA, event.dataB, at);
            }
        } else if (event.type === 0xe0) {
            synth.pitchWheel(channel, event.dataA + event.dataB * 128, at);
        }
    }

    function primeEvent(event, when) {
        if (event?.type === 0xc0 || event?.type === 0xb0 || event?.type === 0xe0) processEvent(event, when);
    }

    function setMixerRowState(rowID, patch = {}, fadeSeconds = 0.3) {
        if (typeof rowID !== 'string' || !rowID) return false;
        const current = rowStates.get(rowID) || normalizeState();
        rowStates.set(rowID, normalizeState({ ...current, ...patch }, current.isMuted));
        recomputeTargets(fadeSeconds);
        return true;
    }

    function setMixerAllOnOff(isOn) {
        for (const [rowID, current] of rowStates.entries()) {
            rowStates.set(rowID, { ...current, isMuted: !Boolean(isOn), isSolo: false });
        }
        recomputeTargets(0.3);
        return true;
    }

    function stopAll() {
        if (fadeTimer !== null) clearInterval(fadeTimer);
        fadeTimer = null;
        activeFades.clear();
        synth.stopAll(true);
        for (const channel of knownChannels) {
            synth.controllerChange(channel, CC_SUSTAIN, 0);
            synth.pitchWheel(channel, 8192);
        }
    }

    function dispose() {
        stopAll();
        try { synth.destroy?.(); } catch { /* already destroyed */ }
    }

    return { processEvent, primeEvent, setMixerRowState, setMixerAllOnOff, stopAll, dispose };
}

/**
 * Decode the SF3 samples used by this score before audible playback starts.
 * SpessaSynth lazily decodes an Ogg/Vorbis sample on the first note that needs
 * it. Doing that work on the AudioWorklet while music is audible can underrun
 * the audio render quantum and sound like crackling. We therefore schedule
 * short, silent note-ons for each unique channel/program/note/velocity tuple,
 * let the worklet build its voice/sample cache, then ramp the output up.
 */
async function prewarmScoreSamples(synth, channelDefinitions, events, context, masterGain, targetGain) {
    const channelStates = new Map();

    for (const definition of channelDefinitions || []) {
        const channel = Math.max(0, Math.trunc(Number(definition.channel) || 0));
        const bank = Math.max(0, Math.trunc(Number(definition.bank) || 0));
        channelStates.set(channel, {
            bankMSB: bank & 0x7f,
            bankLSB: 0,
            program: Math.max(0, Math.min(127, Math.trunc(Number(definition.program) || 0))),
        });
    }

    const uniqueNotes = new Map();
    for (const event of events) {
        if (!event) continue;
        const channel = Math.max(0, Math.trunc(Number(event.channel) || 0));
        let state = channelStates.get(channel);
        if (!state) {
            state = { bankMSB: 0, bankLSB: 0, program: 0 };
            channelStates.set(channel, state);
        }

        if (event.type === 0xc0) {
            state.program = event.dataA & 0x7f;
        } else if (event.type === 0xb0) {
            if (event.dataA === CTRL_PROGRAM) state.program = event.dataB & 0x7f;
            else if (event.dataA === CC_BANK_MSB) state.bankMSB = event.dataB & 0x7f;
            else if (event.dataA === CC_BANK_LSB) state.bankLSB = event.dataB & 0x7f;
        } else if (event.type === 0x90 && event.dataB > 0) {
            const note = event.dataA & 0x7f;
            const velocity = event.dataB & 0x7f;
            const key = `${channel}:${state.bankMSB}:${state.bankLSB}:${state.program}:${note}:${velocity}`;
            if (!uniqueNotes.has(key)) {
                uniqueNotes.set(key, {
                    channel,
                    bankMSB: state.bankMSB,
                    bankLSB: state.bankLSB,
                    program: state.program,
                    note,
                    velocity,
                });
            }
        }
    }

    const notes = Array.from(uniqueNotes.values());
    if (!notes.length) {
        masterGain.gain.setTargetAtTime(targetGain, context.currentTime, 0.04);
        return;
    }

    // Small groups avoid creating a huge burst of simultaneous voices while
    // still keeping first-play preparation short for ordinary scores.
    const firstTime = context.currentTime + 0.12;
    const stepSeconds = 0.012;
    const noteLengthSeconds = 0.035;
    let lastNoteOffTime = firstTime;

    for (let index = 0; index < notes.length; index += 1) {
        const note = notes[index];
        const when = firstTime + index * stepSeconds;
        const controllerTime = Math.max(context.currentTime, when - 0.003);
        synth.controllerChange(note.channel, CC_BANK_MSB, note.bankMSB, { time: controllerTime });
        synth.controllerChange(note.channel, CC_BANK_LSB, note.bankLSB, { time: controllerTime });
        synth.programChange(note.channel, note.program, { time: when - 0.001 });
        synth.noteOn(note.channel, note.note, note.velocity, { time: when });
        synth.noteOff(note.channel, note.note, { time: when + noteLengthSeconds });
        lastNoteOffTime = when + noteLengthSeconds;
    }

    // Wait until the AudioWorklet has processed all warm-up events. The
    // SoundFont sample and voice caches then remain available for the score.
    const readyAt = lastNoteOffTime + 0.12;
    await new Promise(resolve => {
        const check = () => {
            if (context.state !== "running" || context.currentTime >= readyAt) resolve();
            else setTimeout(check, 12);
        };
        check();
    });

    synth.stopAll(true);

    // Restore the score's original channel defaults. The warm-up pass has
    // temporarily visited every program used by the score.
    for (const definition of channelDefinitions || []) {
        const channel = Math.max(0, Math.trunc(Number(definition.channel) || 0));
        const bank = Math.max(0, Math.trunc(Number(definition.bank) || 0));
        const drum = Boolean(definition.drum) || bank >= 128;
        synth.midiChannels[channel]?.setDrums?.(drum);
        if (!drum) {
            synth.controllerChange(channel, CC_BANK_MSB, bank & 0x7f);
            synth.controllerChange(channel, CC_BANK_LSB, 0);
        }
        synth.programChange(channel, Math.max(0, Math.min(127, Math.trunc(Number(definition.program) || 0))));
        synth.pitchWheelRange(channel, 12);
        synth.controllerChange(channel, CC_VOLUME, Number(definition.volume ?? 100) & 0x7f);
        synth.controllerChange(channel, 11, Number(definition.expression ?? 127) & 0x7f);
        synth.controllerChange(channel, CC_PAN, Number(definition.pan ?? 64) & 0x7f);
        synth.controllerChange(channel, CC_REVERB, Number(definition.reverb ?? 0) & 0x7f);
        synth.controllerChange(channel, CC_CHORUS, Number(definition.chorus ?? 0) & 0x7f);
    }

    masterGain.gain.setTargetAtTime(targetGain, context.currentTime, 0.05);
}

/** Create one SpessaSynth engine and load the bundled MS Basic SF3 bank. */
async function createSpessaSynthAdapter(context, channelDefinitions, options = {}) {
    if (!context?.audioWorklet?.addModule) {
        throw new Error("This WKWebView does not expose AudioWorklet. The local viewer must run in a secure context.");
    }

    const moduleUrl = resolveUrl(options.spessaModuleUrl || DEFAULT_SPESSASYNTH_MODULE_URL, document.baseURI);
    const workletUrl = resolveUrl(options.spessaWorkletUrl || DEFAULT_SPESSASYNTH_WORKLET_URL, document.baseURI);
    const soundFontUrl = options.soundFontUrl || DEFAULT_SOUNDFONT_URL;
    let synth = null;
    let masterGain = null;
    let limiter = null;

    try {
        const module = await loadSpessaModule({ spessaModuleUrl: moduleUrl });
        await context.audioWorklet.addModule(workletUrl, { credentials: "omit" });
        synth = new module.WorkletSynthesizer(context);
        masterGain = context.createGain();
        // Keep the output silent while SF3 samples are pre-decoded in the
        // AudioWorklet. This moves expensive first-use Vorbis decoding out of
        // audible playback and avoids note-on bursts during dense passages.
        masterGain.gain.value = 0;

        limiter = context.createDynamicsCompressor();
        limiter.threshold.value = -2.5;
        limiter.knee.value = 0;
        limiter.ratio.value = 20;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.12;

        synth.connect(masterGain);
        masterGain.connect(limiter);
        limiter.connect(context.destination);

        const volumeDb = Number.isFinite(Number(options.playbackVolumeDb)) ? Number(options.playbackVolumeDb) : -7;
        const targetGain = Math.pow(10, Math.max(-36, Math.min(0, volumeDb)) / 20);

        const cachedSoundFont = await loadSoundFont(soundFontUrl, options);
        // SpessaSynth transfers the ArrayBuffer to its AudioWorklet and detaches
        // it. Pass a fresh copy so Stop/Play can create another synth instance.
        await synth.soundBankManager.addSoundBank(cachedSoundFont.slice(0), "MuseScore General HQ");
        await synth.isReady;
        await ensureSynthChannels(synth, channelDefinitions || []);

        if (options.samplePrewarmEnabled !== false && Array.isArray(options.prewarmEvents) && options.prewarmEvents.length) {
            await prewarmScoreSamples(
                synth,
                channelDefinitions || [],
                options.prewarmEvents,
                context,
                masterGain,
                targetGain
            );
        } else {
            masterGain.gain.setTargetAtTime(targetGain, context.currentTime, 0.04);
        }

        const adapter = createCoreSynthAdapter(synth, channelDefinitions || [], context);
        return {
            ...adapter,
            schedulingTime: () => context.currentTime,
            dispose() {
                adapter.dispose();
                try { masterGain?.disconnect(); } catch { /* already disconnected */ }
                try { limiter?.disconnect(); } catch { /* already disconnected */ }
            },
        };
    } catch (error) {
        try { synth?.stopAll(true); } catch { /* ignore cleanup errors */ }
        try { synth?.destroy?.(); } catch { /* ignore cleanup errors */ }
        try { masterGain?.disconnect(); } catch { /* ignore cleanup errors */ }
        try { limiter?.disconnect(); } catch { /* ignore cleanup errors */ }
        throw new Error(
            "Unable to initialize the offline MS Basic SoundFont player. " +
            "Check that the bundled SpessaSynth JavaScript, AudioWorklet processor and MS-Basic.sf3 are present. " +
            (error?.message || String(error))
        );
    }
}

/** Public playback entry point. No external network audio or piano sample packs are used. */
export async function createCoreAudioPlayer(context, channelDefinitions = [], options = {}) {
    return createSpessaSynthAdapter(context, channelDefinitions || [], options);
}

export const CORE_AUDIO_DEFAULTS = Object.freeze({
    spessaSynthVersion: SPESSASYNTH_VERSION,
    spessaSynthCoreVersion: SPESSASYNTH_CORE_VERSION,
    spessaModuleUrl: DEFAULT_SPESSASYNTH_MODULE_URL,
    spessaWorkletUrl: DEFAULT_SPESSASYNTH_WORKLET_URL,
    soundFontUrl: DEFAULT_SOUNDFONT_URL,
    defaultPlaybackVolumeDb: -7,
    samplePrewarmEnabled: true,
    soundFontName: "MuseScore General HQ v0.2",
});
