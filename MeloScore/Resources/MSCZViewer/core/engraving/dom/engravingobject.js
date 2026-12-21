/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/engravingobject.h/.cpp
 *
 * Not ported: linked objects of parts/excerpts.
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { DPMM, ElementType, VoiceAssignment } from '../types/types.js';
import { P_TYPE, propertyValueEquals } from '../types/propertyvalue.js';
import { TConv } from '../types/typesconv.js';
import { Sid } from '../style/styledef.js';
import { textStyle } from '../style/textstyle.js';
import { ChangeBracketProperty, ChangeProperty } from '../editing/editproperty.js';
import { Pid, PropertyFlags, propertyType } from './property.js';
const EMPTY_STYLE = [];
function cloneFieldValue(v) {
    if (v === null || typeof v !== 'object') {
        return v;
    }
    if (v instanceof EngravingObject) {
        return v;
    }
    if (Array.isArray(v)) {
        return v.map(cloneFieldValue);
    }
    if (v instanceof Map) {
        return new Map(v);
    }
    if (v instanceof Set) {
        return new Set(v);
    }
    const c = v.clone;
    if (typeof c === 'function') {
        return c.call(v);
    }
    if (Object.getPrototypeOf(v) === Object.prototype) {
        return { ...v };
    }
    return v;
}
/** C++ changeProperty() of engravingobject.cpp */
function changeProperty(e, t, st, ps) {
    if (!propertyValueEquals(e.getProperty(t), st) || e.propertyFlags(t) !== ps) {
        if (e.isBracketItem()) {
            const bi = e;
            e.score().undo(new ChangeBracketProperty(bi.staff(), bi.column(), t, st, ps));
        }
        else {
            const score = e.score();
            if (score) {
                score.undo(new ChangeProperty(e, t, st, ps));
            }
            else {
                // an object that is not part of a score yet
                new ChangeProperty(e, t, st, ps).redo(null);
            }
        }
    }
}
/** C++ changeProperties() of engravingobject.cpp */
function changeProperties(object, propertyId, propertyValue, propertyFlag) {
    const linkList = object.linkListForPropertyPropagation();
    for (const linkedObject of linkList) {
        if (linkedObject === object) {
            changeProperty(object, propertyId, propertyValue, propertyFlag);
            continue;
        }
        if (!object.isEngravingItem() || !linkedObject.isEngravingItem()) {
            continue;
        }
        const item = object;
        const linkedItem = linkedObject;
        const propertyPropagate = item.propertyPropagation(linkedItem, propertyId);
        switch (propertyPropagate) {
            case PropertyPropagation.NONE:
                break;
            case PropertyPropagation.PROPAGATE:
                changeProperty(linkedObject, propertyId, propertyValue, propertyFlag);
                break;
            case PropertyPropagation.UNLINK:
                item.unlinkPropertyFromMaster(propertyId);
                break;
            default:
                break;
        }
    }
}
export var PropertyPropagation;
(function (PropertyPropagation) {
    PropertyPropagation[PropertyPropagation["NONE"] = 0] = "NONE";
    PropertyPropagation[PropertyPropagation["PROPAGATE"] = 1] = "PROPAGATE";
    PropertyPropagation[PropertyPropagation["UNLINK"] = 2] = "UNLINK";
})(PropertyPropagation || (PropertyPropagation = {}));
/**
 * C++ score()->undo(new Link(e1, e2)) for the DOM (editing/addremoveelement.ts sets it to the undo command Link; the
 * DOM cannot create undo commands): links e1 to e2
 */
export const linkHooks = {
    undoLink: (e1, e2) => e1.linkTo(e2),
    undoChangePropertyCommand: (e, pid, v) => { e.setProperty(pid, v); },
};
/** the original of the linked copy being made (C++ copy constructors with `bool link = true`) */
let s_linkedCopyOriginal = null;
export class EngravingObject {
    m_elementStyle = EMPTY_STYLE;
    m_propertyFlagsList = [];
    m_score = null;
    m_type;
    m_parent = null;
    m_isParentExplicitlySet = false;
    m_children = [];
    m_links = null; // shared list of linked objects (C++ LinkedObjects)
    constructor(type, parent) {
        this.m_type = type;
        if (parent) {
            this.doSetParent(parent);
            this.doSetScore(parent.score());
        }
    }
    type() { return this.m_type; }
    isType(t) { return t === this.m_type; }
    typeName() { return TConv.toXmlElementType(this.m_type); }
    typeUserName() { return TConv.capitalizedUserNameElementType(this.m_type); }
    translatedTypeUserName() { return this.typeUserName().translated(); }
    hack_setType(t) { this.m_type = t; }
    // ---------------------------------------------------------------------------------
    // parent / children
    // ---------------------------------------------------------------------------------
    parent() { return this.m_parent; }
    explicitParent() {
        return this.m_isParentExplicitlySet ? this.m_parent : null;
    }
    setParent(p) {
        this.setParentInternal(p);
    }
    setParentInternal(p) {
        if (p === this) {
            return;
        }
        if (!p) {
            this.doSetParent(null);
            this.m_isParentExplicitlySet = false;
            return;
        }
        this.doSetParent(p);
        if (this.m_parent) {
            this.doSetScore(this.m_parent.score());
        }
        this.m_isParentExplicitlySet = !p.isType(ElementType.DUMMY);
    }
    resetExplicitParent() {
        this.m_isParentExplicitlySet = false;
    }
    moveToDummy() {
        // there is no dummy root in the port: the object is detached
        this.doSetParent(null);
        this.m_isParentExplicitlySet = false;
    }
    children() { return this.m_children; }
    // ---------------------------------------------------------------------------------
    // links (C++ LinkedObjects, without undo)
    // ---------------------------------------------------------------------------------
    links() { return this.m_links; }
    /** C++ setLinks(LinkedObjects*): the list is shared, not copied */
    setLinks(le) { this.m_links = le; }
    /** all linked objects, or only this object if it is not linked */
    linkList() { return this.m_links ?? [this]; }
    /** return true if se is different and linked to this element (C++ mainElement() is the first linked object) */
    isLinked(se = null) {
        if (se === this || !this.m_links) {
            return false;
        }
        if (se === null) {
            return this.m_links.length > 0 && this.m_links[0] !== this;
        }
        return this.m_links.includes(se);
    }
    linkTo(other) {
        if (other.m_links) {
            if (!other.m_links.includes(this)) {
                other.m_links.push(this);
            }
            this.m_links = other.m_links;
        }
        else {
            this.m_links = [other, this];
            other.m_links = this.m_links;
        }
    }
    unlink() {
        if (!this.m_links) {
            return;
        }
        const i = this.m_links.indexOf(this);
        if (i >= 0) {
            this.m_links.splice(i, 1);
        }
        if (this.m_links.length === 1) {
            this.m_links[0].m_links = null;
        }
        this.m_links = null;
    }
    /** undoable in C++: replaced by editing/addremoveelement.ts (Unlink command) */
    undoUnlink() { this.unlink(); }
    /**
     * Generic replacement for the C++ copy constructors: value fields are copied (objects with a clone() method are
     * cloned, arrays are copied), references to other engraving objects are shared, children and links are not copied.
     * Subclasses fix up their fields in onCloned().
     */
    cloneObject() {
        const c = Object.create(Object.getPrototypeOf(this));
        for (const key of Object.keys(this)) {
            c[key] = cloneFieldValue(this[key]);
        }
        c.m_children = [];
        c.m_links = null;
        c.m_parent = null;
        if (this.m_parent) {
            c.doSetParent(this.m_parent);
        }
        c.onCloned(this);
        return c;
    }
    onCloned(_original) { }
    /**
     * C++ copy constructor with `link = true` (e.g. Chord(const Chord&, bool link)): `make` clones this object; the
     * onCloned() of the copy sees isLinkedCopy(original)
     */
    makeLinkedCopy(make) {
        const prev = s_linkedCopyOriginal;
        s_linkedCopyOriginal = this;
        try {
            return make();
        }
        finally {
            s_linkedCopyOriginal = prev;
        }
    }
    /** in onCloned(original): the copy is made with `link = true` */
    isLinkedCopy(original) {
        return s_linkedCopyOriginal === original;
    }
    addChild(o) {
        if (o === this) {
            return;
        }
        this.m_children.push(o);
    }
    removeChild(o) {
        o.m_parent = null;
        const i = this.m_children.indexOf(o);
        if (i >= 0) {
            this.m_children.splice(i, 1);
        }
    }
    doSetParent(p) {
        if (this.m_parent === p) {
            return;
        }
        if (p === this) {
            return;
        }
        if (this.m_parent) {
            this.m_parent.removeChild(this);
        }
        this.m_parent = p;
        if (this.m_parent) {
            this.m_parent.addChild(this);
        }
    }
    doSetScore(sc) {
        if (this.m_score === sc) {
            return;
        }
        this.m_score = sc;
        for (const ch of this.m_children) {
            ch.doSetScore(sc);
        }
    }
    setScore(s) {
        this.doSetScore(s);
    }
    scanElements(_func) { }
    score() { return this.m_score; }
    masterScore() { return this.score().masterScore(); }
    // EIDs (stored in the EIDRegister of the master score; empty string: invalid EID)
    eid() { return this.masterScore().eidRegister().EIDFromItem(this); }
    setEID(id) { this.masterScore().eidRegister().registerItemEID(id, this); }
    assignNewEID() { return this.masterScore().eidRegister().newEIDForItem(this); }
    onSameScore(other) { return this.score() === other.score(); }
    style() { return this.score().style(); }
    isEngravingItem() { return false; }
    // ---------------------------------------------------------------------------------
    // properties
    // ---------------------------------------------------------------------------------
    propertyDelegate(_pid) { return null; }
    propertyDefault(pid) {
        const sid = this.getPropertyStyle(pid);
        if (sid !== Sid.NOSTYLE) {
            return this.styleValue(pid, sid);
        }
        return undefined;
    }
    resetProperty(pid) {
        const v = this.propertyDefault(pid);
        if (v !== undefined) {
            this.setProperty(pid, v);
            const p = this.propertyFlags(pid);
            if (p === PropertyFlags.UNSTYLED) {
                this.setPropertyFlags(pid, PropertyFlags.STYLED);
            }
        }
    }
    /** C++ linkListForPropertyPropagation() */
    linkListForPropertyPropagation() { return this.linkList(); }
    undoChangeProperty(id, v, ps = this.propertyFlags(id)) {
        if (propertyValueEquals(this.getProperty(id), v) && this.propertyFlags(id) === ps) {
            return;
        }
        if (id === Pid.PLACEMENT || id === Pid.HAIRPIN_TYPE) {
            // first set property, then set offset for above/below if styled
            changeProperties(this, id, v, ps);
            if (this.isStyled(Pid.OFFSET)) {
                // TODO: maybe it just makes more sense to do this in EngravingItem::undoChangeProperty,
                // but some of the overrides call ScoreElement explicitly
                const sp = this.isEngravingItem() ? this.spatium() : this.style().spatium();
                this.setProperty(Pid.OFFSET, this.style().styleV(this.getPropertyStyle(Pid.OFFSET)).times(sp));
                this.setOffsetChanged(false);
            }
        }
        else if (id === Pid.TEXT_STYLE) {
            //
            // change a list of properties
            //
            const l = textStyle(v) ?? [];
            // Change to ElementStyle defaults
            for (const p of l) {
                if (p.sid === Sid.NOSTYLE) {
                    break;
                }
                changeProperties(this, p.pid, this.style().styleV(p.sid), PropertyFlags.STYLED);
            }
        }
        else if (id === Pid.OFFSET) {
            // TODO: do this in caller?
            if (this.isEngravingItem()) {
                const e = this;
                if (!e.offset().equals(v)) {
                    e.setOffsetChanged(true, false, v.minus(e.offset()));
                }
            }
        }
        else if (id === Pid.EXCLUDE_FROM_OTHER_PARTS) {
            if (this.isEngravingItem() && this.getProperty(Pid.EXCLUDE_FROM_OTHER_PARTS) !== v) {
                const delegate = this.propertyDelegate(id);
                if (delegate) {
                    delegate.manageExclusionFromParts(v);
                }
                else {
                    this.manageExclusionFromParts(v);
                }
            }
        }
        else if (id === Pid.VOICE_ASSIGNMENT) {
            if (v !== VoiceAssignment.CURRENT_VOICE_ONLY) {
                changeProperties(this, Pid.VOICE, 0, ps);
            }
        }
        changeProperties(this, id, v, ps);
        if (id !== Pid.GENERATED) {
            changeProperties(this, Pid.GENERATED, false, PropertyFlags.NOSTYLE);
        }
    }
    /** C++ undoPushProperty(): records the current value on the undo stack without changing it */
    undoPushProperty(id) {
        const val = this.getProperty(id);
        this.score().undoStack().pushWithoutPerforming(new ChangeProperty(this, id, val));
    }
    undoResetProperty(id) {
        let f = this.propertyFlags(id);
        if (f === PropertyFlags.UNSTYLED) {
            f = PropertyFlags.STYLED;
        }
        const v = this.propertyDefault(id);
        if (v !== undefined) {
            this.undoChangeProperty(id, v, f);
        }
    }
    sizeIsSpatiumDependent() { return true; }
    offsetIsSpatiumDependent() { return true; }
    initElementStyle(ss) {
        this.m_elementStyle = ss;
        this.m_propertyFlagsList = ss.map(() => PropertyFlags.STYLED);
        for (const spp of this.m_elementStyle) {
            this.setProperty(spp.pid, this.styleValue(spp.pid, this.getPropertyStyle(spp.pid)));
        }
    }
    styledProperties() { return this.m_elementStyle; }
    /** resets the styled properties (undoable) */
    reset() {
        for (const spp of this.styledProperties()) {
            this.undoResetProperty(spp.pid);
        }
    }
    getPropertyFlagsIdx(id) {
        return this.m_elementStyle.findIndex(p => p.pid === id);
    }
    propertyFlags(id) {
        const e = this.propertyDelegate(id);
        if (e) {
            return e.propertyFlags(id);
        }
        const i = this.getPropertyFlagsIdx(id);
        if (i === -1) {
            return PropertyFlags.NOSTYLE;
        }
        return this.m_propertyFlagsList[i];
    }
    setPropertyFlags(id, f) {
        const e = this.propertyDelegate(id);
        if (e) {
            e.setPropertyFlags(id, f);
            return;
        }
        const i = this.getPropertyFlagsIdx(id);
        if (i === -1) {
            return;
        }
        this.m_propertyFlagsList[i] = f;
    }
    isStyled(pid) {
        return this.propertyFlags(pid) === PropertyFlags.STYLED;
    }
    getPropertyStyle(id) {
        for (const p of this.m_elementStyle) {
            if (p.pid === id) {
                return p.sid;
            }
        }
        return Sid.NOSTYLE;
    }
    styleChanged() {
        for (const spp of this.m_elementStyle) {
            if (this.propertyFlags(spp.pid) === PropertyFlags.STYLED) {
                this.setProperty(spp.pid, this.styleValue(spp.pid, this.getPropertyStyle(spp.pid)));
            }
        }
    }
    styleValue(pid, sid) {
        switch (propertyType(pid)) {
            case P_TYPE.MILLIMETRE:
                return this.style().styleMM(sid);
            case P_TYPE.POINT: {
                const v = this.style().styleV(sid); // undefined for Sid::NOSTYLE (C++: empty value)
                let val = v ? v.clone() : new PointF();
                if (this.offsetIsSpatiumDependent()) {
                    val = val.times(this.style().spatium());
                    if (this.isEngravingItem()) {
                        const e = this;
                        if (e.staff() && !e.systemFlag()) {
                            val = val.times(e.staff().staffMag(e.tick()));
                        }
                    }
                }
                else {
                    val = val.times(DPMM);
                }
                return val;
            }
            default:
                return this.style().styleV(sid);
        }
    }
    // ---------------------------------------------------------------------------------
    // type checks (CONVERT macros)
    // ---------------------------------------------------------------------------------
    isNote() { return this.m_type === ElementType.NOTE; }
    isRest() { return this.m_type === ElementType.REST; }
    isMMRest() { return this.m_type === ElementType.MMREST; }
    isDeadSlapped() { return this.m_type === ElementType.DEAD_SLAPPED; }
    isChord() { return this.m_type === ElementType.CHORD; }
    isBarLine() { return this.m_type === ElementType.BAR_LINE; }
    isOrnament() { return this.m_type === ElementType.ORNAMENT; }
    isFermata() { return this.m_type === ElementType.FERMATA; }
    isMarker() { return this.m_type === ElementType.MARKER; }
    isClef() { return this.m_type === ElementType.CLEF; }
    isKeySig() { return this.m_type === ElementType.KEYSIG; }
    isTimeSig() { return this.m_type === ElementType.TIMESIG; }
    isMeasure() { return this.m_type === ElementType.MEASURE; }
    isTempoText() { return this.m_type === ElementType.TEMPO_TEXT; }
    isBreath() { return this.m_type === ElementType.BREATH; }
    isHBox() { return this.m_type === ElementType.HBOX; }
    isVBox() { return this.m_type === ElementType.VBOX; }
    isTBox() { return this.m_type === ElementType.TBOX; }
    isFBox() { return this.m_type === ElementType.FBOX; }
    isGlissando() { return this.m_type === ElementType.GLISSANDO; }
    isGlissandoSegment() { return this.m_type === ElementType.GLISSANDO_SEGMENT; }
    isGuitarBend() { return this.m_type === ElementType.GUITAR_BEND; }
    isGuitarBendSegment() { return this.m_type === ElementType.GUITAR_BEND_SEGMENT; }
    isGuitarBendHold() { return this.m_type === ElementType.GUITAR_BEND_HOLD; }
    isGuitarBendHoldSegment() { return this.m_type === ElementType.GUITAR_BEND_HOLD_SEGMENT; }
    isGuitarBendText() { return this.m_type === ElementType.GUITAR_BEND_TEXT; }
    isSystemDivider() { return this.m_type === ElementType.SYSTEM_DIVIDER; }
    isRehearsalMark() { return this.m_type === ElementType.REHEARSAL_MARK; }
    isTripletFeel() { return this.m_type === ElementType.TRIPLET_FEEL; }
    isHarmony() { return this.m_type === ElementType.HARMONY; }
    isVolta() { return this.m_type === ElementType.VOLTA; }
    isJump() { return this.m_type === ElementType.JUMP; }
    isOttava() { return this.m_type === ElementType.OTTAVA; }
    isLayoutBreak() { return this.m_type === ElementType.LAYOUT_BREAK; }
    isStaffVisibilityIndicator() { return this.m_type === ElementType.STAFF_VISIBILITY_INDICATOR; }
    isSystemLockIndicator() { return this.m_type === ElementType.SYSTEM_LOCK_INDICATOR; }
    isSegment() { return this.m_type === ElementType.SEGMENT; }
    isSystem() { return this.m_type === ElementType.SYSTEM; }
    isLyrics() { return this.m_type === ElementType.LYRICS; }
    isStem() { return this.m_type === ElementType.STEM; }
    isBeam() { return this.m_type === ElementType.BEAM; }
    isHook() { return this.m_type === ElementType.HOOK; }
    isStemSlash() { return this.m_type === ElementType.STEM_SLASH; }
    isLaissezVibSegment() { return this.m_type === ElementType.LAISSEZ_VIB_SEGMENT; }
    isLaissezVib() { return this.m_type === ElementType.LAISSEZ_VIB; }
    isPartialTieSegment() { return this.m_type === ElementType.PARTIAL_TIE_SEGMENT; }
    isPartialTie() { return this.m_type === ElementType.PARTIAL_TIE; }
    isSpacer() { return this.m_type === ElementType.SPACER; }
    isStaffLines() { return this.m_type === ElementType.STAFF_LINES; }
    isAmbitus() { return this.m_type === ElementType.AMBITUS; }
    isBracket() { return this.m_type === ElementType.BRACKET; }
    isInstrumentChange() { return this.m_type === ElementType.INSTRUMENT_CHANGE; }
    isStaffTypeChange() { return this.m_type === ElementType.STAFFTYPE_CHANGE; }
    isHairpin() { return this.m_type === ElementType.HAIRPIN; }
    isHairpinSegment() { return this.m_type === ElementType.HAIRPIN_SEGMENT; }
    isBend() { return this.m_type === ElementType.BEND; }
    isTremoloBar() { return this.m_type === ElementType.TREMOLOBAR; }
    isMeasureRepeat() { return this.m_type === ElementType.MEASURE_REPEAT; }
    isTuplet() { return this.m_type === ElementType.TUPLET; }
    isNoteDot() { return this.m_type === ElementType.NOTEDOT; }
    isDynamic() { return this.m_type === ElementType.DYNAMIC; }
    isExpression() { return this.m_type === ElementType.EXPRESSION; }
    isInstrumentName() { return this.m_type === ElementType.INSTRUMENT_NAME; }
    isAccidental() { return this.m_type === ElementType.ACCIDENTAL; }
    isTextLine() { return this.m_type === ElementType.TEXTLINE; }
    isTextLineSegment() { return this.m_type === ElementType.TEXTLINE_SEGMENT; }
    isPedal() { return this.m_type === ElementType.PEDAL; }
    isPedalSegment() { return this.m_type === ElementType.PEDAL_SEGMENT; }
    isOttavaSegment() { return this.m_type === ElementType.OTTAVA_SEGMENT; }
    isLedgerLine() { return this.m_type === ElementType.LEDGER_LINE; }
    isActionIcon() { return this.m_type === ElementType.ACTION_ICON; }
    isVoltaSegment() { return this.m_type === ElementType.VOLTA_SEGMENT; }
    isNoteLine() { return this.m_type === ElementType.NOTELINE; }
    isNoteLineSegment() { return this.m_type === ElementType.NOTELINE_SEGMENT; }
    isTrill() { return this.m_type === ElementType.TRILL; }
    isTrillSegment() { return this.m_type === ElementType.TRILL_SEGMENT; }
    isLetRing() { return this.m_type === ElementType.LET_RING; }
    isLetRingSegment() { return this.m_type === ElementType.LET_RING_SEGMENT; }
    isGradualTempoChange() { return this.m_type === ElementType.GRADUAL_TEMPO_CHANGE; }
    isGradualTempoChangeSegment() { return this.m_type === ElementType.GRADUAL_TEMPO_CHANGE_SEGMENT; }
    isVibrato() { return this.m_type === ElementType.VIBRATO; }
    isPalmMute() { return this.m_type === ElementType.PALM_MUTE; }
    isPalmMuteSegment() { return this.m_type === ElementType.PALM_MUTE_SEGMENT; }
    isWhammyBar() { return this.m_type === ElementType.WHAMMY_BAR; }
    isWhammyBarSegment() { return this.m_type === ElementType.WHAMMY_BAR_SEGMENT; }
    isRasgueado() { return this.m_type === ElementType.RASGUEADO; }
    isRasgueadoSegment() { return this.m_type === ElementType.RASGUEADO_SEGMENT; }
    isHarmonicMark() { return this.m_type === ElementType.HARMONIC_MARK; }
    isHarmonicMarkSegment() { return this.m_type === ElementType.HARMONIC_MARK_SEGMENT; }
    isPickScrape() { return this.m_type === ElementType.PICK_SCRAPE; }
    isPickScrapeSegment() { return this.m_type === ElementType.PICK_SCRAPE_SEGMENT; }
    isVibratoSegment() { return this.m_type === ElementType.VIBRATO_SEGMENT; }
    isSymbol() { return this.m_type === ElementType.SYMBOL; }
    isFSymbol() { return this.m_type === ElementType.FSYMBOL; }
    isFingering() { return this.m_type === ElementType.FINGERING; }
    isNoteHead() { return this.m_type === ElementType.NOTEHEAD; }
    isPartialLyricsLine() { return this.m_type === ElementType.PARTIAL_LYRICSLINE; }
    isPartialLyricsLineSegment() { return this.m_type === ElementType.PARTIAL_LYRICSLINE_SEGMENT; }
    isFiguredBass() { return this.m_type === ElementType.FIGURED_BASS; }
    isFiguredBassItem() { return this.m_type === ElementType.FIGURED_BASS_ITEM; }
    isStaffState() { return this.m_type === ElementType.STAFF_STATE; }
    isArpeggio() { return this.m_type === ElementType.ARPEGGIO; }
    isChordBracket() { return this.m_type === ElementType.CHORD_BRACKET; }
    isImage() { return this.m_type === ElementType.IMAGE; }
    isChordLine() { return this.m_type === ElementType.CHORDLINE; }
    isFretDiagram() { return this.m_type === ElementType.FRET_DIAGRAM; }
    isHarpPedalDiagram() { return this.m_type === ElementType.HARP_DIAGRAM; }
    isPage() { return this.m_type === ElementType.PAGE; }
    isText() { return this.m_type === ElementType.TEXT; }
    isMeasureNumber() { return this.m_type === ElementType.MEASURE_NUMBER; }
    isMMRestRange() { return this.m_type === ElementType.MMREST_RANGE; }
    isStaffText() { return this.m_type === ElementType.STAFF_TEXT; }
    isSystemText() { return this.m_type === ElementType.SYSTEM_TEXT; }
    isSoundFlag() { return this.m_type === ElementType.SOUND_FLAG; }
    isPlayCountText() { return this.m_type === ElementType.PLAY_COUNT_TEXT; }
    isPlayTechAnnotation() { return this.m_type === ElementType.PLAYTECH_ANNOTATION; }
    isCapo() { return this.m_type === ElementType.CAPO; }
    isBracketItem() { return this.m_type === ElementType.BRACKET_ITEM; }
    isScore() { return this.m_type === ElementType.SCORE; }
    isStaff() { return this.m_type === ElementType.STAFF; }
    isPart() { return this.m_type === ElementType.PART; }
    isBagpipeEmbellishment() { return this.m_type === ElementType.BAGPIPE_EMBELLISHMENT; }
    isLasso() { return this.m_type === ElementType.LASSO; }
    isSticking() { return this.m_type === ElementType.STICKING; }
    isGraceNotesGroup() { return this.m_type === ElementType.GRACE_NOTES_GROUP; }
    isStringTunings() { return this.m_type === ElementType.STRING_TUNINGS; }
    isTimeTickAnchor() { return this.m_type === ElementType.TIME_TICK_ANCHOR; }
    isParenthesis() { return this.m_type === ElementType.PARENTHESIS; }
    isShadowNote() { return this.m_type === ElementType.SHADOW_NOTE; }
    isHammerOnPullOff() { return this.m_type === ElementType.HAMMER_ON_PULL_OFF; }
    isHammerOnPullOffSegment() { return this.m_type === ElementType.HAMMER_ON_PULL_OFF_SEGMENT; }
    isHammerOnPullOffText() { return this.m_type === ElementType.HAMMER_ON_PULL_OFF_TEXT; }
    isTappingHalfSlur() { return this.m_type === ElementType.TAPPING_HALF_SLUR; }
    isTappingHalfSlurSegment() { return this.m_type === ElementType.TAPPING_HALF_SLUR_SEGMENT; }
    isRestFamily() { return this.isRest() || this.isMMRest() || this.isMeasureRepeat(); }
    isChordRest() { return this.isRestFamily() || this.isChord(); }
    isDurationElement() { return this.isChordRest() || this.isTuplet(); }
    isSlurTie() { return this.isSlur() || this.isTie(); }
    isSlurTieSegment() { return this.isSlurSegment() || this.isTieSegment(); }
    isBox() { return this.isVBox() || this.isHBox() || this.isTBox() || this.isFBox(); }
    isVBoxBase() { return this.isVBox() || this.isTBox() || this.isFBox(); }
    isMeasureBase() { return this.isMeasure() || this.isBox(); }
    isTextBase() {
        switch (this.m_type) {
            case ElementType.TEXT:
            case ElementType.LYRICS:
            case ElementType.DYNAMIC:
            case ElementType.EXPRESSION:
            case ElementType.FINGERING:
            case ElementType.HARMONY:
            case ElementType.MARKER:
            case ElementType.JUMP:
            case ElementType.STAFF_TEXT:
            case ElementType.SYSTEM_TEXT:
            case ElementType.TRIPLET_FEEL:
            case ElementType.PLAY_COUNT_TEXT:
            case ElementType.PLAYTECH_ANNOTATION:
            case ElementType.CAPO:
            case ElementType.STRING_TUNINGS:
            case ElementType.REHEARSAL_MARK:
            case ElementType.INSTRUMENT_CHANGE:
            case ElementType.FIGURED_BASS:
            case ElementType.TEMPO_TEXT:
            case ElementType.INSTRUMENT_NAME:
            case ElementType.MEASURE_NUMBER:
            case ElementType.MMREST_RANGE:
            case ElementType.STICKING:
            case ElementType.HARP_DIAGRAM:
            case ElementType.GUITAR_BEND_TEXT:
            case ElementType.HAMMER_ON_PULL_OFF_TEXT:
                return true;
            default:
                return false;
        }
    }
    isTextLineBaseSegment() {
        return this.isHairpinSegment()
            || this.isLetRingSegment()
            || this.isGradualTempoChangeSegment()
            || this.isTextLineSegment()
            || this.isOttavaSegment()
            || this.isPalmMuteSegment()
            || this.isPickScrapeSegment()
            || this.isWhammyBarSegment()
            || this.isRasgueadoSegment()
            || this.isHarmonicMarkSegment()
            || this.isPedalSegment()
            || this.isVoltaSegment()
            || this.isNoteLineSegment();
    }
    isSlur() {
        return this.m_type === ElementType.SLUR || this.m_type === ElementType.HAMMER_ON_PULL_OFF
            || this.m_type === ElementType.TAPPING_HALF_SLUR;
    }
    isSlurSegment() {
        return this.m_type === ElementType.SLUR_SEGMENT || this.m_type === ElementType.HAMMER_ON_PULL_OFF_SEGMENT
            || this.m_type === ElementType.TAPPING_HALF_SLUR_SEGMENT;
    }
    isLineSegment() {
        return this.isGlissandoSegment()
            || this.isLyricsLineSegment()
            || this.isTextLineBaseSegment()
            || this.isTrillSegment()
            || this.isVibratoSegment()
            || this.isGuitarBendSegment()
            || this.isGuitarBendHoldSegment();
    }
    isTieSegment() {
        return this.m_type === ElementType.TIE_SEGMENT || this.m_type === ElementType.LAISSEZ_VIB_SEGMENT
            || this.m_type === ElementType.PARTIAL_TIE_SEGMENT;
    }
    isTie() {
        return this.m_type === ElementType.TIE || this.m_type === ElementType.LAISSEZ_VIB || this.m_type === ElementType.PARTIAL_TIE;
    }
    isSpannerSegment() {
        return this.isLineSegment() || this.isTextLineBaseSegment() || this.isSlurSegment() || this.isTieSegment();
    }
    isBSymbol() { return this.isImage() || this.isSymbol(); }
    isTextLineBase() {
        return this.isHairpin()
            || this.isLetRing()
            || this.isGradualTempoChange()
            || this.isTextLine()
            || this.isOttava()
            || this.isPalmMute()
            || this.isPickScrape()
            || this.isWhammyBar()
            || this.isRasgueado()
            || this.isHarmonicMark()
            || this.isPedal()
            || this.isVolta()
            || this.isNoteLine();
    }
    isLyricsLine() { return this.m_type === ElementType.LYRICSLINE || this.m_type === ElementType.PARTIAL_LYRICSLINE; }
    isLyricsLineSegment() {
        return this.m_type === ElementType.LYRICSLINE_SEGMENT || this.m_type === ElementType.PARTIAL_LYRICSLINE_SEGMENT;
    }
    isSLine() {
        return this.isTextLineBase() || this.isTrill() || this.isGlissando() || this.isVibrato() || this.isGuitarBend()
            || this.isGuitarBendHold();
    }
    isSpanner() {
        return this.isSlur() || this.isTie() || this.isLyricsLine() || this.isSLine();
    }
    isStaffTextBase() {
        return this.isStaffText() || this.isSystemText() || this.isTripletFeel() || this.isPlayTechAnnotation() || this.isCapo()
            || this.isStringTunings();
    }
    isArticulationFamily() { return this.isArticulation() || this.isOrnament() || this.isTapping(); }
    isArticulationOrFermata() { return this.isArticulationFamily() || this.isFermata(); }
    isIndicatorIcon() { return this.isSystemLockIndicator() || this.isStaffVisibilityIndicator(); }
    isSLineSegment() {
        return this.isHairpinSegment() || this.isOttavaSegment() || this.isPedalSegment()
            || this.isTrillSegment() || this.isVoltaSegment() || this.isTextLineSegment()
            || this.isGlissandoSegment() || this.isLetRingSegment() || this.isVibratoSegment() || this.isPalmMuteSegment()
            || this.isGradualTempoChangeSegment() || this.isWhammyBarSegment();
    }
    isArticulation() { return this.m_type === ElementType.ARTICULATION; }
    isTapping() { return this.m_type === ElementType.TAPPING; }
}
