/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/project/internal/notationwritersregister.cpp: the writers of the export formats by file suffix
 * (the modules register them in C++: imagesexport, midi, musicxml). Only the formats of the port's Export dialog.
 * Not in MuseScore: the writer of MuseScore files (.mscz/.mscx), which exports a part as a score of its own.
 */
import { PdfWriter } from '../../importexport/imagesexport/internal/pdfwriter.js';
import { PngWriter } from '../../importexport/imagesexport/internal/pngwriter.js';
import { SvgWriter } from '../../importexport/imagesexport/internal/svgwriter.js';
import { writeMidi } from '../../importexport/midi/api.js';
import { writeMusicXml, writeMxl } from '../../importexport/musicxml/api.js';
import { AbstractNotationWriter, UnitType } from '../inotationwriter.js';
const encoder = new TextEncoder();
/** MusicXmlWriter / MxlWriter (src/importexport/musicxml/internal/musicxmlwriter.cpp, mxlwriter.cpp) */
class MusicXmlNotationWriter extends AbstractNotationWriter {
    m_configuration;
    m_compressed;
    constructor(m_configuration, m_compressed) {
        super();
        this.m_configuration = m_configuration;
        this.m_compressed = m_compressed;
    }
    supportedUnitTypes() {
        return [UnitType.PER_PART];
    }
    async write(notation) {
        const options = this.m_configuration.musicXml;
        if (this.m_compressed) {
            // the name of the .musicxml in the .mxl: the escaped work title and part name (MxlWriter)
            return writeMxl(notation.score, `${notation.projectWorkTitleAndPartName()}.musicxml`, options);
        }
        return encoder.encode(writeMusicXml(notation.score, options));
    }
}
/** NotationMidiWriter (src/importexport/midi/internal/notationmidiwriter.cpp) */
class MidiNotationWriter extends AbstractNotationWriter {
    m_configuration;
    constructor(m_configuration) {
        super();
        this.m_configuration = m_configuration;
    }
    supportedUnitTypes() {
        return [UnitType.PER_PART];
    }
    async write(notation) {
        return writeMidi(notation.score, this.m_configuration.midi);
    }
}
/**
 * Not in MuseScore: a score as MuseScore file. The main score is saved with its parts; a part is saved as a score of
 * its own (its .mscx read as a new score, without the links to the main score), so single instruments can be exported.
 */
class MsczNotationWriter extends AbstractNotationWriter {
    m_services;
    m_compressed;
    constructor(m_services, m_compressed) {
        super();
        this.m_services = m_services;
        this.m_compressed = m_compressed;
    }
    supportedUnitTypes() {
        return [UnitType.PER_PART];
    }
    async write(notation) {
        const score = notation.score;
        const fileName = `${notation.projectWorkTitleAndPartName()}.mscz`;
        if (score.isMaster()) {
            return this.m_compressed ? this.m_services.saveMscz(score, fileName)
                : encoder.encode(this.m_services.writeMscx(score));
        }
        const standalone = this.m_services.loadScore(encoder.encode(this.m_services.writeMscx(score)));
        return this.m_compressed ? this.m_services.saveMscz(standalone, fileName) : encoder.encode(this.m_services.writeMscx(standalone));
    }
}
export class NotationWritersRegister {
    m_writers = new Map();
    constructor(configuration, services) {
        // ImagesExportModule::resolveImports
        this.reg(['pdf'], new PdfWriter(configuration.images));
        this.reg(['svg'], new SvgWriter(configuration.images));
        this.reg(['png'], new PngWriter(configuration.images));
        // MidiModule::resolveImports
        this.reg(['mid', 'midi', 'kar'], new MidiNotationWriter(configuration));
        // MusicXmlModule::resolveImports
        this.reg(['musicxml', 'xml'], new MusicXmlNotationWriter(configuration, false));
        this.reg(['mxl'], new MusicXmlNotationWriter(configuration, true));
        this.reg(['mscz'], new MsczNotationWriter(services, true));
        this.reg(['mscx'], new MsczNotationWriter(services, false));
    }
    reg(suffixes, writer) {
        for (const s of suffixes) {
            this.m_writers.set(s, writer);
        }
    }
    writer(suffix) {
        return this.m_writers.get(suffix) ?? null;
    }
    /** NotationWriterOptions of a write: the unit type and the page */
    static options(unitType, pageNumber) {
        return pageNumber === undefined ? { unitType } : { unitType, pageNumber };
    }
}
