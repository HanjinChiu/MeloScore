/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of the import part of src/importexport/midi/internal/midiconfiguration.h/.cpp: the settings io/midi/shortestNote
 * and io/midi/roundTempo (Preferences > Import > MIDI) with MuseScore's defaults. The export settings are passed to the
 * MIDI writer (ExportConfiguration.midi).
 */
import { Constants } from '../../../engraving/types/constants.js';
/** MidiConfiguration::init(): the default values */
export function defaultMidiImportSettings() {
    return { midiShortestNote: Constants.DIVISION / 4, roundTempo: true };
}
export class MidiConfiguration {
    m_settings;
    constructor(settings = {}) {
        this.m_settings = { ...defaultMidiImportSettings(), ...settings };
    }
    settings() { return { ...this.m_settings }; }
    setSettings(settings) { this.m_settings = { ...this.m_settings, ...settings }; }
    midiShortestNote() { return this.m_settings.midiShortestNote; }
    setMidiShortestNote(ticks) { this.m_settings.midiShortestNote = ticks; }
    roundTempo() { return this.m_settings.roundTempo; }
    setRoundTempo(round) { this.m_settings.roundTempo = round; }
}
const s_configuration = new MidiConfiguration();
/** the configuration the MIDI import uses (C++ the IMidiImportExportConfiguration from the IoC container) */
export function midiImportConfiguration() {
    return s_configuration;
}
