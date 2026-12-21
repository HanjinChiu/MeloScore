/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/engravingitem.h/.cpp
 *
 * Not ported: drag & drop editing, accessibility, linking to parts (excerpts).
 */
import { Color } from '../../framework/draw/types/color.js';
import { PointF, RectF, SizeF } from '../../framework/draw/types/geometry.js';
import { Spatium } from '../types/dimension.js';
import { Fraction } from '../types/fraction.js';
import { P_TYPE, propertyValueEquals } from '../types/propertyvalue.js';
import { AutoOnOff, DirectionH, DirectionV, ElementType, ParenthesesMode, PlacementV, VoiceAssignment, nidx, staff2track, track2staff, track2voice, trackZeroVoice, VOICES, } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { Shape } from '../infrastructure/shape.js';
import { EngravingObject, PropertyPropagation, linkHooks } from './engravingobject.js';
import { Pid, PropertyFlags, PropertyGroup, propertyGroup, propertyLink, propertyLinkSameScore, propertyType } from './property.js';
import { EngravingConfiguration } from '../internal/engravingconfiguration.js';
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
import { arg, mtrc } from '../../framework/global/translation.js';
import { RealIsNull } from '../../framework/global/realfn.js';
import { ticks_beat } from './sig.js';
// (imports of the editing section)
import { LineF } from '../../framework/draw/types/geometry.js';
import { lrint } from '../../framework/global/realfn.js';
import { SingleElementGroup } from './elementgroup.js';
import { ElementEditData } from '../editing/elementeditdata.js';
import { Grip, KeyboardKey, KeyboardModifier } from '../editing/editdata.js';
import { MScore } from './mscore.js';
import { RWRegister } from '../rw/rwregister.js';
export var ElementFlag;
(function (ElementFlag) {
    ElementFlag[ElementFlag["NOTHING"] = 0] = "NOTHING";
    ElementFlag[ElementFlag["DROP_TARGET"] = 1] = "DROP_TARGET";
    ElementFlag[ElementFlag["NOT_SELECTABLE"] = 2] = "NOT_SELECTABLE";
    ElementFlag[ElementFlag["MOVABLE"] = 4] = "MOVABLE";
    ElementFlag[ElementFlag["COMPOSITION"] = 8] = "COMPOSITION";
    ElementFlag[ElementFlag["ON_STAFF"] = 16] = "ON_STAFF";
    ElementFlag[ElementFlag["SELECTED"] = 32] = "SELECTED";
    ElementFlag[ElementFlag["GENERATED"] = 64] = "GENERATED";
    ElementFlag[ElementFlag["INVISIBLE"] = 128] = "INVISIBLE";
    ElementFlag[ElementFlag["NO_AUTOPLACE"] = 256] = "NO_AUTOPLACE";
    ElementFlag[ElementFlag["SYSTEM"] = 512] = "SYSTEM";
    ElementFlag[ElementFlag["PLACE_ABOVE"] = 1024] = "PLACE_ABOVE";
    ElementFlag[ElementFlag["SIZE_SPATIUM_DEPENDENT"] = 2048] = "SIZE_SPATIUM_DEPENDENT";
    ElementFlag[ElementFlag["REPEAT_END"] = 4096] = "REPEAT_END";
    ElementFlag[ElementFlag["REPEAT_START"] = 8192] = "REPEAT_START";
    ElementFlag[ElementFlag["REPEAT_JUMP"] = 16384] = "REPEAT_JUMP";
    ElementFlag[ElementFlag["IRREGULAR"] = 32768] = "IRREGULAR";
    ElementFlag[ElementFlag["LINE_BREAK"] = 65536] = "LINE_BREAK";
    ElementFlag[ElementFlag["PAGE_BREAK"] = 131072] = "PAGE_BREAK";
    ElementFlag[ElementFlag["SECTION_BREAK"] = 262144] = "SECTION_BREAK";
    ElementFlag[ElementFlag["NO_BREAK"] = 524288] = "NO_BREAK";
    ElementFlag[ElementFlag["HEADER"] = 1048576] = "HEADER";
    ElementFlag[ElementFlag["TRAILER"] = 2097152] = "TRAILER";
    ElementFlag[ElementFlag["COURTESY_KEYSIG"] = 4194304] = "COURTESY_KEYSIG";
    ElementFlag[ElementFlag["COURTESY_TIMESIG"] = 8388608] = "COURTESY_TIMESIG";
    ElementFlag[ElementFlag["COURTESY_CLEF"] = 16777216] = "COURTESY_CLEF";
    ElementFlag[ElementFlag["ENABLED"] = 33554432] = "ENABLED";
    ElementFlag[ElementFlag["EMPTY"] = 67108864] = "EMPTY";
    ElementFlag[ElementFlag["WRITTEN"] = 134217728] = "WRITTEN";
    ElementFlag[ElementFlag["END_OF_MEASURE_CHANGE"] = 268435456] = "END_OF_MEASURE_CHANGE";
})(ElementFlag || (ElementFlag = {}));
export var OffsetChange;
(function (OffsetChange) {
    OffsetChange[OffsetChange["RELATIVE_OFFSET"] = -1] = "RELATIVE_OFFSET";
    OffsetChange[OffsetChange["NONE"] = 0] = "NONE";
    OffsetChange[OffsetChange["ABSOLUTE_OFFSET"] = 1] = "ABSOLUTE_OFFSET";
})(OffsetChange || (OffsetChange = {}));
export var KerningType;
(function (KerningType) {
    KerningType[KerningType["KERNING"] = 0] = "KERNING";
    KerningType[KerningType["NON_KERNING"] = 1] = "NON_KERNING";
    KerningType[KerningType["KERN_UNTIL_LEFT_EDGE"] = 2] = "KERN_UNTIL_LEFT_EDGE";
    KerningType[KerningType["KERN_UNTIL_CENTER"] = 3] = "KERN_UNTIL_CENTER";
    KerningType[KerningType["KERN_UNTIL_RIGHT_EDGE"] = 4] = "KERN_UNTIL_RIGHT_EDGE";
    KerningType[KerningType["SAME_VOICE_LIMIT"] = 5] = "SAME_VOICE_LIMIT";
    KerningType[KerningType["ALLOW_COLLISION"] = 6] = "ALLOW_COLLISION";
})(KerningType || (KerningType = {}));
/**
 * Hook used by LayoutData.shape() for items whose shape is computed lazily
 * by the layout code (in C++ the dom calls into the rendering module directly).
 */
export const ldataShapeHooks = {};
// Segment::CHORD_REST_OR_TIME_TICK_TYPE (SegmentType::ChordRest | SegmentType::TimeTick); segment.ts can't be imported here
const CHORD_REST_OR_TIME_TICK_TYPE = 0x2000 | 0x1000;
export class LayoutData {
    autoplace = { offsetChanged: OffsetChange.NONE, changedPos: new PointF() };
    m_item;
    m_isSkipDraw = false;
    m_mag = 1.0; // standard magnification (derived value)
    m_posSet = false;
    m_posX = 0;
    m_posY = 0;
    m_shape = null;
    m_mask = null;
    m_itemSnappedBefore = null;
    m_itemSnappedAfter = null;
    m_staffCenteringInfo = { availableVertSpaceAbove: 0, availableVertSpaceBelow: 0 };
    constructor(item) {
        this.m_item = item;
    }
    item() { return this.m_item; }
    reset() {
        this.m_shape = null;
        this.m_mask = null;
    }
    isValid() { return this.m_shape !== null && this.m_shape.bbox().isValid(); }
    isSkipDraw() { return this.m_isSkipDraw; }
    setIsSkipDraw(val) { this.m_isSkipDraw = val; }
    mag() { return this.m_mag; }
    setMag(val) { this.m_mag = val; }
    isSetPos() { return this.m_posSet; }
    pos() { return new PointF(this.m_posX, this.m_posY); }
    posX() { return this.m_posX; }
    posY() { return this.m_posY; }
    setPos(x, y) {
        if (x instanceof PointF) {
            this.doSetPos(x.x(), x.y());
        }
        else {
            this.doSetPos(x, y ?? 0);
        }
    }
    setPosX(x) { this.doSetPos(x, this.m_posY); }
    setPosY(y) { this.doSetPos(this.m_posX, y); }
    move(p) { this.doSetPos(this.m_posX + p.x(), this.m_posY + p.y()); }
    moveX(x) { this.doSetPos(this.m_posX + x, this.m_posY); }
    moveY(y) { this.doSetPos(this.m_posX, this.m_posY + y); }
    doSetPos(x, y) {
        this.m_posSet = true;
        this.m_posX = x;
        this.m_posY = y;
    }
    isSetBbox() { return this.m_shape !== null; }
    clearBbox() { this.m_shape = null; }
    bbox() {
        const sh = this.m_shape;
        if (!sh) {
            return new RectF();
        }
        switch (this.m_item.type()) {
            case ElementType.NOTE:
            case ElementType.ORNAMENT: {
                const els = sh.elements();
                return els.length ? new RectF(els[0].x(), els[0].y(), els[0].width(), els[0].height()) : new RectF();
            }
            default:
                break;
        }
        return sh.bbox();
    }
    isSetShape() { return this.m_shape !== null; }
    clearShape() { this.m_shape = null; }
    /** returns a copy of the shape, including the parentheses of the item */
    shape(checkHook = true) {
        const hook = ldataShapeHooks[this.m_item.type()];
        if (hook && checkHook) {
            hook(this.m_item, this);
        }
        const sh = this.m_shape ? this.m_shape.clone() : new Shape();
        switch (this.m_item.type()) {
            case ElementType.BEAM:
            case ElementType.GRACE_NOTES_GROUP:
            case ElementType.ORNAMENT:
            case ElementType.OTTAVA_SEGMENT:
            case ElementType.VOLTA_SEGMENT:
            case ElementType.PEDAL_SEGMENT:
            case ElementType.TEXTLINE_SEGMENT:
            case ElementType.HARMONIC_MARK_SEGMENT:
            case ElementType.PALM_MUTE_SEGMENT:
            case ElementType.LET_RING_SEGMENT:
            case ElementType.GRADUAL_TEMPO_CHANGE_SEGMENT:
            case ElementType.RASGUEADO_SEGMENT:
            case ElementType.WHAMMY_BAR_SEGMENT:
            case ElementType.SLUR_SEGMENT:
            case ElementType.TIE_SEGMENT:
            case ElementType.LAISSEZ_VIB_SEGMENT:
            case ElementType.PARTIAL_TIE_SEGMENT:
            case ElementType.NOTE:
            case ElementType.CHORD:
            case ElementType.REST:
            case ElementType.MEASURE_REPEAT:
            case ElementType.MMREST:
            case ElementType.TUPLET:
            case ElementType.HAIRPIN_SEGMENT:
            case ElementType.TRILL_SEGMENT:
            case ElementType.GUITAR_BEND_SEGMENT:
                return sh;
            default:
                break;
        }
        const leftParen = this.m_item.leftParen();
        if (leftParen && leftParen.addToSkyline()) {
            sh.add(leftParen.ldata().shape().translated(leftParen.pos()));
        }
        const rightParen = this.m_item.rightParen();
        if (rightParen && rightParen.addToSkyline()) {
            sh.add(rightParen.ldata().shape().translated(rightParen.pos()));
        }
        return sh;
    }
    /** direct access to the stored shape (no copy) */
    rawShape() { return this.m_shape; }
    setShape(sh) { this.m_shape = sh; }
    setBbox(r, y, w, h) {
        const rect = r instanceof RectF ? r : new RectF(r, y, w, h);
        this.m_shape = new Shape(rect, this.m_item, Shape.Type.Fixed);
    }
    addBbox(r) {
        if (!this.m_shape) {
            this.m_shape = new Shape();
        }
        this.m_shape.addBBox(r);
    }
    setHeight(v) {
        const r = this.bbox();
        r.setHeight(v);
        this.setBbox(r);
    }
    setWidth(v) {
        const r = this.bbox();
        r.setWidth(v);
        this.setBbox(r);
    }
    setMask(m) { this.m_mask = m; }
    mask() { return this.m_mask; }
    offsetChanged() { return this.autoplace.offsetChanged; }
    connectItemSnappedBefore(itemBefore) {
        if (!itemBefore || itemBefore === this.m_item || itemBefore === this.m_itemSnappedAfter
            || itemBefore.ldata().itemSnappedBefore() === this.m_item) {
            return;
        }
        this.m_itemSnappedBefore = itemBefore;
        itemBefore.mutldata().m_itemSnappedAfter = this.m_item;
    }
    disconnectItemSnappedBefore() {
        if (!this.m_itemSnappedBefore) {
            return;
        }
        this.m_itemSnappedBefore.mutldata().m_itemSnappedAfter = null;
        this.m_itemSnappedBefore = null;
    }
    connectItemSnappedAfter(itemAfter) {
        if (!itemAfter || itemAfter === this.m_item || itemAfter === this.m_itemSnappedBefore
            || itemAfter.ldata().itemSnappedAfter() === this.m_item) {
            return;
        }
        this.m_itemSnappedAfter = itemAfter;
        itemAfter.mutldata().m_itemSnappedBefore = this.m_item;
    }
    disconnectItemSnappedAfter() {
        if (!this.m_itemSnappedAfter) {
            return;
        }
        this.m_itemSnappedAfter.mutldata().m_itemSnappedBefore = null;
        this.m_itemSnappedAfter = null;
    }
    disconnectSnappedItems() {
        this.disconnectItemSnappedBefore();
        this.disconnectItemSnappedAfter();
    }
    itemSnappedBefore() { return this.m_itemSnappedBefore; }
    itemSnappedAfter() { return this.m_itemSnappedAfter; }
    staffCenteringInfo() { return this.m_staffCenteringInfo; }
    setStaffCenteringInfo(availSpaceAbove, availSpaceBelow) {
        this.m_staffCenteringInfo = { availableVertSpaceAbove: availSpaceAbove, availableVertSpaceBelow: availSpaceBelow };
    }
}
/** set by dom/parenthesis.ts and dom/factory.ts (avoids circular imports; createItem: C++ Factory::createItem) */
export const itemFactories = {};
/**
 * Not in MuseScore: a color that replaces the color of items while a page is painted (the score comparison, src/diff);
 * null: the item's own color.
 */
let s_colorOverride = null;
export function setItemColorOverride(fn) {
    s_colorOverride = fn;
}
export class EngravingItem extends EngravingObject {
    m_z = -1;
    m_color = Color.BLACK.clone();
    m_track = nidx; // staffIdx * VOICES + voice
    m_offset = new PointF(); // offset from reference position, set by autoplace or user
    m_minDistance = new Spatium(0); // autoplace min distance
    m_flags = ElementFlag.NOTHING;
    m_excludeVerticalAlign = false;
    m_layoutData = null;
    m_leftParenthesis = null;
    m_rightParenthesis = null;
    m_isPositionLinkedToMaster = true;
    m_isAppearanceLinkedToMaster = true;
    m_excludeFromOtherParts = false;
    /** helper flag for bsp */
    itemDiscovered = false;
    constructor(type, parent = null, f = ElementFlag.NOTHING) {
        super(type, parent);
        this.m_flags = f;
    }
    isEngravingItem() { return true; }
    parentItem(explicitParent = true) {
        const p = explicitParent ? this.explicitParent() : this.parent();
        if (p && p.isEngravingItem()) {
            return p;
        }
        return null;
    }
    childrenItems(all = false) {
        const list = [];
        const collect = (item) => {
            for (const ch of item.children()) {
                if (ch.isEngravingItem()) {
                    list.push(ch);
                    if (all) {
                        collect(ch);
                    }
                }
            }
        };
        collect(this);
        return list;
    }
    findAncestor(t) {
        let e = this;
        while (e && e.type() !== t) {
            e = e.parentItem();
        }
        return e;
    }
    findMeasure() {
        if (this.isMeasure()) {
            return this;
        }
        else if (this.explicitParent()) {
            return this.parentItem().findMeasure();
        }
        return null;
    }
    isBefore(item) {
        if (!item) {
            return false;
        }
        if (!this.tick().eq(item.tick())) {
            return this.tick().lt(item.tick());
        }
        const thisMeasure = this.findMeasure();
        const otherMeasure = item.findMeasure();
        if (thisMeasure !== otherMeasure) {
            return thisMeasure.isBefore(otherMeasure);
        }
        const thisSeg = this.findAncestor(ElementType.SEGMENT);
        const otherSeg = item.findAncestor(ElementType.SEGMENT);
        if (!thisSeg || !otherSeg || !thisSeg.isSegment() || !otherSeg.isSegment()) {
            return false;
        }
        return thisSeg.goesBefore(otherSeg);
    }
    findMeasureBase() {
        if (this.isMeasureBase()) {
            return this;
        }
        else if (this.explicitParent()) {
            return this.parentItem().findMeasureBase();
        }
        return null;
    }
    elementBase() { return this; }
    isPlayable() {
        switch (this.type()) {
            case ElementType.NOTE:
            case ElementType.CHORD:
                return true;
            case ElementType.HARMONY:
                return !!this.explicitParent() && this.explicitParent().isSegment();
            default:
                return false;
        }
    }
    /** hooks called after the item was added to / removed from its parent */
    added() { }
    removed() { }
    subtype() { return -1; }
    subtypeUserName() { return new TranslatableString(); }
    translatedSubtypeUserName() { return this.subtypeUserName().translated(); }
    isUserModified() {
        for (const spp of this.styledProperties()) {
            const pid = spp.pid;
            const val = this.getProperty(pid);
            const defaultValue = this.propertyDefault(pid);
            if (propertyType(pid) === P_TYPE.MILLIMETRE) {
                if (Math.abs(val - defaultValue) > 0.0001) { // we don’t care spatium diffs that small
                    return true;
                }
            }
            else {
                if (!propertyValueEquals(val, defaultValue)) {
                    return true;
                }
            }
        }
        for (const p of [Pid.VISIBLE, Pid.OFFSET, Pid.COLOR, Pid.Z, Pid.AUTOPLACE]) {
            if (!propertyValueEquals(this.getProperty(p), this.propertyDefault(p))) {
                return true;
            }
        }
        return false;
    }
    // accessibility (the status bar text; TODO(port): screenReaderInfo, accessibleExtraInfo)
    accessibleInfo() {
        return this.translatedTypeUserName();
    }
    /** bar and displayed bar 1-based, beat 1-based with the fraction of the beat (C++ float) */
    barbeat() {
        let parent = this;
        while (parent && !parent.isSegment() && !parent.isMeasure()) {
            parent = parent.parentItem();
        }
        if (!parent) {
            return { bar: 0, displayedBar: 0, beat: 0 };
        }
        let bar = 0;
        let displayedBar = 0;
        let beat = 0;
        let ticks = 0;
        const timeSigMap = this.score().sigmap();
        let ticksB = ticks_beat(timeSigMap.timesig(0).timesig().denominator());
        if (parent.isSegment()) {
            const segment = parent;
            [bar, beat, ticks] = timeSigMap.tickValues(segment.tick().ticks());
            ticksB = ticks_beat(timeSigMap.timesig(segment.tick().ticks()).timesig().denominator());
            const measure = segment.findMeasure();
            if (measure) {
                displayedBar = measure.no();
            }
        }
        else if (parent.isMeasure()) {
            const measure = parent;
            bar = measure.no();
            displayedBar = bar;
            beat = -1;
            ticks = 0;
        }
        return { bar: bar + 1, displayedBar: displayedBar + 1, beat: Math.fround(beat + 1 + ticks / Math.fround(ticksB)) };
    }
    /** a fraction of ticks for use as a "Beat" reference in the Select All Similar filter */
    beat() {
        const tsm = this.score().sigmap();
        let [, beat, ticks] = tsm.tickValues(this.tick().ticks());
        const ticksB = ticks_beat(tsm.timesig(this.tick().ticks()).timesig().denominator());
        const complexFraction = new Fraction((++beat * ticksB) + ticks, ticksB);
        return complexFraction.reduced();
    }
    formatBarsAndBeats() {
        let result = '';
        const barbeat = this.barbeat();
        if (barbeat.bar !== 0) {
            result = arg(mtrc('engraving', 'Measure: %1'), barbeat.bar);
            if (barbeat.displayedBar !== barbeat.bar) {
                result += '; ' + arg(mtrc('engraving', 'Displayed measure: %1'), barbeat.displayedBar);
            }
            if (!RealIsNull(barbeat.beat)) {
                result += '; ' + arg(mtrc('engraving', 'Beat: %1'), stringNumber(barbeat.beat));
            }
        }
        return result;
    }
    spatium() {
        const pi = this.explicitParent() ? this.parentItem() : null;
        if (this.systemFlag() || (pi && pi.systemFlag())) {
            return this.style().spatium();
        }
        const s = this.staff();
        return s ? s.spatium(this) : this.style().spatium();
    }
    defaultSpatium() { return this.style().defaultSpatium(); }
    absoluteFromSpatium(sp) { return sp.val() * this.spatium(); }
    // flags
    setFlag(f, v) {
        if (v) {
            this.m_flags |= f;
        }
        else {
            this.m_flags &= ~f;
        }
    }
    flag(f) { return (this.m_flags & f) !== 0; }
    flags() { return this.m_flags; }
    selected() { return this.flag(ElementFlag.SELECTED); }
    setSelected(f) { this.setFlag(ElementFlag.SELECTED, f); }
    dropTarget() { return this.flag(ElementFlag.DROP_TARGET); }
    setDropTarget(v) { this.setFlag(ElementFlag.DROP_TARGET, v); }
    visible() { return !this.flag(ElementFlag.INVISIBLE); }
    setVisible(f) { this.setFlag(ElementFlag.INVISIBLE, !f); }
    sizeIsSpatiumDependent() { return !this.flag(ElementFlag.SIZE_SPATIUM_DEPENDENT); }
    setSizeIsSpatiumDependent(v) { this.setFlag(ElementFlag.SIZE_SPATIUM_DEPENDENT, !v); }
    offsetIsSpatiumDependent() {
        return this.sizeIsSpatiumDependent() || this.flag(ElementFlag.ON_STAFF);
    }
    /** the spatium of the score changed (Score::spatiumChanged) */
    spatiumChanged(oldValue, newValue) {
        this.spatiumChangedItem(oldValue, newValue);
    }
    /** EngravingItem::spatiumChanged (non-virtual call of the base implementation) */
    spatiumChangedItem(oldValue, newValue) {
        if (this.offsetIsSpatiumDependent()) {
            this.m_offset = this.m_offset.times(newValue / oldValue);
        }
    }
    placement() {
        return this.flag(ElementFlag.PLACE_ABOVE) && !this.isSystemObjectBelowBottomStaff() ? PlacementV.ABOVE : PlacementV.BELOW;
    }
    setPlacement(val) { this.setFlag(ElementFlag.PLACE_ABOVE, val === PlacementV.ABOVE); }
    placeAbove() { return this.placement() === PlacementV.ABOVE; }
    placeBelow() { return this.placement() === PlacementV.BELOW; }
    placeMultiple() { return true; }
    generated() { return this.flag(ElementFlag.GENERATED); }
    setGenerated(val) { this.setFlag(ElementFlag.GENERATED, val); }
    minDistance() { return this.m_minDistance; }
    reset() {
        this.undoResetProperty(Pid.AUTOPLACE);
        this.undoResetProperty(Pid.PLACEMENT);
        this.undoResetProperty(Pid.MIN_DISTANCE);
        this.undoResetProperty(Pid.OFFSET);
        this.undoResetProperty(Pid.LEADING_SPACE);
        this.setOffsetChanged(false);
        super.reset();
    }
    setOffsetChanged(v, absolute = true, diff = new PointF()) {
        const ldata = this.mutldata();
        if (v) {
            ldata.autoplace.offsetChanged = absolute ? OffsetChange.ABSOLUTE_OFFSET : OffsetChange.RELATIVE_OFFSET;
        }
        else {
            ldata.autoplace.offsetChanged = OffsetChange.NONE;
        }
        ldata.autoplace.changedPos = this.pos().plus(diff);
    }
    setMinDistance(v) { this.m_minDistance = v; }
    systemFlag() { return this.flag(ElementFlag.SYSTEM); }
    setSystemFlag(v) { this.setFlag(ElementFlag.SYSTEM, v); }
    header() { return this.flag(ElementFlag.HEADER); }
    setHeader(v) { this.setFlag(ElementFlag.HEADER, v); }
    trailer() { return this.flag(ElementFlag.TRAILER); }
    setTrailer(v) { this.setFlag(ElementFlag.TRAILER, v); }
    selectable() { return !this.flag(ElementFlag.NOT_SELECTABLE); }
    setSelectable(v) { this.setFlag(ElementFlag.NOT_SELECTABLE, !v); }
    composition() { return this.flag(ElementFlag.COMPOSITION); }
    setComposition(v) { this.setFlag(ElementFlag.COMPOSITION, v); }
    isMovable() { return this.flag(ElementFlag.MOVABLE); }
    enabled() { return this.flag(ElementFlag.ENABLED); }
    setEnabled(v) { this.setFlag(ElementFlag.ENABLED, v); }
    autoplace() {
        if (!this.m_score || !this.style().styleB(Sid.autoplaceEnabled)) {
            return false;
        }
        return !this.flag(ElementFlag.NO_AUTOPLACE);
    }
    setAutoplace(v) { this.setFlag(ElementFlag.NO_AUTOPLACE, !v); }
    addToSkyline() {
        return !(this.m_flags & (ElementFlag.INVISIBLE | ElementFlag.NO_AUTOPLACE)) && !this.ldata().isSkipDraw();
    }
    excludeVerticalAlign() { return this.m_excludeVerticalAlign; }
    setExcludeVerticalAlign(v) { this.m_excludeVerticalAlign = v; }
    isPositionLinkedToMaster() { return this.m_isPositionLinkedToMaster; }
    isAppearanceLinkedToMaster() { return this.m_isAppearanceLinkedToMaster; }
    setPositionLinkedToMaster(v) { this.m_isPositionLinkedToMaster = v; }
    setAppearanceLinkedToMaster(v) { this.m_isAppearanceLinkedToMaster = v; }
    canBeExcludedFromOtherParts() { return false; }
    excludeFromOtherParts() { return this.m_excludeFromOtherParts; }
    setExcludeFromOtherParts(v) { this.m_excludeFromOtherParts = v; }
    // offset
    offset() { return this.m_offset.clone(); }
    setOffset(x, y) {
        if (x instanceof PointF) {
            this.m_offset = x.clone();
        }
        else {
            this.m_offset = new PointF(x, y ?? 0);
        }
    }
    isNudged() { return !this.m_offset.isNull(); }
    // track / staff
    track() { return this.m_track; }
    setTrack(val) {
        this.m_track = val;
        this.m_leftParenthesis?.setTrack(val);
        this.m_rightParenthesis?.setTrack(val);
    }
    z() {
        if (this.m_z === -1) {
            this.m_z = this.type() * 100;
        }
        return this.m_z;
    }
    setZ(val) { this.m_z = val; }
    staffIdx() { return track2staff(this.m_track); }
    setStaffIdx(val) {
        const voiceIdx = this.voice();
        this.setTrack(staff2track(val, voiceIdx === nidx ? 0 : voiceIdx));
    }
    vStaffIdx() { return this.staffIdx(); }
    effectiveStaffIdx() {
        if (!this.systemFlag()) {
            return this.vStaffIdx();
        }
        const system = this.findAncestor(ElementType.SYSTEM);
        if (!system || system.vbox()) {
            return this.vStaffIdx();
        }
        if (this.isSystemObjectBelowBottomStaff()) {
            return system.lastVisibleStaff();
        }
        const originalStaffIdx = this.staffIdx();
        if (originalStaffIdx === nidx) {
            return nidx;
        }
        const m = this.findMeasure();
        const sc = this.score();
        // TODO - make more system markings ignore empty cutaway measures
        const cutawayMeasureNo = (staffIdx) => {
            if (!m) {
                return false;
            }
            const measureNo = this.isMeasureNumber();
            const staffVisible = m.mstaves()[staffIdx].visible();
            const cutaway = sc.staff(staffIdx).cutaway() && m.isEmpty(staffIdx);
            return (cutaway || !staffVisible) && measureNo;
        };
        const systemObjectStaves = sc.systemObjectStaves();
        if (originalStaffIdx > 0) {
            let prevSysObjStaffIdx = 0;
            for (const sysObjStaff of systemObjectStaves) {
                const sysObjStaffIdx = sysObjStaff.idx();
                if (sysObjStaffIdx > prevSysObjStaffIdx && sysObjStaffIdx < originalStaffIdx) {
                    prevSysObjStaffIdx = sysObjStaffIdx;
                }
            }
            let omitObject = true;
            for (let stfIdx = prevSysObjStaffIdx; stfIdx < originalStaffIdx; ++stfIdx) {
                if (sc.staff(stfIdx).show() && system.staff(stfIdx).show() && !cutawayMeasureNo(stfIdx)) {
                    omitObject = false;
                    break;
                }
            }
            if (omitObject) {
                // If all staves between this and the previous system object are hidden
                // we omit this object because it will be replaced by the upper one
                return nidx;
            }
        }
        if (sc.staff(originalStaffIdx).show() && system.staff(originalStaffIdx).show() && !cutawayMeasureNo(originalStaffIdx)) {
            return originalStaffIdx;
        }
        return system.nextVisibleStaff(originalStaffIdx);
    }
    allowTimeAnchor() { return false; }
    custom(id) {
        return !propertyValueEquals(this.propertyDefault(id), this.getProperty(id));
    }
    /** C++ clone() (copy constructor) */
    clone() {
        return this.cloneObject();
    }
    /** C++ linkedClone() */
    linkedClone() {
        const e = this.clone();
        linkHooks.undoLink(e, this);
        return e;
    }
    /** C++ copy constructor with `link`: a copy whose parts are linked to the original's (Chord, Note, Rest, ...) */
    copyLinked(link = true) {
        return link ? this.makeLinkedCopy(() => this.clone()) : this.clone();
    }
    onCloned(original) {
        super.onCloned(original);
        const link = this.isLinkedCopy(original);
        this.m_layoutData = null;
        this.setFlag(ElementFlag.SELECTED, false);
        if (original.m_leftParenthesis) {
            this.m_leftParenthesis = original.m_leftParenthesis.clone();
            this.m_leftParenthesis.setParent(this);
            this.m_leftParenthesis.setTrack(this.track());
            if (link) {
                linkHooks.undoLink(this.m_leftParenthesis, original.m_leftParenthesis);
            }
        }
        if (original.m_rightParenthesis) {
            this.m_rightParenthesis = original.m_rightParenthesis.clone();
            this.m_rightParenthesis.setParent(this);
            this.m_rightParenthesis.setTrack(this.track());
            if (link) {
                linkHooks.undoLink(this.m_rightParenthesis, original.m_rightParenthesis);
            }
        }
    }
    hasVoiceAssignmentProperties() { return false; }
    /** the element (an annotation with a voice assignment) applies to refTrack */
    elementAppliesToTrack(refTrack) {
        if (!this.hasVoiceAssignmentProperties()) {
            return refTrack === this.track();
        }
        const voiceAssignment = this.getProperty(Pid.VOICE_ASSIGNMENT);
        return EngravingItem.elementAppliesToTrackStatic(this.track(), refTrack, voiceAssignment, this.part());
    }
    /** C++ static elementAppliesToTrack(elementTrack, refTrack, voiceAssignment, part) (renamed: no overloads in TS) */
    static elementAppliesToTrackStatic(elementTrack, refTrack, voiceAssignment, part) {
        if (voiceAssignment === VoiceAssignment.CURRENT_VOICE_ONLY && elementTrack === refTrack) {
            return true;
        }
        if (voiceAssignment === VoiceAssignment.ALL_VOICE_IN_STAFF && track2staff(elementTrack) === track2staff(refTrack)) {
            return true;
        }
        if (!part) {
            return false;
        }
        if (voiceAssignment === VoiceAssignment.ALL_VOICE_IN_INSTRUMENT && (part.startTrack() <= refTrack
            && part.endTrack() - 1 >= refTrack)) {
            return true;
        }
        return false;
    }
    appliesToAllVoicesInInstrument() {
        return this.hasVoiceAssignmentProperties()
            && this.getProperty(Pid.VOICE_ASSIGNMENT) === VoiceAssignment.ALL_VOICE_IN_INSTRUMENT;
    }
    /** C++ configuration()->dynamicsApplyToAllVoices() is true (the default) */
    setInitialTrackAndVoiceAssignment(track, curVoiceOnlyOverride) {
        if (track === nidx) {
            return;
        }
        if (!curVoiceOnlyOverride) {
            this.setTrack(trackZeroVoice(track));
            this.setProperty(Pid.VOICE_ASSIGNMENT, VoiceAssignment.ALL_VOICE_IN_INSTRUMENT);
        }
        else {
            this.setTrack(track);
            this.setProperty(Pid.VOICE_ASSIGNMENT, VoiceAssignment.CURRENT_VOICE_ONLY);
        }
    }
    setPlacementBasedOnVoiceAssignment(styledDirection) {
        const oldPlacement = this.placement();
        const offsetIsStyled = this.isStyled(Pid.OFFSET);
        let newPlacement = PlacementV.BELOW;
        const internalDirectionProperty = this.getProperty(Pid.DIRECTION);
        const part = this.part();
        if (internalDirectionProperty !== DirectionV.AUTO) {
            newPlacement = internalDirectionProperty === DirectionV.UP ? PlacementV.ABOVE : PlacementV.BELOW;
        }
        else if (styledDirection !== DirectionV.AUTO) {
            newPlacement = styledDirection === DirectionV.UP ? PlacementV.ABOVE : PlacementV.BELOW;
        }
        else if (part.nstaves() > 1 && this.getProperty(Pid.CENTER_BETWEEN_STAVES) === AutoOnOff.ON) {
            const staves = part.staves();
            const isOnLastStaffOfInstrument = this.staffIdx() === staves[staves.length - 1].idx();
            newPlacement = isOnLastStaffOfInstrument ? PlacementV.ABOVE : PlacementV.BELOW;
        }
        else {
            const voiceAssignment = this.getProperty(Pid.VOICE_ASSIGNMENT);
            if (voiceAssignment === VoiceAssignment.ALL_VOICE_IN_INSTRUMENT || voiceAssignment === VoiceAssignment.ALL_VOICE_IN_STAFF) {
                if (this.style().styleB(Sid.dynamicsHairpinsAboveForVocalStaves) && part.instrument().isVocalInstrument()) {
                    newPlacement = PlacementV.ABOVE;
                }
                else {
                    newPlacement = PlacementV.BELOW;
                }
            }
            else if (this.voice() === 0) {
                // Put above the staff only in case of multiple voices at this tick (similar to stem directions)
                let measure = this.score().tick2measure(this.tick());
                let startTick = new Fraction(-1, 1);
                let length = new Fraction(-1, 1);
                const segmentItem = this.findAncestor(ElementType.SEGMENT);
                if (this.isSpanner()) {
                    startTick = this.tick();
                    length = this.ticks();
                }
                else if (segmentItem) {
                    let segment = segmentItem;
                    if (segment.isTimeTickType() && segment.measure() !== measure) {
                        // Edge case: this is a TimeTick segment at the end of previous measure. Happens only
                        // when dynamic is anchorToEndOfPrevious. In this case look for preceding segment.
                        segment = segment.prev1(CHORD_REST_OR_TIME_TICK_TYPE);
                        measure = segment.measure();
                    }
                    startTick = segment.tick();
                    length = segment.ticks();
                }
                else if (measure) {
                    startTick = measure.tick();
                    length = measure.ticks();
                }
                if (measure && measure.hasVoicesInRange(this.staffIdx(), startTick, length)) {
                    newPlacement = PlacementV.ABOVE;
                }
                else {
                    newPlacement = PlacementV.BELOW;
                }
            }
            else {
                newPlacement = this.voice() % 2 ? PlacementV.BELOW : PlacementV.ABOVE;
            }
        }
        if (newPlacement !== oldPlacement) {
            this.setPlacement(newPlacement);
            if (offsetIsStyled) {
                this.resetProperty(Pid.OFFSET);
            }
        }
    }
    isTopSystemObject() { return this.systemFlag() && this.track() === 0; }
    voice() { return track2voice(this.m_track); }
    setVoice(v) { this.setTrack(Math.trunc(this.m_track / VOICES) * VOICES + v); }
    hasStaff() { return this.m_track !== nidx; }
    staff() {
        if (!this.hasStaff() || !this.m_score || this.score().staves().length === 0) {
            return null;
        }
        return this.score().staff(this.staffIdx());
    }
    staffType() {
        const s = this.staff();
        return s ? s.staffTypeForElement(this) : null;
    }
    onTabStaff() {
        const stt = this.staffType();
        return stt ? stt.isTabStaff() : false;
    }
    part() {
        const s = this.staff();
        return s ? s.part() : null;
    }
    isSystemObjectBelowBottomStaff() {
        return this.systemFlag() && !!this.staff() && this.staff().hasSystemObjectsBelowBottomStaff();
    }
    // ticks
    tick() {
        let e = this;
        while (e && e.explicitParent()) {
            const p = e.explicitParent();
            if (p.isSegment()) {
                return p.tick();
            }
            else if (p.isMeasureBase()) {
                return p.tick();
            }
            e = e.parentItem();
        }
        return new Fraction(0, 1);
    }
    rtick() {
        let e = this;
        while (e && e.explicitParent()) {
            const p = e.explicitParent();
            if (p.isSegment()) {
                return p.rtick();
            }
            e = e.parentItem();
        }
        return new Fraction(0, 1);
    }
    // color
    setColor(c) { this.m_color = c.clone(); }
    color() { return this.m_color; }
    curColor(opt = {}) {
        return this.curColorWith(this.getProperty(Pid.VISIBLE), this.color(), opt);
    }
    /** C++ curColor(bool isVisible, Color normalColor, const PaintOptions&) */
    curColorWith(isVisible, normalColor, opt = {}) {
        // not in MuseScore: the colors of a score comparison (src/diff) while a page is painted
        const override = s_colorOverride?.(this);
        if (override) {
            return override;
        }
        // the default element color is always interpreted as black in printing
        if (opt.isPrinting) {
            return normalColor.equals(EngravingConfiguration.defaultColor()) ? Color.BLACK : normalColor;
        }
        if (this.flag(ElementFlag.DROP_TARGET)) {
            return EngravingConfiguration.highlightSelectionColor(this.track() === nidx ? 0 : this.voice());
        }
        // TODO(port): Note::mark()
        if (this.selected()) {
            let voiceForColorChoice = this.track() === nidx ? 0 : this.voice();
            if (this.hasVoiceAssignmentProperties()) {
                const voiceAssignment = this.getProperty(Pid.VOICE_ASSIGNMENT);
                if (voiceAssignment !== VoiceAssignment.CURRENT_VOICE_ONLY) {
                    voiceForColorChoice = VOICES;
                }
            }
            return EngravingConfiguration.selectionColor(voiceForColorChoice, isVisible, this.isUnlinkedFromMaster());
        }
        if (!isVisible) {
            return EngravingConfiguration.invisibleColor();
        }
        if (opt.invertColors) {
            if (normalColor.equals(EngravingConfiguration.defaultColor())) {
                return EngravingConfiguration.scoreInversionColor();
            }
            return normalColor.inverted();
        }
        return normalColor;
    }
    isInteractionAvailable() {
        if (!this.getProperty(Pid.VISIBLE) && (this.score().printing() || !this.score().isShowInvisible())) {
            return false;
        }
        return true;
    }
    // positions
    ldata() {
        if (!this.m_layoutData) {
            this.m_layoutData = this.createLayoutData();
        }
        return this.m_layoutData;
    }
    mutldata() { return this.ldata(); }
    createLayoutData() { return new LayoutData(this); }
    mag() {
        return this.ldata().mag();
    }
    magS() {
        return this.mag() * (this.style().spatium() / this.defaultSpatium());
    }
    shape() { return this.ldata().shape(); }
    baseLine() { return -this.height(); }
    pos() {
        const ld = this.ldata();
        return new PointF(ld.posX() + this.m_offset.x(), ld.posY() + this.m_offset.y());
    }
    x() { return this.ldata().posX() + this.m_offset.x(); }
    y() { return this.ldata().posY() + this.m_offset.y(); }
    setPos(x, y) { this.mutldata().setPos(x, y); }
    move(s) { this.mutldata().move(s); }
    setbbox(r) { this.mutldata().setBbox(r); }
    findLinkedInScore(score) {
        const links = this.links();
        if (!score || !this.staff() || !links || links.length === 0) {
            return null;
        }
        // If this is a system element it may not be on the same stave, so just check if linked elements are in the score
        if (this.systemFlag() && this.track() === 0) {
            for (const linked of links) {
                if (linked !== this && linked.score() === score) {
                    return linked;
                }
            }
            return null;
        }
        const linkedStaffInScore = this.staff().findLinkedInScore(score);
        if (!linkedStaffInScore) {
            return null;
        }
        return this.findLinkedInStaff(linkedStaffInScore);
    }
    findLinkedInStaff(staff) {
        const links = this.links();
        if (!links || links.length === 0) {
            return null;
        }
        for (const linked of links) {
            if (linked.staff() === staff) {
                return linked;
            }
        }
        return null;
    }
    height() { return this.ldata().bbox().height(); }
    setHeight(v) { this.mutldata().setHeight(v); }
    width() { return this.ldata().bbox().width(); }
    setWidth(v) { this.mutldata().setWidth(v); }
    pageBoundingRect() { return this.ldata().bbox().translated(this.pagePos()); }
    canvasBoundingRect() { return this.ldata().bbox().translated(this.canvasPos()); }
    staffOffset() {
        const st = this.staffType();
        const yOffset = st ? st.yoffset().val() * this.spatium() : 0.0;
        return new PointF(0.0, yOffset);
    }
    staffOffsetY() { return this.staffOffset().y(); }
    /** Returns position in system coordinates. Only applicable to items that have a System ancestor. */
    systemPos() {
        const result = this.pos();
        let ancestor = this.parentItem();
        while (ancestor && !ancestor.isSystem()) {
            result.add(ancestor.pos());
            ancestor = ancestor.parentItem();
        }
        return result;
    }
    measureStaffY(measure, idx) {
        if (!measure) {
            return 0.0;
        }
        if (measure.mstaves().length <= idx) {
            return 0.0;
        }
        return measure.staffLines(idx).y();
    }
    systemStaffY(system, idx) {
        if (!system) {
            return 0.0;
        }
        if (system.staves().length <= idx) {
            return 0.0;
        }
        return system.staffYpage(idx);
    }
    /** position in page coordinates */
    pagePos() {
        const p = this.pos();
        if (!this.explicitParent()) {
            return p;
        }
        let idx = this.effectiveStaffIdx();
        if (idx === nidx) {
            idx = this.vStaffIdx();
        }
        if (this.flag(ElementFlag.ON_STAFF)) {
            // Segments, measures and systems all contain multiple staves
            // Find the position of the stave that this item is on
            const parent = this.parentItem();
            if (parent.isSegment()) {
                const segment = parent;
                const measure = segment.measure();
                const system = measure ? measure.system() : null;
                p.setY(p.y() + this.measureStaffY(measure, idx) + this.systemStaffY(system, idx));
            }
            else if (parent.isMeasure()) {
                const measure = parent;
                const system = measure.system();
                p.setY(p.y() + this.measureStaffY(measure, idx) + this.systemStaffY(system, idx));
            }
            else if (parent.isSystem()) {
                const system = parent;
                p.setY(p.y() + this.systemStaffY(system, idx));
            }
            else {
                return p.plus(parent.pagePos());
            }
            p.setX(this.pageX());
        }
        else {
            if (this.explicitParent().explicitParent()) {
                p.add(this.parentItem().pagePos());
            }
        }
        return p;
    }
    /** position in canvas coordinates */
    canvasPos() {
        const p = this.pos();
        if (!this.explicitParent()) {
            return p;
        }
        let idx = this.effectiveStaffIdx();
        if (idx === nidx) {
            idx = this.vStaffIdx();
        }
        const pageY = (page) => page ? page.y() : 0.0;
        if (this.flag(ElementFlag.ON_STAFF)) {
            const parent = this.parentItem();
            if (parent.isSegment()) {
                const segment = parent;
                const measure = segment.measure();
                const system = measure ? measure.system() : null;
                const page = system ? system.page() : null;
                p.setY(p.y() + this.measureStaffY(measure, idx) + this.systemStaffY(system, idx) + pageY(page));
            }
            else if (parent.isMeasure()) {
                const measure = parent.coveringMMRestOrThis();
                const system = measure.system();
                const page = system ? system.page() : null;
                p.setY(p.y() + this.measureStaffY(measure, idx) + this.systemStaffY(system, idx) + pageY(page));
            }
            else if (parent.isSystem()) {
                const system = parent;
                p.setY(p.y() + this.systemStaffY(system, idx));
            }
            else {
                return p.plus(parent.canvasPos());
            }
            p.setX(this.canvasX());
        }
        else {
            p.add(this.parentItem().canvasPos());
        }
        return p;
    }
    pageX() {
        let xp = this.x();
        for (let e = this.parentItem(); e && e.parentItem(); e = e.parentItem()) {
            xp += e.x();
        }
        return xp;
    }
    canvasX() {
        let xp = this.x();
        for (let e = this.parentItem(); e; e = e.parentItem()) {
            xp += e.x();
        }
        return xp;
    }
    contains(p) {
        return this.shape().contains(p.minus(this.pagePos()));
    }
    intersects(rr) {
        return this.shape().intersects(rr.translated(this.pagePos().neg()));
    }
    hitBBox() { return this.ldata().bbox(); }
    hitShape() { return this.shape(); }
    canvasHitShape() { return this.hitShape().translated(this.canvasPos()); }
    hitShapeContains(p) {
        return this.hitShape().contains(p.minus(this.pagePos()));
    }
    hitShapeIntersects(rr) {
        return this.hitShape().intersects(rr.translated(this.pagePos().neg()));
    }
    // children
    add(e) {
        if (e.isParenthesis()) {
            const p = e;
            e.setVisible(this.visible());
            if (p.direction() === DirectionH.LEFT) {
                this.m_leftParenthesis = e;
            }
            else if (p.direction() === DirectionH.RIGHT) {
                this.m_rightParenthesis = e;
            }
        }
    }
    remove(e) {
        if (e === this.m_leftParenthesis) {
            this.m_leftParenthesis = null;
        }
        if (e === this.m_rightParenthesis) {
            this.m_rightParenthesis = null;
        }
    }
    change(o, n) {
        this.remove(o);
        this.add(n);
    }
    /** true if data.dropElement can be dropped on this element (palettes, drag & drop) */
    acceptDrop(_data) { return false; }
    /** handles a dropped element (data.dropElement); returns the element to select, if any */
    drop(_data) { return null; }
    // ---------------------------------------------------------
    //   undo / layout triggers
    // ---------------------------------------------------------
    undoChangeProperty(pid, val, ps = this.propertyFlags(pid)) {
        if (pid === Pid.AUTOPLACE && (val === true && !this.autoplace())) {
            // Switching autoplacement on. Save user-defined
            // placement properties to undo stack.
            this.undoPushProperty(Pid.PLACEMENT);
            this.undoPushProperty(Pid.OFFSET);
        }
        super.undoChangeProperty(pid, val, ps);
    }
    undoSetVisible(v) {
        this.undoChangeProperty(Pid.VISIBLE, v);
    }
    undoAddElement(element, addToLinkedStaves = true) {
        this.score().undoAddElement(element, addToLinkedStaves);
    }
    isPropertyLinkedToMaster(id) {
        if (propertyGroup(id) === PropertyGroup.POSITION) {
            return this.isPositionLinkedToMaster();
        }
        if (propertyGroup(id) === PropertyGroup.APPEARANCE) {
            return this.isAppearanceLinkedToMaster();
        }
        return true;
    }
    isUnlinkedFromMaster() {
        return !(this.getProperty(Pid.POSITION_LINKED_TO_MASTER)
            && this.getProperty(Pid.APPEARANCE_LINKED_TO_MASTER));
    }
    unlinkPropertyFromMaster(id) {
        if (propertyGroup(id) === PropertyGroup.POSITION) {
            linkHooks.undoChangePropertyCommand(this, Pid.POSITION_LINKED_TO_MASTER, false);
        }
        else if (propertyGroup(id) === PropertyGroup.APPEARANCE) {
            linkHooks.undoChangePropertyCommand(this, Pid.APPEARANCE_LINKED_TO_MASTER, false);
        }
    }
    masterElementForRelink() {
        for (const element of this.linkListForPropertyPropagation()) {
            if (element.score().isMaster()) {
                return element;
            }
        }
        return null;
    }
    relinkPropertiesToMaster(propGroup) {
        const masterElement = this.masterElementForRelink();
        if (!masterElement) {
            return;
        }
        for (let i = 0; i < Pid.END; ++i) {
            const propertyId = i;
            if (propertyGroup(propertyId) !== propGroup) {
                continue;
            }
            const masterValue = masterElement.getProperty(propertyId);
            const masterFlags = masterElement.propertyFlags(propertyId);
            if (!propertyValueEquals(this.getProperty(propertyId), masterValue)) {
                this.setProperty(propertyId, masterValue);
            }
            if (this.propertyFlags(propertyId) !== masterFlags) {
                this.setPropertyFlags(propertyId, masterFlags);
            }
        }
    }
    relinkPropertyToMaster(propertyId) {
        const masterElement = this.masterElementForRelink();
        if (!masterElement) {
            return;
        }
        this.setProperty(propertyId, masterElement.getProperty(propertyId));
        this.setPropertyFlags(propertyId, masterElement.propertyFlags(propertyId));
    }
    propertyPropagation(destinationItem, propertyId) {
        if (propertyLink(propertyId)) {
            return PropertyPropagation.PROPAGATE; // These properties are always linked, no matter what
        }
        if (propertyGroup(propertyId) === PropertyGroup.NONE) {
            return PropertyPropagation.NONE;
        }
        const sourceScore = this.score();
        const destinationScore = destinationItem.score();
        const sourceStaff = this.staff();
        const destinationStaff = destinationItem.staff();
        if (sourceScore === destinationScore) {
            const diffStaff = sourceStaff !== destinationStaff;
            const visiblePositionOrColor = propertyId === Pid.VISIBLE || propertyId === Pid.COLOR
                || propertyGroup(propertyId) === PropertyGroup.POSITION;
            const hasParens = propertyId === Pid.HAS_PARENTHESES && this.isNote()
                && this.ghost()
                && !this.hideGeneratedParens();
            const linkSameScore = propertyLinkSameScore(propertyId);
            if ((diffStaff && (visiblePositionOrColor || hasParens)) || !linkSameScore) {
                // Allow visibility and position to stay independent
                return PropertyPropagation.NONE;
            }
            // Maintain every other property synced
            return PropertyPropagation.PROPAGATE;
        }
        const isTextProperty = propertyGroup(propertyId) === PropertyGroup.TEXT;
        if (isTextProperty) {
            if (sourceScore.isMaster() && destinationItem.isPropertyLinkedToMaster(propertyId)) {
                // From master score - check if destination part follows master
                return PropertyPropagation.PROPAGATE;
            }
            if (!sourceScore.isMaster() && this.isPropertyLinkedToMaster(propertyId)) {
                // From part - check if source part follows master
                return PropertyPropagation.PROPAGATE;
            }
        }
        if (!sourceScore.isMaster()) {
            // Properties are only propagated when being edited from master. If this is being edited
            // from a part score, we mark it as unlinked so it becomes independent in the part.
            return PropertyPropagation.UNLINK;
        }
        if (this.systemFlag() && !this.isTopSystemObject()) {
            // Let only the top system object propagate
            return PropertyPropagation.NONE;
        }
        if (destinationItem.isPropertyLinkedToMaster(propertyId)) {
            return PropertyPropagation.PROPAGATE;
        }
        return PropertyPropagation.NONE;
    }
    triggerLayout() {
        if (this.explicitParent()) {
            this.score().setLayout(this.tick(), this.staffIdx(), this);
        }
    }
    /**
     * CAUTION: This causes a layout of the entire score: extremely expensive and
     * likely unnecessary! Consider overriding triggerLayout() instead.
     */
    triggerLayoutAll() {
        if (this.explicitParent()) {
            this.score().setLayoutAll(this.staffIdx(), this);
        }
    }
    triggerLayoutToEnd() {
        if (this.explicitParent()) {
            this.score().setLayoutRange(this.tick(), this.score().endTick(), this.staffIdx(), this.staffIdx(), this);
        }
    }
    scanElements(func) {
        this.m_leftParenthesis?.scanElements(func);
        this.m_rightParenthesis?.scanElements(func);
        func(this);
    }
    collectForDrawing() {
        if (!this.visible() && !this.score().isShowInvisible()) {
            return false;
        }
        return true;
    }
    isPrintable() {
        switch (this.type()) {
            case ElementType.PAGE:
            case ElementType.SYSTEM:
            case ElementType.MEASURE:
            case ElementType.SEGMENT:
            case ElementType.VBOX:
            case ElementType.HBOX:
            case ElementType.TBOX:
            case ElementType.FBOX:
            case ElementType.SPACER:
            case ElementType.SHADOW_NOTE:
            case ElementType.LASSO:
                return false;
            default:
                return true;
        }
    }
    leftParen() { return this.m_leftParenthesis; }
    rightParen() { return this.m_rightParenthesis; }
    paren(dirLeft) { return dirLeft ? this.m_leftParenthesis : this.m_rightParenthesis; }
    /**
     * C++ EngravingItem::setParenthesesMode(): the parentheses are added/removed directly (C++ with undoAddElement while
     * the HAS_PARENTHESES change is applied); linked elements get the property through the property propagation
     */
    setParenthesesMode(v, _addToLinked = true, generated = false) {
        this.setHasParenthesis(true, !!(v & ParenthesesMode.LEFT), generated);
        this.setHasParenthesis(false, !!(v & ParenthesesMode.RIGHT), generated);
    }
    /** C++ setHasLeftParenthesis() / setHasRightParenthesis() */
    setHasParenthesis(left, v, generated) {
        const paren = left ? this.m_leftParenthesis : this.m_rightParenthesis;
        const hasGeneratedParen = !!paren && paren.generated();
        const hasUserParen = !!paren && !paren.generated();
        if (generated && v === hasGeneratedParen) {
            return;
        }
        if (!generated && v === hasUserParen) {
            return;
        }
        if (v) {
            if (!paren) {
                const p = itemFactories.createParenthesis(this);
                p.setParent(this);
                p.setTrack(this.track());
                p.setProperty(Pid.HORIZONTAL_DIRECTION, left ? DirectionH.LEFT : DirectionH.RIGHT);
                p.setGenerated(generated);
                this.add(p);
            }
        }
        else if (paren) {
            this.remove(paren);
        }
    }
    parenthesesMode() {
        let p = ParenthesesMode.NONE;
        if (this.m_leftParenthesis) {
            p |= ParenthesesMode.LEFT;
        }
        if (this.m_rightParenthesis) {
            p |= ParenthesesMode.RIGHT;
        }
        return p;
    }
    // properties
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.TICK:
                return this.tick();
            case Pid.TRACK:
                return this.track();
            case Pid.VOICE:
                return this.voice();
            case Pid.GENERATED:
                return this.generated();
            case Pid.COLOR:
                return this.color();
            case Pid.VISIBLE:
                return this.visible();
            case Pid.SELECTED:
                return this.selected();
            case Pid.OFFSET:
                return this.m_offset;
            case Pid.MIN_DISTANCE:
                return this.m_minDistance;
            case Pid.PLACEMENT:
                return this.placement();
            case Pid.AUTOPLACE:
                return this.autoplace();
            case Pid.Z:
                return this.z();
            case Pid.SYSTEM_FLAG:
                return this.systemFlag();
            case Pid.SIZE_SPATIUM_DEPENDENT:
                return this.sizeIsSpatiumDependent();
            case Pid.POSITION_LINKED_TO_MASTER:
                return this.m_isPositionLinkedToMaster;
            case Pid.APPEARANCE_LINKED_TO_MASTER:
                return this.m_isAppearanceLinkedToMaster;
            case Pid.EXCLUDE_FROM_OTHER_PARTS:
                return this.m_excludeFromOtherParts;
            case Pid.EXCLUDE_VERTICAL_ALIGN:
                return this.m_excludeVerticalAlign;
            case Pid.HAS_PARENTHESES:
                return this.parenthesesMode();
            default:
                if (this.explicitParent()) {
                    return this.explicitParent().getProperty(propertyId);
                }
                return undefined;
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.TRACK:
                this.setTrack(v);
                break;
            case Pid.VOICE:
                this.setVoice(v);
                break;
            case Pid.GENERATED:
                this.setGenerated(!!v);
                break;
            case Pid.COLOR:
                this.setColor(v);
                break;
            case Pid.VISIBLE:
                this.setVisible(!!v);
                break;
            case Pid.SELECTED:
                this.setSelected(!!v);
                break;
            case Pid.OFFSET:
                this.m_offset = v.clone();
                break;
            case Pid.MIN_DISTANCE:
                this.setMinDistance(v);
                break;
            case Pid.PLACEMENT:
                this.setPlacement(v);
                break;
            case Pid.AUTOPLACE:
                this.setAutoplace(!!v);
                break;
            case Pid.Z:
                this.setZ(v);
                break;
            case Pid.SYSTEM_FLAG:
                this.setSystemFlag(!!v);
                break;
            case Pid.SIZE_SPATIUM_DEPENDENT:
                this.setSizeIsSpatiumDependent(!!v);
                break;
            case Pid.POSITION_LINKED_TO_MASTER:
                if (this.m_isPositionLinkedToMaster === !!v) {
                    break;
                }
                if (!this.m_isPositionLinkedToMaster) {
                    this.relinkPropertiesToMaster(PropertyGroup.POSITION);
                }
                this.m_isPositionLinkedToMaster = !!v;
                break;
            case Pid.APPEARANCE_LINKED_TO_MASTER:
                if (this.m_isAppearanceLinkedToMaster === !!v) {
                    break;
                }
                if (!this.m_isAppearanceLinkedToMaster) {
                    this.relinkPropertiesToMaster(PropertyGroup.APPEARANCE);
                }
                this.m_isAppearanceLinkedToMaster = !!v;
                break;
            case Pid.EXCLUDE_FROM_OTHER_PARTS:
                this.m_excludeFromOtherParts = !!v;
                break;
            case Pid.EXCLUDE_VERTICAL_ALIGN:
                this.setExcludeVerticalAlign(!!v);
                break;
            case Pid.HAS_PARENTHESES:
                this.setParenthesesMode(v);
                break;
            default:
                if (this.explicitParent()) {
                    return this.explicitParent().setProperty(propertyId, v);
                }
                return false;
        }
        return true;
    }
    propertyDefault(pid) {
        switch (pid) {
            case Pid.GENERATED:
                return false;
            case Pid.VISIBLE:
                return true;
            case Pid.COLOR:
                return Color.BLACK;
            case Pid.PLACEMENT: {
                const v = super.propertyDefault(pid);
                if (v !== undefined) { // if it's a styled property
                    return v;
                }
                return PlacementV.BELOW;
            }
            case Pid.SELECTED:
                return false;
            case Pid.OFFSET: {
                const v = super.propertyDefault(pid);
                if (v !== undefined) { // if it's a styled property
                    return v;
                }
                return new PointF();
            }
            case Pid.MIN_DISTANCE: {
                const v = super.propertyDefault(pid);
                if (v !== undefined) {
                    return v;
                }
                return new Spatium(0);
            }
            case Pid.AUTOPLACE:
                return true;
            case Pid.Z:
                return this.type() * 100;
            case Pid.POSITION_LINKED_TO_MASTER:
            case Pid.APPEARANCE_LINKED_TO_MASTER:
                return true;
            case Pid.EXCLUDE_FROM_OTHER_PARTS:
            case Pid.EXCLUDE_VERTICAL_ALIGN:
                return false;
            case Pid.HAS_PARENTHESES:
                return ParenthesesMode.NONE;
            default: {
                const v = super.propertyDefault(pid);
                if (v !== undefined) {
                    return v;
                }
                if (this.explicitParent()) {
                    return this.explicitParent().propertyDefault(pid);
                }
                return undefined;
            }
        }
    }
    styleP(idx) { return this.style().styleMM(idx); }
    concertPitch() { return this.style().styleB(Sid.concertPitch); }
    // symbols
    drawSymbol(id, p, o = new PointF(), scale = 1.0) {
        this.score().engravingFont().draw(id, p, this.magS() * scale, o);
    }
    drawSymbols(symbols, p, o = new PointF(), scale = 1.0) {
        if (scale instanceof SizeF) {
            this.score().engravingFont().drawList(symbols, p, scale.times(this.magS()), o);
        }
        else {
            this.score().engravingFont().drawList(symbols, p, this.magS() * scale, o);
        }
    }
    symHeight(id) { return this.score().engravingFont().height(id, this.magS()); }
    symWidth(id) { return this.score().engravingFont().width(id, this.magS()); }
    symWidthList(symbols) { return this.score().engravingFont().widthList(symbols, this.magS()); }
    symAdvance(id) { return this.score().engravingFont().advance(id, this.magS()); }
    symBbox(id) { return this.score().engravingFont().bbox(id, this.magS()); }
    symBboxList(symbols) { return this.score().engravingFont().bboxList(symbols, this.magS()); }
    symShapeWithCutouts(id) {
        const shape = this.score().engravingFont().shapeWithCutouts(id, this.magS());
        for (const element of shape.elements()) {
            element.setItem(this);
        }
        return shape;
    }
    symSmuflAnchor(symId, anchorId) {
        return this.score().engravingFont().smuflAnchor(symId, anchorId, this.magS());
    }
    symIsValid(id) { return this.score().engravingFont().isValid(id); }
    // =================================================================================================================
    //   editing: drag, edit mode, grips, mime data (engravingitem.cpp)
    // =================================================================================================================
    getDragGroup(_isDragged) {
        return new SingleElementGroup(this);
    }
    startDrag(ed) {
        if (!this.isMovable()) {
            return;
        }
        const eed = new ElementEditData();
        eed.e = this;
        eed.pushProperty(Pid.OFFSET);
        eed.pushProperty(Pid.AUTOPLACE);
        ed.addData(eed);
        if (ed.modifiers & KeyboardModifier.AltModifier) {
            this.setAutoplace(false);
        }
    }
    /** Return update Rect relative to canvas. */
    drag(ed) {
        if (!this.isMovable()) {
            return new RectF();
        }
        const r0 = this.canvasBoundingRect();
        const offset0 = ed.evtDelta.plus(this.offset());
        let x = offset0.x();
        let y = offset0.y();
        const _spatium = this.spatium();
        if (ed.hRaster) {
            const hRaster = _spatium / MScore.hRaster();
            const n = lrint(x / hRaster);
            x = hRaster * n;
        }
        if (ed.vRaster) {
            const vRaster = _spatium / MScore.vRaster();
            const n = lrint(y / vRaster);
            y = vRaster * n;
        }
        this.setOffset(new PointF(x, y));
        this.setOffsetChanged(true);
        if (this.isTextBase()) { // TODO: check for other types
            //
            // restrict move to page boundaries
            //
            const r = this.canvasBoundingRect();
            let p = null;
            let e = this;
            while (e) {
                if (e.isPage()) {
                    p = e;
                    break;
                }
                e = e.parentItem();
            }
            if (p) {
                let move = false;
                const pr = p.canvasBoundingRect();
                if (r.right() > pr.right()) {
                    x -= r.right() - pr.right();
                    move = true;
                }
                else if (r.left() < pr.left()) {
                    x += pr.left() - r.left();
                    move = true;
                }
                if (r.bottom() > pr.bottom()) {
                    y -= r.bottom() - pr.bottom();
                    move = true;
                }
                else if (r.top() < pr.top()) {
                    y += pr.top() - r.top();
                    move = true;
                }
                if (move) {
                    this.setOffset(new PointF(x, y));
                }
            }
        }
        return this.canvasBoundingRect().united(r0);
    }
    endDrag(ed) {
        if (!this.isMovable()) {
            return;
        }
        const eed = ed.getData(this);
        if (!eed) {
            return;
        }
        for (const { id, data: v, f } of eed.propertyData) {
            this.setPropertyFlags(id, f); // reset initial property flags state
            this.score().undoPropertyChangedItem(this, id, v, f === PropertyFlags.STYLED ? PropertyFlags.UNSTYLED : f);
            this.setGenerated(false);
        }
        this.score().hideAnchors();
    }
    /** anchor lines displayed while dragging element in canvas coordinates */
    dragAnchorLines() { return []; }
    /**
     * A generic dragAnchorLines() implementation which can be used in dragAnchorLines() overrides in descendants.
     */
    genericDragAnchorLines() {
        let xp = 0.0;
        for (let e = this.parentItem(); e; e = e.parentItem()) {
            xp += e.x();
        }
        let yp;
        const p = this.explicitParent();
        if (p.isSegment() || p.isMeasure()) {
            const meas = p.isSegment() ? p.measure() : p;
            const system = meas.system();
            const stIdx = this.effectiveStaffIdx();
            if (stIdx === nidx) {
                return [new LineF()];
            }
            yp = system ? system.staffCanvasYpage(stIdx) : 0.0;
            if (this.placement() === PlacementV.BELOW) {
                yp += system ? system.staff(stIdx).bbox().height() : 0.0;
            }
            //adjust anchor Y positions to staffType offset
            if (this.staff()) {
                yp += this.staff().staffTypeForElement(this).yoffset().val() * this.spatium();
            }
        }
        else {
            yp = this.parentItem().canvasPos().y();
        }
        const p1 = new PointF(xp, yp);
        return [new LineF(p1, this.canvasPos())];
    }
    isEditable() { return !this.flag(ElementFlag.GENERATED); }
    needStartEditingAfterSelecting() { return false; }
    startEdit(ed) {
        const elementData = new ElementEditData();
        elementData.e = this;
        ed.addData(elementData);
    }
    isEditAllowed(ed) {
        return ed.key === KeyboardKey.Key_Home;
    }
    /** return true if event is accepted */
    edit(ed) {
        if (ed.key === KeyboardKey.Key_Home) {
            this.setOffset(new PointF());
            return true;
        }
        return false;
    }
    startDragGrip(ed) {
        let eed = ed.getData(this);
        if (!eed) {
            eed = new ElementEditData();
            eed.e = this;
            ed.addData(eed);
        }
        eed.pushProperty(Pid.OFFSET);
        eed.pushProperty(Pid.AUTOPLACE);
        if (ed.modifiers & KeyboardModifier.AltModifier) {
            this.setAutoplace(false);
        }
    }
    dragGrip(ed) {
        if (ed.curGrip === Grip.NO_GRIP) {
            return;
        }
        this.setOffset(this.offset().plus(ed.delta));
        this.setOffsetChanged(true);
    }
    endDragGrip(ed) {
        const eed = ed.getData(this);
        let changed = false;
        if (eed) {
            for (const { id, data, f: flags } of eed.propertyData) {
                this.setPropertyFlags(id, flags); // reset initial property flags state
                let f = flags;
                if (f === PropertyFlags.STYLED) {
                    f = PropertyFlags.UNSTYLED;
                }
                if (this.score().undoPropertyChangedItem(this, id, data, f)) {
                    changed = true;
                }
            }
            eed.propertyData = [];
        }
        if (changed) {
            this.undoChangeProperty(Pid.GENERATED, false);
        }
        this.score().hideAnchors();
    }
    endEdit(_ed) {
        this.score().hideAnchors();
    }
    editCut(_ed) { }
    editCopy(_ed) { }
    updateGrips(ed) {
        const positions = this.gripsPositions(ed);
        for (let i = 0; i < positions.length; ++i) {
            ed.grip[i].translate(positions[i]);
        }
    }
    nextGrip(ed) {
        const i = ed.curGrip + 1;
        if (i >= ed.grips) {
            ed.curGrip = 0;
            return false;
        }
        ed.curGrip = i;
        return true;
    }
    prevGrip(ed) {
        const i = ed.curGrip - 1;
        if (i < 0) {
            ed.curGrip = (ed.grips - 1);
            return false;
        }
        ed.curGrip = i;
        return true;
    }
    /** anchor lines displayed while dragging element's grip in canvas coordinates */
    gripAnchorLines(_grip) { return []; }
    gripsCount() { return 0; }
    initialEditModeGrip() { return Grip.NO_GRIP; }
    defaultGrip() { return Grip.NO_GRIP; }
    /** grips positions in page coordinates */
    gripsPositions(_ed) { return []; }
    hasGrips() { return this.gripsCount() > 0; }
    /** the element as clipboard / drag and drop data (C++ muse::ByteArray, here the xml text) */
    mimeData(dragOffset = new PointF()) {
        const xml = RWRegister.writer().createXmlWriter();
        xml.startElement('EngravingItem');
        if (this.isNote()) {
            xml.tagFraction('duration', this.chord().ticks());
        }
        if (!dragOffset.isNull()) {
            xml.tagPoint('dragOffset', dragOffset);
        }
        RWRegister.writer().writeItem(this, xml);
        xml.endElement();
        xml.flush();
        return xml.text();
    }
    /** for debugging */
    toString() { return `${this.typeName()}`; }
    /** the element is excluded from (removed from) or included in (added to) the other scores (parts) */
    manageExclusionFromParts(exclude) {
        if (exclude) {
            const links = [...this.linkList()];
            for (const linkedObject of links) {
                if (linkedObject.score() === this.score()) {
                    continue;
                }
                const linkedItem = linkedObject;
                if (linkedItem.selected()) {
                    linkedItem.score().deselect(linkedItem);
                }
                linkedItem.score().undoRemoveElement(linkedItem, false);
                linkedItem.undoUnlink();
            }
        }
        else {
            this.score().undoAddElement(this, /*addToLinkedStaves*/ true, /*ctrlModifier*/ false, this);
        }
    }
}
/** muse::String::number(double, prec = 6): fixed precision without trailing zeros */
export function stringNumber(n, prec = 6) {
    let s = n.toFixed(prec);
    if (s.includes('.')) {
        s = s.replace(/0+$/, '').replace(/\.$/, '');
    }
    return s === '-0' ? '0' : s;
}
