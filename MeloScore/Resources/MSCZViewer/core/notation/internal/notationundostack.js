/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notation/internal/notationundostack.h/.cpp. The notifications (async::Notification) are plain
 * listener sets here.
 */
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
import '../../engraving/editing/cmd.js';
export class Notification {
    m_listeners = new Set();
    notify() {
        for (const l of [...this.m_listeners]) {
            l();
        }
    }
    onNotify(l) {
        this.m_listeners.add(l);
        return () => this.m_listeners.delete(l);
    }
}
export class NotationUndoStack {
    m_getScore;
    m_notationChanged;
    m_stackStateChanged = new Notification();
    m_undoRedoNotification = new Notification();
    constructor(getScore, notationChanged) {
        this.m_getScore = getScore;
        this.m_notationChanged = notationChanged;
    }
    canUndo() {
        return this.undoStack().canUndo();
    }
    undo(editData = null) {
        this.score().undoRedo(true, editData);
        this.notifyAboutNotationChanged();
        this.notifyAboutUndoRedo();
        this.notifyAboutStateChanged();
    }
    canRedo() {
        return this.undoStack().canRedo();
    }
    redo(editData = null) {
        this.score().undoRedo(false, editData);
        this.notifyAboutNotationChanged();
        this.notifyAboutUndoRedo();
        this.notifyAboutStateChanged();
    }
    undoRedoToIndex(idx, editData = null) {
        const stack = this.undoStack();
        if (stack.currentIndex() === idx) {
            return;
        }
        while (stack.currentIndex() > idx && stack.canUndo()) {
            this.score().undoRedo(true, editData);
        }
        while (stack.currentIndex() < idx && stack.canRedo()) {
            this.score().undoRedo(false, editData);
        }
        this.notifyAboutNotationChanged();
        this.notifyAboutUndoRedo();
        this.notifyAboutStateChanged();
    }
    prepareChanges(actionName = new TranslatableString()) {
        if (this.isLocked()) {
            return;
        }
        this.score().startCmd(actionName);
    }
    rollbackChanges() {
        if (this.isLocked()) {
            return;
        }
        this.score().endCmd(true);
    }
    commitChanges() {
        if (this.isLocked()) {
            return;
        }
        this.score().endCmd();
        this.notifyAboutStateChanged();
    }
    isStackClean() {
        return this.undoStack().isClean();
    }
    mergeCommands(startIdx) {
        this.undoStack().mergeCommands(startIdx);
    }
    lock() { this.undoStack().setLocked(true); }
    unlock() { this.undoStack().setLocked(false); }
    isLocked() { return this.undoStack().isLocked(); }
    topMostUndoActionName() {
        return this.undoStack().last()?.actionName() ?? new TranslatableString();
    }
    topMostRedoActionName() {
        return this.undoStack().next()?.actionName() ?? new TranslatableString();
    }
    undoRedoActionCount() { return this.undoStack().size(); }
    currentStateIndex() { return this.undoStack().currentIndex(); }
    lastActionNameAtIdx(idx) {
        return this.undoStack().lastAtIndex(idx)?.actionName() ?? new TranslatableString();
    }
    stackChanged() { return this.m_stackStateChanged; }
    undoRedoNotification() { return this.m_undoRedoNotification; }
    score() { return this.m_getScore(); }
    masterScore() { return this.score().masterScore(); }
    undoStack() { return this.masterScore().undoStack(); }
    notifyAboutNotationChanged() { this.m_notationChanged.notify(); }
    notifyAboutStateChanged() { this.m_stackStateChanged.notify(); }
    notifyAboutUndoRedo() { this.m_undoRedoNotification.notify(); }
}
