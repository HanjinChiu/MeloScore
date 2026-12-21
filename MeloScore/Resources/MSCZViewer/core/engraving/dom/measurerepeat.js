/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/measurerepeat.h/.cpp
 */
import { LineF, PointF } from '../../framework/draw/types/geometry.js';
import { Fraction } from '../types/fraction.js';
import { Spatium } from '../types/dimension.js';
import { SymId } from '../types/symid.js';
import { DurationType, ElementType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { Pid } from './property.js';
import { Rest, RestLayoutData } from './rest.js';
import { timeSigSymIdsFromString } from './utils.js';
import { arg, mtrc } from '../../framework/global/translation.js';
const measureRepeatStyle = [
    { sid: Sid.measureRepeatNumberPos, pid: Pid.MEASURE_REPEAT_NUMBER_POS },
];
export class MeasureRepeatLayoutData extends RestLayoutData {
    symId = SymId.noSym;
    numberSym = [];
    extenderLineLeft = new LineF();
    extenderLineRight = new LineF();
    setSymId(id) { this.symId = id; }
    setNumberSym(n) { this.numberSym = timeSigSymIdsFromString(String(n)); }
    clearNumberSym() { this.numberSym = []; }
}
export class MeasureRepeat extends Rest {
    static MAX_NUM_MEASURES = 4;
    m_numMeasures = 0;
    m_numberPos = new Spatium(0.0);
    constructor(parent) {
        super(parent, undefined, ElementType.MEASURE_REPEAT);
        // however many measures the group, the element itself is always exactly the duration of its containing measure
        this.setDurationType(DurationType.V_MEASURE);
        if (parent) {
            this.initElementStyle(measureRepeatStyle);
        }
    }
    createLayoutData() { return new MeasureRepeatLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    setNumMeasures(n) {
        this.m_numMeasures = Math.min(n, MeasureRepeat.MAX_NUM_MEASURES);
    }
    numMeasures() { return this.m_numMeasures; }
    setNumberPos(d) { this.m_numberPos = d; }
    numberPos() { return this.m_numberPos; }
    subtype() { return this.m_numMeasures; }
    firstMeasureOfGroup() {
        return this.measure().firstOfMeasureRepeatGroup(this.staffIdx());
    }
    referringMeasure(measure) {
        const firstMeasure = this.firstMeasureOfGroup();
        if (!firstMeasure) {
            return null;
        }
        let referringMeasure = firstMeasure.prevMeasure();
        const measuresBack = this.m_numMeasures - measure.measureRepeatCount(this.staffIdx());
        for (let i = 0; i < measuresBack && referringMeasure; ++i) {
            referringMeasure = referringMeasure.prevMeasure();
        }
        return referringMeasure;
    }
    ticks() {
        const m = this.measure();
        if (m) {
            return m.stretchedLen(this.staff());
        }
        return new Fraction(0, 1);
    }
    numberPosition(numberBbox) {
        const symId = this.ldata().symId;
        const x = (this.symBbox(symId).width() - numberBbox.width()) * 0.5;
        // -pos().y(): relative to topmost staff line
        // - 0.5 * r.height(): relative to the baseline of the number symbol
        // (rather than the center)
        let staffTop = -this.pos().y();
        // Single line staff barlines extend above top of staff
        const st = this.staffType();
        if (st && st.lines() === 1) {
            staffTop -= 2.0 * this.spatium();
        }
        const y = Math.min(staffTop, -this.symBbox(symId).height() / 2) + this.m_numberPos.val() * this.spatium() - 0.5 * numberBbox.height();
        return new PointF(x, y);
    }
    numberRect() {
        const r = this.symBboxList(this.ldata().numberSym);
        return r.translated(this.numberPosition(r));
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.MEASURE_REPEAT_NUMBER_POS: return this.style().styleV(Sid.measureRepeatNumberPos);
            default: return super.propertyDefault(propertyId);
        }
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.SUBTYPE: return this.numMeasures();
            case Pid.MEASURE_REPEAT_NUMBER_POS: return this.numberPos();
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.SUBTYPE:
                this.setNumMeasures(v);
                break;
            case Pid.MEASURE_REPEAT_NUMBER_POS:
                this.setNumberPos(v);
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    getPropertyStyle(propertyId) {
        if (propertyId === Pid.MEASURE_REPEAT_NUMBER_POS) {
            return Sid.measureRepeatNumberPos;
        }
        return super.getPropertyStyle(propertyId);
    }
    accessibleInfo() {
        // C++ QCoreApplication::translate replaces %Ln (localized %n) too
        return arg(mtrc('engraving', '%1; Duration: %Ln measure(s)', '', this.numMeasures()).replaceAll('%Ln', String(this.numMeasures())), this.translatedTypeUserName());
    }
}
