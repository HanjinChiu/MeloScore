/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/bend.h/.cpp
 *
 * OBSOLETE CLASS: used to represent bends before version 4.2. Now replaced by the GuitarBend class (MuseScore still
 * reads, draws and writes it).
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { Font, FontType } from '../../framework/draw/types/font.js';
import { Spatium } from '../types/dimension.js';
import { PitchValue, pitchValuesEqual } from '../types/pitchvalue.js';
import { ElementType, FontStyle } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag, LayoutData, EngravingItem } from './engravingitem.js';
import { Pid } from './property.js';
export var BendType;
(function (BendType) {
    BendType[BendType["BEND"] = 0] = "BEND";
    BendType[BendType["BEND_RELEASE"] = 1] = "BEND_RELEASE";
    BendType[BendType["BEND_RELEASE_BEND"] = 2] = "BEND_RELEASE_BEND";
    BendType[BendType["PREBEND"] = 3] = "PREBEND";
    BendType[BendType["PREBEND_RELEASE"] = 4] = "PREBEND_RELEASE";
    BendType[BendType["CUSTOM"] = 5] = "CUSTOM";
})(BendType || (BendType = {}));
const bendStyle = [
    { sid: Sid.bendFontFace, pid: Pid.FONT_FACE },
    { sid: Sid.bendFontSize, pid: Pid.FONT_SIZE },
    { sid: Sid.bendFontStyle, pid: Pid.FONT_STYLE },
    { sid: Sid.bendLineWidth, pid: Pid.LINE_WIDTH },
];
const BEND_CURVE = [new PitchValue(0, 0), new PitchValue(15, 100), new PitchValue(60, 100)];
const BEND_RELEASE_CURVE = [new PitchValue(0, 0), new PitchValue(10, 100), new PitchValue(20, 100),
    new PitchValue(30, 0), new PitchValue(60, 0)];
const BEND_RELEASE_BEND_CURVE = [new PitchValue(0, 0), new PitchValue(10, 100), new PitchValue(20, 100),
    new PitchValue(30, 0), new PitchValue(40, 0), new PitchValue(50, 100), new PitchValue(60, 100)];
const PREBEND_CURVE = [new PitchValue(0, 100), new PitchValue(60, 100)];
const PREBEND_RELEASE_CURVE = [new PitchValue(0, 100), new PitchValue(15, 100), new PitchValue(30, 0),
    new PitchValue(60, 0)];
const copyCurve = (c) => c.map(v => v.clone());
export class BendLayoutData extends LayoutData {
    // cache
    notePos = new PointF();
    noteWidth = 0.0;
    noteHeight = 0.0;
}
export class Bend extends EngravingItem {
    static label = [
        '', '1/4', '1/2', '3/4', 'full',
        '1 1/4', '1 1/2', '1 3/4', '2',
        '2 1/4', '2 1/2', '2 3/4', '3',
    ];
    m_playBend = true;
    m_points = [];
    m_fontFace = '';
    m_fontSize = 0.0;
    m_fontStyle = FontStyle.Undefined;
    m_lineWidth = new Spatium(0);
    constructor(parent) {
        super(ElementType.BEND, parent, ElementFlag.MOVABLE);
        this.initElementStyle(bendStyle);
    }
    createLayoutData() { return new BendLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    onCloned(original) {
        super.onCloned(original);
        this.m_points = copyCurve(original.m_points);
    }
    note() { return this.explicitParent(); }
    points() { return this.m_points; }
    addPoint(pv) { this.m_points.push(pv); }
    setPoints(p) { this.m_points = copyCurve(p); }
    playBend() { return this.m_playBend; }
    setPlayBend(v) { this.m_playBend = v; }
    fontFace() { return this.m_fontFace; }
    setFontFace(f) { this.m_fontFace = f; }
    fontSize() { return this.m_fontSize; }
    setFontSize(s) { this.m_fontSize = s; }
    fontStyle() { return this.m_fontStyle; }
    setFontStyle(s) { this.m_fontStyle = s; }
    lineWidth() { return this.m_lineWidth; }
    setLineWidth(w) { this.m_lineWidth = w; }
    font(sp) {
        const f = new Font(this.m_fontFace, FontType.Unknown);
        f.setBold((this.m_fontStyle & FontStyle.Bold) !== 0);
        f.setItalic((this.m_fontStyle & FontStyle.Italic) !== 0);
        f.setUnderline((this.m_fontStyle & FontStyle.Underline) !== 0);
        f.setStrike((this.m_fontStyle & FontStyle.Strike) !== 0);
        let m = this.m_fontSize;
        m *= sp / this.defaultSpatium();
        f.setPointSizeF(m);
        return f;
    }
    parseBendTypeFromCurve() {
        if (pitchValuesEqual(this.m_points, BEND_CURVE)) {
            return BendType.BEND;
        }
        else if (pitchValuesEqual(this.m_points, BEND_RELEASE_CURVE)) {
            return BendType.BEND_RELEASE;
        }
        else if (pitchValuesEqual(this.m_points, BEND_RELEASE_BEND_CURVE)) {
            return BendType.BEND_RELEASE_BEND;
        }
        else if (pitchValuesEqual(this.m_points, PREBEND_CURVE)) {
            return BendType.PREBEND;
        }
        else if (pitchValuesEqual(this.m_points, PREBEND_RELEASE_CURVE)) {
            return BendType.PREBEND_RELEASE;
        }
        else {
            return BendType.CUSTOM;
        }
    }
    updatePointsByBendType(bendType) {
        switch (bendType) {
            case BendType.BEND:
                this.m_points = copyCurve(BEND_CURVE);
                break;
            case BendType.BEND_RELEASE:
                this.m_points = copyCurve(BEND_RELEASE_CURVE);
                break;
            case BendType.BEND_RELEASE_BEND:
                this.m_points = copyCurve(BEND_RELEASE_BEND_CURVE);
                break;
            case BendType.PREBEND:
                this.m_points = copyCurve(PREBEND_CURVE);
                break;
            case BendType.PREBEND_RELEASE:
                this.m_points = copyCurve(PREBEND_RELEASE_CURVE);
                break;
            default:
                break;
        }
    }
    getProperty(id) {
        switch (id) {
            case Pid.FONT_FACE:
                return this.m_fontFace;
            case Pid.FONT_SIZE:
                return this.m_fontSize;
            case Pid.FONT_STYLE:
                return this.m_fontStyle;
            case Pid.PLAY:
                return this.playBend();
            case Pid.LINE_WIDTH:
                return this.m_lineWidth;
            case Pid.BEND_TYPE:
                return this.parseBendTypeFromCurve();
            case Pid.BEND_CURVE:
                return copyCurve(this.m_points);
            default:
                return super.getProperty(id);
        }
    }
    setProperty(id, v) {
        switch (id) {
            case Pid.FONT_FACE:
                this.m_fontFace = v;
                break;
            case Pid.FONT_SIZE:
                this.m_fontSize = v;
                break;
            case Pid.FONT_STYLE:
                this.m_fontStyle = v;
                break;
            case Pid.PLAY:
                this.setPlayBend(v);
                break;
            case Pid.LINE_WIDTH:
                this.m_lineWidth = v;
                break;
            case Pid.BEND_TYPE:
                this.updatePointsByBendType(v);
                break;
            case Pid.BEND_CURVE:
                this.setPoints(v);
                break;
            default:
                return super.setProperty(id, v);
        }
        this.triggerLayout();
        return true;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.PLAY:
                return true;
            case Pid.BEND_TYPE:
                return BendType.BEND;
            case Pid.BEND_CURVE:
                return copyCurve(BEND_CURVE);
            default:
                return super.propertyDefault(id);
        }
    }
}
