/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Paint provider that writes SVG (vector output, e.g. for printing).
 * Glyph outlines are defined once (SvgGlyphDefs, can be shared by several pages) and placed with <use>.
 */
import { BrushStyle, PenCapStyle, PenJoinStyle, PenStyle, PolygonMode } from './types/drawtypes.js';
import { FillRule, PainterPathElementType } from './types/painterpath.js';
import { Transform } from './types/transform.js';
/** base64 of the bytes (without node's Buffer) */
function base64(data) {
    let s = '';
    const chunk = 0x8000;
    for (let i = 0; i < data.length; i += chunk) {
        s += String.fromCharCode(...data.subarray(i, i + chunk));
    }
    return btoa(s);
}
/** number with at most `digits` decimals, without trailing zeros */
function num(v, digits = 2) {
    const s = v.toFixed(digits);
    const r = s.includes('.') ? s.replace(/\.?0+$/, '') || '0' : s;
    return r === '-0' ? '0' : r; // values rounded to zero have no sign
}
function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function matrix(t) {
    return t.isIdentity() ? '' : ` transform="matrix(${num(t.m11, 6)} ${num(t.m12, 6)} ${num(t.m21, 6)} ${num(t.m22, 6)} ${num(t.dx)} ${num(t.dy)})"`;
}
function pathData(path, digits = 2) {
    const els = path.elements();
    let d = '';
    for (let i = 0; i < els.length; ++i) {
        const e = els[i];
        switch (e.type) {
            case PainterPathElementType.MoveToElement:
                d += `M${num(e.x, digits)} ${num(e.y, digits)}`;
                break;
            case PainterPathElementType.LineToElement:
                d += `L${num(e.x, digits)} ${num(e.y, digits)}`;
                break;
            case PainterPathElementType.CurveToElement:
                d += `C${num(e.x, digits)} ${num(e.y, digits)} ${num(els[i + 1].x, digits)} ${num(els[i + 1].y, digits)} `
                    + `${num(els[i + 2].x, digits)} ${num(els[i + 2].y, digits)}`;
                i += 2;
                break;
            default:
                break;
        }
    }
    return d;
}
function rectData(r) {
    return `M${num(r.left())} ${num(r.top())}H${num(r.right())}V${num(r.bottom())}H${num(r.left())}Z`;
}
/** glyph outlines (in font units) referenced by the pages */
export class SvgGlyphDefs {
    m_prefix;
    m_ids = new Map();
    m_defs = [];
    constructor(m_prefix = 'g') {
        this.m_prefix = m_prefix;
    }
    /** id of the glyph's definition, '' for glyphs without outline (spaces) */
    id(glyph) {
        let id = this.m_ids.get(glyph.key);
        if (id === undefined) {
            const path = glyph.path();
            id = path.isEmpty() ? '' : `${this.m_prefix}${glyph.key}`;
            if (id) {
                this.m_defs.push(`<path id="${id}" d="${pathData(path, 1)}"/>`);
            }
            this.m_ids.set(glyph.key, id);
        }
        return id;
    }
    /** the definitions, to be put into a <defs> element */
    content() {
        return this.m_defs.join('\n');
    }
    /** a hidden SVG element holding the definitions, for pages in the same HTML document */
    svg() {
        return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>\n${this.content()}\n</defs></svg>`;
    }
}
export class SvgPaintProvider {
    m_glyphs;
    m_idPrefix;
    m_options;
    m_body = [];
    m_defs = [];
    m_masks = new Map();
    m_clipId = '';
    m_nextId = 0;
    /**
     * @param m_glyphs glyph definitions; shared by several pages or private to this one
     * @param m_idPrefix prefix of the mask and clip ids, unique per page if pages share an HTML document
     * @param m_options clipWithMask: clip rectangles as masks (SvgGenerator::setReplaceClipPathWithMask, the export's
     *        "Masking compatibility (Adobe Illustrator only)")
     */
    constructor(m_glyphs = new SvgGlyphDefs(), m_idPrefix = '', m_options = {}) {
        this.m_glyphs = m_glyphs;
        this.m_idPrefix = m_idPrefix;
        this.m_options = m_options;
    }
    beginObject(name) {
        this.m_body.push(`<g class="${esc(name)}">`);
    }
    endObject() {
        this.m_body.push('</g>');
    }
    newId(kind) {
        return `${this.m_idPrefix}${kind}${this.m_nextId++}`;
    }
    /** adds an element, inside the current clip and the state's mask */
    add(element, state) {
        let e = element;
        if (state.mask) {
            e = `<g mask="url(#${this.maskId(state.mask)})">${e}</g>`;
        }
        if (this.m_clipId) {
            e = this.m_options.clipWithMask ? `<g mask="url(#${this.m_clipId})">${e}</g>` : `<g clip-path="url(#${this.m_clipId})">${e}</g>`;
        }
        this.m_body.push(e);
    }
    /** "background minus rects": white background, black rects (overlapping rects stay hidden, unlike even-odd clipping) */
    maskId(mask) {
        let id = this.m_masks.get(mask);
        if (!id) {
            id = this.newId('m');
            const r = mask.transform.mapRect(mask.background);
            const t = matrix(mask.transform);
            this.m_defs.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="${num(r.x())}" y="${num(r.y())}" `
                + `width="${num(r.width())}" height="${num(r.height())}"><g${t}>`
                + `<path fill="#fff" d="${rectData(mask.background)}"/>`
                + `<path fill="#000" d="${mask.rects.map(rectData).join('')}"/></g></mask>`);
            this.m_masks.set(mask, id);
        }
        return id;
    }
    penAttrs(state) {
        const pen = state.pen;
        if (pen.style() === PenStyle.NoPen) {
            return '';
        }
        let a = ` stroke="${pen.color().toCss()}"`;
        // Qt draws a cosmetic line of one device pixel for width 0
        const w = pen.widthF();
        a += w > 0 ? ` stroke-width="${num(w, 3)}"` : ' stroke-width="1" vector-effect="non-scaling-stroke"';
        const cap = pen.capStyle();
        if (cap !== PenCapStyle.FlatCap) {
            a += ` stroke-linecap="${cap === PenCapStyle.RoundCap ? 'round' : 'square'}"`;
        }
        const join = pen.joinStyle();
        if (join !== PenJoinStyle.MiterJoin) {
            a += ` stroke-linejoin="${join === PenJoinStyle.RoundJoin ? 'round' : 'bevel'}"`;
        }
        const dash = pen.dashPattern();
        if (dash.length) {
            // in units of the pen width, negative values are drawn as 0 (see CanvasPaintProvider)
            const pw = w > 0 ? w : 1;
            a += ` stroke-dasharray="${dash.map(d => num(Math.max(0, d * pw), 3)).join(' ')}"`;
        }
        return a;
    }
    brushAttrs(state, fillRule) {
        if (state.brush.style() === BrushStyle.NoBrush) {
            return ' fill="none"';
        }
        return ` fill="${state.brush.color().toCss()}"` + (fillRule === FillRule.OddEvenFill ? ' fill-rule="evenodd"' : '');
    }
    drawPath(path, state) {
        if (path.isEmpty()) {
            return;
        }
        this.add(`<path${matrix(state.transform)}${this.brushAttrs(state, path.fillRule())}${this.penAttrs(state)} d="${pathData(path)}"/>`, state);
    }
    drawPolygon(points, mode, state) {
        if (points.length === 0) {
            return;
        }
        const pts = points.map(p => `${num(p.x())},${num(p.y())}`).join(' ');
        if (mode === PolygonMode.Polyline) {
            this.add(`<polyline${matrix(state.transform)} fill="none"${this.penAttrs(state)} points="${pts}"/>`, state);
            return;
        }
        const rule = mode === PolygonMode.OddEven ? FillRule.OddEvenFill : FillRule.WindingFill;
        this.add(`<polygon${matrix(state.transform)}${this.brushAttrs(state, rule)}${this.penAttrs(state)} points="${pts}"/>`, state);
    }
    drawGlyphs(glyphs, color, state) {
        let uses = '';
        for (const g of glyphs) {
            const id = this.m_glyphs.id(g);
            if (id) {
                const t = new Transform(g.scale, 0, 0, g.scale, g.x, g.y);
                uses += `<use xlink:href="#${id}"${matrix(t)}/>`;
            }
        }
        if (uses) {
            this.add(`<g${matrix(state.transform)} fill="${color.toCss()}">${uses}</g>`, state);
        }
    }
    drawPixmap(rect, pixmap, state) {
        const href = `data:${pixmap.mimeType()};base64,${base64(pixmap.data())}`;
        this.add(`<image${matrix(state.transform)} x="${num(rect.x())}" y="${num(rect.y())}" width="${num(rect.width())}" `
            + `height="${num(rect.height())}" preserveAspectRatio="none" xlink:href="${href}"/>`, state);
    }
    drawFallbackText(text, pos, font, color, state) {
        const style = (font.italic ? ' font-style="italic"' : '') + (font.bold ? ' font-weight="bold"' : '');
        this.add(`<text${matrix(state.transform)} x="${num(pos.x())}" y="${num(pos.y())}" font-family="${font.serif ? 'serif' : 'sans-serif'}" `
            + `font-size="${num(font.pixelSize)}"${style} fill="${color.toCss()}" xml:space="preserve">${esc(text)}</text>`, state);
    }
    setClipRect(rect, state) {
        if (!rect) {
            this.m_clipId = '';
            return;
        }
        this.m_clipId = this.newId('c');
        if (this.m_options.clipWithMask) {
            const r = state.transform.mapRect(rect);
            this.m_defs.push(`<mask id="${this.m_clipId}" maskUnits="userSpaceOnUse" x="${num(r.x())}" y="${num(r.y())}" `
                + `width="${num(r.width())}" height="${num(r.height())}"><path${matrix(state.transform)} fill="#fff" d="${rectData(rect)}"/></mask>`);
            return;
        }
        this.m_defs.push(`<clipPath id="${this.m_clipId}" clipPathUnits="userSpaceOnUse">`
            + `<path${matrix(state.transform)} d="${rectData(rect)}"/></clipPath>`);
    }
    /**
     * The SVG document.
     * @param width,height size with unit (e.g. "8.27in")
     * @param viewBox the drawn area in drawing coordinates
     * @param includeGlyphs put the glyph definitions into this SVG (standalone file); false if they are shared
     * @param title the document's <title>
     */
    svg(width, height, viewBox, includeGlyphs = true, title) {
        const vb = `${num(viewBox.x())} ${num(viewBox.y())} ${num(viewBox.width())} ${num(viewBox.height())}`;
        const defs = [...(includeGlyphs ? [this.m_glyphs.content()] : []), ...this.m_defs].filter(Boolean).join('\n');
        return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="${vb}">\n`
            + (title !== undefined ? `<title>${esc(title)}</title>\n` : '')
            + (defs ? `<defs>\n${defs}\n</defs>\n` : '')
            + this.m_body.join('\n')
            + '\n</svg>\n';
    }
}
