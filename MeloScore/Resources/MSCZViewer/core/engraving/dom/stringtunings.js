/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/stringtunings.h/.cpp
 */
import { ElementType, TextStyleType } from '../types/types.js';
import { TConv } from '../types/typesconv.js';
import { Sid } from '../style/styledef.js';
import { arg, mtrc } from '../../framework/global/translation.js';
import { ElementFlag } from './engravingitem.js';
import { Pid, PropertyFlags } from './property.js';
import { StaffTextBase } from './stafftextbase.js';
import { StringData } from './stringdata.js';
import { pitch2string } from './utils.js';
const STRING_TUNINGS_STYLE = [
    { sid: Sid.staffTextPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.staffTextMinDistance, pid: Pid.MIN_DISTANCE },
];
/** C++ undo command ChangeStringData (editing/editpart.h), set by editing/editpart.ts (import cycles) */
export const stringTuningsHooks = { changeStringData: null };
export class StringTunings extends StaffTextBase {
    m_preset = '';
    m_visibleStrings = [];
    m_stringData = new StringData();
    m_noStringVisible = false;
    m_stringsNumber = undefined;
    constructor(parent, textStyleType = TextStyleType.STRING_TUNINGS) {
        super(ElementType.STRING_TUNINGS, parent, textStyleType, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
        this.initElementStyle(STRING_TUNINGS_STYLE);
    }
    onCloned(original) {
        super.onCloned(original);
        this.m_visibleStrings = [...original.m_visibleStrings];
        this.m_stringData = original.m_stringData.clone();
    }
    isEditable() { return false; }
    getProperty(id) {
        if (id === Pid.STRINGTUNINGS_STRINGS_COUNT) {
            const tick = this.tick();
            const staff = this.staff();
            if (staff.isTabStaff(tick)) {
                return staff.lines(tick);
            }
            else {
                for (const _staff of staff.staffList()) {
                    if (_staff === staff) {
                        continue;
                    }
                    if (_staff.score() === staff.score() && _staff.isTabStaff(tick)) {
                        return _staff.lines(tick);
                    }
                }
            }
            if (this.m_stringsNumber !== undefined) {
                return this.m_stringsNumber;
            }
            return this.stringData().strings();
        }
        else if (id === Pid.STRINGTUNINGS_PRESET) {
            return this.m_preset;
        }
        else if (id === Pid.STRINGTUNINGS_VISIBLE_STRINGS) {
            return [...this.m_visibleStrings];
        }
        return super.getProperty(id);
    }
    propertyDefault(id) {
        if (id === Pid.STRINGTUNINGS_STRINGS_COUNT) {
            return this.stringData().strings();
        }
        else if (id === Pid.STRINGTUNINGS_PRESET) {
            return '';
        }
        else if (id === Pid.STRINGTUNINGS_VISIBLE_STRINGS) {
            return [];
        }
        return super.propertyDefault(id);
    }
    setProperty(id, val) {
        if (id === Pid.STRINGTUNINGS_STRINGS_COUNT) {
            const tick = this.tick();
            const staff = this.staff();
            if (staff.isTabStaff(tick)) {
                staff.staffType(tick).setLines(val);
            }
            else {
                for (const _staff of staff.staffList()) {
                    if (_staff === staff) {
                        continue;
                    }
                    if (_staff.score() === staff.score() && _staff.isTabStaff(tick)) {
                        _staff.staffType(tick).setLines(val);
                    }
                }
            }
            this.m_stringsNumber = val;
        }
        else if (id === Pid.STRINGTUNINGS_PRESET) {
            this.m_preset = val;
        }
        else if (id === Pid.STRINGTUNINGS_VISIBLE_STRINGS) {
            this.m_visibleStrings = [...val];
        }
        else {
            return super.setProperty(id, val);
        }
        this.triggerLayout();
        return true;
    }
    accessibleInfo() {
        const stringData = this.stringData();
        if (stringData.isNull()) {
            return '';
        }
        const elementName = this.score() ? this.score().getTextStyleUserName(TextStyleType.STRING_TUNINGS).translated()
            : TConv.userNameTextStyleType(TextStyleType.STRING_TUNINGS).translated();
        let info = '';
        const stringList = stringData.stringList();
        const numOfStrings = stringList.length;
        for (let i = 0; i < numOfStrings; ++i) {
            const index = numOfStrings - i - 1;
            if (this.m_visibleStrings.includes(index)) {
                const str = stringList[index];
                const pitchStr = pitch2string(str.pitch, str.useFlat);
                if (!pitchStr) {
                    continue;
                }
                info += arg(mtrc('engraving', 'String %1'), String(i + 1)) + ', '
                    + arg(mtrc('engraving', 'Value %1'), pitchStr) + '; ';
            }
        }
        return `${elementName}: ${info}`;
    }
    stringData() { return this.m_stringData; }
    setStringData(stringData) {
        this.m_stringData.set(stringData);
        this.triggerLayout();
    }
    undoStringData(stringData) {
        stringTuningsHooks.changeStringData(this, stringData);
        this.triggerLayout();
    }
    preset() { return this.m_preset; }
    setPreset(preset) { this.m_preset = preset; }
    visibleStrings() { return this.m_visibleStrings; }
    setVisibleStrings(visibleStrings) { this.m_visibleStrings = visibleStrings; }
    updateText() {
        const updatedText = this.generateText();
        this.undoChangeProperty(Pid.TEXT, updatedText, PropertyFlags.STYLED);
        this.m_noStringVisible = updatedText.length === 0;
    }
    noStringVisible() { return this.m_noStringVisible; }
    triggerLayout() {
        const part = this.part();
        if (!part) {
            super.triggerLayout();
            return;
        }
        const startTick = this.tick();
        const allStringTuningsOnThisPart = part.stringTunings();
        const iterOfNextStringTuningOnThisPart = allStringTuningsOnThisPart.upperBound(startTick.ticks());
        const nextStringTuning = iterOfNextStringTuningOnThisPart < allStringTuningsOnThisPart.size()
            ? allStringTuningsOnThisPart.valueAt(iterOfNextStringTuningOnThisPart) : null;
        const endTick = nextStringTuning ? nextStringTuning.tick() : this.score().endTick();
        this.score().setLayoutRange(startTick, endTick, this.staffIdx(), this.staffIdx(), this);
    }
    generateText() {
        const stringData = this.stringData();
        if (!stringData || stringData.isNull()) {
            return '';
        }
        const guitarStringSymbol = (i) => `<sym>guitarString${i}</sym>`;
        const stringList = stringData.stringList();
        const visibleStringList = [];
        const numOfStrings = stringList.length;
        for (let i = 0; i < numOfStrings; ++i) {
            const index = numOfStrings - i - 1;
            if (this.m_visibleStrings.includes(index)) {
                const str = stringList[index];
                const pitchStr = pitch2string(str.pitch, str.useFlat);
                if (!pitchStr) {
                    continue;
                }
                let accidental = '';
                if (pitchStr.length > 1) {
                    const sym = pitchStr[1];
                    if (!/\d/.test(sym)) {
                        accidental = sym;
                    }
                }
                visibleStringList.push(guitarStringSymbol(i + 1) + ' – ' + pitchStr[0].toUpperCase() + accidental + '  ');
            }
        }
        if (visibleStringList.length === 0) {
            return '';
        }
        let columnCount = 0;
        let rowCount = 0;
        if (visibleStringList.length < 4) {
            rowCount = visibleStringList.length;
            columnCount = 1;
        }
        else {
            rowCount = Math.ceil(visibleStringList.length / 2);
            columnCount = 2;
        }
        let result = '';
        for (let i = 0; i < rowCount; ++i) {
            for (let j = 0; j < columnCount; ++j) {
                const index = i + j * rowCount;
                if (index < visibleStringList.length) {
                    result += visibleStringList[index];
                }
                result += '\t';
            }
            result += '\n';
        }
        return result;
    }
}
