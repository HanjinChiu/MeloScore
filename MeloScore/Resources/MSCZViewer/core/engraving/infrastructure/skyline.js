/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/infrastructure/skyline.h/.cpp
 */
import { RealIsEqual, RealIsEqualOrLess, RealIsEqualOrMore } from '../../framework/global/realfn.js';
import { ElementType } from '../types/types.js';
import { Shape, ShapeElement } from './shape.js';
const DBL_MAX = Number.MAX_VALUE;
export class SkylineLine {
    m_isNorth;
    m_shape = new Shape();
    /** sorted by key (x position rounded), like std::map */
    m_staffLineEdges = [];
    constructor(m_isNorth) {
        this.m_isNorth = m_isNorth;
    }
    clone() {
        const s = new SkylineLine(this.m_isNorth);
        s.m_shape = this.m_shape.clone();
        s.m_staffLineEdges = this.m_staffLineEdges.map(([k, v]) => [k, { ...v }]);
        return s;
    }
    isNorth() { return this.m_isNorth; }
    elements() { return this.m_shape.elements(); }
    add(r, item) {
        if (r instanceof Shape) {
            for (const se of r.elements()) {
                this.add(se);
            }
            return;
        }
        const se = r instanceof ShapeElement && item === undefined ? r : new ShapeElement(r, item ?? null);
        if (se.ignoreForLayout()) {
            return;
        }
        const x = se.x();
        const top = se.top();
        const bottom = se.bottom();
        const staffLinesTop = this.staffLinesTopAtX(x);
        const staffLinesBottom = this.staffLinesBottomAtX(x);
        if (se.item() && se.item().type() === ElementType.STAFF_LINES) {
            if (!(RealIsEqual(top, staffLinesTop) && RealIsEqual(bottom, staffLinesBottom))) {
                this.emplaceStaffLineEdge(Math.round(x), { top, bottom });
            }
        }
        else if (this.hasValidStaffLineEdges()) {
            if (this.m_isNorth && RealIsEqualOrMore(top, staffLinesTop)) {
                return; // Only add if it pokes above the staff
            }
            if (!this.m_isNorth && RealIsEqualOrLess(bottom, staffLinesBottom)) {
                return; // Only add if it pokes below the staff
            }
        }
        this.m_shape.add(se);
    }
    /** std::map::emplace: does not overwrite an existing key */
    emplaceStaffLineEdge(key, edge) {
        let i = 0;
        while (i < this.m_staffLineEdges.length && this.m_staffLineEdges[i][0] < key) {
            ++i;
        }
        if (i < this.m_staffLineEdges.length && this.m_staffLineEdges[i][0] === key) {
            return;
        }
        this.m_staffLineEdges.splice(i, 0, [key, edge]);
    }
    hasValidStaffLineEdges() { return this.m_staffLineEdges.length > 0; }
    /** last element with key <= round(x), or the first element */
    edgeAt(x) {
        const rx = Math.round(x);
        let found = this.m_staffLineEdges[0][1];
        for (const [k, v] of this.m_staffLineEdges) {
            if (k > rx) {
                break;
            }
            found = v;
        }
        return found;
    }
    staffLinesTopAtX(x) {
        if (!this.m_staffLineEdges.length) {
            return 0.0;
        }
        return this.edgeAt(x).top;
    }
    staffLinesBottomAtX(x) {
        if (!this.m_staffLineEdges.length) {
            return 0.0;
        }
        return this.edgeAt(x).bottom;
    }
    remove_if(p) { return this.m_shape.remove_if(p); }
    getFilteredCopy(filterOut) {
        const n = this.clone();
        n.m_shape.clear();
        for (const shapeEl of this.m_shape.elements()) {
            if (filterOut(shapeEl)) {
                continue;
            }
            n.m_shape.add(shapeEl);
        }
        return n;
    }
    clear() {
        this.m_staffLineEdges = [];
        this.m_shape.clear();
    }
    minDistance(sl, minHorizontalClearance = 0.0) {
        return this.m_shape.minVerticalDistance(sl.m_shape, minHorizontalClearance);
    }
    minDistanceToShapeAbove(shapeAbove, minHorizontalClearance = 0.0) {
        return shapeAbove.minVerticalDistance(this.m_shape, minHorizontalClearance);
    }
    minDistanceToShapeBelow(shapeBelow, minHorizontalClearance = 0.0) {
        return this.m_shape.minVerticalDistance(shapeBelow, minHorizontalClearance);
    }
    verticalClearanceAbove(shapeAbove) {
        return shapeAbove.verticalClearance(this.m_shape);
    }
    verticalClaranceBelow(shapeBelow) {
        return this.m_shape.verticalClearance(shapeBelow);
    }
    max() {
        return this.m_isNorth ? this.m_shape.top() : this.m_shape.bottom();
    }
    valid() { return !this.m_shape.empty(); }
    translateY(y) {
        this.m_shape.translateY(y);
        return this;
    }
    top(startX = -DBL_MAX, endX = DBL_MAX) {
        let top = DBL_MAX;
        for (const element of this.m_shape.elements()) {
            if (element.right() > startX && element.left() < endX) {
                top = Math.min(top, element.top());
            }
        }
        if (top === DBL_MAX) {
            top = 0.0;
        }
        return top;
    }
    bottom(startX = -DBL_MAX, endX = DBL_MAX) {
        let bottom = -DBL_MAX;
        for (const element of this.m_shape.elements()) {
            if (element.right() > startX && element.left() < endX) {
                bottom = Math.max(bottom, element.bottom());
            }
        }
        if (bottom === -DBL_MAX) {
            bottom = 0.0;
        }
        return bottom;
    }
}
export class Skyline {
    _north = new SkylineLine(true);
    _south = new SkylineLine(false);
    north() { return this._north; }
    south() { return this._south; }
    clear() {
        this._north.clear();
        this._south.clear();
    }
    add(s, item) {
        if (s instanceof Shape) {
            for (const r of s.elements()) {
                this.add(r);
            }
            return;
        }
        const r = s instanceof ShapeElement && item === undefined ? s : new ShapeElement(s, item ?? null);
        if (r.ignoreForLayout()) {
            return;
        }
        const it = r.item();
        let crossSouth = false;
        let crossNorth = false;
        if (it && it.type() === ElementType.STEM) {
            const chord = it.chord();
            if (chord) {
                const beam = chord.beam();
                const tremolo = chord.tremoloTwoChord();
                const isCross = (beam && beam.cross())
                    || (tremolo && tremolo.chord1().staffMove() !== tremolo.chord2().staffMove());
                if (isCross) {
                    let elements = [];
                    if (beam) {
                        elements = beam.elements();
                    }
                    else if (tremolo) {
                        elements = [tremolo.chord1(), tremolo.chord2()];
                    }
                    const thisStaffMove = chord.staffMove();
                    if (thisStaffMove < 0) {
                        crossNorth = true;
                    }
                    else if (thisStaffMove > 0) {
                        crossSouth = true;
                    }
                    for (const element of elements) {
                        const staffMove = element.staffMove();
                        if (staffMove < thisStaffMove) {
                            crossNorth = true;
                        }
                        if (staffMove > thisStaffMove) {
                            crossSouth = true;
                        }
                    }
                }
            }
        }
        if (it && (it.type() === ElementType.ARPEGGIO || it.type() === ElementType.CHORD_BRACKET)) {
            if (it.crossStaff()) {
                crossSouth = true;
            }
        }
        if (!crossNorth) {
            this._north.add(r);
        }
        if (!crossSouth) {
            this._south.add(r);
        }
    }
    /**
     * a is located below this skyline.
     * Calculates the minimum distance between two skylines
     */
    minDistance(s, minHorizontalClearance = 0.0) {
        return this._south.minDistance(s._north, minHorizontalClearance);
    }
}
