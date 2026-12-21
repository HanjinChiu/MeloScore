/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/project/internal/notationreadersregister.cpp: the readers of the import formats by suffix. The import
 * modules register their readers in importexport/readers.ts (C++ the module's registerExports).
 */
export class NotationReadersRegister {
    m_readers = new Map();
    reg(suffixes, reader) {
        for (const suffix of suffixes) {
            this.m_readers.set(suffix, reader);
        }
    }
    reader(suffix) {
        return this.m_readers.get(suffix) ?? null;
    }
    suffixes() {
        return [...this.m_readers.keys()];
    }
}
