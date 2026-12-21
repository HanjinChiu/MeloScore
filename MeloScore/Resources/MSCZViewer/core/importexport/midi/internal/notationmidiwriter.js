/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/midi/internal/notationmidiwriter.h/.cpp and the export settings of midiconfiguration.cpp
 * The notation is its score; the settings of the MIDI configuration ("io/midi/expandRepeats", "io/midi/exportRPNs")
 * are passed in. write() returns the bytes of the file.
 * TODO(port): INotationWriter (unit types, writeList), the settings storage of MidiConfiguration
 */
import { ExportMidi } from './midiexport/exportmidi.js';
/** MidiConfiguration::init(): the default values */
export const MIDI_EXPORT_CONFIGURATION_DEFAULTS = {
    expandRepeats: true,
    exportRPNs: true,
};
export class NotationMidiWriter {
    write(score, midiImportExportConfiguration = MIDI_EXPORT_CONFIGURATION_DEFAULTS) {
        const exportMidi = new ExportMidi(score);
        const isPlayRepeatsEnabled = midiImportExportConfiguration.expandRepeats;
        const isMidiExportRpns = midiImportExportConfiguration.exportRPNs;
        const synthesizerState = score.synthesizerState();
        return exportMidi.write(isPlayRepeatsEnabled, isMidiExportRpns, synthesizerState);
    }
}
