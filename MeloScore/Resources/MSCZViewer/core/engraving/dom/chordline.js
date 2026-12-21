/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/chordline.h/.cpp
 *
 * TODO(port): editing (grips)
 */
import { PainterPath } from '../../framework/draw/types/painterpath.js';
import { SymId } from '../types/symid.js';
import { ChordLineType, ElementType } from '../types/types.js';
import { EngravingItem, ElementFlag, LayoutData } from './engravingitem.js';
import { SlideType } from './note.js';
import { Pid } from './property.js';
export class ChordLineLayoutData extends LayoutData {
    path = new PainterPath();
}
///    bezier line attached to top note of a chord
///    implements fall, doit, plop, bend
function slideType(type) {
    switch (type) {
        case ChordLineType.FALL: return SlideType.DownFromNote;
        case ChordLineType.DOIT: return SlideType.UpFromNote;
        case ChordLineType.SCOOP: return SlideType.UpToNote;
        case ChordLineType.PLOP: return SlideType.DownToNote;
        default: return SlideType.Undefined;
    }
}
export class ChordLine extends EngravingItem {
    m_straight = false;
    m_wavy = false;
    m_chordLineType = ChordLineType.NOTYPE;
    m_modified = false;
    m_lengthX = 0.0;
    m_lengthY = 0.0;
    m_playChordLine = true;
    m_note = null;
    constructor(parent) {
        super(ElementType.CHORDLINE, parent, ElementFlag.MOVABLE);
    }
    createLayoutData() { return new ChordLineLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    chord() { return this.explicitParent(); }
    setChordLineType(st) { this.m_chordLineType = st; }
    chordLineType() { return this.m_chordLineType; }
    isStraight() { return this.m_straight; }
    setStraight(straight) { this.m_straight = straight; }
    isWavy() { return this.m_wavy; }
    setWavy(wavy) { this.m_wavy = wavy; }
    setLengthX(length) { this.m_lengthX = length; }
    lengthX() { return this.m_lengthX; }
    setLengthY(length) { this.m_lengthY = length; }
    lengthY() { return this.m_lengthY; }
    setModified(m) { this.m_modified = m; }
    modified() { return this.m_modified; }
    isToTheLeft() { return this.m_chordLineType === ChordLineType.PLOP || this.m_chordLineType === ChordLineType.SCOOP; }
    isBelow() { return this.m_chordLineType === ChordLineType.SCOOP || this.m_chordLineType === ChordLineType.FALL; }
    playChordLine() { return this.m_playChordLine; }
    setPlayChordLine(val) { this.m_playChordLine = val; }
    setNote(note) {
        this.m_note = note;
        if (note) {
            note.attachSlide(slideType(this.m_chordLineType));
        }
    }
    note() { return this.m_note; }
    waveSym() {
        if (this.m_chordLineType === ChordLineType.FALL || this.m_chordLineType === ChordLineType.PLOP) {
            return SymId.brassFallRoughShort;
        }
        return SymId.brassLiftShort;
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.PATH:
                return this.ldata().path;
            case Pid.CHORD_LINE_TYPE:
                return this.m_chordLineType;
            case Pid.CHORD_LINE_STRAIGHT:
                return this.m_straight;
            case Pid.CHORD_LINE_WAVY:
                return this.m_wavy;
            case Pid.PLAY:
                return this.m_playChordLine;
            default:
                break;
        }
        return super.getProperty(propertyId);
    }
    setProperty(propertyId, val) {
        switch (propertyId) {
            case Pid.PATH:
                this.mutldata().path = val;
                break;
            case Pid.CHORD_LINE_TYPE:
                this.setChordLineType(val);
                break;
            case Pid.CHORD_LINE_STRAIGHT:
                this.setStraight(!!val);
                break;
            case Pid.CHORD_LINE_WAVY:
                this.setWavy(!!val);
                break;
            case Pid.PLAY:
                this.setPlayChordLine(!!val);
                break;
            default:
                return super.setProperty(propertyId, val);
        }
        return true;
    }
    propertyDefault(pid) {
        switch (pid) {
            case Pid.CHORD_LINE_STRAIGHT:
            case Pid.CHORD_LINE_WAVY:
                return false;
            case Pid.PLAY:
                return true;
            default:
                break;
        }
        return super.propertyDefault(pid);
    }
}
