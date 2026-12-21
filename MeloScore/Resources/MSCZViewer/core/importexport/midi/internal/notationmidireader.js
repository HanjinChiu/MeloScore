/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/midi/internal/notationmidireader.h/.cpp: the INotationReader of MIDI files
 * (.mid, .midi, .kar). A failed import throws a NotationReadError with the text of the error (C++ make_ret(err, path));
 * the warning of a file that cannot be read (C++ importMidi: "Import failed: %1") is shown by the interactive.
 * There is no MIDI import panel: the import operations of a file are MuseScore's defaults and are removed after the
 * import, so that opening a file with the same name again imports it anew.
 */
import { Err, errText } from '../../../engraving/engravingerrors.js';
import { NotationReadError } from '../../../project/inotationreader.js';
import { mtrc } from '../../../framework/global/translation.js';
import { importMidi, lastMidiImportError } from './midiimport/importmidi.js';
import { midiImportOperations } from './midiimport/importmidi_operations.js';
export class NotationMidiReader {
    async read(score, data, fileName, options = {}) {
        let err;
        try {
            err = importMidi(score, data, fileName);
        }
        finally {
            midiImportOperations.excludeMidiFile(fileName);
        }
        if (err === Err.FileBadFormat && lastMidiImportError && options.interactive) {
            await options.interactive.warning(mtrc('iex_midi', 'Import MIDI'), mtrc('iex_midi', 'Import failed: %1').replace('%1', lastMidiImportError));
        }
        if (err !== Err.NoError) {
            const text = err === Err.FileBadFormat && lastMidiImportError
                ? `${errText(err, fileName)}: ${lastMidiImportError}` : errText(err, fileName);
            throw new NotationReadError(text, err);
        }
    }
}
