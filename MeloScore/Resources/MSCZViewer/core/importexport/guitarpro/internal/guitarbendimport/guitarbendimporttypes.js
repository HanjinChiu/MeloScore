/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/guitarbendimport/guitarbendimporttypes.h
 *
 * std::map<Fraction, T> / std::set<Fraction> are FractionMap / FractionSet (iterated in ascending order like C++).
 */
import { Fraction } from '../../../../engraving/types/fraction.js';
export class BendNoteData {
    startFactor = 0.0;
    endFactor = 1.0;
    quarterTones = 0;
}
// tie between originally tied notes should be removed and instead the bend after last grace note should be placed
export class LastGraceNoteData {
    shouldMoveTie = false;
    endFactor = 1.0; // grace notes' durations are split equally and they have startFactor 0 (bend starts from the beginning)
}
export class GraceNotesImportInfo {
    data = [];
    lastNoteData = new LastGraceNoteData();
}
export class BendChordData {
    startTick = new Fraction(0, 1);
    noteDataByIdx = new Map();
}
export class BendSegment {
    startTime = -1;
    middleTime = -1;
    endTime = -1;
    startPitch = -1;
    endPitch = -1;
    pitchDiff() { return this.endPitch - this.startPitch; }
    clone() {
        const s = new BendSegment();
        s.startTime = this.startTime;
        s.middleTime = this.middleTime;
        s.endTime = this.endTime;
        s.startPitch = this.startPitch;
        s.endPitch = this.endPitch;
        return s;
    }
}
export var BendType;
(function (BendType) {
    BendType[BendType["NORMAL_BEND"] = 0] = "NORMAL_BEND";
    BendType[BendType["PREBEND"] = 1] = "PREBEND";
    BendType[BendType["HOLD"] = 2] = "HOLD";
    BendType[BendType["SLIGHT_BEND"] = 3] = "SLIGHT_BEND";
})(BendType || (BendType = {}));
export var ConnectionToNextNoteType;
(function (ConnectionToNextNoteType) {
    ConnectionToNextNoteType[ConnectionToNextNoteType["NONE"] = 0] = "NONE";
    ConnectionToNextNoteType[ConnectionToNextNoteType["MAIN_NOTE_CONNECTS"] = 1] = "MAIN_NOTE_CONNECTS";
    ConnectionToNextNoteType[ConnectionToNextNoteType["LAST_GRACE_CONNECTS"] = 2] = "LAST_GRACE_CONNECTS";
})(ConnectionToNextNoteType || (ConnectionToNextNoteType = {}));
export class ImportedBendInfo {
    note = null;
    segments = [];
    type = BendType.NORMAL_BEND;
    timeOffsetFromStart = 0;
    pitchOffsetFromStart = 0;
    connectionType = ConnectionToNextNoteType.NONE;
    /** C++ std::move(): the copy gets the segments, the moved-from object keeps an empty vector */
    move() {
        const r = new ImportedBendInfo();
        r.note = this.note;
        r.segments = this.segments;
        r.type = this.type;
        r.timeOffsetFromStart = this.timeOffsetFromStart;
        r.pitchOffsetFromStart = this.pitchOffsetFromStart;
        r.connectionType = this.connectionType;
        this.segments = [];
        return r;
    }
}
export class ChordImportedBendData {
    chord = null;
    dataByNote = new Map();
}
/** std::map<Fraction, V>: keyed by the value of the fraction, iterated in ascending order */
export class FractionMap {
    m_map = new Map();
    m_sorted = null;
    static key(f) {
        const r = f.reduced();
        return `${r.numerator()}/${r.denominator()}`;
    }
    get size() { return this.m_map.size; }
    has(f) { return this.m_map.has(FractionMap.key(f)); }
    get(f) { return this.m_map.get(FractionMap.key(f))?.[1]; }
    set(f, v) {
        const k = FractionMap.key(f);
        const e = this.m_map.get(k);
        if (e) {
            e[1] = v;
        }
        else {
            this.m_map.set(k, [f, v]);
            this.m_sorted = null;
        }
    }
    /** C++ operator[]: inserts a default value if the key is missing */
    at(f, create) {
        const k = FractionMap.key(f);
        const e = this.m_map.get(k);
        if (e) {
            return e[1];
        }
        const v = create();
        this.m_map.set(k, [f, v]);
        this.m_sorted = null;
        return v;
    }
    delete(f) {
        const r = this.m_map.delete(FractionMap.key(f));
        if (r) {
            this.m_sorted = null;
        }
        return r;
    }
    clear() {
        this.m_map.clear();
        this.m_sorted = null;
    }
    /** the entries in ascending key order (a snapshot) */
    entries() {
        if (!this.m_sorted) {
            this.m_sorted = [...this.m_map.values()].sort((a, b) => a[0].compare(b[0]));
        }
        return [...this.m_sorted];
    }
    first() { return this.entries()[0]; }
    last() {
        const e = this.entries();
        return e[e.length - 1];
    }
}
/** std::set<Fraction> */
export class FractionSet {
    m_map = new FractionMap();
    insert(f) { this.m_map.set(f, true); }
    erase(f) { this.m_map.delete(f); }
    has(f) { return this.m_map.has(f); }
    get size() { return this.m_map.size; }
    values() { return this.m_map.entries().map(e => e[0]); }
}
/** C++ map[key] of std::map / std::unordered_map: inserts a default value if the key is missing */
export function mapAt(map, key, create) {
    let v = map.get(key);
    if (v === undefined) {
        v = create();
        map.set(key, v);
    }
    return v;
}
