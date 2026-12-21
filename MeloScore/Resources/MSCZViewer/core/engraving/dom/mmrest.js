/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/mmrest.h/.cpp
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { Spatium } from '../types/dimension.js';
import { ElementType, PlacementV, nidx } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { Pid } from './property.js';
import { Rest, RestLayoutData } from './rest.js';
import { timeSigSymIdsFromString } from './utils.js';
export class MMRestLayoutData extends RestLayoutData {
    number = 0; // number of measures represented
    yNumberPos = 0.0;
    numberSym = [];
    restSyms = []; // stores symbols when using old-style rests
    symsWidth = 0.0; // width of symbols with spacing when using old-style
    restWidth = 0.0; // width of multimeasure rest
    setNumberSym(n) { this.numberSym = timeSigSymIdsFromString(String(n)); }
}
export class MMRest extends Rest {
    m_numberOffset = new Spatium(0.0); // vertical position of number relative to staff
    m_numberVisible = true; // show or hide number
    constructor(parent) {
        super(parent, undefined, ElementType.MMREST);
        this.setPlacement(PlacementV.ABOVE);
    }
    createLayoutData() { return new MMRestLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    shouldShowNumberByDefault() {
        const shouldShow = this.isOldStyle() && this.ldata().number === 1 ? this.style().styleB(Sid.singleMeasureMMRestShowNumber) : true;
        const itemPart = this.part();
        const system = this.measure().system();
        const isTopStaffOfPartAndCenteringIsActive = itemPart.nstaves() > 1 && this.staff() === itemPart.staves()[0]
            && (!!system && system.nextVisibleStaff(this.staffIdx()) !== nidx)
            && this.style().styleB(Sid.mmRestBetweenStaves);
        return shouldShow && !isTopStaffOfPartAndCenteringIsActive;
    }
    showNumber() {
        return this.shouldShowNumberByDefault() && this.m_numberVisible;
    }
    isOldStyle() {
        const number = this.ldata().number;
        return (this.style().styleB(Sid.oldStyleMultiMeasureRests) && number <= this.style().styleI(Sid.mmRestOldStyleMaxMeasures))
            || (number === 1 && this.style().styleB(Sid.singleMeasureMMRestUseNormalRest));
    }
    numberRect() {
        return this.symBboxList(this.ldata().numberSym);
    }
    numberPos() {
        const numBBox = this.numberRect();
        const x = 0.5 * (this.ldata().restWidth - numBBox.width());
        const y = -this.pos().y() + this.yNumberPos() - 0.5 * numBBox.height();
        return new PointF(x, y);
    }
    setNumberOffset(y) { this.m_numberOffset = y; }
    numberOffset() { return this.m_numberOffset; }
    yNumberPos() {
        return this.ldata().yNumberPos + this.m_numberOffset.val() * this.spatium();
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.MMREST_NUMBER_OFFSET: return new Spatium(0.0);
            case Pid.MMREST_NUMBER_VISIBLE: return true;
            default: return super.propertyDefault(propertyId);
        }
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.MMREST_NUMBER_OFFSET: return this.m_numberOffset;
            case Pid.MMREST_NUMBER_VISIBLE: return this.m_numberVisible;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.MMREST_NUMBER_OFFSET:
                this.m_numberOffset = v;
                break;
            case Pid.MMREST_NUMBER_VISIBLE:
                this.m_numberVisible = v;
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
}
