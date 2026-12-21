/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/instrumentsscene/qml/MuseScore/InstrumentsScene/internal/stafftreeitem.h/.cpp
 */
import { Fraction } from '../engraving/types/fraction.js';
import { TConv } from '../engraving/types/typesconv.js';
import { arg, qtrc } from '../framework/global/translation.js';
import { AbstractLayoutPanelTreeItem, staffById } from './abstractlayoutpaneltreeitem.js';
import { LayoutPanelItemType } from './layoutpanelitemtype.js';
/** C++ Staff::staffName(): the name of the staff's clef */
export function staffName(staff) {
    return TConv.translatedUserNameClefType(staff.clefType(new Fraction(0, 1)).transposingClef);
}
export class StaffTreeItem extends AbstractLayoutPanelTreeItem {
    m_isInited = false;
    constructor(masterNotation, notation) {
        super(LayoutPanelItemType.STAFF, masterNotation, notation);
        this.setSettingsAvailable(true);
        this.setSettingsEnabled(true);
        this.setIsRemovable(true);
        this.setIsSelectable(true);
    }
    init(masterStaff) {
        let staff = staffById(this.score(), masterStaff.id());
        const visible = !!staff && staff.show();
        if (!staff) {
            staff = masterStaff;
        }
        const name = staffName(staff);
        //: Prefix for the display name for a linked staff. Preferably, keep this short.
        const title = masterStaff.isLinked() ? arg(qtrc('layoutpanel', '[LINK] %1'), name) : name;
        this.setId(staff.id());
        this.setTitle(title);
        this.setIsVisible(visible);
        this.m_isInited = true;
    }
    onIsVisibleChanged(isVisible) {
        if (!this.m_isInited) {
            return;
        }
        const parent = this.parentItem();
        if (isVisible && parent && !parent.isVisible()) {
            parent.setIsVisible(true, false);
        }
        this.notationParts()?.setStaffVisible(this.id(), isVisible);
    }
}
