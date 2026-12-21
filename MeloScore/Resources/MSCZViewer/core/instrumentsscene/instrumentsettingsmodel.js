/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/instrumentsscene/qml/MuseScore/InstrumentsScene/internal/instrumentsettingsmodel.h/.cpp: the instrument
 * settings popup of the Layout panel (the names of the instrument on the score or part score, hiding empty staves).
 * "Replace instrument" and "Reset all formatting" are the PartTreeItem's (the app).
 */
import { Part } from '../engraving/dom/part.js';
import { Pid } from '../engraving/dom/property.js';
import { AutoOnOff } from '../engraving/types/types.js';
import { TranslatableString } from '../framework/global/types/translatablestring.js';
export class InstrumentSettingsModel {
    m_notation;
    m_masterNotation;
    m_instrumentKey = { partId: '', instrumentId: '', tick: Part.MAIN_INSTRUMENT_TICK };
    m_instrumentName = '';
    m_instrumentAbbreviature = '';
    m_hideWhenEmpty = AutoOnOff.AUTO;
    m_hideStavesWhenIndividuallyEmpty = false;
    m_hasMultipleStaves = false;
    constructor(m_notation, m_masterNotation) {
        this.m_notation = m_notation;
        this.m_masterNotation = m_masterNotation;
    }
    load(partId, instrumentId) {
        this.m_instrumentKey = { partId, instrumentId, tick: Part.MAIN_INSTRUMENT_TICK };
        const part = this.m_notation.parts.part(partId);
        if (!part) {
            return;
        }
        this.m_instrumentName = part.instrument().nameAsPlainText();
        this.m_instrumentAbbreviature = part.instrument().abbreviatureAsPlainText();
        this.m_hideWhenEmpty = part.hideWhenEmpty();
        this.m_hideStavesWhenIndividuallyEmpty = part.hideStavesWhenIndividuallyEmpty();
        this.m_hasMultipleStaves = part.nstaves() > 1;
    }
    instrumentName() { return this.m_instrumentName; }
    abbreviature() { return this.m_instrumentAbbreviature; }
    hideWhenEmpty() { return this.m_hideWhenEmpty; }
    hideStavesWhenIndividuallyEmpty() { return this.m_hideStavesWhenIndividuallyEmpty; }
    hasMultipleStaves() { return this.m_hasMultipleStaves; }
    isMainScore() {
        return this.m_notation.score === this.m_masterNotation.score;
    }
    setInstrumentName(name) {
        if (this.m_instrumentName === name) {
            return;
        }
        this.m_instrumentName = name;
        this.m_notation.parts.setInstrumentName(this.m_instrumentKey, name);
    }
    setAbbreviature(abbreviature) {
        if (this.m_instrumentAbbreviature === abbreviature) {
            return;
        }
        this.m_instrumentAbbreviature = abbreviature;
        this.m_notation.parts.setInstrumentAbbreviature(this.m_instrumentKey, abbreviature);
    }
    setHideWhenEmpty(value) {
        if (this.m_hideWhenEmpty === value) {
            return;
        }
        const part = this.m_notation.parts.part(this.m_instrumentKey.partId);
        if (!part) {
            return;
        }
        this.m_notation.undoStack.prepareChanges(new TranslatableString('undoableAction', 'Change instrument settings'));
        part.undoChangeProperty(Pid.HIDE_WHEN_EMPTY, value);
        this.m_notation.undoStack.commitChanges();
        this.m_hideWhenEmpty = value;
    }
    setHideStavesWhenIndividuallyEmpty(value) {
        if (this.m_hideStavesWhenIndividuallyEmpty === value) {
            return;
        }
        const part = this.m_notation.parts.part(this.m_instrumentKey.partId);
        if (!part) {
            return;
        }
        this.m_notation.undoStack.prepareChanges(new TranslatableString('undoableAction', 'Change instrument settings'));
        part.undoChangeProperty(Pid.HIDE_STAVES_WHEN_INDIVIDUALLY_EMPTY, value);
        this.m_notation.undoStack.commitChanges();
        this.m_hideStavesWhenIndividuallyEmpty = value;
    }
}
