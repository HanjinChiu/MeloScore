/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/articulation.h/.cpp
 *
 * TODO(port): articulation texts (ArticulationTextType), split/join/flip helpers, playback names
 */
import { LineF } from '../../framework/draw/types/geometry.js';
import { SymId } from '../types/symid.js';
import { SymNames } from '../types/symnames.js';
import { ArticulationTextType, DirectionV, ElementType, OrnamentStyle, PlacementV } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { EngravingItem, ElementFlag, LayoutData } from './engravingitem.js';
import { Pid } from './property.js';
import { TConv } from '../types/typesconv.js';
export var ArticulationCategory;
(function (ArticulationCategory) {
    ArticulationCategory[ArticulationCategory["NONE"] = 0] = "NONE";
    ArticulationCategory[ArticulationCategory["DOUBLE"] = 1] = "DOUBLE";
    ArticulationCategory[ArticulationCategory["TENUTO"] = 2] = "TENUTO";
    ArticulationCategory[ArticulationCategory["STACCATO"] = 4] = "STACCATO";
    ArticulationCategory[ArticulationCategory["ACCENT"] = 8] = "ACCENT";
    ArticulationCategory[ArticulationCategory["MARCATO"] = 16] = "MARCATO";
    ArticulationCategory[ArticulationCategory["LUTE_FINGERING"] = 32] = "LUTE_FINGERING";
    ArticulationCategory[ArticulationCategory["LAISSEZ_VIB"] = 64] = "LAISSEZ_VIB";
    ArticulationCategory[ArticulationCategory["HANDBELLS"] = 128] = "HANDBELLS";
})(ArticulationCategory || (ArticulationCategory = {}));
export var ArticulationAnchor;
(function (ArticulationAnchor) {
    ArticulationAnchor[ArticulationAnchor["TOP"] = 0] = "TOP";
    ArticulationAnchor[ArticulationAnchor["BOTTOM"] = 1] = "BOTTOM";
    ArticulationAnchor[ArticulationAnchor["AUTO"] = 2] = "AUTO";
})(ArticulationAnchor || (ArticulationAnchor = {}));
export var ArticulationStemSideAlign;
(function (ArticulationStemSideAlign) {
    ArticulationStemSideAlign[ArticulationStemSideAlign["STEM"] = 0] = "STEM";
    ArticulationStemSideAlign[ArticulationStemSideAlign["NOTEHEAD"] = 1] = "NOTEHEAD";
    ArticulationStemSideAlign[ArticulationStemSideAlign["AVERAGE"] = 2] = "AVERAGE";
})(ArticulationStemSideAlign || (ArticulationStemSideAlign = {}));
export var ArticulationShowIn;
(function (ArticulationShowIn) {
    ArticulationShowIn[ArticulationShowIn["PITCHED_STAFF"] = 1] = "PITCHED_STAFF";
    ArticulationShowIn[ArticulationShowIn["TABLATURE"] = 2] = "TABLATURE";
})(ArticulationShowIn || (ArticulationShowIn = {}));
var AnchorGroup;
(function (AnchorGroup) {
    AnchorGroup[AnchorGroup["ARTICULATION"] = 0] = "ARTICULATION";
    AnchorGroup[AnchorGroup["LUTE_FINGERING"] = 1] = "LUTE_FINGERING";
    AnchorGroup[AnchorGroup["OTHER"] = 2] = "OTHER";
})(AnchorGroup || (AnchorGroup = {}));
const articulationStyle = [
    { sid: Sid.articulationMinDistance, pid: Pid.MIN_DISTANCE },
    { sid: Sid.articulationAnchorDefault, pid: Pid.ARTICULATION_ANCHOR },
];
const ARTICULATION_ANCHOR_GROUP = new Set([
    SymId.articAccentAbove, SymId.articAccentBelow, SymId.articStaccatoAbove, SymId.articStaccatoBelow,
    SymId.articStaccatissimoAbove, SymId.articStaccatissimoBelow, SymId.articTenutoAbove, SymId.articTenutoBelow,
    SymId.articTenutoStaccatoAbove, SymId.articTenutoStaccatoBelow, SymId.articMarcatoAbove, SymId.articMarcatoBelow,
    SymId.articAccentStaccatoAbove, SymId.articAccentStaccatoBelow, SymId.articLaissezVibrerAbove,
    SymId.articLaissezVibrerBelow, SymId.articMarcatoStaccatoAbove, SymId.articMarcatoStaccatoBelow,
    SymId.articMarcatoTenutoAbove, SymId.articMarcatoTenutoBelow, SymId.articStaccatissimoStrokeAbove,
    SymId.articStaccatissimoStrokeBelow, SymId.articStaccatissimoWedgeAbove, SymId.articStaccatissimoWedgeBelow,
    SymId.articStressAbove, SymId.articStressBelow, SymId.articTenutoAccentAbove, SymId.articTenutoAccentBelow,
    SymId.articUnstressAbove, SymId.articUnstressBelow, SymId.articSoftAccentAbove, SymId.articSoftAccentBelow,
    SymId.articSoftAccentStaccatoAbove, SymId.articSoftAccentStaccatoBelow, SymId.articSoftAccentTenutoAbove,
    SymId.articSoftAccentTenutoBelow, SymId.articSoftAccentTenutoStaccatoAbove, SymId.articSoftAccentTenutoStaccatoBelow,
    SymId.wiggleSawtooth, SymId.wiggleSawtoothWide, SymId.wiggleVibratoLargeFaster, SymId.wiggleVibratoLargeSlowest,
    SymId.tremoloDivisiDots2, SymId.tremoloDivisiDots3, SymId.tremoloDivisiDots4, SymId.tremoloDivisiDots6,
]);
const LUTE_FINGERING_ANCHOR_GROUP = new Set([
    SymId.luteFingeringRHThumb, SymId.luteFingeringRHFirst, SymId.luteFingeringRHSecond, SymId.luteFingeringRHThird,
]);
const BASIC_ARTICULATIONS = new Set([
    SymId.articAccentAbove, SymId.articAccentBelow,
    SymId.articStaccatoAbove, SymId.articStaccatoBelow,
    SymId.articTenutoAbove, SymId.articTenutoBelow,
    SymId.articMarcatoAbove, SymId.articMarcatoBelow,
    SymId.articAccentStaccatoAbove, SymId.articAccentStaccatoBelow,
    SymId.articMarcatoStaccatoAbove, SymId.articMarcatoStaccatoBelow,
    SymId.articMarcatoTenutoAbove, SymId.articMarcatoTenutoBelow,
    SymId.articTenutoStaccatoAbove, SymId.articTenutoStaccatoBelow,
    SymId.articTenutoAccentAbove, SymId.articTenutoAccentBelow,
    SymId.articStaccatissimoAbove, SymId.articStaccatissimoBelow,
    SymId.articStaccatissimoStrokeAbove, SymId.articStaccatissimoStrokeBelow,
    SymId.articStaccatissimoWedgeAbove, SymId.articStaccatissimoWedgeBelow,
    SymId.articStressAbove, SymId.articStressBelow,
]);
export class ArticulationLayoutData extends LayoutData {
    up = true;
    symId = SymId.noSym;
    reset() {
        super.reset();
        this.up = true;
        this.symId = SymId.noSym;
    }
    opticalCenter() {
        const item = this.item();
        switch (this.symId) {
            case SymId.handbellsMartellatoLift:
                return 0.5 * item.symWidth(SymId.handbellsMartellato);
            case SymId.handbellsMalletLft:
                return 0.5 * item.symWidth(SymId.handbellsMalletBellOnTable);
            case SymId.handbellsPluckLift:
                return 0.5 * item.symWidth(SymId.articStaccatoAbove);
            default:
                return 0.5 * this.bbox().width();
        }
    }
}
export class Articulation extends EngravingItem {
    m_categories = ArticulationCategory.NONE;
    m_symId = SymId.noSym;
    m_direction = DirectionV.AUTO;
    m_channelName = '';
    m_textType = ArticulationTextType.NO_TEXT;
    m_text = null;
    m_anchor = ArticulationAnchor.AUTO;
    m_ornamentStyle = OrnamentStyle.DEFAULT; // for use in ornaments such as trill
    m_playArticulation = true;
    m_showOnTabStyles = [Sid.NOSTYLE, Sid.NOSTYLE];
    constructor(parent, type = ElementType.ARTICULATION) {
        super(type, parent, ElementFlag.MOVABLE);
        this.initElementStyle(articulationStyle);
        this.setupShowOnTabStyles();
    }
    createLayoutData() { return new ArticulationLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    mag() {
        return this.explicitParent() ? this.parentItem().mag() * this.style().styleD(Sid.articulationMag) : 1.0;
    }
    symId() { return this.m_symId; }
    articulationName() {
        return Articulation.symId2ArticulationName(this.m_symId);
    }
    static symId2ArticulationName(symId) {
        switch (symId) {
            case SymId.articStaccatissimoAbove:
            case SymId.articStaccatissimoBelow:
            case SymId.articStaccatissimoStrokeAbove:
            case SymId.articStaccatissimoStrokeBelow:
            case SymId.articStaccatissimoWedgeAbove:
            case SymId.articStaccatissimoWedgeBelow:
                return 'staccatissimo';
            case SymId.articStaccatoAbove:
            case SymId.articStaccatoBelow:
            case SymId.tremoloDivisiDots2:
            case SymId.tremoloDivisiDots3:
            case SymId.tremoloDivisiDots4:
            case SymId.tremoloDivisiDots6:
                return 'staccato';
            case SymId.articAccentStaccatoAbove:
            case SymId.articAccentStaccatoBelow:
                return 'sforzatoStaccato';
            case SymId.articMarcatoStaccatoAbove:
            case SymId.articMarcatoStaccatoBelow:
                return 'marcatoStaccato';
            case SymId.articTenutoStaccatoAbove:
            case SymId.articTenutoStaccatoBelow:
                return 'portato';
            case SymId.articTenutoAccentAbove:
            case SymId.articTenutoAccentBelow:
                return 'sforzatoTenuto';
            case SymId.articMarcatoTenutoAbove:
            case SymId.articMarcatoTenutoBelow:
                return 'marcatoTenuto';
            case SymId.articTenutoAbove:
            case SymId.articTenutoBelow:
                return 'tenuto';
            case SymId.articMarcatoAbove:
            case SymId.articMarcatoBelow:
                return 'marcato';
            case SymId.articAccentAbove:
            case SymId.articAccentBelow:
                return 'accent';
            case SymId.dynamicSforzato:
            case SymId.dynamicSforzando:
                return 'sforzato';
            case SymId.brassMuteOpen:
                return 'open';
            case SymId.brassMuteClosed:
                return 'closed';
            case SymId.stringsHarmonic:
                return 'harmonic';
            case SymId.ornamentMordent:
                return 'mordent';
            default:
                return '---';
        }
    }
    setSymId(id) {
        this.m_symId = id;
        this.computeCategories();
        this.setupShowOnTabStyles();
        this.m_anchor = this.propertyDefault(Pid.ARTICULATION_ANCHOR);
        this.m_textType = ArticulationTextType.NO_TEXT;
    }
    subtype() {
        if (this.m_textType !== ArticulationTextType.NO_TEXT) {
            return this.m_textType;
        }
        const s = SymNames.nameForSymId(this.m_symId);
        if (s.endsWith('Below')) {
            return SymNames.symIdByName(s.substring(0, s.length - 5) + 'Above');
        }
        else if (s.endsWith('Turned')) {
            return SymNames.symIdByName(s.substring(0, s.length - 6));
        }
        return this.m_symId;
    }
    setTextType(textType) { this.m_textType = textType; }
    textType() { return this.m_textType; }
    text() { return this.m_text; }
    setText(t) { this.m_text = t; }
    setVisible(f) {
        if (this.m_text) {
            this.m_text.setVisible(f);
        }
        super.setVisible(f);
    }
    setUp(val) {
        const ldata = this.mutldata();
        ldata.up = val;
        const dup = this.m_direction === DirectionV.AUTO ? val : this.m_direction === DirectionV.UP;
        const s = SymNames.nameForSymId(this.m_symId);
        if (s.endsWith(!dup ? 'Above' : 'Below')) {
            const s2 = s.substring(0, s.length - 5) + (dup ? 'Above' : 'Below');
            this.m_symId = SymNames.symIdByName(s2);
        }
        else if (s.endsWith('Turned')) {
            const s2 = dup ? s.substring(0, s.length - 6) : s;
            this.m_symId = SymNames.symIdByName(s2);
        }
        else if (!dup) {
            const sym = SymNames.symIdByName(s + 'Turned');
            if (sym !== SymId.noSym) {
                this.m_symId = sym;
            }
        }
        ldata.symId = this.m_symId;
    }
    up() { return this.ldata().up; }
    setDirection(d) { this.m_direction = d; }
    direction() { return this.m_direction; }
    chordRest() {
        const p = this.explicitParent();
        return p && p.isChordRest() ? p : null;
    }
    segment() {
        const cr = this.chordRest();
        if (!cr) {
            return null;
        }
        if (cr.isGrace()) {
            return cr.explicitParent() ? cr.explicitParent().explicitParent() : null;
        }
        return cr.explicitParent();
    }
    measure() {
        const s = this.segment();
        return s ? s.explicitParent() : null;
    }
    system() {
        const m = this.measure();
        return m ? m.explicitParent() : null;
    }
    page() {
        const s = this.system();
        return s ? s.explicitParent() : null;
    }
    anchor() { return this.m_anchor; }
    setAnchor(v) { this.m_anchor = v; }
    ornamentStyle() { return this.m_ornamentStyle; }
    setOrnamentStyle(val) { this.m_ornamentStyle = val; }
    playArticulation() { return this.m_playArticulation; }
    setPlayArticulation(val) { this.m_playArticulation = val; }
    channelName() { return this.m_channelName; }
    setChannelName(s) { this.m_channelName = s; }
    isDouble() { return (this.m_categories & ArticulationCategory.DOUBLE) !== 0; }
    isTenuto() { return (this.m_categories & ArticulationCategory.TENUTO) !== 0; }
    isStaccato() { return (this.m_categories & ArticulationCategory.STACCATO) !== 0; }
    isAccent() { return (this.m_categories & ArticulationCategory.ACCENT) !== 0; }
    isMarcato() { return (this.m_categories & ArticulationCategory.MARCATO) !== 0; }
    isLuteFingering() { return (this.m_categories & ArticulationCategory.LUTE_FINGERING) !== 0; }
    // hides EngravingObject::isLaissezVib() as in C++
    isLaissezVib() { return (this.m_categories & ArticulationCategory.LAISSEZ_VIB) !== 0; }
    isHandbellsArticulation() { return (this.m_categories & ArticulationCategory.HANDBELLS) !== 0; }
    isBasicArticulation() { return BASIC_ARTICULATIONS.has(this.subtype()); }
    isHiddenOnTabStaff() {
        if (this.m_showOnTabStyles[0] === Sid.NOSTYLE || this.m_showOnTabStyles[1] === Sid.NOSTYLE) {
            return false;
        }
        const stType = this.staffType();
        if (!stType || !stType.isTabStaff()) {
            return false;
        }
        return stType.isHiddenElementOnTab(this.m_showOnTabStyles[0], this.m_showOnTabStyles[1]);
    }
    layoutCloseToNote() {
        const s = this.staff();
        if (s && s.staffType(this.tick()).isTabStaff() && this.isStaccato()) {
            return false;
        }
        return (this.isStaccato() || this.isTenuto()) && !this.isDouble();
    }
    isOnCrossBeamSide() {
        const cr = this.chordRest();
        if (!cr || !cr.isChord()) {
            return false;
        }
        const chord = cr;
        return !!chord.beam() && (chord.beam().cross() || chord.staffMove() !== 0) && (this.up() === chord.up());
    }
    vStaffIdx() {
        const cr = this.chordRest();
        return cr ? cr.vStaffIdx() : this.staffIdx();
    }
    static anchorGroup(symId) {
        if (ARTICULATION_ANCHOR_GROUP.has(symId)) {
            return AnchorGroup.ARTICULATION;
        }
        if (LUTE_FINGERING_ANCHOR_GROUP.has(symId)) {
            return AnchorGroup.LUTE_FINGERING;
        }
        return AnchorGroup.OTHER;
    }
    computeCategories() {
        const id = this.m_symId;
        const S = SymId;
        let c = ArticulationCategory.NONE;
        const set = (f, v) => {
            if (v) {
                c |= f;
            }
        };
        set(ArticulationCategory.DOUBLE, id === S.articMarcatoStaccatoAbove || id === S.articMarcatoStaccatoBelow
            || id === S.articTenutoStaccatoAbove || id === S.articTenutoStaccatoBelow
            || id === S.articAccentStaccatoAbove || id === S.articAccentStaccatoBelow
            || id === S.articMarcatoTenutoAbove || id === S.articMarcatoTenutoBelow
            || id === S.articTenutoAccentAbove || id === S.articTenutoAccentBelow);
        set(ArticulationCategory.TENUTO, id === S.articTenutoAbove || id === S.articTenutoBelow
            || id === S.articMarcatoTenutoAbove || id === S.articMarcatoTenutoBelow
            || id === S.articTenutoAccentAbove || id === S.articTenutoAccentBelow);
        set(ArticulationCategory.STACCATO, id === S.articStaccatoAbove || id === S.articStaccatoBelow
            || id === S.articMarcatoStaccatoAbove || id === S.articMarcatoStaccatoBelow
            || id === S.articTenutoStaccatoAbove || id === S.articTenutoStaccatoBelow
            || id === S.articAccentStaccatoAbove || id === S.articAccentStaccatoBelow
            || id === S.tremoloDivisiDots2 || id === S.tremoloDivisiDots3
            || id === S.tremoloDivisiDots4 || id === S.tremoloDivisiDots6);
        set(ArticulationCategory.ACCENT, id === S.articAccentAbove || id === S.articAccentBelow
            || id === S.articAccentStaccatoAbove || id === S.articAccentStaccatoBelow);
        set(ArticulationCategory.MARCATO, id === S.articMarcatoAbove || id === S.articMarcatoBelow
            || id === S.articMarcatoStaccatoAbove || id === S.articMarcatoStaccatoBelow
            || id === S.articMarcatoTenutoAbove || id === S.articMarcatoTenutoBelow);
        set(ArticulationCategory.LUTE_FINGERING, id === S.stringsThumbPosition || id === S.luteFingeringRHThumb
            || id === S.luteFingeringRHFirst || id === S.luteFingeringRHSecond
            || id === S.luteFingeringRHThird);
        set(ArticulationCategory.LAISSEZ_VIB, id === S.articLaissezVibrerAbove || id === S.articLaissezVibrerBelow);
        set(ArticulationCategory.HANDBELLS, (id >= S.handbellsBelltree && id <= S.handbellsTableSingleBell)
            || (this.m_textType >= ArticulationTextType.TD && this.m_textType <= ArticulationTextType.VIB));
        this.m_categories = c;
    }
    setupShowOnTabStyles() {
        if (this.isStaccato()) {
            this.m_showOnTabStyles = [Sid.staccatoShowTabCommon, Sid.staccatoShowTabSimple];
        }
        if (this.isAccent() || this.isMarcato()) {
            this.m_showOnTabStyles = [Sid.accentShowTabCommon, Sid.accentShowTabSimple];
        }
        if (this.m_symId === SymId.ornamentTurn || this.m_symId === SymId.ornamentTurnInverted) {
            this.m_showOnTabStyles = [Sid.turnShowTabCommon, Sid.turnShowTabSimple];
        }
        if (this.m_symId === SymId.ornamentMordent || this.m_symId === SymId.ornamentShortTrill) {
            this.m_showOnTabStyles = [Sid.mordentShowTabCommon, Sid.mordentShowTabSimple];
        }
        if (this.m_symId === SymId.brassMuteOpen || this.m_symId === SymId.brassMuteClosed) {
            this.m_showOnTabStyles = [Sid.wahShowTabCommon, Sid.wahShowTabSimple];
        }
        if (this.m_symId === SymId.guitarGolpe) {
            this.m_showOnTabStyles = [Sid.golpeShowTabCommon, Sid.golpeShowTabSimple];
        }
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.SYMBOL: return this.m_symId;
            case Pid.DIRECTION: return this.direction();
            case Pid.ARTICULATION_ANCHOR: return this.anchor();
            case Pid.ORNAMENT_STYLE: return this.ornamentStyle();
            case Pid.PLAY: return this.playArticulation();
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.SYMBOL:
                this.setSymId(v);
                break;
            case Pid.DIRECTION:
                this.setDirection(v);
                break;
            case Pid.ARTICULATION_ANCHOR:
                this.setAnchor(v);
                break;
            case Pid.PLAY:
                this.setPlayArticulation(!!v);
                break;
            case Pid.ORNAMENT_STYLE:
                this.setOrnamentStyle(v);
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.DIRECTION: return DirectionV.AUTO;
            case Pid.ORNAMENT_STYLE: return OrnamentStyle.DEFAULT;
            case Pid.PLAY: return true;
            default: return super.propertyDefault(propertyId);
        }
    }
    getPropertyStyle(id) {
        switch (id) {
            case Pid.MIN_DISTANCE:
                return super.getPropertyStyle(id);
            case Pid.ARTICULATION_ANCHOR: {
                if (this.isHandbellsArticulation()) {
                    return Sid.articulationAnchorDefault;
                }
                switch (Articulation.anchorGroup(this.m_symId)) {
                    case AnchorGroup.ARTICULATION: return Sid.articulationAnchorDefault;
                    case AnchorGroup.LUTE_FINGERING: return Sid.articulationAnchorLuteFingering;
                    case AnchorGroup.OTHER: return Sid.articulationAnchorOther;
                }
                return Sid.NOSTYLE;
            }
            default:
                return Sid.NOSTYLE;
        }
    }
    resetProperty(id) {
        switch (id) {
            case Pid.DIRECTION:
            case Pid.ORNAMENT_STYLE:
            case Pid.ARTICULATION_ANCHOR:
                this.setProperty(id, this.propertyDefault(id));
                return;
            default:
                break;
        }
        super.resetProperty(id);
    }
    styleChanged() {
        if (this.m_text) {
            this.m_text.styleChanged();
        }
        const isGolpeThumb = this.m_symId === SymId.guitarGolpe && this.m_anchor === ArticulationAnchor.BOTTOM;
        super.styleChanged();
        if (isGolpeThumb) {
            this.setAnchor(ArticulationAnchor.BOTTOM);
        }
    }
    subtypeUserName() {
        if (this.textType() !== ArticulationTextType.NO_TEXT) {
            return TConv.userNameArticulationTextType(this.textType());
        }
        return SymNames.userNameForSymId(this.symId());
    }
    accessibleInfo() {
        return `${this.translatedTypeUserName()}: ${this.translatedSubtypeUserName()}`;
    }
    dragAnchorLines() {
        const result = [];
        result.push(new LineF(this.canvasPos(), this.parentItem().canvasPos()));
        return result;
    }
}
// ---- articulation.cpp: splitting and flipping of articulation symbols (note input, toggling articulations) ----
export var ArticulationsUpdateMode;
(function (ArticulationsUpdateMode) {
    ArticulationsUpdateMode[ArticulationsUpdateMode["Insert"] = 0] = "Insert";
    ArticulationsUpdateMode[ArticulationsUpdateMode["Remove"] = 1] = "Remove";
})(ArticulationsUpdateMode || (ArticulationsUpdateMode = {}));
const ARTICULATION_PLACEMENTS = [
    [SymId.articStaccatissimoAbove, SymId.articStaccatissimoBelow],
    [SymId.articStaccatissimoStrokeAbove, SymId.articStaccatissimoStrokeBelow],
    [SymId.articStaccatissimoWedgeAbove, SymId.articStaccatissimoWedgeBelow],
    [SymId.articStaccatoAbove, SymId.articStaccatoBelow],
    [SymId.articAccentStaccatoAbove, SymId.articAccentStaccatoBelow],
    [SymId.articMarcatoStaccatoAbove, SymId.articMarcatoStaccatoBelow],
    [SymId.articTenutoStaccatoAbove, SymId.articTenutoStaccatoBelow],
    [SymId.articTenutoAccentAbove, SymId.articTenutoAccentBelow],
    [SymId.articMarcatoTenutoAbove, SymId.articMarcatoTenutoBelow],
    [SymId.articTenutoAbove, SymId.articTenutoBelow],
    [SymId.articMarcatoAbove, SymId.articMarcatoBelow],
    [SymId.articAccentAbove, SymId.articAccentBelow],
];
/** ARTICULATION_ABOVE_SPLIT_GROUPS / ARTICULATION_BELOW_SPLIT_GROUP */
const ARTICULATION_SPLIT_GROUPS = new Map([
    [SymId.articAccentStaccatoAbove, [SymId.articStaccatoAbove, SymId.articAccentAbove]],
    [SymId.articTenutoAccentAbove, [SymId.articTenutoAbove, SymId.articAccentAbove]],
    [SymId.articTenutoStaccatoAbove, [SymId.articTenutoAbove, SymId.articStaccatoAbove]],
    [SymId.articMarcatoStaccatoAbove, [SymId.articStaccatoAbove, SymId.articMarcatoAbove]],
    [SymId.articMarcatoTenutoAbove, [SymId.articTenutoAbove, SymId.articMarcatoAbove]],
    [SymId.articAccentStaccatoBelow, [SymId.articStaccatoBelow, SymId.articAccentBelow]],
    [SymId.articTenutoAccentBelow, [SymId.articTenutoBelow, SymId.articAccentBelow]],
    [SymId.articTenutoStaccatoBelow, [SymId.articTenutoBelow, SymId.articStaccatoBelow]],
    [SymId.articMarcatoStaccatoBelow, [SymId.articStaccatoBelow, SymId.articMarcatoBelow]],
    [SymId.articMarcatoTenutoBelow, [SymId.articTenutoBelow, SymId.articMarcatoBelow]],
]);
/** C++ splitArticulations(): the combined articulations as their single symbols */
export function splitArticulations(articulationSymbolIds) {
    const result = new Set();
    for (const id of articulationSymbolIds) {
        const group = ARTICULATION_SPLIT_GROUPS.get(id);
        if (group) {
            result.add(group[0]);
            result.add(group[1]);
        }
        else {
            result.add(id);
        }
    }
    return result;
}
/** C++ flipArticulations() */
export function flipArticulations(articulationSymbolIds, placement) {
    const result = new Set();
    for (const id of articulationSymbolIds) {
        const pair = placement === PlacementV.ABOVE
            ? ARTICULATION_PLACEMENTS.find(p => p[1] === id)?.[0]
            : ARTICULATION_PLACEMENTS.find(p => p[0] === id)?.[1];
        result.add(pair ?? id);
    }
    return result;
}
/**
 * C++ updateArticulations(const std::set<SymId>&, SymId, ArticulationsUpdateMode) (the free function of
 * articulation.cpp): the articulations of the note input state after toggling one of them
 */
export function updateArticulationIds(articulationSymbolIds, articulationSymbolId, updateMode) {
    const splittedArticulations = splitArticulations(articulationSymbolIds);
    const replaceOrToggle = (id, replaced) => {
        if (replaced !== null && splittedArticulations.has(replaced)) {
            splittedArticulations.delete(replaced);
            splittedArticulations.add(id);
        }
        else if (splittedArticulations.has(id)) {
            if (updateMode === ArticulationsUpdateMode.Remove) {
                splittedArticulations.delete(id);
            }
        }
        else {
            splittedArticulations.add(id);
        }
    };
    switch (articulationSymbolId) {
        case SymId.articMarcatoAbove:
            replaceOrToggle(SymId.articMarcatoAbove, SymId.articAccentAbove);
            break;
        case SymId.articAccentAbove:
            replaceOrToggle(SymId.articAccentAbove, SymId.articMarcatoAbove);
            break;
        case SymId.articTenutoAbove:
            replaceOrToggle(SymId.articTenutoAbove, null);
            break;
        case SymId.articStaccatoAbove:
            replaceOrToggle(SymId.articStaccatoAbove, null);
            break;
        default:
            break;
    }
    // we no longer want to join articulations when adding or removing individual ones. combined articulations can still
    // be added by the palette (which doesn't perform any of this splitting)
    return splittedArticulations;
}
