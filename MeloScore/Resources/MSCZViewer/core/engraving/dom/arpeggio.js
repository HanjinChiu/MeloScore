/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/arpeggio.h/.cpp (editing and chord attaching are not ported)
 */
import { RectF } from '../../framework/draw/types/geometry.js';
import { ArpeggioType, ElementType, VOICES } from '../types/types.js';
import { EngravingItem, ElementFlag, LayoutData } from './engravingitem.js';
import { Pid } from './property.js';
export class ArpeggioLayoutData extends LayoutData {
    top = 0.0;
    bottom = 0.0;
    magS = 0.0;
    maxChordPad = 0.0;
    minChordX = 0.0;
    symbols = [];
    symsBBox = new RectF();
    arpeggioHeight = -1.0;
}
export class Arpeggio extends EngravingItem {
    m_arpeggioType = ArpeggioType.NORMAL;
    m_userLen1 = 0.0;
    m_userLen2 = 0.0;
    m_span = 1; // how many voices the arpeggio spans
    m_playArpeggio = true;
    m_stretch = 1.0;
    constructor(parent, type = ElementType.ARPEGGIO) {
        super(type, parent, ElementFlag.MOVABLE);
        if (type === ElementType.ARPEGGIO && parent) {
            parent.setSpanArpeggio(this);
        }
    }
    createLayoutData() { return new ArpeggioLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    arpeggioType() { return this.m_arpeggioType; }
    setArpeggioType(v) { this.m_arpeggioType = v; }
    subtype() { return this.m_arpeggioType; }
    chord() { return this.explicitParent(); }
    span() { return this.m_span; }
    setSpan(val) { this.m_span = val; }
    endTrack() { return this.track() + this.m_span - 1; }
    /** C++ Arpeggio::findAndAttachToChords() (TODO(port): rebaseEndAnchor, undo) */
    findAndAttachToChords() {
        const strack = this.track();
        const _chord = this.chord();
        const etrack = strack + (this.m_span - 1);
        let lastTrack = strack;
        for (let track = strack; track <= etrack; track++) {
            const e = _chord.segment().element(track);
            if (e && e.isChord()) {
                e.setSpanArpeggio(this);
                lastTrack = track;
            }
        }
        if (lastTrack !== etrack) {
            this.m_span = lastTrack - strack + 1;
        }
    }
    crossStaff() {
        return Math.trunc((this.track() + this.span() - 1) / VOICES) !== this.vStaffIdx();
    }
    vStaffIdx() {
        const c = this.chord();
        return c ? c.vStaffIdx() : super.vStaffIdx();
    }
    userLen1() { return this.m_userLen1; }
    userLen2() { return this.m_userLen2; }
    setUserLen1(v) { this.m_userLen1 = v; }
    setUserLen2(v) { this.m_userLen2 = v; }
    playArpeggio() { return this.m_playArpeggio; }
    setPlayArpeggio(p) { this.m_playArpeggio = p; }
    Stretch() { return this.m_stretch; }
    setStretch(val) { this.m_stretch = val; }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.ARPEGGIO_TYPE: return this.m_arpeggioType;
            case Pid.TIME_STRETCH: return this.Stretch();
            case Pid.ARP_USER_LEN1: return this.userLen1();
            case Pid.ARP_USER_LEN2: return this.userLen2();
            case Pid.PLAY: return this.m_playArpeggio;
            case Pid.ARPEGGIO_SPAN: return this.m_span;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, val) {
        switch (propertyId) {
            case Pid.ARPEGGIO_TYPE:
                this.setArpeggioType(val);
                break;
            case Pid.TIME_STRETCH:
                this.setStretch(val);
                break;
            case Pid.ARP_USER_LEN1:
                this.setUserLen1(val);
                break;
            case Pid.ARP_USER_LEN2:
                this.setUserLen2(val);
                break;
            case Pid.PLAY:
                this.setPlayArpeggio(!!val);
                break;
            case Pid.ARPEGGIO_SPAN:
                this.setSpan(val);
                break;
            default:
                return super.setProperty(propertyId, val);
        }
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.ARP_USER_LEN1: return 0.0;
            case Pid.ARP_USER_LEN2: return 0.0;
            case Pid.TIME_STRETCH: return 1.0;
            case Pid.PLAY: return true;
            case Pid.ARPEGGIO_SPAN: return 1;
            default: return super.propertyDefault(propertyId);
        }
    }
    spatiumChanged(oldValue, newValue) {
        this.m_userLen1 *= (newValue / oldValue);
        this.m_userLen2 *= (newValue / oldValue);
    }
}
