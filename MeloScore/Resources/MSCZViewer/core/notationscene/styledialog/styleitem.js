/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/styleitem.h/.cpp: one style value of a page of
 * the Style dialog. The UI value is the PropertyValue (a Spatium as its number). valueChanged() replaces the Qt
 * signal valueChanged (C++ -> UI), the onModified callback the signal valueModified (UI -> C++).
 */
import { propertyValueEquals } from '../../engraving/types/propertyvalue.js';
import { Notification } from '../../notation/internal/notationundostack.js';
export class StyleItem {
    m_value;
    m_defaultValue;
    m_onModified;
    m_valueChanged = new Notification();
    constructor(m_value, m_defaultValue, m_onModified) {
        this.m_value = m_value;
        this.m_defaultValue = m_defaultValue;
        this.m_onModified = m_onModified;
    }
    value() { return this.m_value; }
    /** C++ -> UI */
    setValue(value) {
        if (propertyValueEquals(value, this.m_value)) {
            return false;
        }
        this.m_value = value;
        this.m_valueChanged.notify();
        return true;
    }
    /** UI -> C++ (the QML's `styleItem.value = ...`) */
    modifyValue(value) {
        if (this.setValue(value)) {
            this.m_onModified(value);
        }
    }
    defaultValue() { return this.m_defaultValue; }
    isDefault() {
        return propertyValueEquals(this.m_value, this.m_defaultValue);
    }
    reset() {
        this.modifyValue(this.m_defaultValue);
    }
    valueChanged() { return this.m_valueChanged; }
}
