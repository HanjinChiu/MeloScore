/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/rendering/score/segmentlayout.h/.cpp
 *
 * TODO(port): ambitus
 */
import { Sid } from '../../style/styledef.js';
import { Pid } from '../../dom/property.js';
import { SegmentType } from '../../dom/segment.js';
import { TLayout } from './tlayout.js';
import { ChordLayout } from './chordlayout.js';
export class SegmentLayout {
    static layoutMeasureIndependentElements(segment, track, ctx) {
        if (segment.isJustType(SegmentType.KeySig)) {
            const ks = segment.element(track);
            if (ks) {
                TLayout.layoutKeySig(ks, ctx); // LD_INDEPENDENT
            }
        }
        else if (segment.isJustType(SegmentType.Clef)) {
            const cl = segment.element(track);
            if (cl) {
                cl.setSmall(true);
                TLayout.layoutClef(cl, ctx); // LD_INDEPENDENT
            }
        }
        else if (segment.isSegType(SegmentType.HeaderClef)) {
            const cl = segment.element(track);
            if (cl) {
                TLayout.layoutClef(cl, ctx); // LD_INDEPENDENT
            }
        }
        else if (segment.isSegType(SegmentType.TimeSig)) {
            const ts = segment.element(track);
            if (ts) {
                TLayout.layoutTimeSig(ts, ctx); // LD_INDEPENDENT
            }
        }
        else if (segment.isSegType(SegmentType.Ambitus)) {
            const am = segment.element(track);
            if (am) {
                TLayout.layoutAmbitus(am, ctx); // LD_INDEPENDENT
            }
        }
        else if (segment.isSegType(SegmentType.BarLine)) {
            const bl = segment.element(track);
            if (bl) {
                TLayout.layoutBarLine(bl, ctx);
            }
        }
    }
    static setChordMag(staff, segment, startTrack, endTrack, conf) {
        const staffMag = staff.staffMag(segment);
        const smallNoteMag = conf.styleD(Sid.smallNoteMag);
        const graceNoteMag = conf.styleD(Sid.graceNoteMag);
        for (let t = startTrack; t < endTrack; ++t) {
            const cr = segment.cr(t);
            if (!cr) {
                continue;
            }
            let m = staffMag;
            if (cr.isSmall()) {
                m *= smallNoteMag;
            }
            if (cr.isChord()) {
                const graceMag = m * graceNoteMag;
                for (const c of cr.graceNotes()) {
                    c.mutldata().setMag(graceMag);
                }
            }
            cr.mutldata().setMag(m);
        }
    }
    static checkStaffMoveValidity(segment, startTrack, endTrack) {
        for (let t = startTrack; t < endTrack; ++t) {
            const cr = segment.element(t);
            if (cr) {
                if (cr.staffMove() || cr.storedStaffMove()) {
                    cr.checkStaffMoveValidity();
                }
            }
        }
    }
    static layoutChordDrumset(staff, segment, startTrack, endTrack, conf) {
        const ins = staff.part().instrument(segment.tick());
        if (!ins.useDrumset()) {
            return;
        }
        const drumset = ins.drumset();
        if (!drumset) {
            return;
        }
        const st = staff.staffTypeForElement(segment);
        const layoutDrumset = (c, spatium) => {
            for (const note of c.notes()) {
                const pitch = note.pitch();
                if (!drumset.isValid(pitch)) {
                    // LOGD("unmapped drum note %d", pitch);
                }
                else if (!note.fixed()) {
                    note.undoChangeProperty(Pid.HEAD_GROUP, drumset.noteHead(pitch));
                    const line = drumset.line(pitch);
                    note.setLine(line);
                    const off = st.stepOffset();
                    const ld = st.lineDistance().val();
                    note.mutldata().setPosY((line + off * 2.0) * spatium * 0.5 * ld);
                }
            }
        };
        const spatium = conf.spatium();
        for (let t = startTrack; t < endTrack; ++t) {
            const e = segment.element(t);
            if (!e || !e.isChord()) { // maybe Rest
                continue;
            }
            const chord = e;
            for (const c of chord.graceNotes()) {
                layoutDrumset(c, spatium);
            }
            layoutDrumset(chord, spatium);
        }
    }
    static computeChordsUp(segment, startTrack, endTrack, ctx) {
        for (let t = startTrack; t < endTrack; ++t) {
            const cr = segment.cr(t);
            if (!cr) {
                continue;
            }
            if (cr.isChord()) {
                const chord = cr;
                for (const c of chord.graceNotes()) {
                    ChordLayout.computeUp(c, ctx);
                }
                ChordLayout.computeUp(chord, ctx);
            }
        }
    }
    static layoutChordsStem(segment, startTrack, endTrack, ctx) {
        for (let t = startTrack; t < endTrack; ++t) {
            const cr = segment.cr(t);
            if (!cr) {
                continue;
            }
            if (cr.isChord()) {
                const chord = cr;
                for (const c of chord.graceNotes()) {
                    ChordLayout.layoutStem(c, ctx);
                }
                ChordLayout.layoutStem(chord, ctx);
            }
        }
    }
}
