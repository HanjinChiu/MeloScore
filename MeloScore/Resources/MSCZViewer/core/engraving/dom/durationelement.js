/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/durationelement.h/.cpp
 */
import { Fraction } from '../types/fraction.js';
import { EngravingItem, ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
export class DurationElement extends EngravingItem {
    m_duration = new Fraction(0, 1);
    m_tuplet = null;
    constructor(type, parent = null, f = ElementFlag.MOVABLE | ElementFlag.ON_STAFF) {
        super(type, parent, f);
    }
    /** C++ copy constructor: the tuplet is not copied */
    onCloned(original) {
        super.onCloned(original);
        this.m_tuplet = null;
    }
    measure() { return this.explicitParent(); }
    readAddTuplet(t) {
        this.setTuplet(t);
        t.add(this);
    }
    setTuplet(t) {
        if (this.m_tuplet) {
            this.m_tuplet.removeDurationElement(this);
        }
        this.m_tuplet = t;
        if (this.m_tuplet) {
            this.m_tuplet.addDurationElement(this);
        }
    }
    tuplet() { return this.m_tuplet; }
    topTuplet() {
        let t = this.tuplet();
        if (t) {
            while (t.tuplet()) {
                t = t.tuplet();
            }
        }
        return t;
    }
    beam() { return null; }
    globalTicks() {
        let f = this.m_duration;
        for (let t = this.tuplet(); t; t = t.tuplet()) {
            f = f.div(t.ratio());
        }
        return f;
    }
    timeStretchFactor() {
        const nominalDuration = this.m_duration.ticks();
        const actualDuration = this.actualTicks().ticks();
        return actualDuration / nominalDuration;
    }
    actualTicksAt(tick) {
        return this.globalTicks().div(this.staff().timeStretch(tick));
    }
    actualTicks() { return this.actualTicksAt(this.tick()); }
    endTick() { return this.tick().plus(this.actualTicks()); }
    ticks() { return this.m_duration; }
    setTicks(f) { this.m_duration = f; }
    getProperty(propertyId) {
        if (propertyId === Pid.DURATION) {
            return this.m_duration;
        }
        return super.getProperty(propertyId);
    }
    setProperty(propertyId, v) {
        if (propertyId === Pid.DURATION) {
            this.setTicks(v);
            return true;
        }
        return super.setProperty(propertyId, v);
    }
}
