/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/text.h/.cpp
 */
import { ElementType, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { TextBase } from './textbase.js';
const defaultStyle = [
    { sid: Sid.defaultSystemFlag, pid: Pid.SYSTEM_FLAG },
];
function styleIsSelectable(style) {
    switch (style) {
        case TextStyleType.HEADER:
        case TextStyleType.FOOTER:
        case TextStyleType.COPYRIGHT:
        case TextStyleType.PAGE_NUMBER:
            return false;
        default:
            return true;
    }
}
export class Text extends TextBase {
    constructor(parent, tid = TextStyleType.DEFAULT) {
        super(ElementType.TEXT, parent, tid, styleIsSelectable(tid) ? ElementFlag.NOTHING : ElementFlag.NOT_SELECTABLE);
        this.initElementStyle(defaultStyle);
    }
    hasVoiceAssignmentProperties() {
        const parent = this.parentItem();
        if (parent && parent.isTextLineBaseSegment()) {
            return parent.hasVoiceAssignmentProperties();
        }
        return false;
    }
    propertyDelegate(id) {
        const p = this.parent();
        if (id === Pid.TEXT_STYLE && p && p.isTextLineBaseSegment()) {
            return p;
        }
        return null;
    }
    propertyDefault(id) {
        const item = this.propertyDelegate(id);
        if (item) {
            return item.propertyDefault(id);
        }
        if (id === Pid.TEXT_STYLE) {
            return TextStyleType.DEFAULT;
        }
        return super.propertyDefault(id);
    }
    setLayoutToParentWidth(v) { this.m_layoutToParentWidth = v; }
    collectForDrawing() {
        return !(this.parent() && this.parent().isTuplet());
    }
    positionRelativeToNoteheadRest() {
        const p = this.parent();
        if (p.isBox() || p.isTuplet() || p.isSpannerSegment()) {
            return false;
        }
        return true;
    }
}
