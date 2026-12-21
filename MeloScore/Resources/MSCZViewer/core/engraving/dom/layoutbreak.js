/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/layoutbreak.h/.cpp
 */
import { ElementType, LayoutBreakType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { EngravingItem, ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { TConv } from '../types/typesconv.js';
import { Font, FontType } from '../../framework/draw/types/font.js';
import { EngravingConfiguration } from '../internal/engravingconfiguration.js';
/** C++ mscore.h UI_ICONS_DEFAULT_FONT_SIZE */
const UI_ICONS_DEFAULT_FONT_SIZE = 12.0;
const sectionBreakStyle = [
    { sid: Sid.sectionPause, pid: Pid.PAUSE },
];
export class LayoutBreak extends EngravingItem {
    m_pause = 0.0;
    m_startWithLongNames = false;
    m_startWithMeasureOne = false;
    m_firstSystemIndentation = false;
    m_showCourtesy = false;
    m_layoutBreakType = LayoutBreakType.PAGE;
    constructor(parent) {
        super(ElementType.LAYOUT_BREAK, parent, ElementFlag.SYSTEM);
        this.initElementStyle(sectionBreakStyle);
        this.resetProperty(Pid.PAUSE);
        this.resetProperty(Pid.START_WITH_LONG_NAMES);
        this.resetProperty(Pid.START_WITH_MEASURE_ONE);
        this.resetProperty(Pid.FIRST_SYSTEM_INDENTATION);
        this.resetProperty(Pid.SHOW_COURTESY);
    }
    subtype() { return this.m_layoutBreakType; }
    setLayoutBreakType(val) { this.m_layoutBreakType = val; }
    layoutBreakType() { return this.m_layoutBreakType; }
    measure() { return this.explicitParent(); }
    acceptDrop(data) {
        return data.dropElement.isLayoutBreak()
            && data.dropElement.layoutBreakType() !== this.layoutBreakType();
    }
    drop(data) {
        const e = data.dropElement;
        this.score().undoChangeElement(this, e);
        return e;
    }
    pause() { return this.m_pause; }
    setPause(v) { this.m_pause = v; }
    startWithLongNames() { return this.m_startWithLongNames; }
    setStartWithLongNames(v) { this.m_startWithLongNames = v; }
    startWithMeasureOne() { return this.m_startWithMeasureOne; }
    setStartWithMeasureOne(v) { this.m_startWithMeasureOne = v; }
    firstSystemIndentation() { return this.m_firstSystemIndentation; }
    setFirstSystemIndentation(v) { this.m_firstSystemIndentation = v; }
    showCourtesy() { return this.m_showCourtesy; }
    setShowCourtesy(v) { this.m_showCourtesy = v; }
    isPageBreak() { return this.m_layoutBreakType === LayoutBreakType.PAGE; }
    isLineBreak() { return this.m_layoutBreakType === LayoutBreakType.LINE; }
    isSectionBreak() { return this.m_layoutBreakType === LayoutBreakType.SECTION; }
    isNoBreak() { return this.m_layoutBreakType === LayoutBreakType.NOBREAK; }
    iconCode() {
        switch (this.m_layoutBreakType) {
            case LayoutBreakType.LINE: return 0xF483;
            case LayoutBreakType.PAGE: return 0xF484;
            case LayoutBreakType.SECTION: return 0xF485;
            case LayoutBreakType.NOBREAK: return 0xF486;
            default: return 0x000;
        }
    }
    font() {
        const font = new Font(EngravingConfiguration.iconsFontFamily(), FontType.Icon);
        font.setPointSizeF(UI_ICONS_DEFAULT_FONT_SIZE * this.magS());
        return font;
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.LAYOUT_BREAK: return this.m_layoutBreakType;
            case Pid.PAUSE: return this.m_pause;
            case Pid.START_WITH_LONG_NAMES: return this.m_startWithLongNames;
            case Pid.START_WITH_MEASURE_ONE: return this.m_startWithMeasureOne;
            case Pid.FIRST_SYSTEM_INDENTATION: return this.m_firstSystemIndentation;
            case Pid.SHOW_COURTESY: return this.m_showCourtesy;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.LAYOUT_BREAK:
                this.setLayoutBreakType(v);
                break;
            case Pid.PAUSE:
                this.setPause(v);
                this.score().setUpTempoMapLater();
                break;
            case Pid.START_WITH_LONG_NAMES:
                this.setStartWithLongNames(!!v);
                break;
            case Pid.START_WITH_MEASURE_ONE:
                this.setStartWithMeasureOne(!!v);
                break;
            case Pid.FIRST_SYSTEM_INDENTATION:
                this.setFirstSystemIndentation(!!v);
                break;
            case Pid.SHOW_COURTESY:
                this.setShowCourtesy(!!v);
                break;
            default:
                if (!super.setProperty(propertyId, v)) {
                    return false;
                }
                break;
        }
        this.setGenerated(false);
        return true;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.LAYOUT_BREAK: return undefined; // LAYOUT_BREAK_LINE;
            case Pid.PAUSE: return this.style().styleD(Sid.sectionPause);
            case Pid.START_WITH_LONG_NAMES: return true;
            case Pid.START_WITH_MEASURE_ONE: return true;
            case Pid.FIRST_SYSTEM_INDENTATION: return true;
            case Pid.SHOW_COURTESY: return false;
            default: return super.propertyDefault(id);
        }
    }
    subtypeUserName() {
        return TConv.userNameLayoutBreakType(this.layoutBreakType());
    }
    accessibleInfo() {
        return this.translatedSubtypeUserName();
    }
    added() {
        this.score().setUpTempoMapLater();
    }
    removed() {
        this.score().setUpTempoMapLater();
    }
}
