/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/inspector/qml/MuseScore/Inspector/inspectorlistmodel.h/.cpp: the sections of the Properties panel
 * for the current selection. Without notifications: updateElementList() is called when the panel is shown.
 */
import { SelState } from '../engraving/dom/select.js';
import { AbstractInspectorModel, InspectorModelType, InspectorSectionType, } from './abstractinspectormodel.js';
import { AbstractInspectorProxyModel } from './abstractinspectorproxymodel.js';
import { GeneralSettingsModel } from './general/generalsettingsmodel.js';
import './inspectormodelcreator.js';
import { ElementRepositoryService } from './internal/elementrepositoryservice.js';
import { MeasuresSettingsModel } from './measures/measuressettingsmodel.js';
import { NotationSettingsProxyModel } from './notation/notationsettingsproxymodel.js';
import { PartsSettingsModel } from './parts/partssettingsmodel.js';
import { ScoreAppearanceSettingsModel, ScoreDisplaySettingsModel } from './score/scoredisplaysettingsmodel.js';
import { TextSettingsModel } from './text/textsettingsmodel.js';
const PERSISTENT_SECTIONS = [InspectorSectionType.SECTION_SCORE_DISPLAY, InspectorSectionType.SECTION_SCORE_APPEARANCE];
export class InspectorListModel {
    m_repository = new ElementRepositoryService();
    m_modelList = [];
    m_score = null;
    modelList() {
        return this.m_modelList;
    }
    repository() {
        return this.m_repository;
    }
    /** InspectorListModel::updateElementList: reads the selection of the score (null: no score) */
    updateElementList(score) {
        if (score !== this.m_score) {
            this.m_score = score;
            this.m_repository.setScore(score);
            this.m_modelList = [];
            // the repository's element list belongs to the previous score
            this.m_repository.updateElementList([], SelState.NONE);
        }
        if (!score) {
            this.setElementList([], SelState.NONE);
            return;
        }
        const selection = score.selection();
        this.setElementList(selection.elements(), selection.state());
    }
    setElementList(selectedElementList, selectionState) {
        if (!selectedElementList.length) {
            this.buildModelsForEmptySelection();
        }
        else {
            const keys = [];
            for (const element of selectedElementList) {
                const key = AbstractInspectorModel.makeKey(element);
                if (!keys.some(k => k.type === key.type && k.subtype === key.subtype)) {
                    keys.push(key);
                }
            }
            this.buildModelsForSelectedElements(keys, selectionState === SelState.RANGE, selectedElementList);
        }
        this.m_repository.updateElementList(selectedElementList, selectionState);
        // elementsUpdated: the models reload their elements and properties (always here: the score may have changed)
        for (const model of this.m_modelList) {
            model.updateProperties();
        }
    }
    buildModelsForEmptySelection() {
        if (!this.m_score) {
            this.removeUnusedModels([], false, []);
            return;
        }
        this.removeUnusedModels([], false, [], PERSISTENT_SECTIONS);
        this.createModelsBySectionType(PERSISTENT_SECTIONS, []);
    }
    buildModelsForSelectedElements(keys, isRangeSelection, selectedElementList) {
        this.removeUnusedModels(keys, isRangeSelection, selectedElementList);
        const sectionTypes = AbstractInspectorModel.sectionTypesByElementKeys(keys, isRangeSelection, selectedElementList);
        this.createModelsBySectionType([...sectionTypes], keys);
        this.sortModels();
    }
    createModelsBySectionType(sectionTypes, keys) {
        for (const sectionType of sectionTypes) {
            if (sectionType === InspectorSectionType.SECTION_UNDEFINED) {
                continue;
            }
            const model = this.modelBySectionType(sectionType);
            if (model) {
                if (model instanceof AbstractInspectorProxyModel) {
                    model.updateModels(keys);
                }
                continue;
            }
            let newModel = null;
            switch (sectionType) {
                case InspectorSectionType.SECTION_GENERAL:
                    newModel = new GeneralSettingsModel(this.m_repository);
                    break;
                case InspectorSectionType.SECTION_MEASURES:
                    newModel = new MeasuresSettingsModel(this.m_repository);
                    break;
                case InspectorSectionType.SECTION_NOTATION:
                    newModel = new NotationSettingsProxyModel(this.m_repository, keys);
                    break;
                case InspectorSectionType.SECTION_TEXT:
                    newModel = new TextSettingsModel(this.m_repository);
                    break;
                case InspectorSectionType.SECTION_SCORE_DISPLAY:
                    newModel = new ScoreDisplaySettingsModel(this.m_repository);
                    break;
                case InspectorSectionType.SECTION_SCORE_APPEARANCE:
                    newModel = new ScoreAppearanceSettingsModel(this.m_repository);
                    break;
                case InspectorSectionType.SECTION_PARTS:
                    newModel = new PartsSettingsModel(this.m_repository);
                    break;
                default:
                    // TODO(port): SECTION_EMPTY_STAVES
                    break;
            }
            if (newModel) {
                this.m_modelList.push(newModel);
            }
        }
    }
    removeUnusedModels(keys, isRangeSelection, selectedElementList, exclusions = []) {
        const allowedModelTypes = AbstractInspectorModel.modelTypesByElementKeys(keys);
        const allowedSectionTypes = AbstractInspectorModel.sectionTypesByElementKeys(keys, isRangeSelection, selectedElementList);
        this.m_modelList = this.m_modelList.filter(model => exclusions.includes(model.sectionType())
            || InspectorListModel.isModelAllowed(model, allowedModelTypes, allowedSectionTypes));
    }
    static isModelAllowed(model, allowedModelTypes, allowedSectionTypes) {
        const modelType = model.modelType();
        if (modelType !== InspectorModelType.TYPE_UNDEFINED && allowedModelTypes.has(modelType)) {
            return true;
        }
        if (!(model instanceof AbstractInspectorProxyModel)) {
            return allowedSectionTypes.has(model.sectionType());
        }
        return model.modelList().some(m => InspectorListModel.isModelAllowed(m, allowedModelTypes, allowedSectionTypes));
    }
    sortModels() {
        this.m_modelList.sort((a, b) => a.sectionType() - b.sectionType());
    }
    modelBySectionType(sectionType) {
        return this.m_modelList.find(m => m.sectionType() === sectionType) ?? null;
    }
}
