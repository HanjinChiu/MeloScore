/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/imagesexport/internal/pdfwriter.cpp: the pages of a score (PER_PART) or of several scores
 * (MULTI_PART, each one starting on a new page with its page size) as vector PDF (PdfDocument instead of QPdfWriter;
 * NotationPainting::paintPdf paints the pages like printing).
 * Deviation: the resolution only matters to QPdfWriter's rasterization; the PDF here is all vector graphics.
 */
import { Painter } from '../../../framework/draw/painter.js';
import { PdfDocument } from '../../../framework/draw/pdfdocument.js';
import { PdfPaintProvider } from '../../../framework/draw/pdfpaintprovider.js';
import { fontProvider } from '../../../engraving/infrastructure/engravingcontext.js';
import { Paint } from '../../../engraving/rendering/score/paint.js';
import { DPI } from '../../../engraving/types/types.js';
import { AbstractNotationWriter, UnitType } from '../../../project/inotationwriter.js';
/** the creator of the PDF (C++: "MuseScore Studio Version: " + the version) */
const PDF_CREATOR = 'MSCZ Viewer (adapted from MuseScore Studio 4.7.5)';
export class PdfWriter extends AbstractNotationWriter {
    m_configuration;
    constructor(m_configuration) {
        super();
        this.m_configuration = m_configuration;
    }
    supportedUnitTypes() {
        return [UnitType.PER_PART, UnitType.MULTI_PART];
    }
    async write(notation, options = {}) {
        const doc = this.preparePdfWriter(notation.projectWorkTitleAndPartName());
        const provider = new PdfPaintProvider(doc, { grayscale: this.m_configuration.exportPdfWithGrayscale });
        const page = options.pageNumber;
        this.paintPdf(provider, notation, page ?? -1, page ?? -1, options);
        return doc.data();
    }
    async writeList(notations, options = {}) {
        if (!notations.length) {
            throw new Error('no scores');
        }
        const doc = this.preparePdfWriter(notations[0].projectWorkTitle());
        const provider = new PdfPaintProvider(doc, { grayscale: this.m_configuration.exportPdfWithGrayscale });
        for (const notation of notations) {
            this.paintPdf(provider, notation, -1, -1, options);
        }
        return doc.data();
    }
    preparePdfWriter(title) {
        return new PdfDocument({ title, creator: PDF_CREATOR, producer: PDF_CREATOR });
    }
    /** NotationPainting::paintPdf: every page on a page of the PDF (onNewPage) */
    paintPdf(provider, notation, fromPage, toPage, options) {
        const score = notation.score;
        const pages = score.pages();
        if (!pages.length) {
            return;
        }
        const transparent = options.transparentBackground ?? this.m_configuration.exportPdfWithTransparentBackground;
        let pageIdx = fromPage >= 0 ? fromPage : 0;
        const beginPage = () => {
            const r = pages[pageIdx].ldata().bbox();
            provider.beginPage(r.width() / DPI, r.height() / DPI, r, DPI);
        };
        const painter = new Painter(provider, fontProvider(), 'pdfwriter');
        beginPage();
        Paint.paintScore(painter, score, {
            fromPage,
            toPage,
            isPrinting: true,
            printPageBackground: !transparent,
            onNewPage: () => {
                provider.endPage();
                ++pageIdx;
                beginPage();
            },
        });
        provider.endPage();
    }
}
