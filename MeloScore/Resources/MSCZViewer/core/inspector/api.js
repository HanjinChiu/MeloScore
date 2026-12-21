/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Public library API of the properties panel (inspector; re-exported by src/index.ts): the sections of MuseScore's
 * Properties panel for the selection of a score (InspectorListModel) as plain data, and the score changes for a
 * new property value (to be applied by the editor in one undo command).
 */
import { InspectorModelType, InspectorSectionType, MeasurementUnits, } from './abstractinspectormodel.js';
import { AbstractInspectorProxyModel } from './abstractinspectorproxymodel.js';
import { AppearanceSettingsModel } from './general/appearance/appearancesettingsmodel.js';
import { GeneralSettingsModel } from './general/generalsettingsmodel.js';
import { InspectorListModel } from './inspectorlistmodel.js';
export { inspectorSelectionProperties } from './inspectorselectionproperties.js';
const s_listModels = new WeakMap();
function listModel(score) {
    let m = s_listModels.get(score);
    if (!m) {
        m = new InspectorListModel();
        s_listModels.set(score, m);
    }
    return m;
}
function propertyInfo(p) {
    const v = p.value();
    return {
        pid: p.propertyId(), value: v === undefined ? null : v, isUndefined: p.isUndefined(), isEnabled: p.isEnabled(),
        isVisible: p.isVisible(), isStyled: p.isStyled(), isModified: p.isModified(),
    };
}
function units(u) {
    return u === MeasurementUnits.UNITS_SPATIUM ? 'sp' : u === MeasurementUnits.UNITS_MM ? 'mm' : u === MeasurementUnits.UNITS_UNKNOWN ? '' : u;
}
function subModels(model) {
    if (model instanceof AbstractInspectorProxyModel) {
        return model.modelList().map(m => ({ key: InspectorModelType[m.modelType()], model: m }));
    }
    if (model instanceof GeneralSettingsModel) {
        return [{ key: 'appearance', model: model.appearanceSettingsModel() }];
    }
    return [];
}
function modelInfo(key, model, isSection) {
    const properties = {};
    for (const [name, p] of Object.entries(model.properties())) {
        properties[name] = propertyInfo(p);
    }
    const flags = { ...model.flags() };
    if ('measurementUnits' in flags) {
        flags.measurementUnits = units(flags.measurementUnits);
    }
    return {
        key,
        sectionType: isSection ? InspectorSectionType[model.sectionType()] : '',
        modelType: InspectorModelType[model.modelType()],
        title: model.title(),
        icon: model.icon(),
        isEmpty: model.isEmpty(),
        properties,
        flags,
        models: subModels(model).map(s => modelInfo(s.key, s.model, false)),
        defaultSubModelType: model instanceof AbstractInspectorProxyModel ? InspectorModelType[model.defaultSubModelType()] : '',
    };
}
/**
 * The sections of the Properties panel for the score's current selection (without a selection: "Show" and
 * "Score appearance"), with the values of their property items. Call again after selection or score changes.
 */
export function inspectorSections(score) {
    if (!score) {
        return [];
    }
    const lm = listModel(score);
    lm.updateElementList(score);
    return lm.modelList().map(m => modelInfo(InspectorSectionType[m.sectionType()], m, true));
}
function findModel(score, ref) {
    const lm = listModel(score);
    let model = lm.modelList().find(m => InspectorSectionType[m.sectionType()] === ref.section) ?? null;
    for (const key of ref.path) {
        model = model ? subModels(model).find(s => s.key === key)?.model ?? null : null;
    }
    return model;
}
function findItem(score, ref) {
    return findModel(score, ref)?.properties()[ref.property] ?? null;
}
/**
 * The score changes for a new value of a property item (PropertyItem::setValue with the model's callback), e.g.
 * for the Visible checkbox of the General section: { section: "SECTION_GENERAL", path: [], property: "isVisible" }.
 * The values are converted to the elements' units (sp to absolute, % to factors, ...). Apply them with
 * EngravingItem.undoChangeProperty(pid, value, flags) in one undo command (see InspectorChange.command).
 * Uses the models of the last inspectorSections() call.
 */
export function inspectorPropertyChanges(score, ref, value) {
    return findItem(score, ref)?.setValue(value) ?? [];
}
/** the changes of "Reset" of a property item (EngravingItem.undoResetProperty for each change marked `reset`) */
export function inspectorPropertyResets(score, ref) {
    return findItem(score, ref)?.resetToDefault() ?? [];
}
/** the changes of the "Arrange" buttons of the General > Appearance popup (stacking order, Pid.Z) */
export function inspectorArrangeChanges(score, command) {
    const model = findModel(score, { section: 'SECTION_GENERAL', path: ['appearance'] });
    if (!(model instanceof AppearanceSettingsModel)) {
        return [];
    }
    switch (command) {
        case 'backwards': return model.pushBackwardsInOrder();
        case 'forwards': return model.pushForwardsInOrder();
        case 'toBack': return model.pushToBackInOrder();
        case 'toFront': return model.pushToFrontInOrder();
    }
}
