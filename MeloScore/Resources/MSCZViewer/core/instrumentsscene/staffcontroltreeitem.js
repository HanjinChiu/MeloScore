/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/instrumentsscene/qml/MuseScore/InstrumentsScene/internal/staffcontroltreeitem.h/.cpp
 */
import { qtrc } from '../framework/global/translation.js';
import { AbstractLayoutPanelTreeItem, partById } from './abstractlayoutpaneltreeitem.js';
import { LayoutPanelItemType } from './layoutpanelitemtype.js';
export class StaffControlTreeItem extends AbstractLayoutPanelTreeItem {
    m_partId = '';
    constructor(masterNotation, notation) {
        super(LayoutPanelItemType.CONTROL_ADD_STAFF, masterNotation, notation);
        this.setTitle(qtrc('layoutpanel', 'Add staff'));
    }
    init(partId) {
        this.m_partId = partId;
    }
    partId() { return this.m_partId; }
    appendNewItem() {
        if (!partById(this.masterScore(), this.m_partId)) {
            return;
        }
        // C++ creates the staff (Factory::createStaff with the instrument's clef) and calls INotationParts::appendStaff
        this.masterNotationParts()?.appendStaff(this.m_partId);
    }
}
