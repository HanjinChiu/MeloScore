/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/expression.h/.cpp
 */
import { ElementType, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { TextBase } from './textbase.js';
const expressionStyle = [
    { sid: Sid.expressionPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.expressionMinDistance, pid: Pid.MIN_DISTANCE },
    { sid: Sid.snapToDynamics, pid: Pid.SNAP_TO_DYNAMICS },
];
export class Expression extends TextBase {
    m_snapToDynamics = true;
    constructor(parent) {
        super(ElementType.EXPRESSION, parent, TextStyleType.EXPRESSION, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
        this.initElementStyle(expressionStyle);
    }
    segment() { return this.explicitParent(); }
    snapToDynamics() { return this.m_snapToDynamics; }
    setSnapToDynamics(v) { this.m_snapToDynamics = v; }
    positionRelativeToNoteheadRest() { return true; }
    propertyDefault(id) {
        switch (id) {
            case Pid.TEXT_STYLE:
                return TextStyleType.EXPRESSION;
            default:
                return super.propertyDefault(id);
        }
    }
    computeDynamicExpressionDistance(snappedDyn) {
        // We are essentially faking the kerning behaviour of dynamic VS expression text
        // There's no other way to do this because the dynamic is a different font.
        const dynamicTextString = snappedDyn.xmlText();
        const f = '<sym>dynamicForte</sym>';
        let distance = (dynamicTextString.endsWith(f) ? 0.2 : 0.5) * this.spatium();
        distance *= 0.5 * (snappedDyn.symbolScale() + (this.size() / 10));
        return distance;
    }
    hasVoiceAssignmentProperties() { return true; }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.SNAP_TO_DYNAMICS:
                return this.m_snapToDynamics;
            default:
                return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.SNAP_TO_DYNAMICS:
                if (this.m_snapToDynamics === false && v === true) {
                    this.resetProperty(Pid.OFFSET);
                }
                this.setSnapToDynamics(v);
                break;
            default:
                if (!super.setProperty(propertyId, v)) {
                    return false;
                }
                break;
        }
        return true;
    }
    snappedDynamic() {
        const item = this.ldata().itemSnappedBefore();
        return item && item.isDynamic() ? item : null;
    }
}
