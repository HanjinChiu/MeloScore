/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/framework/draw/types/color.h
 */
export class Color {
    r;
    g;
    b;
    a;
    static DEFAULT_ALPHA = 255;
    constructor(r = -1, g = -1, b = -1, a = Color.DEFAULT_ALPHA) {
        this.r = r;
        this.g = g;
        this.b = b;
        this.a = a;
    }
    static fromRgb(r, g, b, a = 255) { return new Color(r, g, b, a); }
    /** Accepts "#rrggbb", "#aarrggbb" (Qt style) */
    static fromString(s) {
        if (!s || s[0] !== '#') {
            return new Color();
        }
        const hex = s.slice(1);
        if (hex.length === 6) {
            return new Color(parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16));
        }
        if (hex.length === 8) {
            return new Color(parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16), parseInt(hex.slice(6, 8), 16), parseInt(hex.slice(0, 2), 16));
        }
        return new Color();
    }
    clone() { return new Color(this.r, this.g, this.b, this.a); }
    isValid() { return this.r >= 0 && this.g >= 0 && this.b >= 0 && this.a >= 0; }
    red() { return this.r; }
    green() { return this.g; }
    blue() { return this.b; }
    alpha() { return this.a; }
    setRed(v) { this.r = v; }
    setGreen(v) { this.g = v; }
    setBlue(v) { this.b = v; }
    setAlpha(v) { this.a = v; }
    equals(o) { return this.r === o.r && this.g === o.g && this.b === o.b && this.a === o.a; }
    /** tint between 0 and 1: higher means lighter, lower means darker */
    applyTint(tint) {
        // C++ setRgba(int, ...): the double values are truncated
        this.r = Math.trunc(this.r + (255 - this.r) * tint);
        this.g = Math.trunc(this.g + (255 - this.g) * tint);
        this.b = Math.trunc(this.b + (255 - this.b) * tint);
    }
    inverted() { return new Color(255 - this.r, 255 - this.g, 255 - this.b, this.a); }
    /** "#rrggbb" */
    toString() {
        const h = (n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0');
        return `#${h(this.r)}${h(this.g)}${h(this.b)}`;
    }
    toCss() {
        if (this.a >= 255) {
            return this.toString();
        }
        return `rgba(${this.r},${this.g},${this.b},${this.a / 255})`;
    }
    static BLACK = new Color(0, 0, 0);
    static WHITE = new Color(255, 255, 255);
    static RED = new Color(255, 0, 0);
    static GREEN = new Color(0, 255, 0);
    static BLUE = new Color(0, 0, 255);
    static transparent = new Color(255, 255, 255, 0);
}
