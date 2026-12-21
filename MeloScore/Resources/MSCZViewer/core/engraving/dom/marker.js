/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/marker.h/.cpp
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { ElementType, MarkerType, PlacementV, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { TextBase } from './textbase.js';
import { TConv } from '../types/typesconv.js';
const markerStyle = [
    { sid: Sid.repeatLeftPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.repeatMinDistance, pid: Pid.MIN_DISTANCE },
];
export const markerTypeTable = [
    { type: MarkerType.SEGNO, text: '<sym>segno</sym>', label: 'segno', rightAligned: false },
    { type: MarkerType.VARSEGNO, text: '<sym>segnoSerpent1</sym>', label: 'varsegno', rightAligned: false },
    { type: MarkerType.CODA, text: '<sym>coda</sym>', label: 'codab', rightAligned: false },
    { type: MarkerType.VARCODA, text: '<sym>codaSquare</sym>', label: 'varcoda', rightAligned: false },
    { type: MarkerType.CODETTA, text: '<sym>coda</sym><sym>coda</sym>', label: 'codetta', rightAligned: false },
    { type: MarkerType.FINE, text: 'Fine', label: 'fine', rightAligned: true },
    { type: MarkerType.TOCODA, text: 'To Coda', label: 'coda', rightAligned: true },
    { type: MarkerType.TOCODASYM, text: 'To <sym>coda</sym>', label: 'coda', rightAligned: true },
    { type: MarkerType.DA_CODA, text: 'Da Coda', label: 'coda', rightAligned: true },
    { type: MarkerType.DA_DBLCODA, text: 'Da Doppia Coda', label: 'coda', rightAligned: true },
];
const RIGHT_MARKERS = [
    MarkerType.FINE,
    MarkerType.TOCODA,
    MarkerType.TOCODASYM,
    MarkerType.DA_CODA,
    MarkerType.DA_DBLCODA,
];
const REPEAT_SYMBOL_NAMES = [
    '<sym>coda</sym>',
    '<sym>codaSquare</sym>',
    '<sym>codaJapanes</sym>',
    '<sym>segno</sym>',
    '<sym>segnoSerpent1</sym>',
    '<sym>segnoSerpent2</sym>',
    '<sym>segnoJapanese</sym>',
];
export class Marker extends TextBase {
    m_markerType = MarkerType.FINE;
    m_label = ''; // referenced from Jump() element
    m_centerOnSymbol = true;
    constructor(parent, tid = TextStyleType.REPEAT_LEFT) {
        super(ElementType.MARKER, parent, tid, ElementFlag.MOVABLE | ElementFlag.ON_STAFF | ElementFlag.SYSTEM);
        this.initElementStyle(markerStyle);
        this.resetProperty(Pid.MUSIC_SYMBOL_SIZE);
        this.m_markerType = MarkerType.FINE;
    }
    setMarkerType(t) {
        const changeLabel = this.getProperty(Pid.LABEL) === this.propertyDefault(Pid.LABEL);
        this.m_markerType = t;
        for (const p of markerTypeTable) {
            if (p.type === t) {
                if (this.empty()) {
                    this.setXmlText(p.text);
                }
                if (changeLabel) {
                    this.setLabel(p.label);
                }
                const ts = p.rightAligned ? TextStyleType.REPEAT_RIGHT : TextStyleType.REPEAT_LEFT;
                if (this.textStyleType() !== ts) {
                    this.initTextStyleType(ts);
                }
                break;
            }
        }
    }
    markerType() { return this.m_markerType; }
    isSegno() { return this.m_markerType === MarkerType.SEGNO || this.m_markerType === MarkerType.VARSEGNO; }
    isCoda() {
        return this.m_markerType === MarkerType.CODA || this.m_markerType === MarkerType.VARCODA || this.m_markerType === MarkerType.CODETTA;
    }
    isToCoda() {
        return this.m_markerType === MarkerType.TOCODA || this.m_markerType === MarkerType.TOCODASYM
            || this.m_markerType === MarkerType.DA_CODA || this.m_markerType === MarkerType.DA_DBLCODA;
    }
    isRightMarker() { return RIGHT_MARKERS.includes(this.m_markerType); }
    subtype() { return this.m_markerType; }
    measure() { return this.explicitParent(); }
    label() { return this.m_label; }
    setLabel(s) { this.m_label = s; }
    positionRelativeToNoteheadRest() { return false; }
    centerOnSymbol() { return this.m_centerOnSymbol; }
    setCenterOnSymbol(val) { this.m_centerOnSymbol = val; }
    /** Returns the coda/segno symbol if present */
    symbolString() {
        for (const sym of REPEAT_SYMBOL_NAMES) {
            if (this.xmlText().includes(sym)) {
                return sym;
            }
        }
        return '';
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.LABEL:
                return this.label();
            case Pid.MARKER_TYPE:
                return this.markerType();
            case Pid.MARKER_CENTER_ON_SYMBOL:
                return this.centerOnSymbol();
            default:
                break;
        }
        return super.getProperty(propertyId);
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.LABEL:
                this.setLabel(v);
                break;
            case Pid.MARKER_TYPE:
                this.setMarkerType(v);
                break;
            case Pid.MARKER_CENTER_ON_SYMBOL:
                this.setCenterOnSymbol(v);
                break;
            default:
                if (!super.setProperty(propertyId, v)) {
                    return false;
                }
                break;
        }
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.LABEL:
                for (const p of markerTypeTable) {
                    if (this.m_markerType === p.type) {
                        return p.label;
                    }
                }
                return '';
            case Pid.MARKER_TYPE:
                return MarkerType.FINE;
            case Pid.PLACEMENT:
                return PlacementV.ABOVE;
            case Pid.MARKER_CENTER_ON_SYMBOL:
                return true;
            case Pid.MUSIC_SYMBOL_SIZE:
                return 18.0;
            default:
                break;
        }
        return super.propertyDefault(propertyId);
    }
    markerTypeUserName() {
        return TConv.translatedUserNameMarkerType(this.markerType());
    }
    subtypeUserName() {
        return TConv.userNameMarkerType(this.markerType());
    }
    accessibleInfo() {
        return `${this.translatedTypeUserName()}: ${this.markerTypeUserName()}`;
    }
    dragAnchorLines() {
        const measure = this.parentItem() ? this.parentItem() : null;
        const lines = super.dragAnchorLines();
        if (!measure || !this.isRightMarker()) {
            return lines;
        }
        for (const l of lines) {
            l.setP1(l.p1().plus(new PointF(measure.width(), 0.0)));
        }
        return lines;
    }
}
