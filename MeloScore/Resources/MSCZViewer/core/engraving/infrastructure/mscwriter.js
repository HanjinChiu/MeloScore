/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/infrastructure/mscwriter.h/.cpp
 *
 * Writes into memory: MscIoMode::Zip (an .mscz, via fflate) or MscIoMode::Dir (the files of an unpacked score, as
 * MuseScore writes them for an .mscx). MscIoMode::XmlFile is not ported.
 */
import { strToU8, zipSync } from "../../../vendor/fflate-local.js";
import { XmlStreamWriter } from '../../framework/global/serialization/xmlstreamwriter.js';
export var MscIoMode;
(function (MscIoMode) {
    MscIoMode[MscIoMode["Unknown"] = 0] = "Unknown";
    MscIoMode[MscIoMode["Zip"] = 1] = "Zip";
    MscIoMode[MscIoMode["Dir"] = 2] = "Dir";
})(MscIoMode || (MscIoMode = {}));
function completeBaseName(path) {
    const name = path.split(/[\\/]/).pop() ?? '';
    const i = name.lastIndexOf('.');
    return i > 0 ? name.slice(0, i) : name;
}
export class MscWriter {
    m_params;
    m_files = new Map();
    /** C++ Meta: the files in the order they were added (for META-INF/container.xml) */
    m_metaFiles = [];
    m_metaWritten = false;
    m_closed = false;
    constructor(m_params = {}) {
        this.m_params = m_params;
    }
    params() { return this.m_params; }
    isOpened() { return !this.m_closed; }
    /** writes the meta data (container.xml) and finishes the container */
    close() {
        if (!this.m_closed) {
            this.writeMeta();
            this.m_closed = true;
        }
    }
    /** the .mscz (zip) data; closes the writer */
    zipData() {
        this.close();
        const zippable = {};
        for (const [name, data] of this.m_files) {
            zippable[name] = data;
        }
        return zipSync(zippable, { level: 6 });
    }
    /** the files (MscIoMode::Dir); closes the writer */
    files() {
        this.close();
        return this.m_files;
    }
    addFileData(fileName, data) {
        this.m_files.set(fileName, typeof data === 'string' ? strToU8(data) : data);
        if (!this.m_metaFiles.includes(fileName)) {
            this.m_metaFiles.push(fileName);
        }
        return true;
    }
    writeStyleFile(data) {
        this.addFileData('score_style.mss', data);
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
    writeScoreFile(data) {
        this.addFileData(this.mainFileName(), data);
    }
    addExcerptStyleFile(excerptFileName, data) {
        const fileName = excerptFileName + '.mss';
        this.addFileData('Excerpts/' + excerptFileName + '/' + fileName, data);
    }
    addExcerptFile(excerptFileName, data) {
        const fileName = excerptFileName + '.mscx';
        this.addFileData('Excerpts/' + excerptFileName + '/' + fileName, data);
    }
    writeChordListFile(data) {
        this.addFileData('chordlist.xml', data);
    }
    writeThumbnailFile(data) {
        this.addFileData('Thumbnails/thumbnail.png', data);
    }
    addImageFile(fileName, data) {
        this.addFileData('Pictures/' + fileName, data);
    }
    writeAudioFile(data) {
        this.addFileData('audio.ogg', data);
    }
    writeAudioSettingsJsonFile(data, pathPrefix = '') {
        this.addFileData(pathPrefix + 'audiosettings.json', data);
    }
    writeViewSettingsJsonFile(data, pathPrefix = '') {
        this.addFileData(pathPrefix + 'viewsettings.json', data);
    }
    writeAutomationJsonFile(data) {
        this.addFileData('automation.json', data);
    }
    writeMeta() {
        if (this.m_metaWritten) {
            return;
        }
        this.writeContainer([...this.m_metaFiles]);
        this.m_metaWritten = true;
    }
    writeContainer(paths) {
        const xml = new XmlStreamWriter();
        xml.startDocument();
        xml.startElement('container');
        xml.startElement('rootfiles');
        for (const f of paths) {
            xml.elementAttrs('rootfile', [['full-path', f]]);
        }
        xml.endElement();
        xml.endElement();
        xml.flush();
        this.addFileData('META-INF/container.xml', xml.text());
    }
}
