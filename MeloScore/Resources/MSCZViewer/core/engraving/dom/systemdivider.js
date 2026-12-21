/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/systemdivider.h/.cpp
 * TODO(port): reset() (EngravingItem::reset is not ported)
 */
import { LineF, PointF } from '../../framework/draw/types/geometry.js';
import { SymId } from '../types/symid.js';
import { SymNames } from '../types/symnames.js';
import { ElementType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { Symbol } from './symbol.js';
export var SystemDividerType;
(function (SystemDividerType) {
    SystemDividerType[SystemDividerType["LEFT"] = 0] = "LEFT";
    SystemDividerType[SystemDividerType["RIGHT"] = 1] = "RIGHT";
})(SystemDividerType || (SystemDividerType = {}));
const dividerStyle = [
    { sid: Sid.dividerLeftSize, pid: Pid.SYMBOLS_SIZE }, // left or right is decided later
    { sid: Sid.musicalSymbolFont, pid: Pid.SCORE_FONT },
];
export class SystemDivider extends Symbol {
    m_dividerType = SystemDividerType.LEFT;
    constructor(parent) {
        super(parent, ElementFlag.SYSTEM | ElementFlag.MOVABLE, ElementType.SYSTEM_DIVIDER);
        // default value, but not valid until setDividerType()
        this.m_dividerType = SystemDividerType.LEFT;
        this.m_sym = SymId.systemDivider;
    }
    dividerType() { return this.m_dividerType; }
    setDividerType(v) {
        this.m_dividerType = v;
        if (v === SystemDividerType.LEFT) {
            this.setSym(SymNames.symIdByName(this.style().styleSt(Sid.dividerLeftSym)));
        }
        else {
            this.setSym(SymNames.symIdByName(this.style().styleSt(Sid.dividerRightSym)));
        }
        this.initElementStyle(dividerStyle);
    }
    segment() { return null; }
    system() { return this.explicitParent(); }
    styleChanged() {
        if (this.m_dividerType === SystemDividerType.LEFT) {
            this.setSym(SymNames.symIdByName(this.style().styleSt(Sid.dividerLeftSym)));
        }
        else {
            this.setSym(SymNames.symIdByName(this.style().styleSt(Sid.dividerRightSym)));
        }
        if (this.isStyled(Pid.SYMBOLS_SIZE)) {
            this.m_symbolsSize = this.style().styleD(this.getPropertyStyle(Pid.SYMBOLS_SIZE));
        }
        super.styleChanged();
    }
    getPropertyStyle(id) {
        if (id === Pid.SYMBOLS_SIZE) {
            return this.m_dividerType === SystemDividerType.LEFT ? Sid.dividerLeftSize : Sid.dividerRightSize;
        }
        return super.getPropertyStyle(id);
    }
    dragAnchorLines() {
        const result = [];
        const p = this.parentItem();
        if (!p || !p.isSystem()) {
            return result; // C++ IF_ASSERT_FAILED
        }
        const system = p;
        const systemBBox = system.canvasBoundingRect();
        const p1 = new PointF(this.m_dividerType === SystemDividerType.LEFT
            ? systemBBox.left() + system.leftMargin() : systemBBox.right(), systemBBox.bottom());
        const thisBBox = this.canvasBoundingRect();
        const p2 = thisBBox.topLeft().plus(thisBBox.bottomRight()).times(0.5);
        result.push(new LineF(p1, p2));
        return result;
    }
    drag(ed) {
        this.setGenerated(false);
        return super.drag(ed);
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.SYMBOLS_SIZE:
                return this.style().styleD(this.m_dividerType === SystemDividerType.LEFT ? Sid.dividerLeftSize : Sid.dividerRightSize);
            default:
                return super.propertyDefault(id);
        }
    }
}
