/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/fingering.h/.cpp
 */
import { ElementType, PlacementV, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { TextBase } from './textbase.js';
import { mtrc } from '../../framework/global/translation.js';
const fingeringStyle = [
    { sid: Sid.fingeringPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.fingeringMinDistance, pid: Pid.MIN_DISTANCE },
];
export class Fingering extends TextBase {
    constructor(parent, tid = TextStyleType.FINGERING, ef = ElementFlag.ON_STAFF) {
        super(ElementType.FINGERING, parent, tid, ef);
        this.setPlacement(PlacementV.ABOVE);
        this.initElementStyle(fingeringStyle);
    }
    note() {
        const p = this.explicitParent();
        return p && p.isNote() ? p : null;
    }
    layoutType() {
        switch (this.textStyleType()) {
            case TextStyleType.FINGERING:
            case TextStyleType.RH_GUITAR_FINGERING:
            case TextStyleType.STRING_NUMBER:
                return ElementType.CHORD;
            default:
                return ElementType.NOTE;
        }
    }
    calculatePlacement() {
        const n = this.note();
        if (!n) {
            return PlacementV.ABOVE;
        }
        const chord = n.chord();
        const staff = chord.staff();
        const part = staff.part();
        const nstaves = part.nstaves();
        const voices = chord.measure().hasVoicesInRange(staff.idx(), chord.tick(), chord.actualTicks());
        const below = voices ? !chord.up() : (nstaves > 1) && (staff.rstaff() === nstaves - 1);
        return below ? PlacementV.BELOW : PlacementV.ABOVE;
    }
    isOnCrossBeamSide() {
        const n = this.note();
        const chord = n ? n.chord() : null;
        if (!chord) {
            return false;
        }
        return this.layoutType() === ElementType.CHORD
            && !!chord.beam() && (chord.beam().cross() || chord.staffMove() !== 0)
            && this.placeAbove() === chord.up();
    }
    positionRelativeToNoteheadRest() { return false; }
    propertyDefault(id) {
        switch (id) {
            case Pid.PLACEMENT:
                return this.calculatePlacement();
            case Pid.TEXT_STYLE:
                return TextStyleType.FINGERING;
            default:
                return super.propertyDefault(id);
        }
    }
    accessibleInfo() {
        let rez = this.translatedTypeUserName();
        if (this.textStyleType() === TextStyleType.STRING_NUMBER) {
            rez += ' ' + mtrc('engraving', 'String number');
        }
        return `${rez}: ${this.plainText()}`;
    }
}
