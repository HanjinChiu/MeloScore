/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/parenthesis.h/.cpp
 */
import { PainterPath } from '../../framework/draw/types/painterpath.js';
import { SymId } from '../types/symid.js';
import { DirectionH, ElementType } from '../types/types.js';
import { ElementFlag, EngravingItem, LayoutData, itemFactories } from './engravingitem.js';
import { Pid } from './property.js';
export class ParenthesisLayoutData extends LayoutData {
    path = new PainterPath();
    startY = 0.0;
    height = 0.0;
    midPointThickness = 0.0;
    endPointThickness = Parenthesis.PARENTHESIS_END_WIDTH;
    shoulderWidth = 0.0;
    intrinsicMag = 1.0; // Mag separate from staff scale
    symId = SymId.noSym;
    symScale = 1.0;
}
export class Parenthesis extends EngravingItem {
    static PARENTHESIS_END_WIDTH = 0.1;
    m_direction = DirectionH.LEFT;
    m_followParentColor = false;
    constructor(parent) {
        super(ElementType.PARENTHESIS, parent, ElementFlag.MOVABLE);
    }
    createLayoutData() { return new ParenthesisLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    direction() { return this.m_direction; }
    setDirection(v) { this.m_direction = v; }
    segment() {
        const p = this.explicitParent();
        return p && p.isSegment() ? p : null;
    }
    getProperty(pid) {
        switch (pid) {
            case Pid.HORIZONTAL_DIRECTION:
                return this.direction();
            default:
                return super.getProperty(pid);
        }
    }
    setProperty(pid, v) {
        switch (pid) {
            case Pid.HORIZONTAL_DIRECTION:
                this.setDirection(v);
                break;
            default:
                return super.setProperty(pid, v);
        }
        return true;
    }
    propertyDefault(pid) {
        switch (pid) {
            case Pid.HORIZONTAL_DIRECTION:
                return DirectionH.LEFT;
            default:
                return super.propertyDefault(pid);
        }
    }
    followParentCurColor() { return this.m_followParentColor; }
    setFollowParentColor(val) { this.m_followParentColor = val; }
    curColor(opt = {}) {
        if (this.m_followParentColor) {
            return this.parentItem().curColor(opt);
        }
        return this.curColorWith(this.getProperty(Pid.VISIBLE), this.getProperty(Pid.COLOR), opt);
    }
}
itemFactories.createParenthesis = (parent) => new Parenthesis(parent);
