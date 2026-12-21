/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * The public API of the MIDI export (File > Export > MIDI file).
 */
import { MIDI_EXPORT_CONFIGURATION_DEFAULTS, NotationMidiWriter } from './internal/notationmidiwriter.js';
/** a Standard MIDI File (format 1, a track per staff) of the score: the master score or a part (excerpt) score */
export function writeMidi(score, options) {
    return new NotationMidiWriter().write(score, {
        expandRepeats: options?.expandRepeats ?? MIDI_EXPORT_CONFIGURATION_DEFAULTS.expandRepeats,
        exportRPNs: options?.exportRPNs ?? MIDI_EXPORT_CONFIGURATION_DEFAULTS.exportRPNs,
    });
}
