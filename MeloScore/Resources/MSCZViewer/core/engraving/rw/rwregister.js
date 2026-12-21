/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/rw/rwregister.h/.cpp: the reader and writer used by the DOM for the clipboard (mime data,
 * paste). C++ resolves them by version; here the read460 reader and the writer register themselves when their modules
 * are loaded (the DOM modules must not import them: import cycles).
 */
let s_reader = null;
let s_writer = null;
export class RWRegister {
    static reader() {
        if (!s_reader) {
            throw new Error('RWRegister: no reader registered (import rw/read460/read460)');
        }
        return s_reader;
    }
    static writer() {
        if (!s_writer) {
            throw new Error('RWRegister: no writer registered (import rw/write/writer)');
        }
        return s_writer;
    }
    static setReader(r) { s_reader = r; }
    static setWriter(w) { s_writer = w; }
}
