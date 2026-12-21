/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/framework/draw/types/font.h
 */
export var FontType;
(function (FontType) {
    FontType[FontType["Undefined"] = 0] = "Undefined";
    FontType[FontType["Unknown"] = 1] = "Unknown";
    FontType[FontType["Icon"] = 2] = "Icon";
    FontType[FontType["Text"] = 3] = "Text";
    FontType[FontType["MusicSymbolText"] = 4] = "MusicSymbolText";
    FontType[FontType["MusicSymbol"] = 5] = "MusicSymbol";
    FontType[FontType["Tablature"] = 6] = "Tablature";
    FontType[FontType["Harmony"] = 7] = "Harmony";
})(FontType || (FontType = {}));
export var FontHinting;
(function (FontHinting) {
    FontHinting[FontHinting["PreferDefaultHinting"] = 0] = "PreferDefaultHinting";
    FontHinting[FontHinting["PreferNoHinting"] = 1] = "PreferNoHinting";
    FontHinting[FontHinting["PreferVerticalHinting"] = 2] = "PreferVerticalHinting";
    FontHinting[FontHinting["PreferFullHinting"] = 3] = "PreferFullHinting";
})(FontHinting || (FontHinting = {}));
export var FontWeight;
(function (FontWeight) {
    FontWeight[FontWeight["Thin"] = 0] = "Thin";
    FontWeight[FontWeight["ExtraLight"] = 12] = "ExtraLight";
    FontWeight[FontWeight["Light"] = 25] = "Light";
    FontWeight[FontWeight["Normal"] = 50] = "Normal";
    FontWeight[FontWeight["Medium"] = 57] = "Medium";
    FontWeight[FontWeight["DemiBold"] = 63] = "DemiBold";
    FontWeight[FontWeight["Bold"] = 75] = "Bold";
    FontWeight[FontWeight["ExtraBold"] = 81] = "ExtraBold";
    FontWeight[FontWeight["Black"] = 87] = "Black";
})(FontWeight || (FontWeight = {}));
export class Font {
    static Type = FontType;
    static Weight = FontWeight;
    m_family = '';
    m_type = FontType.Undefined;
    m_pointSizeF = -1.0;
    m_pixelSize = -1;
    m_weight = FontWeight.Normal;
    m_italic = false;
    m_underline = false;
    m_strike = false;
    m_noFontMerging = false;
    m_hinting = FontHinting.PreferDefaultHinting;
    constructor(family = '', type = FontType.Undefined) {
        this.m_family = family;
        this.m_type = type;
    }
    clone() {
        const f = new Font(this.m_family, this.m_type);
        f.m_pointSizeF = this.m_pointSizeF;
        f.m_pixelSize = this.m_pixelSize;
        f.m_weight = this.m_weight;
        f.m_italic = this.m_italic;
        f.m_underline = this.m_underline;
        f.m_strike = this.m_strike;
        f.m_noFontMerging = this.m_noFontMerging;
        f.m_hinting = this.m_hinting;
        return f;
    }
    setFamily(family, type) {
        this.m_family = family;
        this.m_type = type;
    }
    family() { return this.m_family; }
    type() { return this.m_type; }
    pointSizeF() { return this.m_pointSizeF; }
    setPointSizeF(s) { this.m_pointSizeF = s; this.m_pixelSize = -1; }
    pixelSize() { return this.m_pixelSize; }
    setPixelSize(s) { this.m_pixelSize = s; this.m_pointSizeF = -1; }
    weight() { return this.m_weight; }
    setWeight(w) { this.m_weight = w; }
    bold() { return this.m_weight > FontWeight.Medium; }
    setBold(arg) { this.m_weight = arg ? FontWeight.Bold : FontWeight.Normal; }
    italic() { return this.m_italic; }
    setItalic(arg) { this.m_italic = arg; }
    underline() { return this.m_underline; }
    setUnderline(arg) { this.m_underline = arg; }
    strike() { return this.m_strike; }
    setStrike(arg) { this.m_strike = arg; }
    setNoFontMerging(arg) { this.m_noFontMerging = arg; }
    noFontMerging() { return this.m_noFontMerging; }
    hinting() { return this.m_hinting; }
    setHinting(h) { this.m_hinting = h; }
    equals(o) {
        return this.m_family.toLowerCase() === o.m_family.toLowerCase()
            && this.m_type === o.m_type
            && this.m_pointSizeF === o.m_pointSizeF
            && this.m_pixelSize === o.m_pixelSize
            && this.m_weight === o.m_weight
            && this.m_italic === o.m_italic
            && this.m_underline === o.m_underline
            && this.m_strike === o.m_strike;
    }
}
