/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notation/internal/excerptnotation.h/.cpp: the notation of a part (excerpt). The notation itself (its
 * interaction, view, ...) is kept by the library per score (index.ts notationState); here the ExcerptNotation is the
 * excerpt with its score and the notation's open state (Notation::isOpen/setIsOpen, openChanged).
 */
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
import { ChangeExcerptTitle } from '../../engraving/editing/editexcerpt.js';
import { Notification } from './notationundostack.js';
export class ExcerptNotation {
    m_excerpt;
    m_undoStackOf;
    m_inited = false;
    m_score = null;
    m_nameChanged = new Notification();
    m_openChanged = new Notification();
    m_notationChanged = new Notification();
    /** undoStackOf: the undo stack of a notation (C++ Notation::undoStack(); all share the master score's stack) */
    constructor(m_excerpt, m_undoStackOf) {
        this.m_excerpt = m_excerpt;
        this.m_undoStackOf = m_undoStackOf;
    }
    init() {
        if (this.m_inited) {
            return;
        }
        this.m_score = this.m_excerpt.excerptScore();
        this.m_inited = true;
    }
    reinit(newExcerpt) {
        this.m_inited = false;
        this.m_excerpt = newExcerpt;
        this.init();
        this.m_notationChanged.notify();
    }
    isInited() { return this.m_inited; }
    isCustom() { return this.m_excerpt.custom(); }
    isEmpty() { return this.m_excerpt.parts().length === 0; }
    excerpt() { return this.m_excerpt; }
    /** the score of the notation (C++ notation()->elements()->msScore()); null before init() */
    score() { return this.m_score; }
    name() { return this.m_excerpt.name(); }
    setName(name) {
        const changed = name !== this.name();
        this.m_excerpt.setName(name);
        if (changed) {
            this.m_nameChanged.notify();
        }
    }
    undoSetName(name) {
        if (name === this.name()) {
            return;
        }
        const score = this.m_score;
        if (!score) {
            this.setName(name);
            return;
        }
        const undoStack = this.m_undoStackOf(score);
        //: Means: "edit the name of a part score"
        undoStack.prepareChanges(new TranslatableString('undoableAction', 'Rename part'));
        score.undo(new ChangeExcerptTitle(this.m_excerpt, name));
        undoStack.commitChanges();
        this.m_nameChanged.notify();
    }
    /** C++ m_excerpt->nameChanged() */
    nameChanged() { return this.m_nameChanged; }
    hasFileName() { return this.m_excerpt.hasFileName(); }
    fileName() { return this.m_excerpt.fileName(); }
    /** Notation::isOpen: the part is shown in a tab */
    isOpen() { return !!this.m_score && this.m_score.isOpen(); }
    /** Notation::setIsOpen */
    setIsOpen(open) {
        if (!this.m_score || this.m_score.isOpen() === open) {
            return;
        }
        this.m_score.setIsOpen(open);
        this.m_openChanged.notify();
    }
    openChanged() { return this.m_openChanged; }
    notationChanged() { return this.m_notationChanged; }
    clone() {
        const copy = this.m_excerpt.clone();
        copy.markAsCustom();
        return new ExcerptNotation(copy, this.m_undoStackOf);
    }
}
