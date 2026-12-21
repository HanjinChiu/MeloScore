/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/instrumentname.h/.cpp
 */
import { ElementType, TextStyleType } from '../types/types.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { TextBase } from './textbase.js';
export var InstrumentNameType;
(function (InstrumentNameType) {
    InstrumentNameType[InstrumentNameType["LONG"] = 0] = "LONG";
    InstrumentNameType[InstrumentNameType["SHORT"] = 1] = "SHORT";
})(InstrumentNameType || (InstrumentNameType = {}));
const longInstrumentStyle = [];
const shortInstrumentStyle = [];
export class InstrumentName extends TextBase {
    m_instrumentNameType = InstrumentNameType.LONG;
    m_layoutPos = 0;
    m_sysStaff = null;
    constructor(s) {
        super(ElementType.INSTRUMENT_NAME, s, TextStyleType.INSTRUMENT_LONG, ElementFlag.NOTHING);
        this.setFlag(ElementFlag.MOVABLE, false);
        this.setInstrumentNameType(InstrumentNameType.LONG);
    }
    layoutPos() { return this.m_layoutPos; }
    setLayoutPos(val) { this.m_layoutPos = val; }
    instrumentNameTypeName() {
        return this.instrumentNameType() === InstrumentNameType.SHORT ? 'short' : 'long';
    }
    instrumentNameType() { return this.m_instrumentNameType; }
    setInstrumentNameType(st) {
        if (typeof st === 'string') {
            if (st === 'short') {
                this.setInstrumentNameType(InstrumentNameType.SHORT);
            }
            else if (st === 'long') {
                this.setInstrumentNameType(InstrumentNameType.LONG);
            }
            return;
        }
        this.m_instrumentNameType = st;
        if (st === InstrumentNameType.SHORT) {
            this.setTextStyleType(TextStyleType.INSTRUMENT_SHORT);
            this.initElementStyle(shortInstrumentStyle);
        }
        else {
            this.setTextStyleType(TextStyleType.INSTRUMENT_LONG);
            this.initElementStyle(longInstrumentStyle);
        }
    }
    system() { return this.explicitParent(); }
    sysStaff() { return this.m_sysStaff; }
    setSysStaff(s) { this.m_sysStaff = s; }
    largestStaffSpatium() {
        if (this.systemFlag() || (this.explicitParent() && this.parentItem().systemFlag())) {
            return this.style().spatium();
        }
        const p = this.part();
        if (!p) {
            return this.style().spatium();
        }
        let largestSpatium = 0;
        for (const s of p.staves()) {
            const sp = s.spatiumAt(this.tick());
            if (sp > largestSpatium) {
                largestSpatium = sp;
            }
        }
        return largestSpatium;
    }
    getProperty(id) {
        if (id === Pid.INAME_LAYOUT_POSITION) {
            return this.m_layoutPos;
        }
        return super.getProperty(id);
    }
    setProperty(id, v) {
        switch (id) {
            case Pid.INAME_LAYOUT_POSITION:
                this.m_layoutPos = v;
                return true;
            case Pid.VISIBLE:
                return true;
            default:
                return super.setProperty(id, v);
        }
    }
    propertyDefault(id) {
        if (id === Pid.INAME_LAYOUT_POSITION) {
            return 0;
        }
        return super.propertyDefault(id);
    }
    positionRelativeToNoteheadRest() { return false; }
}
