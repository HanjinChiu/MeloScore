/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/framework/draw/fontmetrics.h/.cpp
 */
let s_provider = null;
/** replaces the injected IFontProvider of FontMetrics */
export function setFontMetricsProvider(p) { s_provider = p; }
export class FontMetrics {
    m_font;
    constructor(font) {
        this.m_font = font.clone();
    }
    static provider() {
        if (!s_provider) {
            throw new Error('FontMetrics: no font provider set');
        }
        return s_provider;
    }
    lineSpacing() { return FontMetrics.provider().lineSpacing(this.m_font); }
    xHeight() { return FontMetrics.provider().xHeight(this.m_font); }
    height() { return FontMetrics.provider().height(this.m_font); }
    capHeight() { return FontMetrics.provider().capHeight(this.m_font); }
    ascent() { return FontMetrics.provider().ascent(this.m_font); }
    descent() { return FontMetrics.provider().descent(this.m_font); }
    inFont(ucs4) { return FontMetrics.provider().inFont(this.m_font, ucs4); }
    width(text) { return this.horizontalAdvance(text); }
    horizontalAdvance(text) { return FontMetrics.provider().horizontalAdvance(this.m_font, text); }
    boundingRect(text) { return FontMetrics.provider().boundingRect(this.m_font, text); }
    tightBoundingRect(text) { return FontMetrics.provider().tightBoundingRect(this.m_font, text); }
    static width(f, text) { return new FontMetrics(f).width(text); }
    static ascent(f) { return new FontMetrics(f).ascent(); }
}
