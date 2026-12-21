/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/sticking.h/.cpp
 */
import { ElementType, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { TextBase, isTextNavigationKey } from './textbase.js';
import { KeyboardKey } from '../editing/editdata.js';
const stickingStyle = [
    { sid: Sid.stickingPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.stickingMinDistance, pid: Pid.MIN_DISTANCE },
];
export class Sticking extends TextBase {
    constructor(parent) {
        super(ElementType.STICKING, parent, TextStyleType.STICKING, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
        this.initElementStyle(stickingStyle);
    }
    segment() {
        const p = this.explicitParent();
        return p && p.isSegment() ? p : null;
    }
    isEditAllowed(ed) {
        if (isTextNavigationKey(ed.key, ed.modifiers)) {
            return false;
        }
        if (ed.key === KeyboardKey.Key_Left) {
            return this.cursor().column() !== 0 || this.cursor().hasSelection();
        }
        if (ed.key === KeyboardKey.Key_Right) {
            const cursorInLastColumn = this.cursor().column() === this.cursor().curLine().columns();
            return !cursorInLastColumn || this.cursor().hasSelection();
        }
        return super.isEditAllowed(ed);
    }
    positionRelativeToNoteheadRest() { return true; }
    propertyDefault(id) {
        switch (id) {
            case Pid.TEXT_STYLE:
                return TextStyleType.STICKING;
            default:
                return super.propertyDefault(id);
        }
    }
}
