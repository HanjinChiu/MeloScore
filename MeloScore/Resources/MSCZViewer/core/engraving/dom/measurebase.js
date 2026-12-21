/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/measurebase.h/.cpp
 */
import { SortedMap } from '../../framework/global/sortedmap.js';
import { Fraction } from '../types/fraction.js';
import { ElementType, LayoutBreakType, nidx } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { EngravingItem, ElementFlag, itemFactories } from './engravingitem.js';
import { Pid } from './property.js';
export var Repeat;
(function (Repeat) {
    Repeat[Repeat["NONE"] = 0] = "NONE";
    Repeat[Repeat["END"] = 1] = "END";
    Repeat[Repeat["START"] = 2] = "START";
    Repeat[Repeat["MEASURE"] = 4] = "MEASURE";
    Repeat[Repeat["JUMP"] = 8] = "JUMP";
})(Repeat || (Repeat = {}));
export class MeasureBase extends EngravingItem {
    m_len = new Fraction(0, 1); // actual length of measure
    m_el = []; // Measure(/tick) relative -elements: with defined start time
    m_next = null;
    m_prev = null;
    m_tick = new Fraction(0, 1);
    m_no = 0; // Measure number, counting from zero
    m_noOffset = 0; // Offset to measure number
    constructor(type, parent) {
        super(type, parent);
        this.setIrregular(true);
    }
    system() { return this.explicitParent(); }
    prevNonVBoxSystem() {
        const mmRests = this.score().style().styleB(Sid.createMultiMeasureRests);
        const curSystem = this.system();
        if (!curSystem) {
            return null;
        }
        let prevSystem = curSystem;
        for (let mb = this; mb && prevSystem === curSystem; mb = mmRests ? mb.prevMM() : mb.prev()) {
            if (mb.isMeasure() || mb.isHBox()) {
                prevSystem = mb.system();
            }
            else {
                return null;
            }
        }
        return prevSystem !== curSystem ? prevSystem : null;
    }
    nextNonVBoxSystem() {
        const mmRests = this.score().style().styleB(Sid.createMultiMeasureRests);
        const curSystem = this.system();
        if (!curSystem) {
            return null;
        }
        let nextSystem = curSystem;
        for (let mb = this; mb && nextSystem === curSystem; mb = mmRests ? mb.nextMM() : mb.next()) {
            if (mb.isMeasure() || mb.isHBox()) {
                nextSystem = mb.system();
            }
            else {
                return null;
            }
        }
        return nextSystem !== curSystem ? nextSystem : null;
    }
    scanElements(func) {
        if (this.isMeasure()) {
            for (const e of this.m_el) {
                const staffIdx = e.staffIdx();
                if ((e.track() === nidx) || e.systemFlag() || this.visible(staffIdx)) {
                    e.scanElements(func);
                }
            }
        }
        else {
            for (const e of this.m_el) {
                e.scanElements(func);
            }
        }
        if (this.isBox()) {
            func(this);
        }
    }
    next() { return this.m_next; }
    setNext(e) { this.m_next = e; }
    prev() { return this.m_prev; }
    setPrev(e) { this.m_prev = e; }
    nextMM() {
        if (this.m_next
            && this.m_next.isMeasure()
            && this.style().styleB(Sid.createMultiMeasureRests)
            && this.m_next.hasMMRest()) {
            return this.m_next.mmRest();
        }
        return this.m_next;
    }
    prevMM() {
        if (this.m_prev
            && this.m_prev.isMeasure()
            && this.style().styleB(Sid.createMultiMeasureRests)) {
            return this.m_prev.coveringMMRestOrThis();
        }
        return this.m_prev;
    }
    triggerLayout() {
        // for measurebases within other measurebases (e.g., hbox within vbox), use top level
        const mb = this.top();
        // avoid triggering layout before getting added to a score
        if (mb.prev() || mb.next()) {
            this.score().setLayout(mb.tick(), nidx, mb);
        }
    }
    top() {
        let mb = this;
        while (mb.explicitParent()) {
            if (mb.explicitParent().isMeasureBase()) {
                mb = mb.explicitParent();
            }
            else {
                break;
            }
        }
        return mb;
    }
    nextMeasure() {
        let m = this.m_next;
        for (;;) {
            if (m === null || m.isMeasure()) {
                break;
            }
            m = m.m_next;
        }
        return m;
    }
    prevMeasure() {
        let m = this.prev();
        while (m) {
            if (m.isMeasure()) {
                return m;
            }
            m = m.prev();
        }
        return null;
    }
    nextMeasureMM() {
        const mm = this.nextMeasure();
        if (mm && this.style().styleB(Sid.createMultiMeasureRests) && mm.hasMMRest()) {
            return mm.mmRest();
        }
        return mm;
    }
    prevMeasureMM() {
        const m = this.prevMeasure();
        if (m) {
            return m.coveringMMRestOrThis();
        }
        return null;
    }
    el() { return this.m_el; }
    /**
     * we're trying to find the MeasureBase that determines
     * if the next one after this starts a new section
     */
    mbWithPrecedingSectionBreak() {
        let mb = this;
        while (mb && !mb.isMeasure() && !mb.sectionBreak()) {
            mb = mb.prev();
        }
        return mb;
    }
    /** the linked measure base in the score (a frame) or the measure at the tick (useNextMeasureFallback for frames) */
    getInScore(score, useNextMeasureFallback) {
        let newMB = null;
        if (!this.isMeasure() && !this.excludeFromOtherParts()) {
            for (const e of this.linkList()) {
                if (e.score() === score) {
                    newMB = e;
                    break;
                }
            }
        }
        if (this.isMeasure() || (!newMB && useNextMeasureFallback)) {
            newMB = score.tick2measure(this.tick());
        }
        // C++: LOGD("measure base not found in score")
        return newMB;
    }
    sectionBreakElement() {
        if (this.sectionBreak()) {
            for (const e of this.el()) {
                if (e.isLayoutBreak() && e.isSectionBreak()) {
                    return e;
                }
            }
        }
        return null;
    }
    moveTicks(diff) { this.setTick(this.tick().plus(diff)); }
    add(e) {
        if (e.explicitParent() !== this) {
            e.setParent(this);
        }
        if (e.isLayoutBreak()) {
            const b = e;
            switch (b.layoutBreakType()) {
                case LayoutBreakType.PAGE:
                    this.setPageBreak(true);
                    this.setLineBreak(false);
                    this.setNoBreak(false);
                    break;
                case LayoutBreakType.LINE:
                    this.setPageBreak(false);
                    this.setLineBreak(true);
                    this.setSectionBreak(false);
                    this.setNoBreak(false);
                    break;
                case LayoutBreakType.SECTION:
                    this.setLineBreak(false);
                    this.setSectionBreak(true);
                    this.setNoBreak(false);
                    break;
                case LayoutBreakType.NOBREAK:
                    this.setPageBreak(false);
                    this.setLineBreak(false);
                    this.setSectionBreak(false);
                    this.setNoBreak(true);
                    break;
            }
        }
        this.m_el.push(e);
        e.added();
    }
    remove(el) {
        if (el.isLayoutBreak()) {
            const lb = el;
            switch (lb.layoutBreakType()) {
                case LayoutBreakType.PAGE:
                    this.setPageBreak(false);
                    break;
                case LayoutBreakType.LINE:
                    this.setLineBreak(false);
                    break;
                case LayoutBreakType.SECTION:
                    this.setSectionBreak(false);
                    this.score().setPause(this.endTick(), 0);
                    break;
                case LayoutBreakType.NOBREAK:
                    this.setNoBreak(false);
                    break;
            }
        }
        const i = this.m_el.indexOf(el);
        if (i >= 0) {
            this.m_el.splice(i, 1);
            el.removed();
        }
    }
    tick() {
        const mb = this.top();
        return mb ? mb.m_tick : new Fraction(-1, 1);
    }
    setTick(f) { this.m_tick = f; }
    ticks() { return this.m_len; }
    setTicks(f) { this.m_len = f; }
    endTick() { return this.m_tick.plus(this.m_len); }
    pause() {
        const layoutBreak = this.sectionBreakElement();
        return layoutBreak ? layoutBreak.pause() : 0.0;
    }
    getProperty(id) {
        switch (id) {
            case Pid.REPEAT_END:
                return this.repeatEnd();
            case Pid.REPEAT_START:
                return this.repeatStart();
            case Pid.REPEAT_JUMP:
                return this.repeatJump();
            case Pid.NO_OFFSET:
                return this.noOffset();
            case Pid.IRREGULAR:
                return this.irregular();
            default:
                return super.getProperty(id);
        }
    }
    setProperty(id, value) {
        switch (id) {
            case Pid.REPEAT_END:
                this.setRepeatEnd(!!value);
                break;
            case Pid.REPEAT_START:
                this.setRepeatStart(!!value);
                break;
            case Pid.REPEAT_JUMP:
                this.setRepeatJump(!!value);
                break;
            case Pid.NO_OFFSET:
                this.setNoOffset(value);
                break;
            case Pid.IRREGULAR:
                this.setIrregular(!!value);
                break;
            default:
                return super.setProperty(id, value);
        }
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.REPEAT_END:
            case Pid.REPEAT_START:
            case Pid.REPEAT_JUMP:
                return false;
            default:
                return super.propertyDefault(propertyId);
        }
    }
    clearElements() { this.m_el = []; }
    takeElements() {
        const l = this.m_el;
        this.m_el = [];
        return l;
    }
    no() { return this.m_no; }
    setNo(n) { this.m_no = n; }
    noOffset() { return this.m_noOffset; }
    setNoOffset(n) { this.m_noOffset = n; }
    repeatEnd() { return this.flag(ElementFlag.REPEAT_END); }
    setRepeatEnd(v) { this.setFlag(ElementFlag.REPEAT_END, v); }
    repeatStart() { return this.flag(ElementFlag.REPEAT_START); }
    setRepeatStart(v) { this.setFlag(ElementFlag.REPEAT_START, v); }
    repeatJump() { return this.flag(ElementFlag.REPEAT_JUMP); }
    setRepeatJump(v) { this.setFlag(ElementFlag.REPEAT_JUMP, v); }
    irregular() { return this.flag(ElementFlag.IRREGULAR); }
    setIrregular(v) { this.setFlag(ElementFlag.IRREGULAR, v); }
    /** remove unneeded layout breaks */
    cleanupLayoutBreaks(undo) {
        const toDelete = [];
        for (const e of this.el()) {
            if (e.isLayoutBreak()) {
                switch (e.layoutBreakType()) {
                    case LayoutBreakType.LINE:
                        if (!this.lineBreak()) {
                            toDelete.push(e);
                        }
                        break;
                    case LayoutBreakType.PAGE:
                        if (!this.pageBreak()) {
                            toDelete.push(e);
                        }
                        break;
                    case LayoutBreakType.SECTION:
                        if (!this.sectionBreak()) {
                            toDelete.push(e);
                        }
                        break;
                    case LayoutBreakType.NOBREAK:
                        if (!this.noBreak()) {
                            toDelete.push(e);
                        }
                        break;
                }
            }
        }
        for (const e of toDelete) {
            if (undo) {
                this.score().undoRemoveElement(e);
            }
            else {
                const i = this.el().indexOf(e);
                if (i >= 0) {
                    this.el().splice(i, 1);
                }
            }
        }
    }
    undoSetBreak(v, type) {
        switch (type) {
            case LayoutBreakType.LINE:
                if (this.lineBreak() === v) {
                    return;
                }
                this.setLineBreak(v);
                break;
            case LayoutBreakType.PAGE:
                if (this.pageBreak() === v) {
                    return;
                }
                if (v && this.lineBreak()) {
                    this.setLineBreak(false);
                }
                this.setPageBreak(v);
                break;
            case LayoutBreakType.SECTION:
                if (this.sectionBreak() === v) {
                    return;
                }
                if (v && this.lineBreak()) {
                    this.setLineBreak(false);
                }
                this.setSectionBreak(v);
                break;
            case LayoutBreakType.NOBREAK:
                if (this.noBreak() === v) {
                    return;
                }
                if (v) {
                    this.setLineBreak(false);
                    this.setPageBreak(false);
                    this.setSectionBreak(false);
                }
                this.setNoBreak(v);
                break;
        }
        if (v) {
            const m = this;
            const mb = (this.isMeasure() && m.isMMRest()) ? m.mmRestLast() : this;
            const lb = itemFactories.createItem(ElementType.LAYOUT_BREAK, mb);
            lb.setLayoutBreakType(type);
            lb.setTrack(0);
            lb.setParent(mb);
            this.score().undoAddElement(lb);
        }
        this.cleanupLayoutBreaks(true);
    }
    lineBreak() { return this.flag(ElementFlag.LINE_BREAK); }
    setLineBreak(v) { this.setFlag(ElementFlag.LINE_BREAK, v); }
    pageBreak() { return this.flag(ElementFlag.PAGE_BREAK); }
    setPageBreak(v) { this.setFlag(ElementFlag.PAGE_BREAK, v); }
    sectionBreak() { return this.flag(ElementFlag.SECTION_BREAK); }
    setSectionBreak(v) { this.setFlag(ElementFlag.SECTION_BREAK, v); }
    noBreak() { return this.flag(ElementFlag.NO_BREAK); }
    setNoBreak(v) { this.setFlag(ElementFlag.NO_BREAK, v); }
    hasCourtesyKeySig() { return this.flag(ElementFlag.COURTESY_KEYSIG); }
    setHasCourtesyKeySig(v) { this.setFlag(ElementFlag.COURTESY_KEYSIG, v); }
    hasCourtesyTimeSig() { return this.flag(ElementFlag.COURTESY_TIMESIG); }
    setHasCourtesyTimeSig(v) { this.setFlag(ElementFlag.COURTESY_TIMESIG, v); }
    hasCourtesyClef() { return this.flag(ElementFlag.COURTESY_CLEF); }
    setHasCourtesyClef(v) { this.setFlag(ElementFlag.COURTESY_CLEF, v); }
    endOfMeasureChange() { return this.flag(ElementFlag.END_OF_MEASURE_CHANGE); }
    setEndOfMeasureChange(val) { this.setFlag(ElementFlag.END_OF_MEASURE_CHANGE, val); }
    computeMinWidth() { }
    index() {
        let idx = 0;
        let m = this.score().first();
        let mmRestFirst = null;
        if (this.isMeasure() && this.isMMRest()) {
            mmRestFirst = this.mmRestFirst();
        }
        while (m) {
            if (m === this || m === mmRestFirst) {
                return idx;
            }
            m = m.next();
            ++idx;
        }
        return -1;
    }
    measureIndex() {
        let idx = 0;
        let m = this.score().firstMeasure();
        let mmRestFirst = null;
        if (this.isMeasure() && this.isMMRest()) {
            mmRestFirst = this.mmRestFirst();
        }
        while (m) {
            if (m === this || m === mmRestFirst) {
                return idx;
            }
            m = m.next();
            if (m && m.isMeasure()) {
                ++idx;
            }
        }
        return -1;
    }
    isBefore(other) {
        if (other && !other.isMeasureBase()) {
            return super.isBefore(other);
        }
        return this.isBeforeMeasureBase(other);
    }
    isBeforeMeasureBase(other) {
        if (this === other) {
            return false;
        }
        const otherTick = other.tick();
        if (!otherTick.eq(this.m_tick)) {
            return this.m_tick.lt(otherTick);
        }
        if (this.isMeasure() && other.isMeasure()) {
            // Let's set by convention that the mmRest isBefore the underlying measure.
            return this.isMMRest();
        }
        const otherIsMMRest = other.isMeasure() && other.isMMRest();
        for (let mb = otherIsMMRest ? this.nextMM() : this.next(); mb && mb.tick().eq(this.m_tick); mb = otherIsMMRest ? mb.nextMM() : mb.next()) {
            if (mb === other) {
                return true;
            }
        }
        return false;
    }
    isBeforeOrEqual(other) { return other === this || this.isBefore(other); }
    isAfter(other) { return !this.isBeforeOrEqual(other); }
    isAfterOrEqual(other) { return !this.isBefore(other); }
    systemLock() {
        return this.score().systemLocks().lockContaining(this);
    }
    isStartOfSystemLock() {
        return this.score().systemLocks().lockStartingAt(this) !== null;
    }
    isEndOfSystemLock() {
        const lock = this.systemLock();
        return !!lock && lock.endMB() === this;
    }
}
export class MeasureBaseList {
    m_size = 0;
    m_first = null;
    m_last = null;
    m_tickIndex = new SortedMap(true);
    first() { return this.m_first; }
    last() { return this.m_last; }
    size() { return this.m_size; }
    empty() { return this.m_size === 0; }
    clear() {
        this.m_first = null;
        this.m_last = null;
        this.m_size = 0;
        this.m_tickIndex.clear();
    }
    push_back(m) {
        ++this.m_size;
        if (this.m_last) {
            this.m_last.setNext(m);
            m.setPrev(this.m_last);
            m.setNext(null);
        }
        else {
            this.m_first = m;
            m.setPrev(null);
            m.setNext(null);
        }
        this.m_last = m;
    }
    push_front(m) {
        ++this.m_size;
        if (this.m_first) {
            this.m_first.setPrev(m);
            m.setNext(this.m_first);
            m.setPrev(null);
        }
        else {
            this.m_last = m;
            m.setPrev(null);
            m.setNext(null);
        }
        this.m_first = m;
    }
    add(m) {
        const el = m.next();
        if (!el) {
            this.append(m);
            return;
        }
        if (el === this.m_first) {
            this.push_front(m);
            return;
        }
        ++this.m_size;
        m.setPrev(el.prev());
        el.prev().setNext(m);
        el.setPrev(m);
    }
    /** insert the linked range fm..lm (fm.prev() and lm.next() are set); the tick index is updated by setUpTempoMap() */
    insert(fm, lm) {
        for (let m = fm; m !== lm; m = m.next()) {
            ++this.m_size;
        }
        ++this.m_size;
        const pm = fm.prev();
        if (pm) {
            pm.setNext(fm);
        }
        else {
            this.m_first = fm;
        }
        const nm = lm.next();
        if (nm) {
            nm.setPrev(lm);
        }
        else {
            this.m_last = lm;
        }
    }
    /** C++ remove(MeasureBase*, MeasureBase*): remove the range fm..lm */
    removeRange(fm, lm) {
        for (let m = fm; m !== lm; m = m.next()) {
            --this.m_size;
        }
        --this.m_size;
        const pm = fm.prev();
        const nm = lm.next();
        if (pm) {
            pm.setNext(nm);
        }
        else {
            this.m_first = nm;
        }
        if (nm) {
            nm.setPrev(pm);
        }
        else {
            this.m_last = pm;
        }
    }
    remove(m) {
        --this.m_size;
        if (m.prev()) {
            m.prev().setNext(m.next());
        }
        else {
            this.m_first = m.next();
        }
        if (m.next()) {
            m.next().setPrev(m.prev());
        }
        else {
            this.m_last = m.prev();
        }
    }
    append(m) {
        this.push_back(m);
        this.m_tickIndex.insert(m.tick().ticks(), m);
    }
    measureByTick(tick) {
        if (this.empty() || tick > this.m_last.endTick().ticks()) {
            return null;
        }
        let it = this.m_tickIndex.upperBound(tick);
        if (it === 0) {
            const mb = this.m_tickIndex.valueAt(0);
            return mb.isMeasure() ? mb : null;
        }
        --it;
        for (;; --it) {
            const mb = this.m_tickIndex.valueAt(it);
            if (it === 0) {
                return mb.isMeasure() ? mb : null;
            }
            if (!mb) {
                break;
            }
            if (mb.isMeasure()) {
                return mb;
            }
        }
        return null;
    }
    measureBasesAtTick(tick) {
        if (this.empty() || tick > this.m_last.endTick().ticks()) {
            return [];
        }
        const result = [];
        for (let i = this.m_tickIndex.lowerBound(tick); i < this.m_tickIndex.size() && this.m_tickIndex.keyAt(i) === tick; ++i) {
            result.push(this.m_tickIndex.valueAt(i));
        }
        return result;
    }
    updateTickIndex() {
        this.m_tickIndex.clear();
        for (let mb = this.m_first; mb; mb = mb.next()) {
            this.m_tickIndex.insert(mb.tick().ticks(), mb);
        }
    }
}
