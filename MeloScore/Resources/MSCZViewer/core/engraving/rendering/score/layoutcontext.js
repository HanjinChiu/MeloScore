/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/rendering/score/layoutcontext.h/.cpp
 *
 * Undo is not ported: the doUndo...() / undo...() functions modify the score directly.
 */
import { Fraction } from '../../types/fraction.js';
import { DPI } from '../../types/types.js';
import { Sid } from '../../style/styledef.js';
import { scoreDummy } from '../../compat/dummyelement.js';
import { LayoutMode } from '../../dom/score.js';
import { paddingTable } from '../paddingtable.js';
export class LayoutConfiguration {
    m_score;
    constructor(m_score) {
        this.m_score = m_score;
    }
    viewMode() { return this.m_score.layoutMode(); }
    isMode(m) { return this.viewMode() === m; }
    isLineMode() { return this.isMode(LayoutMode.LINE); }
    isLinearMode() { return this.isMode(LayoutMode.LINE) || this.isMode(LayoutMode.HORIZONTAL_FIXED); }
    isFloatMode() { return this.isMode(LayoutMode.FLOAT); }
    isPaletteMode() { return false; }
    isPrintingMode() { return this.m_score.printing(); }
    isShowVBox() { return true; }
    noteHeadWidth() { return this.m_score.noteHeadWidth(); }
    isShowInvisible() { return this.m_score.isShowInvisible(); }
    pageNumberOffset() { return this.m_score.pageNumberOffset(); }
    isVerticalSpreadEnabled() {
        return this.styleB(Sid.enableVerticalSpread) && (this.viewMode() !== LayoutMode.SYSTEM);
    }
    maxSystemDistance() {
        if (this.isVerticalSpreadEnabled()) {
            return this.style().styleMM(Sid.maxSystemSpread);
        }
        return this.style().styleMM(Sid.maxSystemDistance);
    }
    isShowInstrumentNames() { return this.m_score.showInstrumentNames(); }
    engravingFont() { return this.m_score.engravingFont(); }
    style() { return this.m_score.style(); }
    styleV(idx) { return this.style().styleV(idx); }
    styleS(idx) { return this.style().styleS(idx); }
    styleMM(idx) { return this.style().styleMM(idx); }
    styleSt(idx) { return this.style().styleSt(idx); }
    styleB(idx) { return this.style().styleB(idx); }
    styleD(idx) { return this.style().styleD(idx); }
    styleI(idx) { return this.style().styleI(idx); }
    spatium() { return this.styleD(Sid.spatium); }
    defaultSpatium() { return this.style().defaultSpatium(); }
    point(sp) { return sp.val() * this.spatium(); }
    magS(mag) { return mag * (this.spatium() / this.defaultSpatium()); }
    loWidth() { return this.reflowWidth() || this.styleD(Sid.pageWidth) * DPI; }
    /** not in C++ (style pagePrintableWidth): the printable width in pixels, see reflowWidth() */
    pagePrintableWidth() {
        const w = this.reflowWidth();
        if (w) {
            const margins = (this.styleD(Sid.pageWidth) - this.styleD(Sid.pagePrintableWidth)) * DPI;
            return Math.max(w - margins, this.styleMM(Sid.minMeasureWidth) * 2);
        }
        return this.styleD(Sid.pagePrintableWidth) * DPI;
    }
    /** not in C++: Score.reflowWidth() in the vertical view (the "fit to window" view), 0 otherwise */
    reflowWidth() { return this.isMode(LayoutMode.SYSTEM) ? this.m_score.reflowWidth() : 0; }
    loHeight() { return this.styleD(Sid.pageHeight) * DPI; }
    firstSystemIndent() { return this.styleB(Sid.enableIndentationOnFirstSystem); }
}
export class DomAccessor {
    m_score;
    constructor(m_score) {
        this.m_score = m_score;
    }
    parts() { return this.m_score.parts(); }
    visiblePartCount() { return this.m_score.parts().filter(p => p.show()).length; }
    npages() { return this.m_score.npages(); }
    pages() { return this.m_score.pages(); }
    systems() { return this.m_score.systems(); }
    nstaves() { return this.m_score.nstaves(); }
    staves() { return this.m_score.staves(); }
    staff(idx) { return this.m_score.staff(idx); }
    allStavesInvisible() { return this.m_score.allStavesInvisible(); }
    ntracks() { return this.m_score.ntracks(); }
    nmeasures() {
        let n = 0;
        for (let m = this.m_score.firstMeasure(); m; m = m.nextMeasure()) {
            ++n;
        }
        return n;
    }
    tick2measure(tick) { return this.m_score.tick2measure(tick); }
    tick2measureMM(tick) { return this.m_score.tick2measureMM(tick); }
    first() { return this.m_score.first(); }
    firstMeasure() { return this.m_score.firstMeasure(); }
    lastMeasure() { return this.m_score.lastMeasure(); }
    lastMeasureMM() { return this.m_score.lastMeasureMM(); }
    spannerMap() { return this.m_score.spannerMap(); }
    systemLocks() { return this.m_score.systemLocks(); }
    updateSystemLocksOnCreateMMRest(first, last) {
        this.m_score.systemLocks().updateSystemLocksOnCreateMMRests(first, last);
    }
    findCR(tick, track) { return this.m_score.findCR(tick, track); }
    paddingTable() { return paddingTable(this.m_score); }
    dummyParent() { return scoreDummy(this.m_score); }
    doUndoAddElement(item) { this.addElement(item); }
    undoAddElement(item) { this.addElement(item); }
    doUndoRemoveElement(item) { this.removeElement(item); }
    undoRemoveElement(item) { this.removeElement(item); }
    addElement(item) { this.m_score.addElement(item); }
    removeElement(item) { this.m_score.removeElement(item); }
    addUnmanagedSpanner(s) { this.m_score.addUnmanagedSpanner(s); }
    lastSegment() { return this.m_score.lastSegment(); }
    unmanagedSpanners() { return this.m_score.unmanagedSpanners(); }
}
export class LayoutState {
    m_firstSystem = true;
    m_firstSystemIndent = true;
    m_startWithLongNames = true;
    m_tick = new Fraction(0, 1);
    m_startTick = new Fraction(0, 1);
    m_endTick = new Fraction(0, 1);
    m_isLayoutAll = false;
    m_page = null;
    m_pageIdx = 0; // index in Score->page()s
    m_systemList = []; // reusable systems
    m_prevSystem = null; // used during page layout
    m_curSystem = null;
    m_prevMeasure = null;
    m_curMeasure = null;
    m_nextMeasure = null;
    m_systemOldMeasure = null;
    m_pageOldMeasure = null;
    m_measureNo = 0;
    m_processedSpanners = new Set();
    m_rangeDone = false;
    m_mustRecomputeHeadersFooters = false; // we may need to re-compute headers/footers after laying out all pages if they contained a page count
    m_totalBracketsWidth = -1.0;
    firstSystem() { return this.m_firstSystem; }
    firstSystemIndent() { return this.m_firstSystemIndent; }
    startWithLongNames() { return this.m_startWithLongNames; }
    tick() { return this.m_tick; }
    startTick() { return this.m_startTick; }
    endTick() { return this.m_endTick; }
    isLayoutAll() { return this.m_isLayoutAll; }
    page() { return this.m_page; }
    pageIdx() { return this.m_pageIdx; }
    systemList() { return this.m_systemList; }
    prevSystem() { return this.m_prevSystem; }
    curSystem() { return this.m_curSystem; }
    prevMeasure() { return this.m_prevMeasure; }
    curMeasure() { return this.m_curMeasure; }
    nextMeasure() { return this.m_nextMeasure; }
    systemOldMeasure() { return this.m_systemOldMeasure; }
    pageOldMeasure() { return this.m_pageOldMeasure; }
    measureNo() { return this.m_measureNo; }
    rangeDone() { return this.m_rangeDone; }
    mustRecomputeHeadersFooters() { return this.m_mustRecomputeHeadersFooters; }
    totalBracketsWidth() { return this.m_totalBracketsWidth; }
    setFirstSystem(val) { this.m_firstSystem = val; }
    setFirstSystemIndent(val) { this.m_firstSystemIndent = val; }
    setStartWithLongNames(val) { this.m_startWithLongNames = val; }
    setTick(t) { this.m_tick = t; }
    setStartTick(t) { this.m_startTick = t; }
    setEndTick(t) { this.m_endTick = t; }
    setIsLayoutAll(v) { this.m_isLayoutAll = v; }
    setPage(p) { this.m_page = p; }
    setPageIdx(idx) { this.m_pageIdx = idx; }
    setSystemList(l) { this.m_systemList = l; }
    setPrevSystem(s) { this.m_prevSystem = s; }
    setCurSystem(s) { this.m_curSystem = s; }
    setPrevMeasure(m) { this.m_prevMeasure = m; }
    setCurMeasure(m) { this.m_curMeasure = m; }
    setNextMeasure(m) { this.m_nextMeasure = m; }
    setSystemOldMeasure(m) { this.m_systemOldMeasure = m; }
    setPageOldMeasure(m) { this.m_pageOldMeasure = m; }
    setMeasureNo(no) { this.m_measureNo = no; }
    processedSpanners() { return this.m_processedSpanners; }
    setRangeDone(val) { this.m_rangeDone = val; }
    setMustRecomputeHeadersFooters(val) { this.m_mustRecomputeHeadersFooters = val; }
    setTotalBracketsWidth(val) { this.m_totalBracketsWidth = val; }
}
export class LayoutContext {
    m_score;
    m_configuration;
    m_dom;
    m_state = new LayoutState();
    constructor(m_score) {
        this.m_score = m_score;
        this.m_configuration = new LayoutConfiguration(m_score);
        this.m_dom = new DomAccessor(m_score);
        if (m_score) {
            this.m_state.setFirstSystemIndent(m_score.style().styleB(Sid.enableIndentationOnFirstSystem));
        }
    }
    isValid() { return !!this.m_score; }
    engravingFont() { return this.m_score.engravingFont(); }
    conf() { return this.m_configuration; }
    dom() { return this.m_dom; }
    mutDom() { return this.m_dom; }
    state() { return this.m_state; }
    mutState() { return this.m_state; }
    /** not part of the C++ API: direct access for code that is not ported via DomAccessor */
    score() { return this.m_score; }
}
