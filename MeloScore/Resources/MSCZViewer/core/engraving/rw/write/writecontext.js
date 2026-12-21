/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/rw/write/writecontext.h/.cpp
 *
 */
import { Fraction } from '../../types/fraction.js';
import { nidx } from '../../types/types.js';
export class WriteContext {
    m_score;
    m_curTick = new Fraction(0, 1); // used to optimize output
    m_tickDiff = new Fraction(0, 1);
    m_curTrack = nidx;
    m_trackDiff = 0; // saved track is curTrack-trackDiff
    m_clipboardmode = false; // used to modify write() behaviour
    m_range = null;
    m_filter = null;
    constructor(m_score) {
        this.m_score = m_score;
    }
    score() { return this.m_score; }
    curTick() { return this.m_curTick; }
    setCurTick(v) { this.m_curTick = v; }
    incCurTick(v) { this.m_curTick = this.m_curTick.plus(v); }
    tickDiff() { return this.m_tickDiff; }
    setTickDiff(v) { this.m_tickDiff = v; }
    curTrack() { return this.m_curTrack; }
    setCurTrack(v) { this.m_curTrack = v; }
    trackDiff() { return this.m_trackDiff; }
    setTrackDiff(v) { this.m_trackDiff = v; }
    clipboardmode() { return this.m_clipboardmode; }
    setClipboardmode(v) { this.m_clipboardmode = v; }
    setFilter(f) { this.m_filter = f; }
    canWrite(e) {
        if (!this.m_filter) {
            return true;
        }
        return this.m_filter.canSelect(e);
    }
    canWriteNoteIdx(noteIdx, totalNotesInChord) {
        if (!this.m_filter) {
            return true;
        }
        const sel = this.m_score.selection();
        return this.m_filter.canSelectNoteIdx(noteIdx, totalNotesInChord, sel.rangeContainsMultiNoteChords());
    }
    canWriteVoice(track) {
        if (!this.m_filter) {
            return true;
        }
        return this.m_filter.canSelectVoice(track);
    }
    shouldWriteRange() { return this.m_range !== null; }
    range() { return this.m_range; }
    setRange(v) { this.m_range = v; }
    /** C++ copy assignment (WriteInOutData::ctx) */
    assign(o) {
        this.m_curTick = o.m_curTick;
        this.m_tickDiff = o.m_tickDiff;
        this.m_curTrack = o.m_curTrack;
        this.m_trackDiff = o.m_trackDiff;
        this.m_clipboardmode = o.m_clipboardmode;
        this.m_range = o.m_range;
        this.m_filter = o.m_filter;
    }
}
