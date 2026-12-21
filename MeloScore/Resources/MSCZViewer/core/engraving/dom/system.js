/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/system.h/.cpp
 */
import { SystemDividerType } from './systemdivider.js';
import { RectF } from '../../framework/draw/types/geometry.js';
import { BracketType, ElementType, nidx } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { Skyline } from '../infrastructure/skyline.js';
import { EngravingItem } from './engravingitem.js';
import { SpacerType } from './measure.js';
export class SysStaff {
    instrumentNames = [];
    m_bbox = new RectF(); // Bbox of StaffLines.
    m_skyline = new Skyline();
    m_yOff = 0.0; // offset of top staff line within bbox
    m_yPos = 0.0; // y position of bbox after System::layout2
    m_height = 0.0; // height of bbox after System::layout2
    m_continuousDist = -1.0; // distance for continuous mode
    m_show = true; // derived from Staff or false if empty
    bbox() { return this.m_bbox; }
    setbbox(x, y, w, h) {
        if (x instanceof RectF) {
            this.m_bbox = x.clone();
        }
        else {
            this.m_bbox.setRect(x, y, w, h);
        }
    }
    y() { return this.m_bbox.y() + this.m_yOff; }
    setYOff(offset) { this.m_yOff = offset; }
    yOffset() { return this.m_yOff; }
    yBottom() {
        return this.m_skyline.south().valid() ? this.m_skyline.south().max() : this.m_height;
    }
    saveLayout() {
        this.m_height = this.m_bbox.height();
        this.m_yPos = this.m_bbox.y();
    }
    restoreLayout() {
        this.m_bbox.setTop(this.m_yPos);
        this.m_bbox.setHeight(this.m_height);
    }
    continuousDist() { return this.m_continuousDist; }
    setContinuousDist(val) { this.m_continuousDist = val; }
    show() { return this.m_show; }
    setShow(v) { this.m_show = v; }
    skyline() { return this.m_skyline; }
}
export class System extends EngravingItem {
    m_systemDividerLeft = null; // to the next system
    m_systemDividerRight = null;
    m_lockIndicators = [];
    m_ml = [];
    m_staves = [];
    m_brackets = [];
    m_spannerSegments = [];
    m_leftMargin = 0.0; // left margin for instrument name, brackets etc.
    m_fixedDownDistance = false;
    m_distance = 0.0; // temp. variable used during layout
    m_systemHeight = 0.0;
    constructor(parent) {
        super(ElementType.SYSTEM, parent);
    }
    moveToPage(parent) { this.setParent(parent); }
    page() { return this.explicitParent(); }
    /** C++ ~System(): detaches the spanner segments and measures that still point to this system */
    destroy() {
        for (const ss of this.m_spannerSegments) {
            if (ss.system() === this) {
                ss.resetExplicitParent();
            }
        }
        for (const mb of this.m_ml) {
            if (mb.system() === this) {
                mb.resetExplicitParent();
            }
        }
        // ~EngravingObject moves the remaining children to the dummy, so their explicit parent is no longer this
        // system, e.g. a spanner segment that was removed from the system together with its spanner (System::remove
        // keeps its parent) and is reused when the spanner is added back by an undo
        for (const ch of [...this.children()]) {
            if (ch.explicitParent() === this) {
                ch.resetExplicitParent();
            }
        }
    }
    clear() {
        for (const mb of this.m_ml) {
            if (mb.system() === this) {
                mb.resetExplicitParent();
            }
        }
        this.m_ml = [];
        for (const ss of this.m_spannerSegments) {
            if (ss.system() === this) {
                ss.resetExplicitParent();
            }
        }
        this.m_spannerSegments = [];
    }
    appendMeasure(mb) {
        mb.setParent(this);
        this.m_ml.push(mb);
    }
    removeMeasure(mb) {
        this.m_ml = this.m_ml.filter(m => m !== mb);
        if (mb.system() === this) {
            mb.resetExplicitParent();
        }
    }
    removeLastMeasure() {
        if (!this.m_ml.length) {
            return;
        }
        const mb = this.m_ml.pop();
        if (mb.system() === this) {
            mb.resetExplicitParent();
        }
    }
    staves() { return this.m_staves; }
    staffYpage(staffIdx) {
        if (staffIdx < 0 || staffIdx >= this.m_staves.length) {
            return this.pagePos().y();
        }
        return this.m_staves[staffIdx].y() + this.y();
    }
    staffCanvasYpage(staffIdx) {
        return this.m_staves[staffIdx].y() + this.y() + this.page().canvasPos().y();
    }
    staff(staffIdx) {
        if (staffIdx === undefined) {
            return super.staff();
        }
        return staffIdx >= 0 && staffIdx < this.m_staves.length ? this.m_staves[staffIdx] : null;
    }
    pageBreak() {
        return this.m_ml.length ? this.m_ml[this.m_ml.length - 1].pageBreak() : false;
    }
    insertStaff(idx) {
        const staff = new SysStaff();
        if (idx) {
            // Set size of staff based on the previous staff
            staff.bbox().setTop(this.m_staves[idx - 1].y() + 6 * this.spatium());
        }
        this.m_staves.splice(idx, 0, staff);
        return staff;
    }
    removeStaff(idx) {
        this.m_staves.splice(idx, 1);
    }
    adjustStavesNumber(nstaves) {
        for (let i = this.m_staves.length; i < nstaves; ++i) {
            this.insertStaff(i);
        }
        const dn = this.m_staves.length - nstaves;
        for (let i = 0; i < dn; ++i) {
            this.removeStaff(this.m_staves.length - 1);
        }
    }
    measures() { return this.m_ml; }
    measure(idx) { return this.m_ml[idx]; }
    first() { return this.m_ml[0]; }
    last() { return this.m_ml[this.m_ml.length - 1]; }
    firstMeasure() {
        const m = this.m_ml.find(mb => mb.isMeasure());
        return m ? m : null;
    }
    lastMeasure() {
        for (let i = this.m_ml.length - 1; i >= 0; --i) {
            if (this.m_ml[i].isMeasure()) {
                return this.m_ml[i];
            }
        }
        return null;
    }
    endTick() { return this.m_ml[this.m_ml.length - 1].endTick(); }
    nextMeasure(m) {
        if (m === this.m_ml[this.m_ml.length - 1]) {
            return null;
        }
        let nm = m.next();
        if (nm.isMeasure() && this.style().styleB(Sid.createMultiMeasureRests) && nm.hasMMRest()) {
            nm = nm.mmRest();
        }
        return nm;
    }
    leftMargin() { return this.m_leftMargin; }
    setLeftMargin(val) { this.m_leftMargin = val; }
    systemHeight() { return this.m_systemHeight; }
    setSystemHeight(h) { this.m_systemHeight = h; }
    vbox() {
        if (this.m_ml.length && this.m_ml[0].isVBoxBase()) {
            return this.m_ml[0];
        }
        return null;
    }
    brackets() { return this.m_brackets; }
    spannerSegments() { return this.m_spannerSegments; }
    systemDividerLeft() { return this.m_systemDividerLeft; }
    systemDividerRight() { return this.m_systemDividerRight; }
    add(el) {
        if (!el) {
            return;
        }
        el.setParent(this);
        switch (el.type()) {
            case ElementType.INSTRUMENT_NAME: {
                const iname = el;
                this.m_staves[el.staffIdx()].instrumentNames.push(iname);
                iname.setSysStaff(this.m_staves[el.staffIdx()]);
                break;
            }
            case ElementType.BRACKET:
                this.m_brackets.push(el);
                break;
            case ElementType.SYSTEM_DIVIDER: {
                const sd = el;
                if (sd.dividerType() === SystemDividerType.LEFT) {
                    this.m_systemDividerLeft = sd;
                }
                else {
                    this.m_systemDividerRight = sd;
                }
                break;
            }
            default:
                if (el.isSpannerSegment()) {
                    const ss = el;
                    if (!this.m_spannerSegments.includes(ss)) {
                        this.m_spannerSegments.push(ss);
                    }
                    break;
                }
                // C++ LOGD("System::add(%s) not implemented", el->typeName())
                return;
        }
        el.added();
    }
    remove(el) {
        switch (el.type()) {
            case ElementType.INSTRUMENT_NAME: {
                const iname = el;
                const names = this.m_staves[el.staffIdx()].instrumentNames;
                const i = names.indexOf(iname);
                if (i >= 0) {
                    names.splice(i, 1);
                }
                iname.setSysStaff(null);
                break;
            }
            case ElementType.BRACKET: {
                const i = this.m_brackets.indexOf(el);
                if (i >= 0) {
                    this.m_brackets.splice(i, 1);
                }
                break;
            }
            case ElementType.SYSTEM_DIVIDER:
                if (el === this.m_systemDividerLeft) {
                    this.m_systemDividerLeft = null;
                }
                else {
                    // C++ assert(m_systemDividerRight == el)
                    this.m_systemDividerRight = null;
                }
                break;
            default:
                if (el.isSpannerSegment()) {
                    const i = this.m_spannerSegments.indexOf(el);
                    if (i >= 0) {
                        this.m_spannerSegments.splice(i, 1);
                    }
                }
                break;
        }
    }
    scanElements(func) {
        if (this.vbox()) {
            return;
        }
        for (const b of this.m_brackets) {
            func(b);
        }
        if (this.m_systemDividerLeft) {
            func(this.m_systemDividerLeft);
        }
        if (this.m_systemDividerRight) {
            func(this.m_systemDividerRight);
        }
        for (const i of this.m_lockIndicators) {
            func(i);
        }
        for (const st of this.m_staves) {
            if (st.show()) {
                for (const t of st.instrumentNames) {
                    func(t);
                }
            }
        }
        for (const ss of this.m_spannerSegments) {
            const spanner = ss.spanner();
            let staffIdx = spanner.staffIdx();
            if (staffIdx === nidx) {
                staffIdx = 0;
            }
            let v = true;
            if (spanner.anchor() === 0 /* SEGMENT */ || spanner.anchor() === 2 /* CHORD */) {
                const se = spanner.startElement();
                const ee = spanner.endElement();
                let v1 = true;
                if (se && se.isChordRest()) {
                    const cr = se;
                    v1 = cr.measure().visible(cr.staffIdx());
                }
                let v2 = true;
                if (!v1 && ee && ee.isChordRest()) {
                    const cr = ee;
                    v2 = cr.measure().visible(cr.staffIdx());
                }
                v = v1 || v2; // hide spanner if both chords are hidden
            }
            if ((this.score().staff(staffIdx).show() && this.m_staves[staffIdx].show() && v) || spanner.isVolta()
                || spanner.systemFlag()) {
                ss.scanElements(func);
            }
        }
    }
    topDistance(staffIdx, s) {
        // in continuous view, we only build a partial skyline for performance reasons
        // this means we cannot expect the minDistance calculation to produce meaningful results
        // so just give up on autoplace for spanners in continuous view
        // (or any other calculations that rely on this value)
        // (EngravingConfiguration::minDistanceForPartialSkylineCalculated() is false)
        if (this.score().lineMode()) {
            return 0.0;
        }
        return s.minDistance(this.staff(staffIdx).skyline().north());
    }
    bottomDistance(staffIdx, s) {
        // see note on topDistance() above
        if (this.score().lineMode()) {
            return 0.0;
        }
        return this.staff(staffIdx).skyline().south().minDistance(s);
    }
    firstVisibleSysStaff() {
        for (let i = 0; i < this.m_staves.length; ++i) {
            if (this.m_staves[i].show()) {
                return i;
            }
        }
        return nidx;
    }
    lastVisibleSysStaff() {
        for (let i = this.m_staves.length - 1; i >= 0; --i) {
            if (this.m_staves[i].show()) {
                return i;
            }
        }
        return nidx;
    }
    minTop() {
        const si = this.firstVisibleSysStaff();
        const s = si === nidx ? null : this.staff(si);
        if (s) {
            return -s.skyline().north().max();
        }
        return 0.0;
    }
    minBottom() {
        const vb = this.vbox();
        if (vb) {
            return vb.absoluteFromSpatium(vb.bottomGap());
        }
        const si = this.lastVisibleSysStaff();
        const s = si === nidx ? null : this.staff(si);
        if (s) {
            return s.skyline().south().max() - s.bbox().height();
        }
        return 0.0;
    }
    spacerDistance(up) {
        const staff = up ? this.firstVisibleSysStaff() : this.lastVisibleSysStaff();
        if (staff === nidx) {
            return 0.0;
        }
        let dist = 0.0;
        for (const mb of this.measures()) {
            if (mb.isMeasure()) {
                const m = mb;
                const sp = up ? m.vspacerUp(staff) : m.vspacerDown(staff);
                if (sp) {
                    if (sp.spacerType() === SpacerType.FIXED) {
                        dist = sp.absoluteGap();
                        break;
                    }
                    else {
                        dist = Math.max(dist, sp.absoluteGap());
                    }
                }
            }
        }
        return dist;
    }
    upSpacer(staffIdx, prevDownSpacer) {
        if (staffIdx === nidx) {
            return null;
        }
        if (prevDownSpacer && (prevDownSpacer.spacerType() === SpacerType.FIXED)) {
            return prevDownSpacer;
        }
        let spacer = prevDownSpacer;
        for (const mb of this.measures()) {
            if (!(mb && mb.isMeasure())) {
                continue;
            }
            const sp = mb.vspacerUp(staffIdx);
            if (sp) {
                if (!spacer || ((spacer.spacerType() === SpacerType.UP) && (sp.gap().val() > spacer.gap().val()))) {
                    spacer = sp;
                }
            }
        }
        return spacer;
    }
    downSpacer(staffIdx) {
        if (staffIdx === nidx) {
            return null;
        }
        let spacer = null;
        for (const mb of this.measures()) {
            if (!(mb && mb.isMeasure())) {
                continue;
            }
            const sp = mb.vspacerDown(staffIdx);
            if (sp) {
                if (sp.spacerType() === SpacerType.FIXED) {
                    return sp;
                }
                else if (!spacer || (sp.gap().val() > spacer.gap().val())) {
                    spacer = sp;
                }
            }
        }
        return spacer;
    }
    firstNoteRestSegmentX(leading = false) {
        let margin = this.style().styleMM(Sid.headerToLineStartDistance);
        for (const mb of this.measures()) {
            if (mb.isMeasure()) {
                margin = mb.firstNoteRestSegmentX(leading);
                break;
            }
        }
        return margin;
    }
    endingXForOpenEndedLines() {
        const margin = this.style().styleMM(Sid.lineEndToBarlineDistance);
        const systemEndX = this.ldata().bbox().width();
        const lastMeas = this.lastMeasure();
        if (!lastMeas) {
            return systemEndX - margin;
        }
        return lastMeas.endingXForOpenEndedLines();
    }
    lastChordRest(track) {
        for (let i = this.m_ml.length - 1; i >= 0; --i) {
            if (this.m_ml[i].isMeasure()) {
                return this.m_ml[i].lastChordRest(track);
            }
        }
        return null;
    }
    firstChordRest(track) {
        for (const mb of this.m_ml) {
            if (mb.isMeasure()) {
                return mb.firstChordRest(track);
            }
        }
        return null;
    }
    hasFixedDownDistance() { return this.m_fixedDownDistance; }
    setFixedDownDistance(val) { this.m_fixedDownDistance = val; }
    firstVisibleStaffFrom(startStaffIdx) {
        for (let i = startStaffIdx; i < this.m_staves.length; ++i) {
            const s = this.score().staff(i);
            const ss = this.m_staves[i];
            if (s.show() && ss.show()) {
                return i;
            }
        }
        return nidx;
    }
    /** y: system relative; preferredStaff gets the whole space to the next staff (C++ default: invalid) */
    searchStaff(y, preferredStaff = nidx, spacingFactor = 0.5) {
        let i = 0;
        const nstaves = this.score().nstaves();
        for (; i < nstaves;) {
            const stff = this.m_staves[i];
            if (!stff.show() || !this.score().staff(i).show()) {
                ++i;
                continue;
            }
            let ni = i;
            for (;;) {
                ++ni;
                if (ni === nstaves || (this.m_staves[ni].show() && this.score().staff(ni).show())) {
                    break;
                }
            }
            let sy2;
            if (ni !== nstaves) {
                const nstaff = this.m_staves[ni];
                const s1y2 = stff.bbox().y() + stff.bbox().height();
                if (i === preferredStaff) {
                    sy2 = s1y2 + (nstaff.bbox().y() - s1y2);
                }
                else if (ni === preferredStaff) {
                    sy2 = s1y2;
                }
                else {
                    sy2 = s1y2 + (nstaff.bbox().y() - s1y2) * spacingFactor;
                }
            }
            else {
                sy2 = this.page().height() - this.pos().y();
            }
            if (y > sy2) {
                i = ni;
                continue;
            }
            break;
        }
        return i;
    }
    firstVisibleStaff() { return this.firstVisibleStaffFrom(0); }
    nextVisibleStaff(staffIdx) { return this.firstVisibleStaffFrom(staffIdx + 1); }
    prevVisibleStaff(startStaffIdx) {
        for (let i = startStaffIdx - 1; i >= 0; --i) {
            const s = this.score().staff(i);
            if (s.show() && this.m_staves[i].show()) {
                return i;
            }
        }
        return nidx;
    }
    lastVisibleStaff() {
        const nstaves = this.score().nstaves();
        for (let i = nstaves - 1; i >= 0; --i) {
            const staff = this.score().staff(i);
            if (staff.show() && this.m_staves[i].show()) {
                return i;
            }
        }
        return nidx;
    }
    distance() { return this.m_distance; }
    setDistance(d) { this.m_distance = d; }
    firstSysStaffOfPart(part) {
        let staffIdx = 0;
        for (const p of this.score().parts()) {
            if (p === part) {
                return staffIdx;
            }
            staffIdx += p.nstaves();
        }
        return nidx; // Part not found.
    }
    firstVisibleSysStaffOfPart(part) {
        const firstIdx = this.firstSysStaffOfPart(part);
        if (firstIdx === nidx) {
            return nidx;
        }
        for (let idx = firstIdx; idx < firstIdx + part.nstaves(); ++idx) {
            const s = this.staff(idx);
            if (s && s.show()) {
                return idx;
            }
        }
        return nidx; // No visible staves on this part.
    }
    lastSysStaffOfPart(part) {
        const firstIdx = this.firstSysStaffOfPart(part);
        if (firstIdx === nidx) {
            return nidx;
        }
        return firstIdx + part.nstaves() - 1;
    }
    lastVisibleSysStaffOfPart(part) {
        const firstStaffIdx = this.firstSysStaffOfPart(part);
        if (firstStaffIdx === nidx) {
            return nidx;
        }
        for (let idx = this.lastSysStaffOfPart(part); idx >= firstStaffIdx; --idx) {
            if (this.staff(idx).show()) {
                return idx;
            }
        }
        return nidx; // No visible staves on this part.
    }
    setBracketsXPosition(xPosition) {
        for (const b1 of this.m_brackets) {
            const bracketType = b1.bracketType();
            let lineWidthCorrection = 0.0;
            if (bracketType === BracketType.NORMAL || bracketType === BracketType.LINE) {
                lineWidthCorrection = this.style().styleMM(Sid.bracketWidth) / 2;
            }
            let xOffset = 0;
            for (const b2 of this.m_brackets) {
                if (!b2.bracketItem().visible()) {
                    continue;
                }
                const b1FirstStaffInB2 = (b1.firstStaff() >= b2.firstStaff() && b1.firstStaff() <= b2.lastStaff());
                const b1LastStaffInB2 = (b1.lastStaff() >= b2.firstStaff() && b1.lastStaff() <= b2.lastStaff());
                if (b1.column() > b2.column() && (b1FirstStaffInB2 || b1LastStaffInB2)) {
                    xOffset += b2.ldata().bracketWidth;
                }
            }
            const x = xPosition - xOffset - b1.ldata().bracketWidth + lineWidthCorrection;
            b1.mutldata().setPosX(x);
        }
    }
    getBracketsColumnsCount() {
        let columns = 0;
        for (const staff of this.score().staves()) {
            for (const bi of staff.brackets()) {
                columns = Math.max(columns, bi.column() + 1);
            }
        }
        return columns;
    }
    // TODO(port): staff visibility indicators
    isLocked() { return this.m_ml[0].isStartOfSystemLock(); }
    systemLock() { return this.m_ml[0].systemLock(); }
    lockIndicators() { return this.m_lockIndicators; }
    addLockIndicator(sli) {
        this.m_lockIndicators.push(sli);
    }
    deleteLockIndicators() {
        this.m_lockIndicators = [];
    }
}
