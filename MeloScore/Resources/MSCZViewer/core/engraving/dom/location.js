/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/location.h/.cpp
 */
import { Fraction } from '../types/fraction.js';
import { VOICES } from '../types/types.js';
import { Pid } from './property.js';
export const INT_MIN = -2147483648;
export class Location {
    m_staff;
    m_voice;
    m_measure;
    m_frac;
    m_graceIndex;
    m_note;
    m_rel;
    m_isTimeTick = false;
    constructor(m_staff, m_voice, m_measure, m_frac, m_graceIndex, m_note, m_rel) {
        this.m_staff = m_staff;
        this.m_voice = m_voice;
        this.m_measure = m_measure;
        this.m_frac = m_frac;
        this.m_graceIndex = m_graceIndex;
        this.m_note = m_note;
        this.m_rel = m_rel;
    }
    clone() {
        const l = new Location(this.m_staff, this.m_voice, this.m_measure, this.m_frac, this.m_graceIndex, this.m_note, this.m_rel);
        l.m_isTimeTick = this.m_isTimeTick;
        return l;
    }
    static absolute() {
        return new Location(INT_MIN, INT_MIN, INT_MIN, new Fraction(INT_MIN, 1), INT_MIN, INT_MIN, false);
    }
    static relative() { return new Location(0, 0, 0, new Fraction(0, 1), INT_MIN, 0, true); }
    toAbsolute(ref) {
        if (this.isAbsolute()) {
            return;
        }
        this.m_staff += ref.m_staff;
        this.m_voice += ref.m_voice;
        this.m_measure += ref.m_measure;
        this.m_frac = this.m_frac.plus(ref.m_frac);
        this.m_note += ref.m_note;
        this.m_rel = false;
    }
    toRelative(ref) {
        if (this.isRelative()) {
            return;
        }
        this.m_staff -= ref.m_staff;
        this.m_voice -= ref.m_voice;
        this.m_measure -= ref.m_measure;
        this.m_frac = this.m_frac.minus(ref.m_frac);
        this.m_note -= ref.m_note;
        this.m_rel = true;
    }
    isAbsolute() { return !this.m_rel; }
    isRelative() { return this.m_rel; }
    staff() { return this.m_staff; }
    setStaff(staff) { this.m_staff = staff; }
    voice() { return this.m_voice; }
    setVoice(voice) { this.m_voice = voice; }
    track() {
        if (this.m_staff === INT_MIN || this.m_voice === INT_MIN) {
            return INT_MIN;
        }
        return VOICES * this.m_staff + this.m_voice;
    }
    setTrack(track) {
        this.m_staff = Math.trunc(track / VOICES);
        this.m_voice = track % VOICES;
    }
    measure() { return this.m_measure; }
    setMeasure(measure) { this.m_measure = measure; }
    frac() { return this.m_frac; }
    setFrac(frac) { this.m_frac = frac; }
    graceIndex() { return this.m_graceIndex; }
    setGraceIndex(index) { this.m_graceIndex = index; }
    note() { return this.m_note; }
    setNote(note) { this.m_note = note; }
    setIsTimeTick(v) { this.m_isTimeTick = v; }
    isTimeTick() { return this.m_isTimeTick; }
    fillPositionForElement(e, absfrac = true) {
        if (!e) {
            return;
        }
        if (this.track() === INT_MIN) {
            this.setTrack(Location.trackOf(e));
        }
        if (this.frac().numerator() === INT_MIN && this.frac().denominator() === 1) {
            this.setFrac(absfrac ? e.tick() : e.rtick());
        }
        if (this.measure() === INT_MIN) {
            this.setMeasure(absfrac ? 0 : Location.measureOf(e));
        }
    }
    fillForElement(e, absfrac = true) {
        if (!e) {
            return;
        }
        this.fillPositionForElement(e, absfrac);
        this.setGraceIndex(Location.graceIndexOf(e));
        this.setNote(Location.noteOf(e));
    }
    static forElement(e, absfrac = true) {
        const i = Location.absolute();
        i.fillForElement(e, absfrac);
        return i;
    }
    static positionForElement(e, absfrac = true) {
        const i = Location.absolute();
        i.fillPositionForElement(e, absfrac);
        return i;
    }
    static trackOf(e) {
        let track = e.track();
        if (track < 0) {
            const mb = e.findMeasureBase();
            if (mb && !mb.isMeasure()) {
                // Such elements are written with track: -1
                track = 0;
            }
        }
        return track;
    }
    static measureOf(e) {
        const m = e.findMeasure();
        return m ? m.measureIndex() : 0;
    }
    static graceIndexOf(e) {
        const p = e.explicitParent();
        if (e.isChord() || (p && p.isChord())) {
            const ch = (e.isChord() ? e : p);
            if (ch.isGrace()) {
                return ch.graceIndex();
            }
        }
        return INT_MIN;
    }
    static noteOf(e) {
        if (e.isNote()) {
            const n = e;
            const notes = n.chord().notes();
            if (notes.length === 1) {
                return 0;
            }
            const idx = notes.indexOf(n);
            return idx >= 0 ? idx : notes.length;
        }
        return INT_MIN;
    }
    static getLocationProperty(pid, start, end) {
        if (!start || !end) {
            return 0;
        }
        switch (pid) {
            case Pid.LOCATION_STAVES:
                return Math.trunc(Location.trackOf(start) / VOICES) - Math.trunc(Location.trackOf(end) / VOICES);
            case Pid.LOCATION_VOICES:
                return (Location.trackOf(start) % VOICES) - Math.trunc(Location.trackOf(end) / VOICES);
            case Pid.LOCATION_MEASURES:
                return Location.measureOf(end) - Location.measureOf(start);
            case Pid.LOCATION_FRACTIONS:
                return end.rtick().minus(start.rtick());
            case Pid.LOCATION_GRACE:
                return Location.graceIndexOf(start) - Location.graceIndexOf(end);
            case Pid.LOCATION_NOTE:
                return Location.noteOf(start) - Location.noteOf(end);
            default:
                return undefined;
        }
    }
    equals(pi2) {
        return this.m_frac.eq(pi2.m_frac)
            && this.m_measure === pi2.m_measure
            && this.m_voice === pi2.m_voice
            && this.m_staff === pi2.m_staff
            && this.m_graceIndex === pi2.m_graceIndex
            && this.m_note === pi2.m_note;
    }
}
