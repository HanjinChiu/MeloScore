/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/spacer.h/.cpp
 */
import { PainterPath } from '../../framework/draw/types/painterpath.js';
import { Spatium } from '../types/dimension.js';
import { ElementType } from '../types/types.js';
import { EngravingItem, LayoutData } from './engravingitem.js';
import { Pid } from './property.js';
import { SpacerType } from './measure.js';
// SpacerType lives in measure.ts to avoid an import cycle
export { SpacerType } from './measure.js';
export class SpacerLayoutData extends LayoutData {
    path = new PainterPath();
}
export class Spacer extends EngravingItem {
    m_spacerType = SpacerType.UP;
    m_gap = new Spatium(0);
    constructor(parent) {
        super(ElementType.SPACER, parent);
        this.setZ(-10); // Ensure behind notation
    }
    createLayoutData() { return new SpacerLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    measure() { return this.explicitParent(); }
    spacerType() { return this.m_spacerType; }
    setSpacerType(t) { this.m_spacerType = t; }
    subtype() { return this.m_spacerType; }
    setGap(sp) { this.m_gap = sp; }
    gap() { return this.m_gap; }
    absoluteGap() { return this.absoluteFromSpatium(this.m_gap); }
    getProperty(propertyId) {
        if (propertyId === Pid.SPACE) {
            return this.gap();
        }
        return super.getProperty(propertyId);
    }
    setProperty(propertyId, v) {
        if (propertyId === Pid.SPACE) {
            this.setGap(v);
        }
        else if (!super.setProperty(propertyId, v)) {
            return false;
        }
        this.setGenerated(false);
        return true;
    }
    propertyDefault(id) {
        if (id === Pid.SPACE) {
            return new Spatium(0);
        }
        return super.propertyDefault(id);
    }
}
