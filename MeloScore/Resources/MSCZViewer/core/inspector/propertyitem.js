/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/inspector/qml/MuseScore/Inspector/propertyitem.h/.cpp (and pointfpropertyitem: a point is a value
 * {x, y} here). The value is the one shown in the UI (QVariant in C++: spatium values as numbers, colors as
 * strings, points in sp or mm); undefined means "not defined" (different values in the selection).
 */
import { Sid } from '../engraving/style/styledef.js';
export function inspectorValueEquals(a, b) {
    if (a === b) {
        return true;
    }
    if (typeof a !== 'object' || typeof b !== 'object') {
        return false;
    }
    if (Array.isArray(a) || Array.isArray(b)) {
        return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);
    }
    return a.x === b.x && a.y === b.y;
}
export class PropertyItem {
    m_propertyId;
    m_currentValue = undefined;
    m_styleId = Sid.NOSTYLE;
    m_isEnabled = false;
    m_isVisible = true;
    m_isModified = false;
    /** the changes for a new value (C++ signal propertyModified with the model's callback) */
    onModified = () => [];
    /** the changes for "reset" (C++ signal resetToDefaultRequested with the model's callback) */
    onReset = () => [];
    constructor(m_propertyId) {
        this.m_propertyId = m_propertyId;
    }
    updateCurrentValue(currentValue) {
        this.m_currentValue = currentValue;
    }
    propertyId() { return this.m_propertyId; }
    value() { return this.m_currentValue; }
    isUndefined() { return this.m_currentValue === undefined; }
    isEnabled() { return this.m_isEnabled; }
    isVisible() { return this.m_isVisible; }
    isStyled() { return this.m_styleId !== Sid.NOSTYLE; }
    isModified() { return this.m_isModified; }
    styleId() { return this.m_styleId; }
    setStyleId(styleId) { this.m_styleId = styleId; }
    setIsEnabled(isEnabled) { this.m_isEnabled = isEnabled; }
    setIsVisible(isVisible) { this.m_isVisible = isVisible; }
    setIsModified(isModified) { this.m_isModified = isModified; }
    /** PropertyItem::setValue: the changes to apply to the score (empty if the value is the same) */
    setValue(value) {
        if (inspectorValueEquals(this.m_currentValue, value)) {
            return [];
        }
        return this.onModified(value);
    }
    /** PropertyItem::resetToDefault */
    resetToDefault() {
        return this.onReset();
    }
}
