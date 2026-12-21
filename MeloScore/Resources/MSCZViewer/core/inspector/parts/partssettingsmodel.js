/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/inspector/qml/MuseScore/Inspector/parts/partssettingsmodel.h/.cpp: "Score and part synchronization"
 * (linking the position/appearance/text of an element in a part to the main score, excluding it from other parts).
 */
import { Pid } from '../../engraving/dom/property.js';
import { AbstractInspectorModel, InspectorSectionType, } from '../abstractinspectormodel.js';
export class PartsSettingsModel extends AbstractInspectorModel {
    m_positionLinkedToMaster;
    m_appearanceLinkedToMaster;
    m_textLinkedToMaster;
    m_excludeFromOtherParts;
    m_elementsForPartLinkingOption = [];
    m_elementsForExcludeOption = [];
    m_elementsForTextLinkingOption = [];
    m_showPartLinkingOption = false;
    m_showExcludeOption = false;
    m_showTextLinkingOption = false;
    constructor(repository) {
        super(repository);
        this.setTitle(AbstractInspectorModel.tr('Score and part synchronization'));
        this.setSectionType(InspectorSectionType.SECTION_PARTS);
        // createProperties
        this.m_positionLinkedToMaster = this.buildPropertyItem(Pid.POSITION_LINKED_TO_MASTER, (pid, newValue) => this.setPropertyValue(this.m_elementsForPartLinkingOption, pid, newValue));
        this.m_appearanceLinkedToMaster = this.buildPropertyItem(Pid.APPEARANCE_LINKED_TO_MASTER, (pid, newValue) => this.setPropertyValue(this.m_elementsForPartLinkingOption, pid, newValue));
        this.m_textLinkedToMaster = this.buildPropertyItem(Pid.TEXT_LINKED_TO_MASTER, (pid, newValue) => this.setPropertyValue(this.m_elementsForTextLinkingOption, pid, newValue));
        this.m_excludeFromOtherParts = this.buildPropertyItem(Pid.EXCLUDE_FROM_OTHER_PARTS, (pid, newValue) => this.setPropertyValue(this.m_elementsForExcludeOption, pid, newValue));
        this.updateShowOptions();
    }
    properties() {
        return {
            positionLinkedToMaster: this.m_positionLinkedToMaster,
            appearanceLinkedToMaster: this.m_appearanceLinkedToMaster,
            textLinkedToMaster: this.m_textLinkedToMaster,
            excludeFromOtherParts: this.m_excludeFromOtherParts,
        };
    }
    flags() {
        return {
            showPartLinkingOption: this.m_showPartLinkingOption,
            showExcludeOption: this.m_showExcludeOption,
            showTextLinkingOption: this.m_showTextLinkingOption,
            isMasterScore: this.isMasterScore(),
        };
    }
    requestElements() {
        this.m_elementList = this.m_repository.takeAllElements();
        this.m_elementsForPartLinkingOption = [];
        this.m_elementsForExcludeOption = [];
        this.m_elementsForTextLinkingOption = [];
        for (const item of this.m_elementList) {
            if (!item.score().isMaster() && !item.isLayoutBreak() && !item.isFBox()) {
                this.m_elementsForPartLinkingOption.push(item);
            }
            if (item.canBeExcludedFromOtherParts()) {
                this.m_elementsForExcludeOption.push(item);
            }
            if (item.isTextBase()) {
                this.m_elementsForTextLinkingOption.push(item);
            }
        }
        this.updateShowOptions();
    }
    loadProperties() {
        this.loadPropertyItem(this.m_positionLinkedToMaster, this.m_elementsForPartLinkingOption);
        this.loadPropertyItem(this.m_appearanceLinkedToMaster, this.m_elementsForPartLinkingOption);
        this.loadPropertyItem(this.m_textLinkedToMaster, this.m_elementsForTextLinkingOption);
        this.loadPropertyItem(this.m_excludeFromOtherParts, this.m_elementsForExcludeOption);
    }
    requestResetToDefaults() {
        // resetProperties: the exclude option is not reset
        return [this.m_positionLinkedToMaster, this.m_appearanceLinkedToMaster, this.m_textLinkedToMaster]
            .flatMap(p => p.resetToDefault());
    }
    /** isMasterScore: the current notation is the main score */
    isMasterScore() {
        const score = this.m_repository.score();
        return score ? score.isMaster() : this.isMasterNotation();
    }
    /** updateShowPartLinkingOption, updateShowExcludeOption, updateShowTextLinkingOption */
    updateShowOptions() {
        this.m_showPartLinkingOption = this.m_elementsForPartLinkingOption.length > 0;
        this.m_showExcludeOption = this.m_elementsForExcludeOption.length > 0;
        this.m_showTextLinkingOption = this.m_elementsForTextLinkingOption.length > 0;
    }
}
