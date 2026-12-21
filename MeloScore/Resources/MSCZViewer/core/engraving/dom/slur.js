/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/slur.h/.cpp (editing is not ported)
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { ElementType, PartialSpannerDirection } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { Grip } from '../editing/editdata.js';
import { Pid } from './property.js';
import { SpannerAnchor } from './spanner.js';
import { SlurTie, SlurTieSegment } from './slurtie.js';
export class SlurSegment extends SlurTieSegment {
    m_extraHeight = 0.0;
    m_endPointOff1 = new PointF(0.0, 0.0);
    m_endPointOff2 = new PointF(0.0, 0.0);
    constructor(parent, type = ElementType.SLUR_SEGMENT) {
        super(type, parent);
    }
    extraHeight() { return this.m_extraHeight; }
    setExtraHeight(v) { this.m_extraHeight = v; }
    endPointOff1() { return this.m_endPointOff1; }
    setEndPointOff1(v) { this.m_endPointOff1 = v.clone(); }
    endPointOff2() { return this.m_endPointOff2; }
    setEndPointOff2(v) { this.m_endPointOff2 = v.clone(); }
    /**
     * the grips move the user offsets; the layout computes the bezier from them (C++ renderer()->computeBezier()).
     * TODO(port): changing the anchor note while dragging the start/end grip (ed.view()->elementNear), the shoulder
     * grip (computeBezier with a shoulder offset)
     */
    dragGrip(ed) {
        const g = ed.curGrip;
        switch (g) {
            case Grip.START:
            case Grip.END:
            case Grip.BEZIER1:
            case Grip.BEZIER2:
                this.ups(g).off = this.ups(g).off.plus(ed.delta);
                break;
            case Grip.SHOULDER:
                this.ups(g).off = new PointF();
                break;
            case Grip.DRAG:
                this.ups(Grip.DRAG).off = new PointF();
                this.setOffset(this.offset().plus(ed.delta));
                break;
            default:
                return;
        }
        this.triggerLayout();
    }
    isEdited() {
        for (let i = 0; i < Grip.GRIPS; ++i) {
            if (!this.m_ups[i].off.isNull()) {
                return true;
            }
        }
        return false;
    }
    isEndPointsEdited() {
        return !(this.m_ups[Grip.START].off.isNull() && this.m_ups[Grip.END].off.isNull());
    }
    slur() { return this.spanner(); }
    endWidth() { return this.style().styleMM(Sid.slurEndWidth); }
    midWidth() { return this.style().styleMM(Sid.slurMidWidth); }
    dottedWidth() { return this.style().styleMM(Sid.slurDottedWidth); }
}
export var SlurConnectedElement;
(function (SlurConnectedElement) {
    SlurConnectedElement[SlurConnectedElement["NONE"] = 0] = "NONE";
    SlurConnectedElement[SlurConnectedElement["GLISSANDO"] = 1] = "GLISSANDO";
})(SlurConnectedElement || (SlurConnectedElement = {}));
export class Slur extends SlurTie {
    m_connectedElement = SlurConnectedElement.NONE;
    m_partialSpannerDirection = PartialSpannerDirection.NONE;
    m_stemFloated = { left: false, right: false }; // end point position is attached to stem but floated towards the note
    constructor(parent, type = ElementType.SLUR) {
        super(type, parent);
        this.setAnchor(SpannerAnchor.CHORD);
    }
    connectedElement() { return this.m_connectedElement; }
    setConnectedElement(v) { this.m_connectedElement = v; }
    partialSpannerDirection() { return this.m_partialSpannerDirection; }
    setPartialSpannerDirection(v) { this.m_partialSpannerDirection = v; }
    setTrack(n) {
        super.setTrack(n);
        for (const ss of this.spannerSegments() ?? []) {
            ss.setTrack(n);
        }
    }
    frontSlurSegment() { return this.frontSegment(); }
    backSlurSegment() { return this.backSegment(); }
    isCrossStaff() {
        const s = this.startCR();
        const e = this.endCR();
        return !!s && !!e && (s.staffMove() !== 0 || e.staffMove() !== 0 || s.vStaffIdx() !== e.vStaffIdx());
    }
    hasCrossBeams() {
        const s = this.startCR();
        const e = this.endCR();
        return (!!s && !!s.beam() && s.beam().cross()) || (!!e && !!e.beam() && e.beam().cross());
    }
    stemFloated() { return this.m_stemFloated; }
    newSlurTieSegment(parent) { return new SlurSegment(parent); }
    scalingFactor() {
        const se = this.startElement();
        const ee = this.endElement();
        let startC = se && se.isChord() ? se : null;
        let endC = ee && ee.isChord() ? ee : null;
        if (!startC || !endC) {
            return 1.0;
        }
        if ((startC.isGraceBefore() && startC.parent() === endC)
            || (endC.isGraceAfter() && endC.parent() === startC)) {
            return this.style().styleD(Sid.graceNoteMag);
        }
        if (startC.isGrace()) {
            startC = startC.parent();
        }
        if (endC.isGrace()) {
            endC = endC.parent();
        }
        return 0.5 * (startC.intrinsicMag() + endC.intrinsicMag());
    }
    isIncoming() {
        return this.m_partialSpannerDirection === PartialSpannerDirection.BOTH
            || this.m_partialSpannerDirection === PartialSpannerDirection.INCOMING;
    }
    isOutgoing() {
        return this.m_partialSpannerDirection === PartialSpannerDirection.BOTH
            || this.m_partialSpannerDirection === PartialSpannerDirection.OUTGOING;
    }
    getProperty(propertyId) {
        if (propertyId === Pid.PARTIAL_SPANNER_DIRECTION) {
            return this.partialSpannerDirection();
        }
        return super.getProperty(propertyId);
    }
    propertyDefault(id) {
        if (id === Pid.PARTIAL_SPANNER_DIRECTION) {
            return PartialSpannerDirection.NONE;
        }
        return super.propertyDefault(id);
    }
    setProperty(propertyId, v) {
        if (propertyId === Pid.PARTIAL_SPANNER_DIRECTION) {
            this.setPartialSpannerDirection(v);
            return true;
        }
        return super.setProperty(propertyId, v);
    }
}
