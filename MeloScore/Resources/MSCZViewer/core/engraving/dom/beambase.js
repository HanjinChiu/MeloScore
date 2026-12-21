/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/beambase.h/.cpp
 */
import { LineF, PointF, RectF } from '../../framework/draw/types/geometry.js';
import { RealIsEqual } from '../../framework/global/realfn.js';
import { Fraction } from '../types/fraction.js';
import { DirectionV } from '../types/types.js';
import { Shape } from '../infrastructure/shape.js';
import { EngravingItem, ElementFlag, LayoutData } from './engravingitem.js';
import { Pid } from './property.js';
export var BeamType;
(function (BeamType) {
    BeamType[BeamType["INVALID"] = 0] = "INVALID";
    BeamType[BeamType["BEAM"] = 1] = "BEAM";
    BeamType[BeamType["TREMOLO"] = 2] = "TREMOLO";
})(BeamType || (BeamType = {}));
export var ChordBeamAnchorType;
(function (ChordBeamAnchorType) {
    ChordBeamAnchorType[ChordBeamAnchorType["Start"] = 0] = "Start";
    ChordBeamAnchorType[ChordBeamAnchorType["End"] = 1] = "End";
    ChordBeamAnchorType[ChordBeamAnchorType["Middle"] = 2] = "Middle";
})(ChordBeamAnchorType || (ChordBeamAnchorType = {}));
export class BeamSegment {
    line = new LineF();
    level = 0;
    above = false; // above level 0 or below? (meaningless for level 0)
    startTick = new Fraction(0, 1);
    endTick = new Fraction(0, 1);
    isBeamlet = false;
    isBefore = false;
    parentElement;
    constructor(b) {
        this.parentElement = b;
    }
    shape() {
        const shape = new Shape();
        let startPoint = this.line.p1();
        let endPoint = this.line.p2();
        const beamWidth = this.parentElement.beamWidthForShape();
        if (startPoint.x() > endPoint.x()) {
            [startPoint, endPoint] = [endPoint, startPoint];
        }
        const beamHorizontalLength = endPoint.x() - startPoint.x();
        if (RealIsEqual(startPoint.y(), endPoint.y())) {
            const rect = new RectF(startPoint.x(), startPoint.y(), beamHorizontalLength, beamWidth / 2);
            rect.adjust(0.0, -beamWidth / 2, 0.0, 0.0);
            shape.add(rect, this.parentElement);
            return shape;
        }
        // If the beam is not horizontal, the shape is made of a staircase of rectangles
        const beamHeightDiff = endPoint.y() - startPoint.y();
        let subBoxesCount = Math.floor(beamHorizontalLength / this.parentElement.spatium());
        subBoxesCount = Math.max(subBoxesCount, 1); // at least one rectangle, of course (avoid division by zero)
        const horizontalStep = beamHorizontalLength / subBoxesCount;
        const verticalStep = beamHeightDiff / subBoxesCount;
        const pointsOnBeamLine = [startPoint];
        for (let i = 0; i < subBoxesCount - 1; ++i) {
            pointsOnBeamLine.push(pointsOnBeamLine[pointsOnBeamLine.length - 1].plus(new PointF(horizontalStep, verticalStep)));
        }
        for (const point of pointsOnBeamLine) {
            const rect = new RectF(point.x(), point.y(), horizontalStep, beamWidth / 2);
            rect.adjust(0.0, -beamWidth / 2, 0.0, 0.0);
            shape.add(rect, this.parentElement);
        }
        return shape;
    }
}
export class NotePosition {
    line;
    staff;
    constructor(line = 0, staff = 0) {
        this.line = line;
        this.staff = staff;
    }
    lt(o) { return this.staff < o.staff || (this.staff === o.staff && this.line < o.line); }
    gt(o) { return o.lt(this); }
    le(o) { return !o.lt(this); }
    ge(o) { return !this.lt(o); }
    equals(o) { return this.line === o.line && this.staff === o.staff; }
}
export var CrossStaffBeamPosition;
(function (CrossStaffBeamPosition) {
    CrossStaffBeamPosition[CrossStaffBeamPosition["INVALID"] = 0] = "INVALID";
    CrossStaffBeamPosition[CrossStaffBeamPosition["BETWEEN"] = 1] = "BETWEEN";
    CrossStaffBeamPosition[CrossStaffBeamPosition["ABOVE"] = 2] = "ABOVE";
    CrossStaffBeamPosition[CrossStaffBeamPosition["BELOW"] = 3] = "BELOW";
})(CrossStaffBeamPosition || (CrossStaffBeamPosition = {}));
export class BeamBaseLayoutData extends LayoutData {
    beamType = BeamType.INVALID;
    beam = null;
    trem = null;
    up = false;
    tick = new Fraction(0, 1);
    spatium = 0;
    startAnchor = new PointF();
    endAnchor = new PointF();
    slope = 0;
    isGrace = false;
    beamSpacing = 0;
    beamDist = 0.0;
    beamWidth = 0.0;
    elements = [];
    notePositions = [];
    tab = null;
    isBesideTabStaff = false;
    crossStaffBeamPos = CrossStaffBeamPosition.INVALID;
    limitingChordAbove = null; // <-
    limitingChordBelow = null; // <- For cross-staff spacing and centering
    setAnchors(startA, endA) {
        this.startAnchor = startA.clone();
        this.endAnchor = endA.clone();
    }
    isValid() { return this.beamType !== BeamType.INVALID; }
}
export class BeamBase extends EngravingItem {
    m_beamSegments = [];
    m_startAnchor = new PointF();
    m_endAnchor = new PointF();
    m_crossStaffMove = 0;
    m_up = true;
    m_userModified = [false, false]; // 0: auto/down  1: up
    m_direction = DirectionV.AUTO;
    constructor(type, parent, flags = ElementFlag.ON_STAFF) {
        super(type, parent, flags);
    }
    createLayoutData() { return new BeamBaseLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    crossStaffMove() { return this.m_crossStaffMove; }
    setCrossStaffMove(v) { this.m_crossStaffMove = v; }
    crossStaffIdx() { return this.defaultCrossStaffIdx() + this.m_crossStaffMove; }
    defaultCrossStaffIdx() {
        const average = 0.5 * (this.minCRMove() + this.maxCRMove());
        return Math.ceil(average);
    }
    acceptCrossStaffMove(move) {
        const newCrossStaffIdx = this.defaultCrossStaffIdx() + move;
        return newCrossStaffIdx >= this.minCRMove() && newCrossStaffIdx <= this.maxCRMove() + 1;
    }
    up() { return this.m_up; }
    setUp(v) { this.m_up = v; }
    userModified() { return this.m_userModified[this.directionIdx()]; }
    setUserModified(val) { this.m_userModified[this.directionIdx()] = val; }
    direction() { return this.m_direction; }
    doSetDirection(val) { this.m_direction = val; }
    directionIdx() { return (this.m_direction === DirectionV.AUTO || this.m_direction === DirectionV.DOWN) ? 0 : 1; }
    beamSegments() { return this.m_beamSegments; }
    clearBeamSegments() { this.m_beamSegments = []; }
    startAnchor() { return this.m_startAnchor; }
    setStartAnchor(p) { this.m_startAnchor = p.clone(); }
    endAnchor() { return this.m_endAnchor; }
    setEndAnchor(p) { this.m_endAnchor = p.clone(); }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.BEAM_CROSS_STAFF_MOVE: return this.crossStaffMove();
            case Pid.STEM_DIRECTION: return this.direction();
            case Pid.USER_MODIFIED: return this.userModified();
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.BEAM_CROSS_STAFF_MOVE:
                this.setCrossStaffMove(v);
                break;
            case Pid.STEM_DIRECTION:
                this.setDirection(v);
                break;
            case Pid.USER_MODIFIED:
                this.setUserModified(!!v);
                break;
            default:
                if (!super.setProperty(propertyId, v)) {
                    return false;
                }
                break;
        }
        this.setGenerated(false);
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.BEAM_CROSS_STAFF_MOVE: return 0;
            case Pid.STEM_DIRECTION: return DirectionV.AUTO;
            case Pid.USER_MODIFIED: return false;
            default: return super.propertyDefault(propertyId);
        }
    }
}
