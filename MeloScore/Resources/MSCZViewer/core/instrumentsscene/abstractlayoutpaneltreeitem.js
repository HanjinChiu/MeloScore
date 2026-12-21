/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/instrumentsscene/qml/MuseScore/InstrumentsScene/internal/abstractlayoutpaneltreeitem.h/.cpp
 *
 * The items hold the master notation and the current notation (a part score or the master score itself), each a score
 * with its `LayoutPanelNotationParts` (the part of INotationParts the items use), which the app provides; Qt's property change signals are replaced by `onIsVisibleChanged` (the only one with a side effect).
 */
import { LayoutPanelItemType } from './layoutpanelitemtype.js';
/** INotationParts::InsertMode */
export var InsertMode;
(function (InsertMode) {
    InsertMode[InsertMode["Before"] = 0] = "Before";
    InsertMode[InsertMode["After"] = 1] = "After";
})(InsertMode || (InsertMode = {}));
/** INotationParts::part(id) */
export function partById(score, id) {
    return score.parts().find(p => p.id() === id) ?? null;
}
/** INotationParts::staff(id) */
export function staffById(score, id) {
    return score.staves().find(s => s.id() === id) ?? null;
}
export class MoveParams {
    objectIdListToMove = [];
    destinationObjectId = '';
    objectsType = LayoutPanelItemType.UNDEFINED;
    insertMode = InsertMode.Before;
    moveSysObjBelowBottomStaff = false;
    moveSysObjAboveBottomStaff = false;
    isValid() {
        return this.objectIdListToMove.length > 0 && (this.destinationObjectId !== '' || this.moveSysObjBelowBottomStaff)
            && this.objectsType !== LayoutPanelItemType.UNDEFINED;
    }
}
export class AbstractLayoutPanelTreeItem {
    m_children = [];
    m_parent = null;
    m_id = '';
    m_title = '';
    m_type;
    m_isVisible = false;
    m_isExpandable = false;
    m_isRemovable = false;
    m_isSelectable = false;
    m_isSelected = false;
    m_settingsAvailable = false;
    m_settingsEnabled = false;
    m_masterNotation;
    m_notation;
    constructor(type, masterNotation, notation) {
        this.m_type = type;
        this.m_masterNotation = masterNotation;
        this.m_notation = notation;
    }
    id() { return this.m_id; }
    title() { return this.m_title; }
    type() { return this.m_type; }
    isVisible() { return this.m_isVisible; }
    isSelectable() { return this.m_isSelectable; }
    isSelected() { return this.m_isSelected; }
    isExpandable() { return this.m_isExpandable; }
    settingsAvailable() { return this.m_settingsAvailable; }
    settingsEnabled() { return this.m_settingsEnabled; }
    isRemovable() { return this.m_isRemovable; }
    canAcceptDrop(item) {
        return item.m_parent === this.m_parent && item.m_type === this.m_type;
    }
    appendNewItem() {
    }
    buildMoveParams(_sourceRow, _count, _destinationParent, _destinationRow) {
        return new MoveParams();
    }
    moveChildren(sourceRow, count, destinationParent, destinationRow, _updateNotation) {
        const childrenToMove = [];
        for (let i = sourceRow; i < sourceRow + count; ++i) {
            childrenToMove.push(this.childAtRow(i));
        }
        let destinationRow_ = destinationRow;
        for (const child of childrenToMove) {
            destinationParent.insertChild(child, destinationRow_);
            destinationRow_++;
        }
        let childToRemoveIndex = sourceRow;
        if (sourceRow > destinationRow && destinationParent === this) {
            childToRemoveIndex = sourceRow + count;
        }
        AbstractLayoutPanelTreeItem.prototype.removeChildren.call(this, childToRemoveIndex, count);
    }
    moveChildrenOnScore(_params) {
    }
    removeChildren(row, count = 1, _deleteChild = false) {
        this.m_children.splice(row, count);
    }
    /** C++ onScoreChanged(ScoreChanges): the items re-read their state from the score */
    onScoreChanged() {
    }
    parentItem() { return this.m_parent; }
    setParentItem(parent) { this.m_parent = parent; }
    childAtId(id, type) {
        return this.m_children.find(item => item.m_id === id && item.m_type === type) ?? null;
    }
    childAtRow(row) {
        return row >= 0 && row < this.m_children.length ? this.m_children[row] : null;
    }
    childItems() { return this.m_children; }
    childType(row) {
        return this.childAtRow(row)?.type() ?? LayoutPanelItemType.UNDEFINED;
    }
    appendChild(child) {
        if (!child) {
            return;
        }
        child.setParentItem(this);
        this.m_children.push(child);
        if (this.isSelected()) {
            child.setIsSelected(true);
        }
    }
    insertChild(child, beforeRow) {
        if (!child) {
            return;
        }
        child.setParentItem(this);
        this.m_children.splice(beforeRow, 0, child);
        if (this.isSelected()) {
            child.setIsSelected(true);
        }
    }
    isEmpty() { return this.m_children.length === 0; }
    childCount() { return this.m_children.length; }
    row() {
        return this.m_parent ? this.m_parent.m_children.indexOf(this) : 0;
    }
    setTitle(title) { this.m_title = title; }
    setIsVisible(isVisible, setChildren = true) {
        if (this.m_isVisible === isVisible) {
            return;
        }
        this.m_isVisible = isVisible;
        this.onIsVisibleChanged(isVisible);
        if (setChildren) {
            for (const child of this.m_children) {
                child.setIsVisible(isVisible);
            }
        }
    }
    /** C++ isVisibleChanged signal */
    onIsVisibleChanged(_isVisible) {
    }
    setId(id) { this.m_id = id; }
    setIsExpandable(expandable) { this.m_isExpandable = expandable; }
    setSettingsAvailable(available) {
        this.m_settingsAvailable = available;
        if (!available) {
            this.setSettingsEnabled(false);
        }
    }
    setSettingsEnabled(enabled) { this.m_settingsEnabled = enabled; }
    setIsRemovable(removable) { this.m_isRemovable = removable; }
    setIsSelectable(selectable) { this.m_isSelectable = selectable; }
    setIsSelected(selected) {
        if (this.m_isSelected === selected) {
            return;
        }
        for (const child of this.m_children) {
            child.setIsSelected(selected);
        }
        this.m_isSelected = selected;
    }
    masterNotation() { return this.m_masterNotation; }
    notation() { return this.m_notation; }
    /** the score of notation() */
    score() { return this.m_notation.score; }
    /** the score of masterNotation() */
    masterScore() { return this.m_masterNotation.score; }
    /** C++ notation()->parts() for changes; null if the score cannot be changed */
    notationParts() { return this.m_notation.parts; }
    /** C++ masterNotation()->parts() */
    masterNotationParts() { return this.m_masterNotation.parts; }
}
