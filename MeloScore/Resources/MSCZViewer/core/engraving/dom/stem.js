/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/stem.h/.cpp
 */
import { LineF, PointF } from '../../framework/draw/types/geometry.js';
import { Spatium } from '../types/dimension.js';
import { DirectionV, ElementType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { EngravingItem, LayoutData } from './engravingitem.js';
import { Pid } from './property.js';
import { chordFactories } from './chord.js';
const stemStyle = [
    { sid: Sid.stemWidth, pid: Pid.LINE_WIDTH },
];
export class StemLayoutData extends LayoutData {
    line = new LineF();
    beamCorrection = 0.0;
}
export class Stem extends EngravingItem {
    m_baseLength = new Spatium(0);
    m_userLength = new Spatium(0);
    m_lineWidth = new Spatium(0);
    constructor(parent) {
        super(ElementType.STEM, parent);
        this.initElementStyle(stemStyle);
        this.resetProperty(Pid.USER_LEN);
    }
    createLayoutData() { return new StemLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    elementBase() { return this.parentItem(); }
    vStaffIdx() { return this.staffIdx() + this.chord().staffMove(); }
    chord() { return this.explicitParent(); }
    up() { return this.explicitParent() ? this.chord().up() : true; }
    baseLength() { return this.m_baseLength; }
    setBaseLength(baseLength) { this.m_baseLength = new Spatium(Math.abs(baseLength.val())); }
    userLength() { return this.m_userLength; }
    setUserLength(userLength) { this.m_userLength = userLength; }
    lineWidth() { return this.m_lineWidth; }
    lineWidthMag() { return this.absoluteFromSpatium(this.m_lineWidth) * this.chord().intrinsicMag(); }
    setLineWidth(lineWidth) { this.m_lineWidth = lineWidth; }
    flagPosition() {
        return this.pos().plus(new PointF(this.ldata().bbox().left(), this.up() ? -this.length() : this.length()));
    }
    length() { return this.absoluteFromSpatium(this.m_baseLength.plus(this.m_userLength)); }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.LINE_WIDTH: return this.lineWidth();
            case Pid.USER_LEN: return this.userLength();
            case Pid.STEM_DIRECTION: return this.chord().stemDirection();
            default:
                return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.LINE_WIDTH:
                this.setLineWidth(v);
                break;
            case Pid.USER_LEN:
                this.setUserLength(v);
                break;
            case Pid.STEM_DIRECTION:
                this.chord().setStemDirection(v);
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.USER_LEN: return new Spatium(0);
            case Pid.STEM_DIRECTION: return DirectionV.AUTO;
            default:
                return super.propertyDefault(id);
        }
    }
}
chordFactories.createStem = (chord) => new Stem(chord);
