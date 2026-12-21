/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/page.h/.cpp
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { Fraction } from '../types/fraction.js';
import { DPI, ElementType, MAX_FOOTERS, MAX_HEADERS } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { EngravingItem } from './engravingitem.js';
export class Page extends EngravingItem {
    m_systems = [];
    m_pageNumber = 0;
    m_headerTexts = new Array(MAX_HEADERS).fill(null);
    m_footerTexts = new Array(MAX_FOOTERS).fill(null);
    constructor(parent) {
        super(ElementType.PAGE, parent);
    }
    systems() { return this.m_systems; }
    system(idx) { return this.m_systems[idx]; }
    appendSystem(s) {
        s.moveToPage(this);
        this.m_systems.push(s);
    }
    pageNumber() { return this.m_pageNumber; }
    setPageNumber(n) { this.m_pageNumber = n; }
    isOdd() {
        return ((this.m_pageNumber + 1 + this.score().pageNumberOffset()) & 1) !== 0;
    }
    // margins in pixel
    tm() {
        const style = this.style();
        return ((!style.styleB(Sid.pageTwosided) || this.isOdd())
            ? style.styleD(Sid.pageOddTopMargin) : style.styleD(Sid.pageEvenTopMargin)) * DPI;
    }
    bm() {
        const style = this.style();
        return ((!style.styleB(Sid.pageTwosided) || this.isOdd())
            ? style.styleD(Sid.pageOddBottomMargin) : style.styleD(Sid.pageEvenBottomMargin)) * DPI;
    }
    lm() {
        const style = this.style();
        return ((!style.styleB(Sid.pageTwosided) || this.isOdd())
            ? style.styleD(Sid.pageOddLeftMargin) : style.styleD(Sid.pageEvenLeftMargin)) * DPI;
    }
    rm() {
        const style = this.style();
        return (style.styleD(Sid.pageWidth) - style.styleD(Sid.pagePrintableWidth)) * DPI - this.lm();
    }
    pagePos() { return new PointF(); }
    scanElements(func) {
        for (const s of this.m_systems) {
            for (const m of s.measures()) {
                m.scanElements(func);
            }
            s.scanElements(func);
        }
        func(this);
        for (const t of this.m_headerTexts) {
            if (t) {
                func(t);
            }
        }
        for (const t of this.m_footerTexts) {
            if (t) {
                func(t);
            }
        }
    }
    /** list of visible elements */
    elements() {
        const el = [];
        this.scanElements(e => {
            if (e.collectForDrawing()) {
                el.push(e);
            }
        });
        return el;
    }
    /**
     * Page::items(rect): the visible elements whose page bounding rectangle intersects rect (page coordinates).
     * C++ finds the candidates with a BSP tree (bsp.cpp) and filters them the same way; this is the linear equivalent
     * (TODO(port): BspTree, if hit testing gets too slow for large pages).
     */
    items(rect) {
        return this.elements().filter(e => e.pageBoundingRect().intersects(rect));
    }
    /** Page::items(point): the visible elements whose shape contains the point (page coordinates) */
    itemsAt(point) {
        return this.elements().filter(e => e.contains(point));
    }
    endTick() {
        return this.m_systems.length ? this.m_systems[this.m_systems.length - 1].endTick() : new Fraction(-1, 1);
    }
    firstMeasure() {
        return this.m_systems.length ? this.m_systems[0].firstMeasure() : null;
    }
    headerText(index) { return this.m_headerTexts[index]; }
    footerText(index) { return this.m_footerTexts[index]; }
    setHeaderText(index, t) { this.m_headerTexts[index] = t; }
    setFooterText(index, t) { this.m_footerTexts[index] = t; }
}
