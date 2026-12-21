/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/guitarbendimport/guitarbendimporter.h/.cpp
 */
import { BendDataCollector } from './benddatacollector.js';
import { BendDataProcessor } from './benddataprocessor.js';
export class GuitarBendImporter {
    m_dataCollector;
    m_dataProcessor;
    constructor(score) {
        this.m_dataCollector = new BendDataCollector(score);
        this.m_dataProcessor = new BendDataProcessor(score);
    }
    collectBend(note, pitchValues) {
        this.m_dataCollector.storeBendData(note, pitchValues);
    }
    applyBendsToChords() {
        this.m_dataProcessor.processBends(this.m_dataCollector.collectBendDataContext());
    }
}
