/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/instrumentsscene/qml/MuseScore/InstrumentsScene/internal/staffsettingsmodel.h/.cpp: the staff settings
 * popup of the Layout panel (staff type, the voices of a staff of a part score, small staff, cutaway, hiding empty
 * staves, creating a linked staff). The model works on the current notation (the master score or a part score) and
 * the master notation, each with its NotationParts and undo stack.
 */
import { Pid } from '../engraving/dom/property.js';
import { StaffType } from '../engraving/dom/stafftype.js';
import { AutoOnOff, StaffGroup } from '../engraving/types/types.js';
import { TranslatableString } from '../framework/global/types/translatablestring.js';
/** StaffTypeId of a staff type (C++ StaffType::type(): by its xml name) */
function staffTypeId(type) {
    const idx = StaffType.presets().findIndex(p => p.xmlName() === type.xmlName());
    return Math.max(0, idx);
}
export class StaffSettingsModel {
    m_notation;
    m_masterNotation;
    m_staffId = '';
    m_config = null;
    m_voicesVisibility = [];
    constructor(m_notation, m_masterNotation) {
        this.m_notation = m_notation;
        this.m_masterNotation = m_masterNotation;
    }
    load(staffId) {
        const staff = this.notationParts().staff(staffId);
        if (!staff) {
            return;
        }
        this.m_staffId = staffId;
        this.m_config = this.notationParts().staffConfig(staff);
        this.m_voicesVisibility = [...staff.visibilityVoices()];
    }
    /** title (the voice number) and visibility of the voices */
    voices() {
        return this.m_voicesVisibility.map((visible, i) => ({ title: i + 1, isVoiceVisible: visible }));
    }
    /** the staff types the staff can have: text (the preset's name) and value (StaffTypeId) */
    allStaffTypes() {
        const result = [];
        const staff = this.notationParts().staff(this.m_staffId);
        if (!staff) {
            return result;
        }
        const part = staff.part();
        if (!part) {
            return result;
        }
        let maxLines = 0;
        let isPercussion = false;
        const instrument = part.instrument();
        if (instrument) {
            maxLines = instrument.stringData().frettedStrings();
            isPercussion = instrument.useDrumset();
        }
        const isTypeAllowed = (type) => {
            switch (type.group()) {
                case StaffGroup.PERCUSSION: return isPercussion;
                case StaffGroup.TAB: return type.lines() <= maxLines;
                case StaffGroup.STANDARD: return true;
            }
            return false;
        };
        for (const type of StaffType.presets()) {
            if (isTypeAllowed(type)) {
                result.push({ text: type.name(), value: staffTypeId(type) });
            }
        }
        return result;
    }
    isMainScore() {
        return this.m_notation.score === this.m_masterNotation.score;
    }
    staffType() {
        return this.m_config ? staffTypeId(this.m_config.staffType) : 0;
    }
    setStaffType(type) {
        if (!this.m_config || this.staffType() === type) {
            return;
        }
        this.notationParts().setStaffType(this.m_staffId, type);
        this.reloadConfig();
    }
    setVoiceVisible(voiceIndex, visible) {
        if (this.m_voicesVisibility[voiceIndex] === visible) {
            return;
        }
        const ok = this.notationParts().setVoiceVisible(this.m_staffId, voiceIndex, visible);
        if (ok) {
            this.m_voicesVisibility[voiceIndex] = visible;
        }
    }
    isSmallStaff() {
        return !!this.m_config?.staffType.isSmall();
    }
    setIsSmallStaff(value) {
        if (!this.m_config || this.m_config.staffType.isSmall() === value) {
            return;
        }
        this.m_config.staffType = this.m_config.staffType.clone();
        this.m_config.staffType.setSmall(value);
        this.notationParts().setStaffConfig(this.m_staffId, this.m_config);
        this.reloadConfig();
    }
    cutawayEnabled() {
        return !!this.m_config?.cutaway;
    }
    setCutawayEnabled(value) {
        if (!this.m_config || this.m_config.cutaway === value) {
            return;
        }
        this.m_config.cutaway = value;
        this.notationParts().setStaffConfig(this.m_staffId, this.m_config);
        this.reloadConfig();
    }
    /** AutoOnOff: "Follow instrument" (AUTO), "Always hide" (ON), "Never hide" (OFF) */
    hideWhenEmpty() {
        return this.staff()?.hideWhenEmpty() ?? AutoOnOff.AUTO;
    }
    setHideWhenEmpty(value) {
        const staff = this.staff();
        if (!staff || staff.hideWhenEmpty() === value) {
            return;
        }
        this.m_notation.undoStack.prepareChanges(new TranslatableString('undoableAction', 'Change staff settings'));
        staff.undoChangeProperty(Pid.HIDE_WHEN_EMPTY, value);
        this.m_notation.undoStack.commitChanges();
    }
    showIfEntireSystemEmpty() {
        return this.staff()?.showIfEntireSystemEmpty() ?? false;
    }
    setShowIfEntireSystemEmpty(value) {
        const staff = this.staff();
        if (!staff || staff.showIfEntireSystemEmpty() === value) {
            return;
        }
        this.m_notation.undoStack.prepareChanges(new TranslatableString('undoableAction', 'Change staff settings'));
        staff.undoChangeProperty(Pid.SHOW_IF_ENTIRE_SYSTEM_EMPTY, value);
        this.m_notation.undoStack.commitChanges();
    }
    /** "Create a linked staff": a linked copy of the staff appended to its part (in the master score and its parts) */
    createLinkedStaff() {
        const masterParts = this.m_masterNotation.parts;
        const sourceStaff = masterParts.staff(this.m_staffId);
        if (!sourceStaff) {
            return;
        }
        const linkedStaff = sourceStaff.clone();
        if (!masterParts.appendLinkedStaff(linkedStaff, sourceStaff.id(), sourceStaff.part().id())) {
            linkedStaff.setLinks(null);
        }
    }
    staff() {
        return this.notationParts().staff(this.m_staffId);
    }
    reloadConfig() {
        const staff = this.staff();
        if (staff) {
            this.m_config = this.notationParts().staffConfig(staff);
        }
    }
    notationParts() {
        return this.m_notation.parts;
    }
}
