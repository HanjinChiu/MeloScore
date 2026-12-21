/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/laissezvib.h/.cpp
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { Spatium } from '../types/dimension.js';
import { SymId } from '../types/symid.js';
import { ElementType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { Pid } from './property.js';
import { Tie, TieSegment, TieSegmentLayoutData } from './tie.js';
const laissezVibStyle = [
    { sid: Sid.minLaissezVibLength, pid: Pid.MIN_LENGTH },
];
export class LaissezVibSegmentLayoutData extends TieSegmentLayoutData {
    symbol = SymId.noSym;
    posRelativeToNote = new PointF();
}
export class LaissezVibSegment extends TieSegment {
    constructor(parent) {
        super(parent, ElementType.LAISSEZ_VIB_SEGMENT);
    }
    createLayoutData() { return new LaissezVibSegmentLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    laissezVib() { return this.spanner(); }
}
export class LaissezVib extends Tie {
    m_minLength = new Spatium(2.0);
    constructor(parent) {
        super(parent, ElementType.LAISSEZ_VIB);
        this.initElementStyle(laissezVibStyle);
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.MIN_LENGTH: return this.minLength();
            default: return super.getProperty(propertyId);
        }
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.MIN_LENGTH: return new Spatium(2.0);
            default: return super.propertyDefault(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.MIN_LENGTH:
                this.setMinLength(v);
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    minLength() { return this.m_minLength; }
    setMinLength(val) { this.m_minLength = val; }
    symId() {
        return this.up() ? SymId.articLaissezVibrerAbove : SymId.articLaissezVibrerBelow;
    }
    newSlurTieSegment(parent) {
        const seg = new LaissezVibSegment(parent);
        seg.setTrack(this.track());
        return seg;
    }
    /** Laissez vibrer ties do not have an end note */
    setEndNote(_note) { }
    setEndElement(_e) { }
    frontLaissezVibSegment() { return this.frontSegment(); }
}
