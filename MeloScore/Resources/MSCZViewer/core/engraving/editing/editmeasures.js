/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of parts of src/engraving/editing/editmeasures.h/.cpp (InsertRemoveMeasures, RemoveMeasures, InsertMeasures,
 * ChangeMeasureLen) and inserttime.h/.cpp (InsertTime, InsertTimeUnmanagedSpanner)
 * TODO(port): ChangeMMRest, ChangeMeasureRepeatCount, moving StaffTypeChanges (moveStc)
 */
import { VOICES, staff2track } from '../types/types.js';
import { SegmentType } from '../dom/segment.js';
import { searchTieNote } from '../dom/utils.js';
import { CommandType, UndoCommand } from './undo.js';
export class InsertRemoveMeasures extends UndoCommand {
    fm;
    lm;
    moveStc;
    constructor(fm, lm, moveStc = true) {
        super();
        this.fm = fm;
        this.lm = lm;
        this.moveStc = moveStc;
    }
    objectItems() { return [this.fm, this.lm]; }
    /** remember clefs at the end of previous measure */
    static getCourtesyClefs(m) {
        const score = m.score();
        const startClefs = [];
        const prev = m.prev();
        if (prev && prev.isMeasure()) {
            const prevMeasure = prev;
            const clefSeg = prevMeasure.findSegmentR(SegmentType.Clef | SegmentType.HeaderClef, prevMeasure.ticks());
            if (clefSeg) {
                for (let st = 0; st < score.nstaves(); ++st) {
                    const clef = clefSeg.element(staff2track(st));
                    if (clef && clef.isClef()) {
                        startClefs.push(clef);
                    }
                }
            }
        }
        return startClefs;
    }
    insertMeasures() {
        const fm = this.fm;
        const lm = this.lm;
        const score = fm.score();
        const clefs = [];
        let prevMeasureClefs = [];
        const keys = [];
        let fs = null;
        let ls = null;
        if (fm.isMeasure()) {
            score.masterScore().setPlaylistDirty();
            fs = fm.first();
            ls = lm.last();
            for (let s = fs; s && s !== ls; s = s.next1()) {
                if (!s.enabled() || !(s.segmentType() & (SegmentType.Clef | SegmentType.HeaderClef | SegmentType.KeySig))) {
                    continue;
                }
                for (let track = 0; track < score.ntracks(); track += VOICES) {
                    const e = s.element(track);
                    if (!e || e.generated()) {
                        continue;
                    }
                    if (e.isClef()) {
                        clefs.push(e);
                    }
                    else if (e.isKeySig()) {
                        keys.push(e);
                    }
                }
            }
            prevMeasureClefs = InsertRemoveMeasures.getCourtesyClefs(fm);
        }
        score.measures().insert(fm, lm);
        if (fm.isMeasure()) {
            score.setUpTempoMap();
            score.insertTime(fm.tick(), lm.endTick().minus(fm.tick()));
            // move ownership of Instrument back to part
            for (let s = fs; s && s !== ls; s = s.next1()) {
                for (const e of s.annotations()) {
                    if (e.isInstrumentChange()) {
                        e.part().setInstrument(e.instrument(), s.tick());
                    }
                }
            }
            for (const clef of prevMeasureClefs) {
                clef.staff().setClef(clef);
            }
            for (const clef of clefs) {
                clef.staff().setClef(clef);
            }
            for (const key of keys) {
                key.staff().setKey(key.segment().tick(), key.keySigEvent());
            }
        }
        score.setLayoutAll();
        // TODO(port): move subsequent StaffTypeChanges (moveStc; Staff::staffTypeRange / moveStaffType)
        //
        // connect ties
        //
        if (!fm.isMeasure() || !fm.prevMeasure()) {
            return;
        }
        const m = fm.prevMeasure();
        for (let seg = m.first(); seg; seg = seg.next()) {
            for (let track = 0; track < score.ntracks(); ++track) {
                const e = seg.element(track);
                if (!e || !e.isChord()) {
                    continue;
                }
                const chord = e;
                for (const n of chord.notes()) {
                    const tie = n.tieForNonPartial();
                    if (!tie) {
                        continue;
                    }
                    if (!tie.endNote() || tie.endNote().chord().segment().measure() !== m) {
                        const nn = searchTieNote(n);
                        if (nn) {
                            tie.setEndNote(nn);
                            nn.setTieBack(tie);
                        }
                    }
                }
            }
        }
    }
    removeMeasures() {
        const fm = this.fm;
        const lm = this.lm;
        const score = fm.score();
        const tick1 = fm.tick();
        const tick2 = lm.endTick();
        if (fm.isMeasure() && lm.isMeasure()) {
            // remove beams from chordrests in affected area, they will be rebuilt later but we need
            // to avoid situations where notes from deleted measures remain in beams
            // when undoing, we need to check the previous measure as well as there could be notes in there
            // that need to have their beams recalculated (esp. when adding time signature)
            const prev = fm.prev();
            const first = (prev && prev.isMeasure() ? prev : fm).first();
            for (let s = first; s && s !== lm.last(); s = s.next1()) {
                if (!s) {
                    break;
                }
                if (!s.isChordRestType()) {
                    continue;
                }
                for (let track = 0; track < score.ntracks(); ++track) {
                    const e = s.element(track);
                    if (e && e.isChordRest()) {
                        e.removeDeleteBeam(false);
                    }
                }
            }
        }
        const systemList = [];
        for (let mb = lm;; mb = mb.prev()) {
            const system = mb.system();
            if (system) {
                if (!systemList.includes(system)) {
                    systemList.push(system);
                }
                system.removeMeasure(mb);
            }
            if (mb === fm) {
                break;
            }
        }
        // TODO(port): move subsequent StaffTypeChanges (moveStc; Staff::staffTypeRange / moveStaffType)
        score.measures().removeRange(fm, lm);
        if (fm.isMeasure()) {
            score.setUpTempoMap();
            score.masterScore().setPlaylistDirty();
            // check if there is a clef at the end of last measure
            // remove clef from staff cleflist
            if (lm.isMeasure()) {
                const m = lm;
                const s = m.findSegment(SegmentType.Clef, tick2);
                if (s) {
                    for (const e of s.elist()) {
                        if (e && e.isClef()) {
                            score.staff(e.staffIdx()).removeClef(e);
                        }
                    }
                }
            }
            // remember clefs at the end of previous measure
            const clefs = InsertRemoveMeasures.getCourtesyClefs(fm);
            score.insertTime(tick1, tick2.minus(tick1).neg());
            // Restore clefs that were backed up. Events for them could be lost
            // as a result of the recent insertTime() call.
            for (const clef of clefs) {
                clef.staff().setClef(clef);
            }
            for (const sp of [...score.unmanagedSpanners()]) {
                if ((sp.tick().ge(tick1) && sp.tick().lt(tick2)) || (sp.tick2().ge(tick1) && sp.tick2().lt(tick2))) {
                    sp.removeUnmanaged();
                }
            }
        }
        // remove empty systems
        for (const s of systemList) {
            if (s.measures().length === 0) {
                const page = s.page();
                if (page) {
                    // erase system from page
                    const i = page.systems().indexOf(s);
                    if (i >= 0) {
                        page.systems().splice(i, 1);
                    }
                }
                // erase system from score
                const si = score.systems().indexOf(s);
                if (si >= 0) {
                    score.systems().splice(si, 1);
                }
                if (page && page.systems().length === 0) {
                    // if page is empty, delete it as well
                    const pi = score.pages().indexOf(page);
                    if (pi >= 0) {
                        score.pages().splice(pi, 1);
                    }
                }
            }
        }
        score.setLayoutAll();
    }
}
export class RemoveMeasures extends InsertRemoveMeasures {
    undo(_ed) { this.insertMeasures(); }
    redo(_ed) { this.removeMeasures(); }
    type() { return CommandType.RemoveMeasures; }
    name() { return 'RemoveMeasures'; }
}
export class InsertMeasures extends InsertRemoveMeasures {
    redo(_ed) { this.insertMeasures(); }
    undo(_ed) { this.removeMeasures(); }
    type() { return CommandType.InsertMeasures; }
    name() { return 'InsertMeasures'; }
}
export class ChangeMeasureLen extends UndoCommand {
    measure;
    len;
    constructor(measure, len) {
        super();
        this.measure = measure;
        this.len = len;
    }
    type() { return CommandType.ChangeMeasureLen; }
    name() { return 'ChangeMeasureLen'; }
    objectItems() { return [this.measure]; }
    /** also called directly (without the undo stack) by the callers that are not undoable yet */
    redo(ed = null) { super.redo(ed); }
    flip(_ed) {
        const oLen = this.measure.ticks();
        //
        // move EndBarLine and TimeSigAnnounce
        // to end of measure:
        //
        for (let s = this.measure.first(); s;) {
            const next = s.next();
            if (s.isEndBarLineType() || s.isTimeSigAnnounceType()) {
                s.setRtick(this.len);
                this.measure.remove(s);
            }
            s = next;
        }
        this.measure.setTicks(this.len);
        this.measure.score().setUpTempoMap();
        this.len = oLen;
    }
}
export class InsertTime extends UndoCommand {
    score;
    tick;
    len;
    constructor(score, tick, len) {
        super();
        this.score = score;
        this.tick = tick;
        this.len = len;
    }
    type() { return CommandType.InsertTime; }
    name() { return 'InsertTime'; }
    objectItems() { return [this.score]; }
    redo(_ed = null) { this.score.insertTime(this.tick, this.len); }
    undo(_ed = null) { this.score.insertTime(this.tick, this.len.neg()); }
}
export class InsertTimeUnmanagedSpanner extends UndoCommand {
    score;
    tick;
    len;
    constructor(score, tick, len) {
        super();
        this.score = score;
        this.tick = tick;
        this.len = len;
    }
    type() { return CommandType.InsertTimeUnmanagedSpanner; }
    name() { return 'InsertTimeUnmanagedSpanner'; }
    objectItems() { return [this.score]; }
    flip(_ed) {
        for (const s of this.score.scoreList()) {
            for (const sp of [...s.unmanagedSpanners()]) {
                sp.insertTimeUnmanaged(this.tick, this.len);
            }
        }
        this.len = this.len.neg();
    }
}
