/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/project/inotationreader.h (INotationReader): the reader of an import format (File > Open of MusicXML,
 * MIDI, Capella, Guitar Pro files). The readers get the file's data instead of a path; they throw a NotationReadError
 * instead of returning a failed Ret. The questions and warnings of the readers (C++ IInteractive, MessageBox) go
 * through the `interactive` of the options; without it the import goes on like MuseScore without GUI (MScore::noGui).
 */
import { Err } from '../engraving/engravingerrors.js';
/** the failed Ret of a reader: its code (C++ engraving::Err) and text */
export class NotationReadError extends Error {
    code;
    constructor(message, code = Err.FileUnknownError) {
        super(message);
        this.code = code;
    }
}
