/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/bracketItem.h/.cpp
 */
import { BracketType, ElementType } from '../types/types.js';
import { EngravingItem } from './engravingitem.js';
import { Pid } from './property.js';
import { setCreateBracketItemHook } from './staff.js';
export class BracketItem extends EngravingItem {
    m_bracketType = BracketType.NO_BRACKET;
    m_column = 0;
    m_bracketSpan = 0;
    m_staff = null;
    constructor(parent, a = BracketType.NO_BRACKET, b = 0) {
        super(ElementType.BRACKET_ITEM, parent);
        this.m_bracketType = a;
        this.m_bracketSpan = b;
    }
    bracketSpan() { return this.m_bracketSpan; }
    bracketType() { return this.m_bracketType; }
    setBracketSpan(v) { this.m_bracketSpan = v; }
    setBracketType(v) { this.m_bracketType = v; }
    staff() { return this.m_staff; }
    setStaff(s) { this.m_staff = s; }
    column() { return this.m_column; }
    setColumn(v) { this.m_column = v; }
    getProperty(id) {
        switch (id) {
            case Pid.SYSTEM_BRACKET: return this.m_bracketType;
            case Pid.BRACKET_COLUMN: return this.m_column;
            case Pid.BRACKET_SPAN: return this.m_bracketSpan;
            default: return super.getProperty(id);
        }
    }
    setProperty(id, v) {
        switch (id) {
            case Pid.SYSTEM_BRACKET:
                this.staff().setBracketType(this.column(), v); // change bracket type global
                break;
            case Pid.BRACKET_COLUMN:
                if (this.staff()) {
                    this.staff().changeBracketColumn(this.column(), v);
                }
                else {
                    this.m_column = v;
                }
                break;
            case Pid.BRACKET_SPAN:
                this.m_bracketSpan = v;
                break;
            case Pid.VISIBLE:
                this.setVisible(!!v);
                break;
            default:
                return super.setProperty(id, v);
        }
        return true;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.SYSTEM_BRACKET: return BracketType.NORMAL;
            case Pid.BRACKET_COLUMN: return 0;
            default: return super.propertyDefault(id);
        }
    }
}
setCreateBracketItemHook((staff) => {
    const bi = new BracketItem(staff.score());
    bi.setStaff(staff);
    return bi;
});
