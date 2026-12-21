/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/tie.h/.cpp
 *
 * TODO(port): tie jump points (repeats), partial ties, laissez vibrer, editing
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { ElementType, TiePlacement } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { Grip } from '../editing/editdata.js';
import { Pid } from './property.js';
import { SpannerAnchor } from './spanner.js';
import { SlurTie, SlurTieSegment, SlurTieSegmentLayoutData } from './slurtie.js';
export class TieSegmentLayoutData extends SlurTieSegmentLayoutData {
    allJumpPointsInactive = false;
}
export class TieSegment extends SlurTieSegment {
    m_staffMove = 0;
    m_adjustmentOffsets = [new PointF(), new PointF(), new PointF(), new PointF(), new PointF(), new PointF()];
    constructor(parent, type = ElementType.TIE_SEGMENT) {
        super(type, parent);
    }
    createLayoutData() { return new TieSegmentLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    addAdjustmentOffset(offset, grip) { this.m_adjustmentOffsets[grip].add(offset); }
    resetAdjustmentOffset() { this.m_adjustmentOffsets = this.m_adjustmentOffsets.map(() => new PointF()); }
    adjustmentOffset(grip) { return this.m_adjustmentOffsets[grip].clone(); }
    consolidateAdjustmentOffsetIntoUserOffset() {
        for (let i = 0; i < this.m_adjustmentOffsets.length; ++i) {
            const grip = i;
            const adjustOffset = this.m_adjustmentOffsets[i];
            if (!adjustOffset.isNull()) {
                this.ups(grip).p.sub(adjustOffset);
                this.ups(grip).off = adjustOffset.clone();
            }
        }
        this.resetAdjustmentOffset();
    }
    isEdited() {
        for (let i = 0; i < Grip.GRIPS; ++i) {
            if (!this.m_ups[i].off.isNull()) {
                return true;
            }
        }
        return false;
    }
    tie() { return this.spanner(); }
    setStaffMove(val) { this.m_staffMove = val; }
    vStaffIdx() { return this.staffIdx() + this.m_staffMove; }
    minShoulderHeight() { return this.style().styleMM(Sid.tieMinShoulderHeight); }
    maxShoulderHeight() { return this.style().styleMM(Sid.tieMaxShoulderHeight); }
    endWidth() { return this.style().styleMM(Sid.tieEndWidth); }
    midWidth() { return this.style().styleMM(Sid.tieMidWidth); }
    dottedWidth() { return this.style().styleMM(Sid.tieDottedWidth); }
}
export class Tie extends SlurTie {
    m_isInside = false;
    m_tiePlacement = TiePlacement.AUTO;
    constructor(parent, type = ElementType.TIE) {
        super(type, parent);
        this.setAnchor(SpannerAnchor.NOTE);
    }
    startNote() { return this.startElement(); }
    setStartNote(note) {
        this.setStartElement(note);
        this.setParent(note);
    }
    endNote() { return this.endElement(); }
    setEndNote(note) { this.setEndElement(note); }
    /** PartialTie::isOutgoing() (partial ties are not ported yet) */
    isOutgoing() { return true; }
    isInside() { return this.m_isInside; }
    setIsInside(val) { this.m_isInside = val; }
    isOuterTieOfChord(startOrEnd) {
        if (this.m_isInside) {
            return false;
        }
        const start = startOrEnd === Grip.START;
        const note = start ? this.startNote() : this.endNote();
        if (!note) {
            return false;
        }
        const chord = note.chord();
        return (note === chord.upNote() && this.up()) || (note === chord.downNote() && !this.up());
    }
    hasTiedSecondInside() {
        const note = this.startNote();
        if (!note) {
            return false;
        }
        const chord = note.chord();
        const line = note.line();
        const secondInsideLine = this.up() ? line + 1 : line - 1;
        for (const otherNote of chord.notes()) {
            if (otherNote.line() === secondInsideLine && otherNote.tieFor() && otherNote.tieFor().up() === this.up()) {
                return true;
            }
        }
        return false;
    }
    isCrossStaff() {
        const startN = this.startNote();
        const endN = this.endNote();
        const startChord = startN ? startN.chord() : null;
        const endChord = endN ? endN.chord() : null;
        const staff = this.staffIdx();
        return (!!startChord && (startChord.staffMove() !== 0 || startChord.vStaffIdx() !== staff))
            || (!!endChord && (endChord.staffMove() !== 0 || endChord.vStaffIdx() !== staff));
    }
    tiePlacement() { return this.m_tiePlacement; }
    setTiePlacement(val) { this.m_tiePlacement = val; }
    frontTieSegment() { return this.frontSegment(); }
    backTieSegment() { return this.backSegment(); }
    newSlurTieSegment(parent) { return new TieSegment(parent); }
    scalingFactor() {
        const hasBothNotes = !!this.startNote() && !!this.endNote();
        const primaryNote = this.startNote() ? this.startNote() : this.endNote();
        const secondaryNote = hasBothNotes ? this.endNote() : null;
        if (!primaryNote) {
            return 1.0;
        }
        if (primaryNote.isGrace()) {
            return this.style().styleD(Sid.graceNoteMag);
        }
        if (hasBothNotes) {
            return 0.5 * (primaryNote.chord().intrinsicMag() + secondaryNote.chord().intrinsicMag());
        }
        return primaryNote.chord().intrinsicMag();
    }
    allJumpPointsInactive() { return false; } // TODO(port): jump points
    getProperty(propertyId) {
        if (propertyId === Pid.TIE_PLACEMENT) {
            return this.tiePlacement();
        }
        return super.getProperty(propertyId);
    }
    propertyDefault(id) {
        if (id === Pid.TIE_PLACEMENT) {
            return TiePlacement.AUTO;
        }
        return super.propertyDefault(id);
    }
    setProperty(propertyId, v) {
        if (propertyId === Pid.TIE_PLACEMENT) {
            this.setTiePlacement(v);
            return true;
        }
        return super.setProperty(propertyId, v);
    }
}
