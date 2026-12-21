/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/timesig.h/.cpp
 */
import { PointF, ScaleF } from '../../framework/draw/types/geometry.js';
import { Spatium } from '../types/dimension.js';
import { Fraction } from '../types/fraction.js';
import { ElementType, PlacementV, TimeSigPlacement, TimeSigStyle } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { EngravingItem, ElementFlag, LayoutData } from './engravingitem.js';
import { Groups } from './groups.js';
import { Pid } from './property.js';
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
export var TimeSigType;
(function (TimeSigType) {
    TimeSigType[TimeSigType["NORMAL"] = 0] = "NORMAL";
    TimeSigType[TimeSigType["FOUR_FOUR"] = 1] = "FOUR_FOUR";
    TimeSigType[TimeSigType["ALLA_BREVE"] = 2] = "ALLA_BREVE";
    TimeSigType[TimeSigType["CUT_BACH"] = 3] = "CUT_BACH";
    TimeSigType[TimeSigType["CUT_TRIPLE"] = 4] = "CUT_TRIPLE";
})(TimeSigType || (TimeSigType = {}));
const tsStyle = [
    { sid: Sid.timeSigNormalScale, pid: Pid.SCALE },
];
export class TimeSigLayoutData extends LayoutData {
    ns = [];
    ds = [];
    pz = new PointF();
    pn = new PointF();
    pointLargeLeftParen = new PointF();
    pointLargeRightParen = new PointF();
}
export class TimeSig extends EngravingItem {
    m_isCourtesy = false;
    m_numeratorString = ''; // calculated from actualSig() if !customText
    m_denominatorString = '';
    m_sig = new Fraction(0, 1); // initialize to invalid
    m_stretch = new Fraction(1, 1); // localSig / globalSig
    m_groups = new Groups();
    m_scale = new ScaleF(1.0, 1.0);
    m_timeSigType = TimeSigType.NORMAL;
    m_showCourtesySig = true;
    m_largeParentheses = false;
    constructor(parent) {
        super(ElementType.TIMESIG, parent, ElementFlag.ON_STAFF | ElementFlag.MOVABLE | ElementFlag.PLACE_ABOVE);
        this.initElementStyle(tsStyle);
        this.setMinDistance(new Spatium(0.5)); // TODO: style
    }
    createLayoutData() { return new TimeSigLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    isCourtesy() { return this.m_isCourtesy; }
    setIsCourtesy(v) { this.m_isCourtesy = v; }
    ssig() { return `${this.m_sig.numerator()}/${this.m_sig.denominator()}`; }
    setSSig(s) {
        const sl = s.split('/');
        if (sl.length === 2) {
            this.m_sig = new Fraction(parseInt(sl[0], 10), parseInt(sl[1], 10));
        }
    }
    timeSigType() { return this.m_timeSigType; }
    equals(ts) {
        return this.timeSigType() === ts.timeSigType()
            && this.sig().identical(ts.sig())
            && this.stretch().eq(ts.stretch())
            && this.groups().equals(ts.groups())
            && this.m_numeratorString === ts.m_numeratorString
            && this.m_denominatorString === ts.m_denominatorString;
    }
    mag() {
        return this.timeSigPlacement() === TimeSigPlacement.NORMAL && this.staff() ? this.staff().staffMag(this) : 1.0;
    }
    sig() { return this.m_sig; }
    setSig(f, st = TimeSigType.NORMAL) {
        this.m_sig = f;
        this.m_timeSigType = st;
        this.m_largeParentheses = false;
        this.m_numeratorString = '';
        this.m_denominatorString = '';
    }
    numerator() { return this.m_sig.numerator(); }
    denominator() { return this.m_sig.denominator(); }
    stretch() { return this.m_stretch; }
    setStretch(s) { this.m_stretch = s; }
    numeratorStretch() { return this.m_stretch.numerator(); }
    denominatorStretch() { return this.m_stretch.denominator(); }
    segment() { return this.explicitParent(); }
    measure() { return this.explicitParent().explicitParent(); }
    acceptDrop(data) {
        return data.dropElement.isTimeSig();
    }
    drop(data) {
        const e = data.dropElement;
        if (e.isTimeSig()) {
            // change timesig applies to all staves, can't simply set subtype
            // for this one only
            // ownership of e is transferred to cmdAddTimeSig
            if (!this.tick().eq(this.measure().endTick())) {
                this.score().cmdAddTimeSig(this.measure(), this.staffIdx(), e, false);
                return null;
            }
            // This is a timesig at the end of a measure.
            if (e.equals(this)) {
                return null;
            }
            if (!this.measure().nextMeasure()) {
                return null;
            }
            // Apply change to next measure
            this.score().cmdAddTimeSig(this.measure().nextMeasure(), this.staffIdx(), e, false);
            return null;
        }
        return null;
    }
    showCourtesySig() { return this.m_showCourtesySig; }
    setShowCourtesySig(v) { this.m_showCourtesySig = v; }
    numeratorString() { return this.m_numeratorString; }
    setNumeratorString(a) {
        if (this.m_timeSigType === TimeSigType.NORMAL) {
            this.m_numeratorString = a;
        }
    }
    denominatorString() { return this.m_denominatorString; }
    setDenominatorString(a) {
        if (this.m_timeSigType === TimeSigType.NORMAL) {
            this.m_denominatorString = a;
        }
    }
    largeParentheses() { return this.m_largeParentheses; }
    setLargeParentheses(v) { this.m_largeParentheses = v; }
    setFrom(ts) {
        this.m_timeSigType = ts.timeSigType();
        this.m_numeratorString = ts.m_numeratorString;
        this.m_denominatorString = ts.m_denominatorString;
        this.m_sig = ts.m_sig;
        this.m_stretch = ts.m_stretch;
    }
    groups() { return this.m_groups; }
    setGroups(e) { this.m_groups = e.clone(); }
    isLocal() { return !this.m_stretch.eq(new Fraction(1, 1)); }
    staffOffset() {
        const seg = this.explicitParent() ? this.segment() : null;
        const meas = seg ? seg.measure() : null;
        const tsTick = meas ? meas.tick() : this.tick();
        const st = this.staff().constStaffType(tsTick);
        const yOffset = st ? st.yoffset().val() * this.spatium() : 0.0;
        return new PointF(0.0, yOffset);
    }
    initElementStyle(ss) {
        super.initElementStyle(ss);
        this.m_scale = this.propertyDefault(Pid.SCALE).clone();
    }
    styleChanged() {
        if (this.isStyled(Pid.SCALE)) {
            this.m_scale = this.propertyDefault(Pid.SCALE).clone();
        }
        super.styleChanged();
    }
    getPropertyStyle(id) {
        if (id === Pid.SCALE) {
            switch (this.timeSigPlacement()) {
                case TimeSigPlacement.NORMAL: return Sid.timeSigNormalScale;
                case TimeSigPlacement.ABOVE_STAVES: return Sid.timeSigAboveScale;
                case TimeSigPlacement.ACROSS_STAVES: return Sid.timeSigAcrossScale;
                default: return Sid.NOSTYLE;
            }
        }
        return super.getPropertyStyle(id);
    }
    showOnThisStaff() {
        return this.timeSigPlacement() === TimeSigPlacement.NORMAL || this.staffIdx() === 0 || this.staff().isSystemObjectStaff();
    }
    isAboveStaves() { return this.timeSigPlacement() === TimeSigPlacement.ABOVE_STAVES; }
    isAcrossStaves() { return this.timeSigPlacement() === TimeSigPlacement.ACROSS_STAVES; }
    timeSigPlacement() { return this.style().styleV(Sid.timeSigPlacement); }
    timeSigStyle() {
        switch (this.timeSigPlacement()) {
            case TimeSigPlacement.NORMAL: return this.style().styleV(Sid.timeSigNormalStyle);
            case TimeSigPlacement.ABOVE_STAVES: return this.style().styleV(Sid.timeSigAboveStyle);
            case TimeSigPlacement.ACROSS_STAVES: return this.style().styleV(Sid.timeSigAcrossStyle);
            default: return TimeSigStyle.NORMAL;
        }
    }
    numDist() {
        switch (this.timeSigPlacement()) {
            case TimeSigPlacement.NORMAL: return this.style().styleMM(Sid.timeSigNormalNumDist);
            case TimeSigPlacement.ABOVE_STAVES: return this.style().styleMM(Sid.timeSigAboveNumDist);
            case TimeSigPlacement.ACROSS_STAVES: return this.style().styleMM(Sid.timeSigAcrossNumDist);
            default: return 0.0;
        }
    }
    yPos() {
        switch (this.timeSigPlacement()) {
            case TimeSigPlacement.NORMAL: return this.style().styleMM(Sid.timeSigNormalY);
            case TimeSigPlacement.ABOVE_STAVES:
                return (this.staff().hasSystemObjectsBelowBottomStaff() ? -1.0 : 1.0) * this.style().styleMM(Sid.timeSigAboveY);
            case TimeSigPlacement.ACROSS_STAVES: return this.style().styleMM(Sid.timeSigAcrossY);
            default: return 0.0;
        }
    }
    scale() { return this.m_scale; }
    setScale(s) { this.m_scale = s.clone(); }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.SHOW_COURTESY: return this.showCourtesySig();
            case Pid.NUMERATOR_STRING: return this.numeratorString();
            case Pid.DENOMINATOR_STRING: return this.denominatorString();
            case Pid.GROUP_NODES: return this.groups().nodes();
            case Pid.TIMESIG: return this.m_sig;
            case Pid.TIMESIG_STRETCH: return this.stretch();
            case Pid.TIMESIG_TYPE: return this.m_timeSigType;
            case Pid.SCALE: return this.m_scale;
            case Pid.IS_COURTESY: return this.m_isCourtesy;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.SHOW_COURTESY:
                if (this.generated()) {
                    return false;
                }
                this.setShowCourtesySig(!!v);
                break;
            case Pid.NUMERATOR_STRING:
                this.setNumeratorString(v);
                break;
            case Pid.DENOMINATOR_STRING:
                this.setDenominatorString(v);
                break;
            case Pid.GROUP_NODES:
                this.setGroups(new Groups(v));
                break;
            case Pid.TIMESIG:
                this.setSig(v);
                break;
            case Pid.TIMESIG_STRETCH:
                this.setStretch(v);
                break;
            case Pid.TIMESIG_TYPE:
                this.m_timeSigType = v;
                break;
            case Pid.SCALE:
                this.m_scale = v.clone();
                break;
            case Pid.IS_COURTESY:
                this.m_isCourtesy = !!v;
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
            case Pid.SHOW_COURTESY: return true;
            case Pid.NUMERATOR_STRING: return '';
            case Pid.DENOMINATOR_STRING: return '';
            case Pid.TIMESIG: return new Fraction(4, 4);
            case Pid.TIMESIG_TYPE: return TimeSigType.NORMAL;
            case Pid.PLACEMENT: return PlacementV.ABOVE;
            case Pid.IS_COURTESY: return false;
            default: return super.propertyDefault(id);
        }
    }
    subtypeUserName() {
        switch (this.timeSigType()) {
            case TimeSigType.FOUR_FOUR:
                return new TranslatableString('engraving/timesig', 'Common time');
            case TimeSigType.ALLA_BREVE:
                return new TranslatableString('engraving/timesig', 'Cut time');
            case TimeSigType.CUT_BACH:
                return new TranslatableString('engraving/timesig', 'Cut time (Bach)');
            case TimeSigType.CUT_TRIPLE:
                return new TranslatableString('engraving/timesig', 'Cut triple time (9/8)');
            default:
                return new TranslatableString('engraving/timesig', '%1/%2 time').arg(this.numerator(), this.denominator());
        }
    }
    accessibleInfo() {
        return `${this.translatedTypeUserName()}: ${this.translatedSubtypeUserName()}`;
    }
    added() {
        this.score().setUpTempoMapLater();
    }
    removed() {
        this.score().setUpTempoMapLater();
    }
}
