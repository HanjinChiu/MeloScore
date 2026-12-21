/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/inspector/qml/MuseScore/Inspector/general/generalsettingsmodel.h/.cpp
 * TODO(port): PlaybackProxyModel (the "Playback" popup)
 */
import { Pid } from '../../engraving/dom/property.js';
import { ElementType } from '../../engraving/types/types.js';
import { AbstractInspectorModel, InspectorSectionType, } from '../abstractinspectormodel.js';
import { AppearanceSettingsModel } from './appearance/appearancesettingsmodel.js';
export class GeneralSettingsModel extends AbstractInspectorModel {
    m_isVisible;
    m_isSmall;
    m_isAutoPlaceAllowed;
    m_isPlayable;
    m_elementsForIsSmallProperty = [];
    m_elementsForIsVisibleProperty = [];
    m_elementsForIsAutoPlaceProperty = [];
    m_elementsForIsPlayableProperty = [];
    m_areGeneralPropertiesAvailable = true;
    m_appearanceSettingsModel;
    constructor(repository) {
        super(repository);
        this.createProperties();
        this.setTitle(AbstractInspectorModel.tr('General'));
        this.setSectionType(InspectorSectionType.SECTION_GENERAL);
        this.m_appearanceSettingsModel = new AppearanceSettingsModel(repository);
    }
    createProperties() {
        this.m_isVisible = this.buildPropertyItem(Pid.VISIBLE, (_pid, v) => this.onVisibleChanged(!!v));
        this.m_isSmall = this.buildPropertyItem(Pid.SMALL, (pid, v) => this.setPropertyValue(this.m_elementsForIsSmallProperty, pid, v));
        this.m_isAutoPlaceAllowed = this.buildPropertyItem(Pid.AUTOPLACE);
        this.m_isPlayable = this.buildPropertyItem(Pid.PLAY);
    }
    properties() {
        return {
            isVisible: this.m_isVisible, isSmall: this.m_isSmall, isAutoPlaceAllowed: this.m_isAutoPlaceAllowed,
            isPlayable: this.m_isPlayable,
        };
    }
    flags() {
        return { areGeneralPropertiesAvailable: this.m_areGeneralPropertiesAvailable };
    }
    appearanceSettingsModel() {
        return this.m_appearanceSettingsModel;
    }
    requestElements() {
        this.m_elementList = this.m_repository.takeAllElements();
        const small = new Set();
        const visible = new Set();
        for (const element of this.m_elementList) {
            if (element.isHarmony() && element.isInFretBox()) {
                continue;
            }
            if (element.isFretDiagram() && element.isInFretBox()) {
                continue;
            }
            // Trill cue note is small by definition, so isSmall property does not apply
            if (element.isNote() && element.isTrillCueNote()) {
                continue;
            }
            small.add(element.findAncestor(ElementType.CHORD) ?? element);
            visible.add(element);
        }
        this.m_elementsForIsSmallProperty = [...small];
        this.m_elementsForIsVisibleProperty = [...visible];
        this.m_elementsForIsAutoPlaceProperty = [...visible];
        this.m_elementsForIsPlayableProperty = [...visible];
    }
    updateProperties() {
        super.updateProperties();
        this.m_appearanceSettingsModel.updateProperties();
    }
    loadProperties() {
        this.loadPropertyItem(this.m_isVisible, this.m_elementsForIsVisibleProperty);
        this.loadPropertyItem(this.m_isAutoPlaceAllowed, this.m_elementsForIsAutoPlaceProperty);
        const isMaster = this.isMasterNotation();
        this.m_isPlayable.setIsVisible(isMaster);
        if (isMaster) {
            this.loadPropertyItem(this.m_isPlayable, this.m_elementsForIsPlayableProperty);
        }
        this.loadPropertyItem(this.m_isSmall, this.m_elementsForIsSmallProperty);
        this.updateAreGeneralPropertiesAvailable();
    }
    /** GeneralSettingsModel::onVisibleChanged: Score::undoChangeVisible for each element */
    onVisibleChanged(visible) {
        return this.m_elementList.map(item => ({ item, pid: Pid.VISIBLE, value: visible, command: 'changeVisible' }));
    }
    updateAreGeneralPropertiesAvailable() {
        this.m_areGeneralPropertiesAvailable = !this.m_elementList.some(item => item.type() === ElementType.LAYOUT_BREAK || item.type() === ElementType.SYSTEM_LOCK_INDICATOR);
    }
}
