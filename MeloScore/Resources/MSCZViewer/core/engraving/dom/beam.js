/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/beam.h/.cpp (editing is not ported)
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { RealIsEqual } from '../../framework/global/realfn.js';
import { Fraction } from '../types/fraction.js';
import { BeamMode, DirectionV, ElementType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { BeamBase } from './beambase.js';
import { Pid } from './property.js';
import { TDuration } from './durationtype.js';
import { Groups } from './groups.js';
import { SegmentType } from './segment.js';
const beamStyle = [
    { sid: Sid.beamNoSlope, pid: Pid.BEAM_NO_SLOPE },
];
export class Beam extends BeamBase {
    m_elements = []; // must be sorted by tick
    m_isGrace = false;
    m_cross = false;
    m_fullCross = false;
    m_growLeft = 1.0; // define "feather" beams
    m_growRight = 1.0;
    m_beamDist = 0.0;
    m_beamSpacing = 3; // how far apart beams are spaced in quarter spaces
    m_beamWidth = 0.0; // how wide each beam is
    m_isBesideTabStaff = false;
    m_tab = null;
    m_fragments = []; // beam splits across systems
    m_id = 0; // used in read()/write()
    m_minCRMove = 0; // set in layout1()
    m_maxCRMove = 0;
    m_noSlope = false;
    m_slope = 0.0;
    m_notePositions = [];
    m_tremAnchors = [];
    constructor(parent) {
        super(ElementType.BEAM, parent);
        this.initElementStyle(beamStyle);
        this.resetProperty(Pid.BEAM_CROSS_STAFF_MOVE);
    }
    system() { return this.explicitParent(); }
    triggerLayout() {
        if (this.m_elements.length) {
            this.m_elements[0].triggerLayout();
            this.m_elements[this.m_elements.length - 1].triggerLayout();
        }
    }
    elements() { return this.m_elements; }
    clear() { this.m_elements = []; }
    empty() { return this.m_elements.length === 0; }
    /** C++ overloads contains(const ChordRest*) next to EngravingItem::contains(PointF) */
    contains(p) {
        return p instanceof PointF ? super.contains(p) : this.m_elements.includes(p);
    }
    add(e) {
        if (e.isChordRest()) {
            this.addChordRest(e);
        }
    }
    remove(e) {
        if (e.isChordRest()) {
            this.removeChordRest(e);
        }
    }
    addChordRest(a) {
        a.setBeam(this);
        if (!this.m_elements.includes(a)) {
            // insert element in same order as it appears in the score
            if (a.explicitParent() && this.m_elements.length) {
                for (let i = 0; i < this.m_elements.length; ++i) {
                    const s = this.m_elements[i].segment();
                    if (s.tick().gt(a.segment().tick())
                        || (s.tick().eq(a.segment().tick()) && a.segment().next(SegmentType.ChordRest) === s)) {
                        this.m_elements.splice(i, 0, a);
                        return;
                    }
                }
            }
            this.m_elements.push(a);
        }
    }
    removeChordRest(a) {
        const i = this.m_elements.indexOf(a);
        if (i >= 0) {
            this.m_elements.splice(i, 1);
        }
        a.setBeam(null);
    }
    findChordWithCustomStemDirection() {
        for (const rest of this.elements()) {
            if (!rest.isChord()) {
                continue;
            }
            const chord = rest;
            if (chord.stemDirection() !== DirectionV.AUTO) {
                return chord;
            }
        }
        return null;
    }
    topLevelSegmentForElement(element) {
        const segments = this.beamSegments();
        if (segments.length === 0) {
            return null;
        }
        let curSegment = segments[0];
        if (segments.length === 1) {
            return curSegment;
        }
        for (const segment of segments) {
            if (segment.level <= curSegment.level) {
                continue;
            }
            const elementTick = element.tick();
            if (segment.startTick.le(elementTick) && segment.endTick.ge(elementTick)) {
                curSegment = segment;
            }
        }
        return curSegment;
    }
    move(offset) {
        super.move(offset);
        for (const bs of this.m_beamSegments) {
            bs.line.translate(offset);
        }
    }
    /** returns [isBroken16, isBroken32] */
    calcBeamBreaks(cr, prevCr, level) {
        const beamMode = cr.beamMode();
        // get default beam mode -- based on time signature preferences
        if (cr.isRest() && (beamMode === BeamMode.MID || beamMode === BeamMode.BEGIN16 || beamMode === BeamMode.BEGIN32)) {
            switch (beamMode) {
                case BeamMode.MID: return [false, false];
                case BeamMode.BEGIN16: return [level > 0, false];
                default: return [false, level > 1]; // BEGIN32
            }
        }
        const defaultBeamMode = Groups.baseBeamMode(cr, prevCr);
        const isManuallyBroken16 = level >= 1 && beamMode === BeamMode.BEGIN16;
        const isManuallyBroken32 = level >= 2 && beamMode === BeamMode.BEGIN32;
        const isDefaultBroken16 = beamMode === BeamMode.AUTO && level >= 1 && defaultBeamMode === BeamMode.BEGIN16;
        const isDefaultBroken32 = beamMode === BeamMode.AUTO && level >= 2 && defaultBeamMode === BeamMode.BEGIN32;
        let isBroken16 = isManuallyBroken16 || isDefaultBroken16;
        let isBroken32 = isManuallyBroken32 || isDefaultBroken32;
        // deal with beam-embedded triplets by breaking beams as if they were a single beat
        if (level > 0 && prevCr && cr.beamMode() === BeamMode.AUTO) {
            if (cr.tuplet() && cr.tuplet() !== prevCr.tuplet()) {
                const beams = Math.max(new TDuration(cr.tuplet().ticks()).hooks(), 1);
                if (beams <= level) {
                    isBroken16 = level === 1;
                    isBroken32 = level >= 2;
                }
            }
            else if (prevCr.tuplet() && prevCr.tuplet() !== cr.tuplet()) {
                const beams = Math.max(new TDuration(prevCr.tuplet().ticks()).hooks(), 1);
                if (beams <= level) {
                    isBroken16 = level === 1;
                    isBroken32 = level >= 2;
                }
            }
        }
        return [isBroken16, isBroken32];
    }
    setDirection(d) {
        if (this.direction() === d || this.m_cross) {
            return;
        }
        this.doSetDirection(d);
        if (d !== DirectionV.AUTO) {
            this.setUp(d === DirectionV.UP);
        }
        for (const e of this.elements()) {
            if (e.isChord()) {
                e.setStemDirection(d);
            }
        }
    }
    id() { return this.m_id; }
    setId(i) { this.m_id = i; }
    growLeft() { return this.m_growLeft; }
    growRight() { return this.m_growRight; }
    setGrowLeft(val) { this.m_growLeft = val; }
    setGrowRight(val) { this.m_growRight = val; }
    setAsFeathered(slower) {
        if (slower) {
            this.undoChangeProperty(Pid.GROW_LEFT, 1.0);
            this.undoChangeProperty(Pid.GROW_RIGHT, 0.0);
        }
        else {
            this.undoChangeProperty(Pid.GROW_LEFT, 0.0);
            this.undoChangeProperty(Pid.GROW_RIGHT, 1.0);
        }
    }
    reset() {
        if (!RealIsEqual(this.growLeft(), 1.0)) {
            this.undoChangeProperty(Pid.GROW_LEFT, 1.0);
        }
        if (!RealIsEqual(this.growRight(), 1.0)) {
            this.undoChangeProperty(Pid.GROW_RIGHT, 1.0);
        }
        if (this.userModified()) {
            this.undoChangeProperty(Pid.BEAM_POS, this.beamPos());
            this.undoChangeProperty(Pid.USER_MODIFIED, false);
        }
        this.undoChangeProperty(Pid.STEM_DIRECTION, DirectionV.AUTO);
        this.undoResetProperty(Pid.BEAM_NO_SLOPE);
        this.undoResetProperty(Pid.BEAM_CROSS_STAFF_MOVE);
        this.undoChangeProperty(Pid.GENERATED, true);
    }
    beamPos() {
        if (this.m_fragments.length === 0) {
            return [0.0, 0.0];
        }
        const f = this.m_fragments[this.m_fragments.length - 1];
        const idx = this.directionIdx();
        const sp = this.spatium();
        return [f.py1[idx] / sp, f.py2[idx] / sp];
    }
    setBeamPos(bp) {
        if (this.m_fragments.length === 0) {
            this.m_fragments.push({ py1: [0, 0], py2: [0, 0] });
        }
        const f = this.m_fragments[this.m_fragments.length - 1];
        const idx = this.directionIdx();
        this.setUserModified(true);
        this.setGenerated(false);
        const sp = this.spatium();
        if (this.noSlope()) {
            f.py1[idx] = f.py2[idx] = (bp[0] + bp[1]) * 0.5 * sp;
        }
        else {
            f.py1[idx] = bp[0] * sp;
            f.py2[idx] = bp[1] * sp;
        }
    }
    beamDist() { return this.m_beamDist; }
    setBeamDist(d) { this.m_beamDist = d; }
    beamWidth() { return this.m_beamWidth; }
    setBeamWidth(w) { this.m_beamWidth = w; }
    beamWidthForShape() { return this.m_beamWidth; }
    beamSpacing() { return this.m_beamSpacing; }
    setBeamSpacing(val) { this.m_beamSpacing = val; }
    noSlope() { return this.m_noSlope; }
    setNoSlope(b) {
        this.m_noSlope = b;
        // Make flat if usermodified
        if (this.m_noSlope && this.userModified() && this.m_fragments.length) {
            const idx = this.directionIdx();
            const f = this.m_fragments[this.m_fragments.length - 1];
            f.py1[idx] = f.py2[idx] = (f.py1[idx] + f.py2[idx]) * 0.5;
        }
    }
    slope() { return this.m_slope; }
    setSlope(val) { this.m_slope = val; }
    computeAndSetSlope() {
        const xDiff = this.m_endAnchor.x() - this.m_startAnchor.x();
        const yDiff = this.m_endAnchor.y() - this.m_startAnchor.y();
        if (Math.abs(xDiff) < 0.5 * this.spatium()) {
            // Temporary safeguard: a beam this short is invisible on the tablature, but it
            // still produces a slope that messes up the beam layout
            this.setSlope(0.0);
        }
        else {
            this.setSlope(yDiff / xDiff);
        }
    }
    setIsGrace(val) { this.m_isGrace = val; }
    isGrace() { return this.m_isGrace; }
    cross() { return this.m_cross; }
    setCross(val) { this.m_cross = val; }
    fullCross() { return this.m_fullCross; }
    setFullCross(v) { this.m_fullCross = v; }
    minCRMove() { return this.m_minCRMove; }
    setMinMove(val) { this.m_minCRMove = val; }
    maxCRMove() { return this.m_maxCRMove; }
    setMaxMove(val) { this.m_maxCRMove = val; }
    addSkyline(sk) {
        if (this.m_beamSegments.length === 0 || !this.addToSkyline()) {
            return;
        }
        sk.add(this.m_beamSegments[0].shape());
    }
    tremAnchors() { return this.m_tremAnchors; }
    beamFragments() { return this.m_fragments; }
    addBeamFragment(f) { this.m_fragments.push(f); }
    clearBeamSegments() {
        for (const chordRest of this.m_elements) {
            chordRest.setBeamlet(null);
        }
        super.clearBeamSegments();
    }
    tab() { return this.m_tab; }
    setTab(t) { this.m_tab = t; }
    isBesideTabStaff() { return this.m_isBesideTabStaff; }
    setIsBesideTabStaff(val) { this.m_isBesideTabStaff = val; }
    notePositions() { return this.m_notePositions; }
    setNotePositions(v) { this.m_notePositions = v; }
    tick() { return this.m_elements.length === 0 ? new Fraction(0, 1) : this.m_elements[0].segment().tick(); }
    rtick() { return this.m_elements.length === 0 ? new Fraction(0, 1) : this.m_elements[0].segment().rtick(); }
    ticks() {
        let ticks = new Fraction(0, 1);
        for (const cr of this.m_elements) {
            ticks = ticks.plus(cr.actualTicks());
        }
        return ticks;
    }
    hasAllRests() {
        return !this.m_elements.some(cr => cr && cr.isChord());
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.GROW_LEFT: return this.growLeft();
            case Pid.GROW_RIGHT: return this.growRight();
            case Pid.BEAM_POS: return this.beamPos();
            case Pid.BEAM_NO_SLOPE: return this.noSlope();
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.GROW_LEFT:
                this.setGrowLeft(v);
                break;
            case Pid.GROW_RIGHT:
                this.setGrowRight(v);
                break;
            case Pid.BEAM_POS:
                if (this.userModified()) {
                    this.setBeamPos(v);
                }
                break;
            case Pid.BEAM_NO_SLOPE:
                this.setNoSlope(!!v);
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
    propertyDefault(id) {
        switch (id) {
            case Pid.GROW_LEFT: return 1.0;
            case Pid.GROW_RIGHT: return 1.0;
            case Pid.BEAM_POS: return this.beamPos();
            default: return super.propertyDefault(id);
        }
    }
    spatiumChanged(oldValue, newValue) {
        const idx = this.directionIdx();
        if (this.userModified()) {
            const diff = newValue / oldValue;
            for (const f of this.m_fragments) {
                f.py1[idx] = f.py1[idx] * diff;
                f.py2[idx] = f.py2[idx] * diff;
            }
        }
    }
}
