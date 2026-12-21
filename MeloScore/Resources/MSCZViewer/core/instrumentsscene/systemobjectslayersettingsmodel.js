/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/instrumentsscene/qml/MuseScore/InstrumentsScene/internal/systemobjectslayersettingsmodel.h/.cpp: the
 * settings popup of a system markings layer of the Layout panel ("Display at this position on the score": the groups
 * of system objects of the staff, shown or hidden).
 */
import { ElementType } from '../engraving/types/types.js';
import { TranslatableString } from '../framework/global/types/translatablestring.js';
import { collectSystemObjectGroupsOfStaff, isSystemObjectsGroupVisible, translatedSystemObjectsGroupCapitalizedName, } from './layoutpanelutils.js';
export class SystemObjectsLayerSettingsModel {
    m_notation;
    m_systemObjectGroups = [];
    constructor(m_notation) {
        this.m_notation = m_notation;
    }
    load(staffId) {
        const staff = this.m_notation.parts.staff(staffId);
        if (!staff) {
            return;
        }
        this.m_systemObjectGroups = collectSystemObjectGroupsOfStaff(staff);
    }
    /** the rows: title (TitleRole) and visibility (VisibilityRole) */
    groups() {
        return this.m_systemObjectGroups.map(group => ({
            title: translatedSystemObjectsGroupCapitalizedName(group),
            isGroupVisible: isSystemObjectsGroupVisible(group),
        }));
    }
    setSystemObjectsGroupVisible(index, visible) {
        const group = this.m_systemObjectGroups[index];
        if (!group) {
            return;
        }
        const actionName = visible
            ? new TranslatableString('undoableAction', 'Make system marking(s) visible')
            : new TranslatableString('undoableAction', 'Make system marking(s) invisible');
        this.m_notation.undoStack.prepareChanges(actionName);
        if (group.type === ElementType.MEASURE_NUMBER) {
            group.staff?.undoSetShowMeasureNumbers(visible);
        }
        else {
            for (const item of group.items) {
                item.undoSetVisible(visible);
            }
        }
        this.m_notation.undoStack.commitChanges();
    }
}
