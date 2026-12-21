/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/musicxml/internal/mxlwriter.h/.cpp: the compressed MusicXML (.mxl) writer (per part).
 * The settings (C++ IMusicXmlConfiguration) are passed to the constructor.
 */
import { AbstractNotationWriter, UnitType } from '../../../project/inotationwriter.js';
import { saveMxl } from './export/exportmusicxml.js';
import { MusicXmlConfiguration } from './musicxmlconfiguration.js';
export class MxlWriter extends AbstractNotationWriter {
    m_settings;
    constructor(m_settings = {}) {
        super();
        this.m_settings = m_settings;
    }
    supportedUnitTypes() {
        return [UnitType.PER_PART];
    }
    write(notation, _options) {
        return Promise.resolve(saveMxl(notation.score, new MusicXmlConfiguration(this.m_settings)));
    }
}
