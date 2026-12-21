/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/spanner.h/.cpp
 *
 * TODO(port): navigation
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { Fraction } from '../types/fraction.js';
import { ElementType, SpannerSegmentType, VOICES, nidx, track2staff } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { EngravingItem, ElementFlag } from './engravingitem.js';
import { Pid, PropertyGroup } from './property.js';
import { SegmentType } from './segment.js';
import { EditTimeTickAnchors } from './anchors.js';
// ---------------------------------------------------------
//   SpannerSegment
// ---------------------------------------------------------
export class SpannerSegment extends EngravingItem {
    m_p2 = new PointF();
    m_offset2 = new PointF();
    m_spanner = null;
    m_spannerSegmentType = SpannerSegmentType.SINGLE;
    constructor(type, sp, parent, f = ElementFlag.ON_STAFF | ElementFlag.MOVABLE) {
        super(type, parent, f);
        this.m_spanner = sp;
    }
    mag() {
        if (this.spanner().systemFlag()) {
            return 1.0;
        }
        return this.staff() ? this.staff().staffMag(this.spanner().tick()) : 1.0;
    }
    tick() { return this.m_spanner ? this.m_spanner.tick() : new Fraction(0, 1); }
    spanner() { return this.m_spanner; }
    hasSpanner() { return this.m_spanner !== null; }
    setSpanner(val) { return this.m_spanner = val; }
    setSpannerSegmentType(s) { this.m_spannerSegmentType = s; }
    spannerSegmentType() { return this.m_spannerSegmentType; }
    isSingleType() { return this.spannerSegmentType() === SpannerSegmentType.SINGLE; }
    isBeginType() { return this.spannerSegmentType() === SpannerSegmentType.BEGIN; }
    isSingleBeginType() { return this.isSingleType() || this.isBeginType(); }
    isSingleEndType() { return this.isSingleType() || this.isEndType(); }
    isMiddleType() { return this.spannerSegmentType() === SpannerSegmentType.MIDDLE; }
    isEndType() { return this.spannerSegmentType() === SpannerSegmentType.END; }
    subtype() { return this.spanner().subtype(); }
    setSystem(s) {
        const cur = this.system();
        if (cur !== s) {
            if (cur) {
                cur.remove(this);
            }
            if (s) {
                s.add(this);
            }
            else {
                this.resetExplicitParent();
            }
        }
    }
    system() { return this.explicitParent(); }
    userOff2() { return this.m_offset2; }
    setUserOff2(o) { this.m_offset2 = o.clone(); }
    setUserXoffset2(x) { this.m_offset2.setX(x); }
    setUserYoffset2(y) { this.m_offset2.setY(y); }
    setPos2(p) { this.m_p2 = p.clone(); }
    pos2() { return this.m_p2.plus(this.m_offset2); }
    ipos2() { return this.m_p2.clone(); }
    /** C++ returns a reference (rpos2()); modify through this object */
    rpos2() { return this.m_p2; }
    propertyDelegate(pid) {
        switch (pid) {
            case Pid.PLAY:
            case Pid.COLOR:
            case Pid.Z:
            case Pid.VISIBLE:
            case Pid.PLACEMENT:
            case Pid.EXCLUDE_FROM_OTHER_PARTS:
            case Pid.POSITION_LINKED_TO_MASTER:
            case Pid.APPEARANCE_LINKED_TO_MASTER:
            case Pid.SPANNER_TICK:
            case Pid.SPANNER_TICKS:
            case Pid.SPANNER_TRACK2:
                return this.spanner();
            default:
                return null;
        }
    }
    getProperty(pid) {
        const e = this.propertyDelegate(pid);
        if (e) {
            return e.getProperty(pid);
        }
        if (pid === Pid.OFFSET2) {
            return this.m_offset2;
        }
        return super.getProperty(pid);
    }
    setProperty(pid, v) {
        const e = this.propertyDelegate(pid);
        if (e) {
            return e.setProperty(pid, v);
        }
        if (pid === Pid.OFFSET2) {
            this.m_offset2 = v.clone();
            return true;
        }
        return super.setProperty(pid, v);
    }
    propertyDefault(pid) {
        const e = this.propertyDelegate(pid);
        if (e) {
            return e.propertyDefault(pid);
        }
        if (pid === Pid.OFFSET2) {
            return undefined;
        }
        return super.propertyDefault(pid);
    }
    getPropertyStyle(pid) {
        const e = this.propertyDelegate(pid);
        if (e) {
            return e.getPropertyStyle(pid);
        }
        return super.getPropertyStyle(pid);
    }
    resetProperty(pid) {
        const e = this.propertyDelegate(pid);
        if (e) {
            e.resetProperty(pid);
            return;
        }
        super.resetProperty(pid);
    }
    styleChanged() {
        this.spanner().styleChanged();
    }
    setVisible(f) {
        if (this.m_spanner) {
            this.m_spanner.setVisible(f);
        }
        super.setVisible(f);
    }
    /** EngravingItem::setVisible (C++ calls the base implementation explicitly) */
    baseSetVisible(f) { super.setVisible(f); }
    setColor(col) {
        if (this.m_spanner) {
            this.m_spanner.setColor(col);
        }
        super.setColor(col);
    }
    baseSetColor(col) { super.setColor(col); }
    setZ(val) {
        if (this.m_spanner) {
            this.m_spanner.setZ(val);
        }
        super.setZ(val);
    }
    baseSetZ(val) { super.setZ(val); }
    isUserModified() {
        const modified = !this.autoplace() || !this.visible()
            || (this.propertyFlags(Pid.MIN_DISTANCE) === 1 /* PropertyFlags::UNSTYLED */
                || !this.getProperty(Pid.MIN_DISTANCE)
                    .equals(this.propertyDefault(Pid.MIN_DISTANCE)))
            || (!this.isStyled(Pid.OFFSET) && (!this.offset().isNull() || !this.userOff2().isNull()));
        return modified;
    }
    collectForDrawing() {
        return super.collectForDrawing() && (this.spanner().eitherEndVisible() || this.systemFlag());
    }
    accessibleInfo() {
        return this.spanner().accessibleInfo();
    }
    spatiumChanged(ov, nv) {
        super.spatiumChanged(ov, nv);
        if (this.offsetIsSpatiumDependent()) {
            this.m_offset2 = this.m_offset2.times(nv / ov);
        }
    }
    isPropertyLinkedToMaster(id) {
        const linkedForSpannerSegment = super.isPropertyLinkedToMaster(id);
        if (!linkedForSpannerSegment) {
            return false;
        }
        // The property is linked for the spanner segment, but may be unlinked for the spanner, in which case we consider it unlinked
        return this.spanner().isPropertyLinkedToMaster(id);
    }
}
// ---------------------------------------------------------
//   Spanner
//    Virtual base class for slurs, ties, lines etc.
// ---------------------------------------------------------
export var SpannerAnchor;
(function (SpannerAnchor) {
    SpannerAnchor[SpannerAnchor["SEGMENT"] = 0] = "SEGMENT";
    SpannerAnchor[SpannerAnchor["MEASURE"] = 1] = "MEASURE";
    SpannerAnchor[SpannerAnchor["CHORD"] = 2] = "CHORD";
    SpannerAnchor[SpannerAnchor["NOTE"] = 3] = "NOTE";
})(SpannerAnchor || (SpannerAnchor = {}));
function isVisibleCR(e) {
    if (!e || !e.isChordRest()) {
        return true; // assume visible
    }
    const cr = e;
    return cr.measure().visible(cr.staffIdx());
}
export class Spanner extends EngravingItem {
    static Anchor = SpannerAnchor;
    m_startElement = null;
    m_endElement = null;
    m_playSpanner = true;
    m_anchor = SpannerAnchor.SEGMENT;
    m_tick = new Fraction(-1, 1);
    m_ticks = new Fraction(0, 1);
    m_track2 = nidx;
    m_broken = false;
    m_segments = [];
    m_unusedSegments = []; // Currently unused segments which can be reused later.
    constructor(type, parent, f = ElementFlag.NOTHING) {
        super(type, parent, f);
    }
    mag() {
        if (this.systemFlag()) {
            return 1.0;
        }
        return this.staff() ? this.staff().staffMag(this.tick()) : 1.0;
    }
    setScore(s) {
        super.setScore(s);
        for (const seg of this.m_segments ?? []) {
            seg.setScore(s);
        }
    }
    tick() { return this.m_tick; }
    tick2() { return this.m_tick.plus(this.m_ticks); }
    ticks() { return this.m_ticks; }
    setTick(v) {
        if (this.m_tick.eq(v)) {
            return;
        }
        this.m_tick = v;
    }
    setTick2(f) {
        let ticks = f.minus(this.m_tick);
        if (f.lt(this.m_tick)) {
            ticks = this.m_tick.minus(f);
            this.m_tick = f;
        }
        this.setTicks(ticks);
    }
    setTicks(f) {
        if (this.m_ticks.eq(f)) {
            return;
        }
        this.m_ticks = f.negative() ? f.neg() : f;
    }
    isVoiceSpecific() {
        const t = this.type();
        return t === ElementType.TRILL || t === ElementType.HAIRPIN || t === ElementType.LET_RING;
    }
    canBeCrossStaff() {
        switch (this.type()) {
            case ElementType.SLUR:
            case ElementType.TIE:
            case ElementType.ARPEGGIO:
            case ElementType.CHORD_BRACKET:
            case ElementType.GLISSANDO:
            case ElementType.NOTELINE:
                return true;
            default:
                return false;
        }
    }
    track2() { return this.canBeCrossStaff() ? this.m_track2 : this.track(); }
    setTrack2(v) {
        if (!this.canBeCrossStaff()) {
            return;
        }
        this.m_track2 = v;
    }
    triggerLayout() {
        // Don't trigger layout until the tick is correctly set, otherwise is triggers layout of the entire score
        if (this.m_tick.numerator() < 0) {
            return;
        }
        // Spanners do not have parent even when added to a score, so can't check parent here
        const tr2 = this.effectiveTrack2();
        this.score().setLayoutRange(this.m_tick, this.m_tick.plus(this.m_ticks), this.staffIdx(), track2staff(tr2), this);
    }
    effectiveTrack2() {
        return this.canBeCrossStaff() && this.m_track2 !== nidx ? this.m_track2 : this.track();
    }
    broken() { return this.m_broken; }
    setBroken(v) { this.m_broken = v; }
    playSpanner() { return this.m_playSpanner; }
    setPlaySpanner(p) { this.m_playSpanner = p; }
    anchor() { return this.m_anchor; }
    setAnchor(a) { this.m_anchor = a; }
    /** C++ copy constructor: the segments are cloned */
    onCloned(original) {
        super.onCloned(original);
        this.m_segments = [];
        for (const segment of original.m_segments) {
            const newSegment = segment.clone();
            newSegment.setParent(null);
            this.add(newSegment);
        }
    }
    spannerSegments() { return this.m_segments; }
    setSpannerSegments(s) { this.m_segments = s; }
    frontSegment() { return this.m_segments[0]; }
    backSegment() { return this.m_segments[this.m_segments.length - 1]; }
    segmentAt(n) { return this.m_segments[n]; }
    nsegments() { return this.m_segments.length; }
    segmentsEmpty() { return this.m_segments.length === 0; }
    insertTimeUnmanaged(fromTick, len) {
        let newTick1 = this.tick();
        let newTick2 = this.tick2();
        // check spanner start and end point
        if (len.gt(new Fraction(0, 1))) { // adding time
            if (this.tick().ge(fromTick)) { // start after insertion point: shift start to right
                newTick1 = newTick1.plus(len);
            }
            if (this.tick2().gt(fromTick)) { // end after insertion point: shift end to right
                newTick2 = newTick2.plus(len);
            }
        }
        if (len.lt(new Fraction(0, 1))) { // removing time
            const toTick = fromTick.minus(len);
            if (this.tick().gt(fromTick)) { // start after beginning of removed time
                if (this.tick().lt(toTick)) { // start within removed time: bring start at removing point
                    if (this.explicitParent()) {
                        this.parentItem().remove(this);
                        return;
                    }
                    else {
                        newTick1 = fromTick;
                    }
                }
                else { // start after removed time: shift start to left
                    newTick1 = newTick1.plus(len);
                }
            }
            if (this.tick2().gt(fromTick)) { // end after start of removed time
                if (this.tick2().lt(toTick)) { // end within removed time: bring end at removing point
                    newTick2 = fromTick;
                }
                else { // end after removed time: shift end to left
                    newTick2 = newTick2.plus(len);
                }
            }
        }
        // update properties as required
        if (newTick2.le(newTick1)) { // if no longer any span: remove it
            if (this.explicitParent()) {
                this.parentItem().remove(this);
            }
        }
        else { // if either TICKS or TICK did change, update property
            if (!newTick2.minus(newTick1).eq(this.tick2().minus(this.tick()))) {
                this.setProperty(Pid.SPANNER_TICKS, newTick2.minus(newTick1));
            }
            if (!newTick1.eq(this.tick())) {
                this.setProperty(Pid.SPANNER_TICK, newTick1);
            }
        }
    }
    removeUnmanaged() {
        for (const ss of this.spannerSegments()) {
            if (ss.system()) {
                ss.setSystem(null);
            }
        }
        this.score().removeUnmanagedSpanner(this);
    }
    eraseSpannerSegments() {
        for (const seg of this.m_segments) {
            seg.system()?.remove(seg);
        }
        for (const seg of this.m_unusedSegments) {
            seg.system()?.remove(seg);
        }
        this.m_segments = [];
        this.m_unusedSegments = [];
    }
    eitherEndVisible() {
        if (this.isVolta()) {
            return true;
        }
        if (!this.score().staff(this.staffIdx()).show()) {
            return false;
        }
        return isVisibleCR(this.startElement()) || isVisibleCR(this.endElement());
    }
    add(e) {
        const ls = e;
        ls.setSpanner(this);
        ls.setTrack(this.track());
        ls.baseSetZ(this.z());
        this.m_segments.push(ls);
        e.added();
    }
    remove(e) {
        const ss = e;
        if (ss.system()) {
            ss.system().remove(ss);
        }
        this.m_segments = this.m_segments.filter(s => s !== ss);
    }
    scanElements(_func) { }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.PLAY: return this.m_playSpanner;
            case Pid.SPANNER_TICK: return this.m_tick;
            case Pid.SPANNER_TICKS: return this.m_ticks;
            case Pid.SPANNER_TRACK2: return this.track2();
            case Pid.ANCHOR: return this.anchor();
            case Pid.LOCATION_STAVES: return Math.trunc(this.track2() / VOICES) - Math.trunc(this.track() / VOICES);
            case Pid.LOCATION_VOICES: return (this.track2() % VOICES) - Math.trunc(this.track() / VOICES);
            case Pid.LOCATION_FRACTIONS: return this.m_ticks;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.PLAY:
                this.setPlaySpanner(!!v);
                break;
            case Pid.SPANNER_TICK:
                this.triggerLayout(); // spanner may have moved to another system
                this.setTick(v);
                // C++ re-inserts the spanner into the spanner map (keyed by tick); the port's SpannerMap is a list
                break;
            case Pid.SPANNER_TICKS:
                this.triggerLayout(); // spanner may now span for a smaller number of systems
                this.setTicks(v);
                this.setEndElement(null); // invalidate
                break;
            case Pid.TRACK:
                this.setTrack(v);
                this.setStartElement(null); // invalidate
                break;
            case Pid.SPANNER_TRACK2:
                this.setTrack2(v);
                this.setEndElement(null); // invalidate
                break;
            case Pid.ANCHOR:
                this.setAnchor(v);
                break;
            case Pid.POSITION_LINKED_TO_MASTER:
                this.setPositionLinkedToMaster(!!v);
                if (this.isPositionLinkedToMaster()) {
                    for (const seg of this.spannerSegments()) {
                        seg.relinkPropertiesToMaster(PropertyGroup.POSITION);
                    }
                    this.relinkPropertiesToMaster(PropertyGroup.POSITION);
                }
                break;
            case Pid.APPEARANCE_LINKED_TO_MASTER:
                this.setAppearanceLinkedToMaster(!!v);
                if (this.isAppearanceLinkedToMaster()) {
                    for (const seg of this.spannerSegments()) {
                        seg.relinkPropertiesToMaster(PropertyGroup.APPEARANCE);
                    }
                    this.relinkPropertiesToMaster(PropertyGroup.APPEARANCE);
                }
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        this.triggerLayout();
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.PLAY: return true;
            case Pid.ANCHOR: return SpannerAnchor.SEGMENT;
            default: return super.propertyDefault(propertyId);
        }
    }
    // ---------------------------------------------------------
    //   computeStartElement / computeEndElement
    // ---------------------------------------------------------
    computeStartElement() {
        const oldStartElement = this.m_startElement;
        this.doComputeStartElement();
        if (oldStartElement && oldStartElement.isChord()) {
            oldStartElement.removeStartingSpanner(this);
        }
        const startChord = this.m_startElement && this.m_startElement.isChord() ? this.m_startElement : null;
        if (startChord) {
            startChord.addStartingSpanner(this);
        }
    }
    doComputeStartElement() {
        switch (this.m_anchor) {
            case SpannerAnchor.SEGMENT: {
                const startSeg = this.startSegment();
                if (!startSeg) {
                    return;
                }
                if (this.systemFlag()) {
                    this.m_startElement = startSeg;
                }
                else {
                    const startEl = startSeg.element(this.track());
                    this.m_startElement = startEl ? startEl : startSeg.firstElement(track2staff(this.track()));
                }
                break;
            }
            case SpannerAnchor.MEASURE:
                this.m_startElement = this.score().tick2measure(this.tick());
                break;
            case SpannerAnchor.CHORD:
                this.m_startElement = this.startCR();
                break;
            case SpannerAnchor.NOTE:
                break;
        }
    }
    computeEndElement() {
        const oldEndElement = this.m_endElement;
        this.doComputeEndElement();
        if (oldEndElement && oldEndElement.isChord()) {
            oldEndElement.removeEndingSpanner(this);
        }
        const endChord = this.m_endElement && this.m_endElement.isChord() ? this.m_endElement : null;
        if (endChord) {
            endChord.addEndingSpanner(this);
        }
    }
    doComputeEndElement() {
        switch (this.m_anchor) {
            case SpannerAnchor.SEGMENT: {
                const endSeg = this.endSegment();
                if (!endSeg) {
                    return;
                }
                if (this.systemFlag()) {
                    this.m_endElement = endSeg;
                }
                else {
                    const trackIdx = this.effectiveTrack2();
                    const endEl = endSeg.element(trackIdx);
                    this.m_endElement = endEl ? endEl : endSeg.firstElement(track2staff(trackIdx));
                }
                break;
            }
            case SpannerAnchor.MEASURE:
                this.m_endElement = this.score().tick2measure(this.tick2().minus(new Fraction(1, 1920)));
                break;
            case SpannerAnchor.NOTE:
                break;
            case SpannerAnchor.CHORD:
                this.m_endElement = this.endCR();
                break;
        }
    }
    /**
     * Given a spanner and its new end element, the start element of a new spanner 'parallel' to the old one (the note
     * linked to the old start note in the score and track of the new end)
     */
    static endElementFromSpanner(sp, newStart) {
        if (sp.anchor() !== SpannerAnchor.NOTE) {
            return null;
        }
        const oldStart = sp.startElement();
        const oldEnd = sp.endElement();
        if (oldStart === null || oldEnd === null) {
            return null;
        }
        let newEnd = null;
        const score = newStart.score();
        // determine the track where to expect the 'parallel' start element
        const newTrack = newStart.track() + (oldEnd.track() - oldStart.track());
        // look in notes linked to oldEnd for a note with the
        // same score as new score and appropriate track
        for (const newEl of oldEnd.linkList()) {
            const n = newEl;
            if (n.score() === score && n.track() === newTrack) {
                newEnd = n;
                break;
            }
        }
        return newEnd;
    }
    static startElementFromSpanner(sp, newEnd) {
        if (sp.anchor() !== SpannerAnchor.NOTE) {
            return null;
        }
        const oldStart = sp.startElement();
        const oldEnd = sp.endElement();
        if (oldStart === null || oldEnd === null) {
            return null;
        }
        let newStart = null;
        const score = newEnd.score();
        // determine the track where to expect the 'parallel' start element
        const newTrack = (newEnd.track() - oldEnd.track()) + oldStart.track();
        // look in notes linked to oldStart for a note with the
        // same score as new score and appropriate track
        for (const newEl of oldStart.linkList()) {
            const n = newEl;
            if (n.score() === score && n.track() === newTrack) {
                newStart = n;
                break;
            }
        }
        return newStart;
    }
    setNoteSpan(startNote, endNote) {
        if (this.m_anchor !== SpannerAnchor.NOTE) {
            return;
        }
        const score = startNote ? startNote.score() : endNote.score();
        const parent = startNote ? startNote : endNote;
        const tick = startNote ? startNote.tick() : endNote.tick();
        const endTick = endNote ? endNote.tick() : startNote.tick();
        const track = startNote ? startNote.track() : endNote.track();
        const endTrack = endNote ? endNote.track() : startNote.track();
        this.setScore(score);
        this.setParent(parent);
        this.setStartElement(startNote);
        this.setEndElement(endNote);
        this.setTick(tick);
        this.setTick2(endTick);
        this.setTrack(track);
        this.setTrack2(endTrack);
    }
    startElement() { return this.m_startElement; }
    endElement() { return this.m_endElement; }
    setStartElement(e) { this.m_startElement = e; }
    setEndElement(e) { this.m_endElement = e; }
    startMeasure() { return this.m_startElement; }
    endMeasure() { return this.m_endElement; }
    findStartMeasure() {
        if (!this.m_startElement) {
            return null;
        }
        return this.m_startElement.findAncestor(ElementType.MEASURE);
    }
    findEndMeasure() {
        if (!this.m_endElement) {
            return null;
        }
        return this.m_endElement.findAncestor(ElementType.MEASURE);
    }
    startChord() {
        if (this.m_anchor !== SpannerAnchor.CHORD) {
            return null;
        }
        if (!this.m_startElement) {
            this.m_startElement = this.findStartChord();
        }
        return this.m_startElement && this.m_startElement.isChord() ? this.m_startElement : null;
    }
    endChord() {
        if (this.m_anchor !== SpannerAnchor.CHORD) {
            return null;
        }
        if (!this.m_endElement && this.type() === ElementType.SLUR) {
            this.m_endElement = this.findEndChord();
        }
        return this.m_endElement && this.m_endElement.isChord() ? this.m_endElement : null;
    }
    startCR() {
        if (!this.m_startElement || this.m_startElement.score() !== this.score()) {
            this.m_startElement = this.findStartCR();
        }
        return this.m_startElement && this.m_startElement.isChordRest() ? this.m_startElement : null;
    }
    endCR() {
        if (!this.m_endElement || this.m_endElement.score() !== this.score()) {
            this.m_endElement = this.findEndCR();
        }
        return this.m_endElement && this.m_endElement.isChordRest() ? this.m_endElement : null;
    }
    findStartChord() {
        const cr = this.score().findCR(this.tick(), this.track());
        return cr && cr.isChord() ? cr : null;
    }
    findEndChord() {
        const s = this.score().tick2segmentMM(this.tick2(), false, SegmentType.ChordRest);
        const endCR = s ? s.element(this.track2()) : null;
        return endCR && endCR.isChord() ? endCR : null;
    }
    findStartCR() { return this.score().findCR(this.tick(), this.track()); }
    findEndCR() {
        const s = this.score().tick2segmentMM(this.tick2(), false, SegmentType.ChordRest);
        const tr2 = this.effectiveTrack2();
        return s ? s.element(tr2) : null;
    }
    startSegment() {
        const mmRest = this.style().styleB(Sid.createMultiMeasureRests);
        const startTick = this.tick();
        const trackIdx = this.track();
        const staffIdx = track2staff(trackIdx);
        let startSeg = this.score().tick2segment(startTick, true, SegmentType.ChordRest, mmRest);
        if (!startSeg || !startSeg.hasElementsInStaff(staffIdx) || (this.isVoiceSpecific() && !startSeg.element(trackIdx))) {
            startSeg = this.score().tick2segment(startTick, true, SegmentType.TimeTick, mmRest);
        }
        if (!startSeg && startTick.lt(this.score().endTick())) {
            const measure = mmRest ? this.score().tick2measureMM(startTick) : this.score().tick2measure(startTick);
            if (measure) {
                const anchor = EditTimeTickAnchors.createTimeTickAnchor(measure, startTick.minus(measure.tick()), track2staff(trackIdx));
                if (!anchor) {
                    return null;
                }
                EditTimeTickAnchors.updateLayout(measure);
                return anchor.segment();
            }
        }
        if (!startSeg) {
            startSeg = this.score().tick2rightSegment(startTick, mmRest);
        }
        return startSeg;
    }
    endSegment() {
        const mmRest = this.style().styleB(Sid.createMultiMeasureRests);
        const endTick = this.tick2();
        const trackIdx = this.effectiveTrack2();
        const staffIdx = track2staff(trackIdx);
        let endSeg = this.score().tick2segment(endTick, true, SegmentType.ChordRest, mmRest);
        if (!endSeg || !endSeg.hasElementsInStaff(staffIdx) || (this.isVoiceSpecific() && !endSeg.element(trackIdx))) {
            endSeg = this.score().tick2segment(endTick, true, SegmentType.TimeTick, mmRest);
        }
        if (!endSeg && !endTick.isZero()) {
            const measure = mmRest ? this.score().tick2measureMM(endTick) : this.score().tick2measure(endTick);
            if (measure) {
                const anchor = EditTimeTickAnchors.createTimeTickAnchor(measure, endTick.minus(measure.tick()), track2staff(trackIdx));
                EditTimeTickAnchors.updateLayout(measure);
                return anchor.segment();
            }
        }
        if (!endSeg) {
            endSeg = this.score().tick2leftSegment(endTick, mmRest);
        }
        return endSeg;
    }
    setVisible(f) {
        for (const ss of this.m_segments ?? []) {
            ss.baseSetVisible(f);
        }
        super.setVisible(f);
    }
    setColor(col) {
        for (const ss of this.m_segments ?? []) {
            ss.baseSetColor(col);
        }
        super.setColor(col);
    }
    setZ(val) {
        for (const ss of this.m_segments ?? []) {
            ss.baseSetZ(val);
        }
        super.setZ(val);
    }
    pushUnusedSegment(seg) {
        if (!seg) {
            return;
        }
        seg.setSystem(null);
        this.m_unusedSegments.push(seg);
    }
    popUnusedSegment() {
        return this.m_unusedSegments.shift() ?? null;
    }
    /** called when segment from unusedSegments is added back to the spanner */
    reuse(seg) { this.add(seg); }
    reuseSegments(number) {
        while (number > 0) {
            const seg = this.popUnusedSegment();
            if (!seg) {
                break;
            }
            this.reuse(seg);
            --number;
        }
        return number;
    }
    fixupSegments(targetNumber, createSegment) {
        const diff = targetNumber - this.nsegments();
        if (diff === 0) {
            return;
        }
        if (diff > 0) {
            const ncreate = this.reuseSegments(diff);
            for (let i = 0; i < ncreate; ++i) {
                const seg = createSegment(this.score().dummySystem());
                seg.setScore(this.score());
                this.add(seg);
            }
        }
        else { // diff < 0
            const nremove = -diff;
            for (let i = 0; i < nremove; ++i) {
                const seg = this.m_segments.pop();
                this.pushUnusedSegment(seg);
            }
        }
    }
    isUserModified() {
        return this.m_segments.some(seg => seg.isUserModified());
    }
}
