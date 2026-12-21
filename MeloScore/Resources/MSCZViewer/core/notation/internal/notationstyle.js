/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notation/internal/notationstyle.h/.cpp: the style of the notation for the Style and Page Settings
 * dialogs (style values with undo, load/save of style files). Files are passed as their content: loadStyle takes the
 * text of a .mss file, saveStyle returns it.
 */
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
import { DefaultStyle } from '../../engraving/style/defaultstyle.js';
import { Sid } from '../../engraving/style/styledef.js';
import { ChangeStyle } from '../../engraving/editing/editstyle.js';
import { XmlReader } from '../../engraving/rw/xmlreader.js';
import { XmlWriter } from '../../engraving/rw/xmlwriter.js';
import { propertyValueEquals } from '../../engraving/types/propertyvalue.js';
import { Notification } from './notationundostack.js';
export class NotationStyle {
    m_getScore;
    m_undoStack;
    m_styleChanged = new Notification();
    constructor(m_getScore, m_undoStack) {
        this.m_getScore = m_getScore;
        this.m_undoStack = m_undoStack;
    }
    styleValue(styleId) {
        return this.score().style().styleV(styleId);
    }
    defaultStyleValue(styleId) {
        return DefaultStyle.defaultStyle().value(styleId);
    }
    setStyleValue(styleId, newValue) {
        if (propertyValueEquals(this.styleValue(styleId), newValue)) {
            return;
        }
        if (styleId === Sid.concertPitch) {
            this.score().cmdConcertPitchChanged(newValue);
        }
        else {
            this.score().undoChangeStyleVal(styleId, newValue);
            this.score().update();
        }
        this.m_styleChanged.notify();
    }
    resetStyleValue(styleId) {
        this.score().resetStyleValue(styleId);
        this.score().update();
        this.m_styleChanged.notify();
    }
    resetStyleValues(styleIds) {
        for (const id of styleIds) {
            this.score().resetStyleValue(id);
        }
        this.score().update();
        this.m_styleChanged.notify();
    }
    canApplyToAllParts() {
        return !this.score().isMaster(); // In parts only
    }
    applyToAllParts() {
        if (!this.canApplyToAllParts()) {
            return;
        }
        const style = this.score().style();
        for (const excerpt of this.score().masterScore().excerpts()) {
            const excerptScore = excerpt.excerptScore();
            if (!excerptScore) {
                continue;
            }
            excerptScore.undo(new ChangeStyle(excerptScore, style));
            excerptScore.update();
        }
    }
    resetAllStyleValues(exceptTheseOnes = new Set()) {
        this.score().cmdResetAllStyles(exceptTheseOnes);
        this.score().update();
        this.m_styleChanged.notify();
    }
    styleChanged() { return this.m_styleChanged; }
    /** C++ MStyle::isValid(IODevice*): the data is a style document */
    static isValidStyleFile(data) {
        const e = new XmlReader(data);
        while (!e.isError() && e.readNextStartElement()) {
            if (e.name() === 'museScore') {
                while (e.readNextStartElement()) {
                    if (e.name() === 'Style') {
                        return true;
                    }
                }
            }
        }
        return false;
    }
    /** loads the style file content (as one undoable command) */
    loadStyle(data, allowAnyVersion) {
        this.m_undoStack.prepareChanges(new TranslatableString('undoableAction', 'Load style'));
        const result = this.score().loadStyle(data, allowAnyVersion);
        this.m_undoStack.commitChanges();
        if (result) {
            this.m_styleChanged.notify();
        }
        return result;
    }
    /** C++ saveStyle(path) -> Score::saveStyle -> MStyle::write: the content of the .mss file */
    saveStyle() {
        const xml = new XmlWriter();
        this.score().style().write(xml);
        return xml.text();
    }
    score() {
        return this.m_getScore();
    }
}
