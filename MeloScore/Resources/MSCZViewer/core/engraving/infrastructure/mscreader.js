/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/infrastructure/mscreader.h/.cpp
 *
 * Reads .mscz (zip container) and plain .mscx data from memory.
 */
import { unzipSync } from "../../../vendor/fflate-local.js";
function isZip(data) {
    return data.length > 4 && data[0] === 0x50 && data[1] === 0x4B && data[2] === 0x03 && data[3] === 0x04;
}
function completeBaseName(path) {
    const name = path.split(/[\\/]/).pop() ?? '';
    const i = name.lastIndexOf('.');
    return i > 0 ? name.slice(0, i) : name;
}
export class MscReader {
    m_params;
    m_files = null;
    m_xmlData = null;
    constructor(data, m_params = {}) {
        this.m_params = m_params;
        const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
        if (isZip(bytes)) {
            const files = unzipSync(bytes);
            this.m_files = new Map(Object.entries(files).filter(([name]) => !name.endsWith('/')));
        }
        else {
            this.m_xmlData = bytes;
        }
    }
    /** C++ MscIoMode::Dir: the files of an unpacked score directory (e.g. a template: <name>.mscx, score_style.mss) */
    static fromFiles(files, params = {}) {
        const r = new MscReader(new Uint8Array(0), params);
        r.m_xmlData = null;
        r.m_files = new Map(files);
        return r;
    }
    isOpened() { return this.m_files !== null || this.m_xmlData !== null; }
    isContainer() { return this.m_files !== null; }
    fileList() {
        return this.m_files ? [...this.m_files.keys()] : [];
    }
    fileExists(fileName) {
        return this.m_files ? this.m_files.has(fileName) : false;
    }
    fileData(fileName) {
        if (this.m_files) {
            return this.m_files.get(fileName) ?? null;
        }
        // plain mscx: the only file is the score itself
        if (fileName.toLowerCase().endsWith('.mscx')) {
            return this.m_xmlData;
        }
        return null;
    }
    readStyleFile() {
        return this.fileData('score_style.mss');
    }
    mainFileName() {
        if (this.m_params.mainFileName) {
            return this.m_params.mainFileName;
        }
        const name = 'score.mscx';
        if (!this.m_params.filePath) {
            return name;
        }
        const base = completeBaseName(this.m_params.filePath);
        return base ? base + '.mscx' : name;
    }
    readScoreFile() {
        let mscxFileName = this.mainFileName();
        const data = this.fileData(mscxFileName);
        if (!data && this.isContainer()) {
            for (const name of this.fileList()) {
                // mscx file in the root dir
                if (!name.includes('/') && name.toLowerCase().endsWith('.mscx')) {
                    mscxFileName = name;
                    break;
                }
            }
        }
        return this.fileData(mscxFileName);
    }
    excerptFileNames() {
        if (!this.isContainer()) {
            return [];
        }
        return this.fileList()
            .filter(p => p.startsWith('Excerpts/') && p.toLowerCase().endsWith('.mscx'))
            .map(p => completeBaseName(p));
    }
    readExcerptStyleFile(excerptFileName) {
        return this.fileData(`Excerpts/${excerptFileName}/${excerptFileName}.mss`);
    }
    readExcerptFile(excerptFileName) {
        return this.fileData(`Excerpts/${excerptFileName}/${excerptFileName}.mscx`);
    }
    readChordListFile() {
        return this.fileData('chordlist.xml');
    }
    readThumbnailFile() {
        return this.fileData('Thumbnails/thumbnail.png');
    }
    readImageFile(fileName) {
        return this.fileData('Pictures/' + fileName);
    }
    imageFileNames() {
        return this.fileList().filter(p => p.startsWith('Pictures/')).map(p => p.slice('Pictures/'.length));
    }
}
