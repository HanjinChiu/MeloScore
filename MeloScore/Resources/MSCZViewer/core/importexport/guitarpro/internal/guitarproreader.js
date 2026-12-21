/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/guitarproreader.h/.cpp: the INotationReader of Guitar Pro (.gtp, .gp3,
 * .gp4, .gp5, .gpx, .gp) and Power Tab (.ptb) files.
 */
import { Excerpt } from '../../../engraving/dom/excerpt.js';
import { Err, errText } from '../../../engraving/engravingerrors.js';
import { engravingStyleResource } from '../../../engraving/engravingmodule.js';
import { NotationReadError } from '../../../project/inotationreader.js';
import { guitarProConfiguration } from './guitarproconfiguration.js';
import { importGTP } from './importgtpmain.js';
export class GuitarProReader {
    read(score, data, fileName, _options) {
        const err = importGTP(score, data, guitarProConfiguration().experimental());
        if (guitarProConfiguration().linkedTabStaffCreated()) {
            Excerpt.createLinkedTabs(score);
        }
        // C++ score->loadStyle(":/engraving/styles/gp-style.mss")
        const style = engravingStyleResource('gp-style.mss');
        if (style) {
            score.loadStyle(style);
        }
        else {
            // TODO(port): the engraving resources are loaded by initEngravingFonts
            console.warn('gp-style.mss is not loaded');
        }
        if (err !== Err.NoError) {
            throw new NotationReadError(errText(err, fileName));
        }
    }
}
