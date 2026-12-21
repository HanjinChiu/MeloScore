/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/compat/dummyelement.h/.cpp:
 * a tree of dummy elements used as temporary parents while reading
 */
import { Fraction } from '../types/fraction.js';
import { ElementType } from '../types/types.js';
import { EngravingItem } from '../dom/engravingitem.js';
import { Page } from '../dom/page.js';
import { System } from '../dom/system.js';
import { Measure } from '../dom/measure.js';
import { Segment, SegmentType } from '../dom/segment.js';
import { Chord } from '../dom/chord.js';
import { Note } from '../dom/note.js';
import { scoreDummyHooks } from '../dom/score.js';
export class DummyElement extends EngravingItem {
    m_page;
    m_system;
    m_measure;
    m_segment;
    m_chord;
    m_note;
    constructor(score) {
        super(ElementType.DUMMY, score);
        this.m_page = new Page(this);
        this.m_system = new System(this.m_page);
        this.m_measure = new Measure(this.m_system);
        this.m_segment = new Segment(this.m_measure, SegmentType.ChordRest, new Fraction(0, 1));
        this.m_chord = new Chord(this.m_segment);
        this.m_note = new Note(this.m_chord);
    }
    page() { return this.m_page; }
    system() { return this.m_system; }
    measure() { return this.m_measure; }
    segment() { return this.m_segment; }
    chord() { return this.m_chord; }
    note() { return this.m_note; }
}
const s_dummies = new WeakMap();
/** Score::dummy() */
export function scoreDummy(score) {
    let d = s_dummies.get(score);
    if (!d) {
        d = new DummyElement(score);
        s_dummies.set(score, d);
    }
    return d;
}
scoreDummyHooks.system = (score) => scoreDummy(score).system();
