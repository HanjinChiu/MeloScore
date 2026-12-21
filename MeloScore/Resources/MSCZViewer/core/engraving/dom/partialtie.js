/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/partialtie.h/.cpp
 * TODO(port): tie jump points (only used for drawing inactive partial ties on screen and for editing)
 */
import { ElementType, PartialSpannerDirection } from '../types/types.js';
import { Pid } from './property.js';
import { Tie, TieSegment } from './tie.js';
export class PartialTieSegment extends TieSegment {
    constructor(parent) {
        super(parent, ElementType.PARTIAL_TIE_SEGMENT);
    }
    partialTie() { return this.spanner(); }
}
export class PartialTie extends Tie {
    m_partialSpannerDirection = PartialSpannerDirection.OUTGOING;
    constructor(parent) {
        super(parent, ElementType.PARTIAL_TIE);
    }
    parentNote() { return this.parent(); }
    partialSpannerDirection() { return this.m_partialSpannerDirection; }
    setPartialSpannerDirection(v) { this.m_partialSpannerDirection = v; }
    isOutgoing() { return this.m_partialSpannerDirection === PartialSpannerDirection.OUTGOING; }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.PARTIAL_SPANNER_DIRECTION: return this.m_partialSpannerDirection;
            default: return super.getProperty(propertyId);
        }
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.PARTIAL_SPANNER_DIRECTION: return PartialSpannerDirection.OUTGOING;
            default: return super.propertyDefault(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.PARTIAL_SPANNER_DIRECTION:
                this.setPartialSpannerDirection(v);
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    newSlurTieSegment(parent) {
        const seg = new PartialTieSegment(parent);
        seg.setTrack(this.track());
        return seg;
    }
    note() { return this.isOutgoing() ? this.startNote() : this.endNote(); }
    setStartNote(note) {
        this.setPartialSpannerDirection(PartialSpannerDirection.OUTGOING);
        super.setStartNote(note);
        super.setEndNote(null);
    }
    setEndNote(note) {
        this.setPartialSpannerDirection(PartialSpannerDirection.INCOMING);
        this.setStartElement(null);
        super.setEndNote(note);
        this.setParent(note);
    }
    /** C++ returns startTie()->startNote() for incoming ties (tie jump points are not ported) */
    startNote() {
        if (this.isOutgoing()) {
            return super.startNote();
        }
        return null;
    }
}
