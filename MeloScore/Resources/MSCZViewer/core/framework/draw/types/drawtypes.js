/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/framework/draw/types/drawtypes.h, pen.h, brush.h
 */
import { Color } from './color.js';
export var CompositionMode;
(function (CompositionMode) {
    CompositionMode[CompositionMode["SourceOver"] = 0] = "SourceOver";
    CompositionMode[CompositionMode["HardLight"] = 1] = "HardLight";
})(CompositionMode || (CompositionMode = {}));
export var PolygonMode;
(function (PolygonMode) {
    PolygonMode[PolygonMode["OddEven"] = 0] = "OddEven";
    PolygonMode[PolygonMode["Winding"] = 1] = "Winding";
    PolygonMode[PolygonMode["Convex"] = 2] = "Convex";
    PolygonMode[PolygonMode["Polyline"] = 3] = "Polyline";
})(PolygonMode || (PolygonMode = {}));
export var PenStyle;
(function (PenStyle) {
    PenStyle[PenStyle["NoPen"] = 0] = "NoPen";
    PenStyle[PenStyle["SolidLine"] = 1] = "SolidLine";
    PenStyle[PenStyle["DashLine"] = 2] = "DashLine";
    PenStyle[PenStyle["DotLine"] = 3] = "DotLine";
    PenStyle[PenStyle["DashDotLine"] = 4] = "DashDotLine";
    PenStyle[PenStyle["DashDotDotLine"] = 5] = "DashDotDotLine";
    PenStyle[PenStyle["CustomDashLine"] = 6] = "CustomDashLine";
})(PenStyle || (PenStyle = {}));
export var PenCapStyle;
(function (PenCapStyle) {
    PenCapStyle[PenCapStyle["FlatCap"] = 0] = "FlatCap";
    PenCapStyle[PenCapStyle["SquareCap"] = 16] = "SquareCap";
    PenCapStyle[PenCapStyle["RoundCap"] = 32] = "RoundCap";
})(PenCapStyle || (PenCapStyle = {}));
export var PenJoinStyle;
(function (PenJoinStyle) {
    PenJoinStyle[PenJoinStyle["MiterJoin"] = 0] = "MiterJoin";
    PenJoinStyle[PenJoinStyle["BevelJoin"] = 64] = "BevelJoin";
    PenJoinStyle[PenJoinStyle["RoundJoin"] = 128] = "RoundJoin";
})(PenJoinStyle || (PenJoinStyle = {}));
export var BrushStyle;
(function (BrushStyle) {
    BrushStyle[BrushStyle["NoBrush"] = 0] = "NoBrush";
    BrushStyle[BrushStyle["SolidPattern"] = 1] = "SolidPattern";
})(BrushStyle || (BrushStyle = {}));
export class Pen {
    m_color;
    m_width;
    m_style;
    m_capStyle;
    m_joinStyle;
    m_dashPattern = [];
    constructor(m_color = Color.BLACK, m_width = 1, m_style = PenStyle.SolidLine, m_capStyle = PenCapStyle.SquareCap, m_joinStyle = PenJoinStyle.BevelJoin) {
        this.m_color = m_color;
        this.m_width = m_width;
        this.m_style = m_style;
        this.m_capStyle = m_capStyle;
        this.m_joinStyle = m_joinStyle;
        this.m_color = m_color.clone();
    }
    static noPen() { return new Pen(Color.BLACK, 1, PenStyle.NoPen); }
    clone() {
        const p = new Pen(this.m_color, this.m_width, this.m_style, this.m_capStyle, this.m_joinStyle);
        p.m_dashPattern = [...this.m_dashPattern];
        return p;
    }
    style() { return this.m_style; }
    setStyle(style) {
        if (this.m_style === style) {
            return;
        }
        this.m_style = style;
        this.m_dashPattern = [];
    }
    /** dash pattern in units of the pen width (Qt semantics) */
    dashPattern() {
        if (this.m_style === PenStyle.SolidLine || this.m_style === PenStyle.NoPen) {
            return [];
        }
        else if (this.m_dashPattern.length === 0) {
            const space = 2;
            const dot = 1;
            const dash = 4;
            switch (this.m_style) {
                case PenStyle.DashLine:
                    this.m_dashPattern = [dash, space];
                    break;
                case PenStyle.DotLine:
                    this.m_dashPattern = [dot, space];
                    break;
                case PenStyle.DashDotLine:
                    this.m_dashPattern = [dash, space, dot, space];
                    break;
                case PenStyle.DashDotDotLine:
                    this.m_dashPattern = [dash, space, dot, space, dot, space];
                    break;
                default: break;
            }
        }
        return this.m_dashPattern;
    }
    setDashPattern(pattern) {
        if (pattern.length === 0) {
            return;
        }
        this.m_dashPattern = [...pattern];
        this.m_style = PenStyle.CustomDashLine;
        if (this.m_dashPattern.length % 2 === 1) {
            this.m_dashPattern.push(1);
        }
    }
    widthF() { return this.m_width; }
    setWidthF(w) { this.m_width = w; }
    color() { return this.m_color; }
    setColor(c) { this.m_color = c.clone(); }
    capStyle() { return this.m_capStyle; }
    setCapStyle(c) { this.m_capStyle = c; }
    joinStyle() { return this.m_joinStyle; }
    setJoinStyle(j) { this.m_joinStyle = j; }
}
export class Brush {
    m_color;
    m_style;
    constructor(m_color = Color.BLACK, m_style = BrushStyle.SolidPattern) {
        this.m_color = m_color;
        this.m_style = m_style;
        this.m_color = m_color.clone();
    }
    static noBrush() { return new Brush(Color.BLACK, BrushStyle.NoBrush); }
    clone() { return new Brush(this.m_color, this.m_style); }
    color() { return this.m_color; }
    setColor(c) { this.m_color = c.clone(); }
    style() { return this.m_style; }
    setStyle(s) { this.m_style = s; }
}
/** muse::draw::AlignmentFlag / TextFlag (Qt::AlignmentFlag) */
export var AlignmentFlag;
(function (AlignmentFlag) {
    AlignmentFlag[AlignmentFlag["AlignLeft"] = 1] = "AlignLeft";
    AlignmentFlag[AlignmentFlag["AlignRight"] = 2] = "AlignRight";
    AlignmentFlag[AlignmentFlag["AlignHCenter"] = 4] = "AlignHCenter";
    AlignmentFlag[AlignmentFlag["AlignJustify"] = 8] = "AlignJustify";
    AlignmentFlag[AlignmentFlag["AlignTop"] = 32] = "AlignTop";
    AlignmentFlag[AlignmentFlag["AlignBottom"] = 64] = "AlignBottom";
    AlignmentFlag[AlignmentFlag["AlignVCenter"] = 128] = "AlignVCenter";
    AlignmentFlag[AlignmentFlag["AlignCenter"] = 132] = "AlignCenter";
    AlignmentFlag[AlignmentFlag["TextDontClip"] = 512] = "TextDontClip";
})(AlignmentFlag || (AlignmentFlag = {}));
