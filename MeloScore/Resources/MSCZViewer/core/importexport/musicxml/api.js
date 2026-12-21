/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * The public API of the MusicXML export (MuseScore's MusicXmlWriter/MxlWriter: saveXml/saveMxl of
 * importexport/musicxml/internal/export/exportmusicxml.cpp). The score must be laid out (layoutScore), like in
 * MuseScore the export uses the layout (positions, systems and pages).
 */
import { saveMxl, saveXml } from './internal/export/exportmusicxml.js';
import { MusicXmlConfiguration, MusicXmlExportBreaksType } from './internal/musicxmlconfiguration.js';
export { MusicXmlExportBreaksType };
/** MusicXmlConfiguration::init(): MuseScore's defaults */
export const defaultMusicXmlExportOptions = {
    exportLayout: true,
    exportBreaks: 'all',
    exportInvisibleElements: false,
    exportMu3Compat: false,
};
function breaksType(b) {
    switch (b) {
        case 'manual': return MusicXmlExportBreaksType.Manual;
        case 'no': return MusicXmlExportBreaksType.No;
        default: return MusicXmlExportBreaksType.All;
    }
}
function configuration(options = {}) {
    const o = { ...defaultMusicXmlExportOptions, ...options };
    return new MusicXmlConfiguration({
        exportLayout: o.exportLayout,
        exportBreaksType: breaksType(o.exportBreaks),
        exportInvisibleElements: o.exportInvisibleElements,
        exportMu3Compat: o.exportMu3Compat,
    });
}
/** the uncompressed MusicXML text (.musicxml) of a laid out master or part score (C++ saveXml) */
export function writeMusicXml(score, options) {
    return saveXml(score, configuration(options));
}
/**
 * The compressed MusicXML file (.mxl) of a laid out master or part score. Like MuseScore's MxlWriter (C++
 * saveMxl(Score*, IODevice*)) the MusicXML file in the archive has the anonymized name "score.xml"; fileName is not used.
 */
export function writeMxl(score, fileName, options) {
    void fileName;
    return saveMxl(score, configuration(options));
}
