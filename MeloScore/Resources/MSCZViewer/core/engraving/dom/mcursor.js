/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/mcursor.h/.cpp: creates simple scores (used by MuseScore's tests)
 */
import { Fraction } from '../types/fraction.js';
import { ElementType, VOICES } from '../types/types.js';
import { DefaultStyle } from '../style/defaultstyle.js';
import { Factory } from './factory.js';
import { MasterScore } from './masterscore.js';
import { Part } from './part.js';
import { SegmentType } from './segment.js';
import { SigEvent } from './sig.js';
import { searchTemplate } from './instrtemplate.js';
import { TimeSigType } from './timesig.js';
export class MCursor {
    m_score;
    m_track = 0;
    m_tick = new Fraction(0, 1);
    m_sig = new Fraction(4, 4);
    constructor(s = null) {
        this.m_score = s;
        this.move(0, new Fraction(0, 1));
    }
    score() { return this.m_score; }
    setScore(s) { this.m_score = s; }
    setTimeSig(f) { this.m_sig = f; }
    createMeasures() {
        const score = this.m_score;
        for (;;) {
            let tick = new Fraction(0, 1);
            let measure = score.lastMeasure();
            if (measure) {
                tick = measure.endTick();
                if (tick.gt(this.m_tick)) {
                    break;
                }
            }
            measure = Factory.createItem(ElementType.MEASURE, score.dummySystem());
            measure.setTick(tick);
            measure.setTimesig(this.m_sig);
            measure.setTicks(this.m_sig);
            score.measures().append(measure);
        }
    }
    addChord(pitch, duration) {
        this.createMeasures();
        const score = this.m_score;
        const measure = score.tick2measure(this.m_tick);
        const segment = measure.getSegment(SegmentType.ChordRest, this.m_tick);
        let chord = segment.element(this.m_track);
        if (!chord) {
            chord = Factory.createItem(ElementType.CHORD, segment);
            chord.setTrack(this.m_track);
            chord.setDurationType(duration);
            chord.setTicks(duration.fraction());
            segment.add(chord);
        }
        const note = Factory.createItem(ElementType.NOTE, chord);
        chord.add(note);
        note.setPitch(pitch);
        note.setTpcFromPitch();
        this.m_tick = this.m_tick.plus(duration.ticks());
        return chord;
    }
    addKeySig(key) {
        this.createMeasures();
        const score = this.m_score;
        const measure = score.tick2measure(this.m_tick);
        const segment = measure.getSegment(SegmentType.KeySig, this.m_tick);
        const n = score.nstaves();
        for (let i = 0; i < n; ++i) {
            const ks = Factory.createItem(ElementType.KEYSIG, segment);
            ks.setKey(key);
            ks.setTrack(i * VOICES);
            segment.add(ks);
        }
    }
    addTimeSig(f) {
        this.createMeasures();
        const score = this.m_score;
        const measure = score.tick2measure(this.m_tick);
        const segment = measure.getSegment(SegmentType.TimeSig, this.m_tick);
        let ts = null;
        for (let i = 0; i < score.nstaves(); ++i) {
            ts = Factory.createItem(ElementType.TIMESIG, segment);
            ts.setSig(f, TimeSigType.NORMAL);
            ts.setTrack(i * VOICES);
            segment.add(ts);
        }
        score.sigmap().addSig(this.m_tick.ticks(), new SigEvent(f));
        return ts;
    }
    /** C++ createScore(iocCtx, name): ScoreAccess::createMasterScoreWithBaseStyle (the name is not used) */
    createScore(_name = '') {
        this.m_score = new MasterScore();
        this.m_score.setStyle(DefaultStyle.baseStyle().clone());
        this.move(0, new Fraction(0, 1));
    }
    move(t, tick) {
        this.m_track = t;
        this.m_tick = tick;
    }
    addPart(instrument) {
        const score = this.m_score;
        const part = new Part(score);
        const staff = Factory.createStaff(part);
        const it = searchTemplate(instrument);
        if (!it) {
            return;
        }
        part.initFromInstrTemplate(it);
        staff.init(it, null, 0);
        score.appendPart(part);
        score.insertStaff(staff, 0);
    }
}
