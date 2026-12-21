/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/chordbracket.h/.cpp
 * TODO(port): reset() (EngravingItem::reset is not ported)
 */
import { Spatium } from '../types/dimension.js';
import { ArpeggioType, DirectionV, ElementType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { Arpeggio } from './arpeggio.js';
import { Pid } from './property.js';
const chordBracketStyle = [
    { sid: Sid.chordBracketHookLen, pid: Pid.BRACKET_HOOK_LEN },
];
export class ChordBracket extends Arpeggio {
    m_hookLength = new Spatium(1);
    m_hookPos = DirectionV.AUTO; // AUTO == both up and down hooks
    m_rightSide = false;
    constructor(parent) {
        super(parent, ElementType.CHORD_BRACKET);
        this.setArpeggioType(ArpeggioType.BRACKET);
        this.initElementStyle(chordBracketStyle);
    }
    hookLength() { return this.m_hookLength; }
    hookPos() { return this.m_hookPos; }
    rightSide() { return this.m_rightSide; }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.BRACKET_HOOK_LEN:
                return this.m_hookLength;
            case Pid.BRACKET_HOOK_POS:
                return this.m_hookPos;
            case Pid.BRACKET_RIGHT_SIDE:
                return this.m_rightSide;
            default:
                break;
        }
        return super.getProperty(propertyId);
    }
    setProperty(propertyId, val) {
        switch (propertyId) {
            case Pid.BRACKET_HOOK_LEN:
                this.m_hookLength = val;
                break;
            case Pid.BRACKET_HOOK_POS:
                this.m_hookPos = val;
                break;
            case Pid.BRACKET_RIGHT_SIDE:
                this.m_rightSide = val;
                break;
            default:
                if (!super.setProperty(propertyId, val)) {
                    return false;
                }
                break;
        }
        this.triggerLayout();
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.BRACKET_HOOK_LEN:
                return this.style().styleS(Sid.chordBracketHookLen);
            case Pid.BRACKET_HOOK_POS:
                return DirectionV.AUTO; // Both
            case Pid.BRACKET_RIGHT_SIDE:
                return false;
            default:
                break;
        }
        return super.propertyDefault(propertyId);
    }
}
