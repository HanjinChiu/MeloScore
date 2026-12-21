/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/fermata.h/.cpp
 */
import { LineF } from '../../framework/draw/types/geometry.js';
import { SymId } from '../types/symid.js';
import { SymNames } from '../types/symnames.js';
import { ElementType, FermataType, PlacementV } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { EngravingItem, ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
const fermataStyle = [
    { sid: Sid.fermataPosAbove, pid: Pid.OFFSET },
    { sid: Sid.fermataMinDistance, pid: Pid.MIN_DISTANCE },
];
const FERMATA_TYPES = new Map([
    [SymId.fermataAbove, FermataType.Normal],
    [SymId.fermataBelow, FermataType.Normal],
    [SymId.fermataLongAbove, FermataType.Long],
    [SymId.fermataLongBelow, FermataType.Long],
    [SymId.fermataLongHenzeAbove, FermataType.LongHenze],
    [SymId.fermataLongHenzeBelow, FermataType.LongHenze],
    [SymId.fermataVeryLongAbove, FermataType.VeryLong],
    [SymId.fermataVeryLongBelow, FermataType.VeryLong],
    [SymId.fermataShortHenzeAbove, FermataType.ShortHenze],
    [SymId.fermataShortHenzeBelow, FermataType.ShortHenze],
    [SymId.fermataVeryShortAbove, FermataType.VeryShort],
    [SymId.fermataVeryShortBelow, FermataType.VeryShort],
    [SymId.fermataShortAbove, FermataType.Short],
    [SymId.fermataShortBelow, FermataType.Short],
]);
export class Fermata extends EngravingItem {
    m_symId = SymId.noSym;
    m_timeStretch = -1.0;
    m_play = true;
    constructor(parent) {
        super(ElementType.FERMATA, parent, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
        this.setPlacement(PlacementV.ABOVE);
        this.initElementStyle(fermataStyle);
    }
    symId() { return this.m_symId; }
    setSymId(id) { this.m_symId = id; }
    setSymIdAndTimeStretch(id) {
        this.m_symId = id;
        this.m_timeStretch = this.m_timeStretch === -1 ? this.propertyDefault(Pid.TIME_STRETCH) : -1;
    }
    fermataType() { return FERMATA_TYPES.get(this.m_symId) ?? FermataType.Undefined; }
    subtype() {
        const s = SymNames.nameForSymId(this.m_symId);
        if (s.endsWith('Below')) {
            return SymNames.symIdByName(s.substring(0, s.length - 5) + 'Above');
        }
        return this.m_symId;
    }
    segment() {
        const p = this.explicitParent();
        return p && p.isSegment() ? p : null;
    }
    measure() {
        const s = this.segment();
        return s ? s.explicitParent() : null;
    }
    timeStretch() { return this.m_timeStretch; }
    setTimeStretch(val) { this.m_timeStretch = val; }
    play() { return this.m_play; }
    setPlay(val) { this.m_play = val; }
    mag() {
        let m = this.staff() ? this.staff().staffMag(this.tick()) * this.style().styleD(Sid.articulationMag) : 1.0;
        const seg = this.segment();
        if (seg && seg.isChordRestType() && seg.element(this.track())) {
            m *= seg.element(this.track()).intrinsicMag();
        }
        return m;
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.SYMBOL: return this.m_symId;
            case Pid.TIME_STRETCH: return this.m_timeStretch;
            case Pid.PLAY: return this.m_play;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.SYMBOL:
                this.setSymIdAndTimeStretch(v);
                break;
            case Pid.PLACEMENT:
                {
                    const pl = v;
                    if (pl !== this.placement()) {
                        const s = SymNames.nameForSymId(this.m_symId);
                        const up = this.placeAbove();
                        if (s.endsWith(up ? 'Above' : 'Below')) {
                            this.m_symId = SymNames.symIdByName(s.substring(0, s.length - 5) + (up ? 'Below' : 'Above'));
                        }
                        this.setPlacement(pl);
                    }
                }
                break;
            case Pid.PLAY:
                this.setPlay(v);
                break;
            case Pid.TIME_STRETCH:
                this.setTimeStretch(v);
                this.score().setUpTempoMapLater();
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.PLACEMENT:
                return this.track() & 1 ? PlacementV.BELOW : PlacementV.ABOVE;
            case Pid.TIME_STRETCH:
                switch (this.fermataType()) {
                    case FermataType.VeryShort: return 1.25;
                    case FermataType.Short:
                    case FermataType.ShortHenze: return 1.5;
                    case FermataType.Normal:
                    case FermataType.Undefined: return 2.0;
                    case FermataType.Long:
                    case FermataType.LongHenze: return 3.0;
                    case FermataType.VeryLong: return 4.0;
                }
                break;
            case Pid.PLAY:
                return true;
            default:
                break;
        }
        return super.propertyDefault(propertyId);
    }
    getPropertyStyle(pid) {
        if (pid === Pid.OFFSET) {
            return this.placeAbove() ? Sid.fermataPosAbove : Sid.fermataPosBelow;
        }
        return super.getPropertyStyle(pid);
    }
    subtypeUserName() {
        return SymNames.userNameForSymId(this.symId());
    }
    accessibleInfo() {
        return `${this.translatedTypeUserName()}: ${SymNames.translatedUserNameForSymId(this.symId())}`;
    }
    added() {
        this.score().setUpTempoMapLater();
    }
    removed() {
        this.score().setUpTempoMapLater();
    }
    dragAnchorLines() {
        const result = [];
        result.push(new LineF(this.canvasPos(), this.parentItem().canvasPos()));
        return result;
    }
}
