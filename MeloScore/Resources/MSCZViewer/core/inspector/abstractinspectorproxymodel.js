/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/inspector/qml/MuseScore/Inspector/abstractinspectorproxymodel.h/.cpp: a model made of sub models
 * (the notation section: one model per element type; the note: head, chord, stem, hook, beam).
 */
import { AbstractInspectorModel, InspectorModelType, } from './abstractinspectormodel.js';
/** InspectorModelCreator::newInspectorModel, set by inspectormodelcreator.ts (avoids an import cycle) */
export const inspectorModelFactory = { create: null };
export class AbstractInspectorProxyModel extends AbstractInspectorModel {
    /** by model type (a QMap in C++: ordered by the type) */
    m_models = new Map();
    m_defaultSubModelType = InspectorModelType.TYPE_UNDEFINED;
    constructor(repository) {
        super(repository);
    }
    properties() {
        return {};
    }
    loadProperties() { }
    modelList() {
        return [...this.m_models.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]);
    }
    modelByType(type) {
        return this.m_models.get(type) ?? null;
    }
    firstModel() {
        return this.modelList()[0] ?? null;
    }
    defaultSubModelType() {
        return this.m_defaultSubModelType;
    }
    setDefaultSubModelType(t) {
        this.m_defaultSubModelType = t;
    }
    isMultiModel() {
        return this.m_models.size > 1;
    }
    requestElements() {
        for (const model of this.modelList()) {
            model.requestElements();
        }
    }
    updateProperties() {
        for (const model of this.modelList()) {
            model.updateProperties();
        }
    }
    requestResetToDefaults() {
        return this.modelList().flatMap(m => m.requestResetToDefaults());
    }
    isEmpty() {
        return this.modelList().every(m => m.isEmpty());
    }
    setModels(models) {
        const keep = new Set(models);
        for (const [type, model] of [...this.m_models]) {
            if (!keep.has(model)) {
                this.m_models.delete(type);
            }
        }
        for (const model of models) {
            if (model && !this.m_models.has(model.modelType())) {
                this.m_models.set(model.modelType(), model);
            }
        }
        this.modelsChanged();
    }
    modelsChanged() { }
    updateModels(newElementKeySet) {
        const models = [];
        for (const key of newElementKeySet) {
            const modelType = AbstractInspectorModel.modelTypeByElementKey(key);
            if (modelType === InspectorModelType.TYPE_UNDEFINED) {
                continue;
            }
            const model = this.modelByType(modelType) ?? inspectorModelFactory.create?.(modelType, this.m_repository) ?? null;
            if (model && !models.includes(model)) {
                models.push(model);
            }
        }
        this.setModels(models);
    }
}
