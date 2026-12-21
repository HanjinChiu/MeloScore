/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/sig.h/.cpp
 */
import { SortedMap } from '../../framework/global/sortedmap.js';
import { Constants } from '../types/constants.js';
import { Fraction } from '../types/fraction.js';
export function ticks_beat(n) {
    return Math.trunc((Constants.DIVISION * 4) / n);
}
function ticks_measure(f) {
    return Math.trunc((Constants.DIVISION * 4 * f.numerator()) / f.denominator());
}
export var BeatType;
(function (BeatType) {
    BeatType[BeatType["DOWNBEAT"] = 0] = "DOWNBEAT";
    BeatType[BeatType["COMPOUND_STRESSED"] = 1] = "COMPOUND_STRESSED";
    BeatType[BeatType["SIMPLE_STRESSED"] = 2] = "SIMPLE_STRESSED";
    BeatType[BeatType["COMPOUND_UNSTRESSED"] = 3] = "COMPOUND_UNSTRESSED";
    BeatType[BeatType["SIMPLE_UNSTRESSED"] = 4] = "SIMPLE_UNSTRESSED";
    BeatType[BeatType["COMPOUND_SUBBEAT"] = 5] = "COMPOUND_SUBBEAT";
    BeatType[BeatType["SUBBEAT"] = 6] = "SUBBEAT";
})(BeatType || (BeatType = {}));
export class TimeSigFrac extends Fraction {
    static from(f) { return new TimeSigFrac(f.numerator(), f.denominator()); }
    isCompound() { return this.numerator() > 3 && this.numerator() % 3 === 0; }
    // isBeatedCompound? Note: Conductors will beat the simple unit at slow tempos (<60 compound units per minute)
    // However, the meter is still considered to be compound (at least for our purposes).
    isBeatedCompound(tempo) { return this.tempo2beatsPerMinute(tempo) >= 60.0; }
    tempo2beatsPerMinute(tempo) { return tempo * this.denominator() * 15.0 / this.dUnitsPerBeat(); }
    beatsPerMinute2tempo(bpm) { return bpm * this.dUnitsPerBeat() / (15.0 * this.denominator()); }
    dUnitTicks() { return Math.trunc((4 * Constants.DIVISION) / this.denominator()); }
    ticksPerMeasure() { return this.numerator() * this.dUnitTicks(); }
    dUnitsPerBeat() { return this.isCompound() ? 3 : 1; }
    beatTicks() { return this.dUnitTicks() * this.dUnitsPerBeat(); }
    beatsPerMeasure() { return Math.trunc(this.numerator() / this.dUnitsPerBeat()); }
    isTriple() { return this.beatsPerMeasure() % 3 === 0; }
    isDuple() { return this.beatsPerMeasure() % 2 === 0; } // note: always test isTriple() first
    ticksPastDUnit(rtick) { return rtick % this.dUnitTicks(); }
    ticksToNextDUnit(rtick) { return this.dUnitTicks() - this.ticksPastDUnit(rtick); }
    ticksPastBeat(rtick) { return rtick % this.beatTicks(); }
    ticksToNextBeat(rtick) { return this.beatTicks() - this.ticksPastBeat(rtick); }
    rtick2beatType(rtick) {
        if (rtick === 0) {
            return BeatType.DOWNBEAT; // note: only return DOWNBEAT for rtick = 0, not for rtick = measureTicks,
        }
        if (rtick % this.dUnitTicks() !== 0) {
            return BeatType.SUBBEAT;
        }
        if (this.isCompound()) {
            if (rtick % this.beatTicks() !== 0) {
                return BeatType.COMPOUND_SUBBEAT;
            }
        }
        const beatNum = Math.trunc(rtick / this.beatTicks());
        let stressBeat = 0;
        if (this.isTriple()) {
            stressBeat = 3;
        }
        else if (this.isDuple()) {
            stressBeat = 2;
        }
        else {
            stressBeat = Math.trunc((this.numerator() + 1) / 2); // Assumes 5/4 timeSig = (3+2)/4. (The same assumption is used for beaming)
        }
        if (stressBeat && beatNum % stressBeat === 0) {
            return this.isCompound() ? BeatType.COMPOUND_STRESSED : BeatType.SIMPLE_STRESSED;
        }
        return this.isCompound() ? BeatType.COMPOUND_UNSTRESSED : BeatType.SIMPLE_UNSTRESSED;
    }
    subbeatTicks(level) {
        let subbeatTicks = this.dUnitTicks();
        while (level > 0) {
            subbeatTicks = Math.trunc(subbeatTicks / 2);
            level--;
        }
        return subbeatTicks;
    }
    maxSubbeatLevel() {
        let level = 0;
        let subbeatTicks = this.dUnitTicks();
        while (subbeatTicks % 2 === 0) {
            subbeatTicks /= 2;
            level++;
        }
        return level;
    }
    /** returns negative value if not on a well-defined subbeat */
    rtick2subbeatLevel(rtick) {
        let level = 0;
        let subbeatTicks = this.dUnitTicks();
        let remainder = rtick % subbeatTicks;
        while (remainder !== 0) {
            level++;
            if (subbeatTicks % 2 !== 0) {
                return -level; // further sub-division would split measure into chunks of unequal length.
            }
            subbeatTicks /= 2;
            remainder %= subbeatTicks;
        }
        return level;
    }
    ticksPastSubbeat(rtick, level) { return rtick % this.subbeatTicks(level); }
    ticksToNextSubbeat(rtick, level) { return this.subbeatTicks(level) - this.ticksPastSubbeat(rtick, level); }
    /** range is exclusive; returns [strongest, dUnitsCrossed, subbeatTick] */
    strongestBeatInRange(rtick1, rtick2, saveLast = false) {
        let strongest = BeatType.SUBBEAT;
        let dUnitsCrossed = 0;
        let subbeatTick = 0;
        for (let rtick = rtick1 + this.ticksToNextDUnit(rtick1); rtick < rtick2; rtick += this.dUnitTicks()) {
            dUnitsCrossed++;
            const type = this.rtick2beatType(rtick);
            if (type < strongest + (saveLast ? 1 : 0)) { // "<" behaves like "<=" if saveLast is true
                strongest = type;
                subbeatTick = rtick;
            }
        }
        return [strongest, dUnitsCrossed, subbeatTick];
    }
    /** range is exclusive; returns [level, subbeatTick] */
    strongestSubbeatLevelInRange(rtick1, rtick2) {
        for (let level = 0, subbeatTicks = this.dUnitTicks();;) {
            const n = Math.trunc(rtick1 / subbeatTicks);
            const m = Math.trunc((rtick2 - 1) / subbeatTicks); // -1 to make the range exclusive
            if (m > n) {
                return [level, m * subbeatTicks];
            }
            level++;
            if (subbeatTicks % 2 !== 0) {
                return [-level, 0]; // further sub-division would split measure into chunks of unequal length.
            }
            subbeatTicks /= 2;
        }
    }
}
export class SigEvent {
    m_timesig;
    m_nominal;
    m_bar;
    constructor(s = new Fraction(0, 0), ss, bar = 0) {
        this.m_timesig = TimeSigFrac.from(s);
        this.m_nominal = TimeSigFrac.from(ss ?? s);
        this.m_bar = bar;
    }
    valid() { return this.m_timesig.isValid(); }
    timesig() { return this.m_timesig; }
    setTimesig(f) { this.m_timesig = TimeSigFrac.from(f); }
    nominal() { return this.m_nominal; }
    setNominal(f) { this.m_nominal = TimeSigFrac.from(f); }
    bar() { return this.m_bar; }
    setBar(val) { this.m_bar = val; }
}
export class TimeSigMap extends SortedMap {
    static DEFAULT_TIME_SIGNATURE = new TimeSigFrac(4, 4);
    addSig(tick, ev) {
        this.set(tick, ev instanceof SigEvent ? ev : new SigEvent(ev));
        this.normalize();
    }
    del(tick) {
        this.erase(tick);
        this.normalize();
    }
    clearRange(tick1, tick2) {
        const first = this.lowerBound(tick1);
        const last = this.lowerBound(tick2);
        if (first === last) {
            return;
        }
        this.eraseRange(first, last);
        this.normalize();
    }
    normalize() {
        let tick = 0;
        let bar = new Fraction(0, 1);
        let tm = ticks_measure(new TimeSigFrac(4, 4));
        for (let i = 0; i < this.size(); ++i) {
            const e = this.valueAt(i);
            bar = bar.plus(new Fraction(this.keyAt(i) - tick, tm).reduced());
            e.setBar(Math.trunc(bar.numerator() / bar.denominator()));
            tick = this.keyAt(i);
            tm = ticks_measure(e.timesig());
        }
    }
    timesig(tick) {
        const t = tick instanceof Fraction ? tick.ticks() : tick;
        if (this.empty()) {
            return new SigEvent(TimeSigMap.DEFAULT_TIME_SIGNATURE);
        }
        let i = this.upperBound(t);
        if (i !== 0) {
            --i;
        }
        return this.valueAt(i);
    }
    /** returns [bar, beat, tick] */
    tickValues(t) {
        if (this.empty()) {
            return [0, 0, 0];
        }
        let e = this.upperBound(t);
        if (e === 0) {
            return [0, 0, 0];
        }
        --e;
        const ev = this.valueAt(e);
        const delta = t - this.keyAt(e);
        const ticksB = ticks_beat(ev.timesig().denominator()); // ticks in beat
        const ticksM = ticksB * ev.timesig().numerator(); // ticks in measure (bar)
        if (ticksM === 0) {
            return [0, 0, 0];
        }
        const bar = ev.bar() + Math.trunc(delta / ticksM);
        const rest = delta % ticksM;
        return [bar, Math.trunc(rest / ticksB), rest % ticksB];
    }
    bar2tick(bar, beat) {
        let e = 0;
        for (; e < this.size(); ++e) {
            if (bar < this.valueAt(e).bar()) {
                break;
            }
        }
        if (this.empty() || e === 0) {
            return 0;
        }
        --e; // current TimeSigMap value
        const ev = this.valueAt(e);
        const ticksB = ticks_beat(ev.timesig().denominator()); // ticks per beat
        const ticksM = ticksB * ev.timesig().numerator(); // bar length in ticks
        return this.keyAt(e) + (bar - ev.bar()) * ticksM + ticksB * beat;
    }
}
