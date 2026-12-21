/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of CmdState of src/engraving/editing/cmd.h/.cpp: a module of its own because the DOM (Score) uses it and
 * cmd.ts adds the commands to Score (module augmentation).
 */
import { Fraction } from '../types/fraction.js';
import { LayoutFlag, UpdateMode, nidx } from '../types/types.js';
export { LayoutFlag, UpdateMode };
export class CmdState {
    layoutFlags = LayoutFlag.NO_FLAGS;
    excerptsChanged = false;
    instrumentsChanged = false;
    m_updateMode = UpdateMode.DoNothing;
    m_startTick = new Fraction(-1, 1); // start tick for mode LayoutTick
    m_endTick = new Fraction(-1, 1); // end tick for mode LayoutTick
    m_startStaff = nidx;
    m_endStaff = nidx;
    m_el = null;
    m_mb = null;
    m_oneElement = true;
    m_oneMeasureBase = true;
    m_locked = false;
    reset() {
        this.layoutFlags = LayoutFlag.NO_FLAGS;
        this.m_updateMode = UpdateMode.DoNothing;
        this.m_startTick = new Fraction(-1, 1);
        this.m_endTick = new Fraction(-1, 1);
        this.m_startStaff = nidx;
        this.m_endStaff = nidx;
        this.m_el = null;
        this.m_oneElement = true;
        this.m_mb = null;
        this.m_oneMeasureBase = true;
        this.m_locked = false;
    }
    updateMode() { return this.m_updateMode; }
    setUpdateMode(m) {
        if (m > this.m_updateMode) {
            this._setUpdateMode(m);
        }
    }
    _setUpdateMode(m) { this.m_updateMode = m; }
    layoutRange() { return this.m_updateMode === UpdateMode.Layout; }
    updateAll() { return this.m_updateMode >= UpdateMode.UpdateAll; }
    updateRange() { return this.m_updateMode === UpdateMode.Update; }
    setTick(t) {
        if (this.m_locked) {
            return;
        }
        if (this.m_startTick.eq(new Fraction(-1, 1)) || t.lt(this.m_startTick)) {
            this.m_startTick = t;
        }
        if (this.m_endTick.eq(new Fraction(-1, 1)) || t.gt(this.m_endTick)) {
            this.m_endTick = t;
        }
        this.setUpdateMode(UpdateMode.Layout);
    }
    setStaff(st) {
        if (this.m_locked || st === nidx) {
            return;
        }
        if (this.m_startStaff === nidx || st < this.m_startStaff) {
            this.m_startStaff = st;
        }
        if (this.m_endStaff === nidx || st > this.m_endStaff) {
            this.m_endStaff = st;
        }
    }
    setElement(e) {
        if (!e || this.m_el === e || this.m_locked) {
            return;
        }
        this.m_oneElement = !this.m_el;
        this.m_el = e;
        if (this.m_oneMeasureBase) {
            this.setMeasureBase(e.findMeasureBase());
        }
    }
    unsetElement(e) {
        if (this.m_el === e) {
            this.m_el = null;
        }
        if (this.m_mb === e) {
            this.m_mb = null;
        }
    }
    startTick() { return this.m_startTick; }
    endTick() { return this.m_endTick; }
    startStaff() { return this.m_startStaff; }
    endStaff() { return this.m_endStaff; }
    element() {
        if (this.m_oneElement) {
            return this.m_el;
        }
        if (this.m_oneMeasureBase) {
            return this.m_mb;
        }
        return null;
    }
    lock() { this.m_locked = true; }
    unlock() { this.m_locked = false; }
    setMeasureBase(mb) {
        if (!mb || this.m_mb === mb || this.m_locked) {
            return;
        }
        this.m_oneMeasureBase = !this.m_mb;
        this.m_mb = mb;
    }
}
