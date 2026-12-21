/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/jump.h/.cpp
 */
import { ElementType, JumpType, PlacementV, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { TextBase } from './textbase.js';
import { TConv } from '../types/typesconv.js';
const jumpStyle = [
    { sid: Sid.repeatRightPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.repeatMinDistance, pid: Pid.MIN_DISTANCE },
];
export const jumpTypeTable = [
    { type: JumpType.DC, text: 'D.C.', jumpTo: 'start', playUntil: 'end', continueAt: '' },
    { type: JumpType.DC_AL_FINE, text: 'D.C. al Fine', jumpTo: 'start', playUntil: 'fine', continueAt: '' },
    { type: JumpType.DC_AL_CODA, text: 'D.C. al Coda', jumpTo: 'start', playUntil: 'coda', continueAt: 'codab' },
    { type: JumpType.DS_AL_CODA, text: 'D.S. al Coda', jumpTo: 'segno', playUntil: 'coda', continueAt: 'codab' },
    { type: JumpType.DS_AL_FINE, text: 'D.S. al Fine', jumpTo: 'segno', playUntil: 'fine', continueAt: '' },
    { type: JumpType.DS, text: 'D.S.', jumpTo: 'segno', playUntil: 'end', continueAt: '' },
    { type: JumpType.DC_AL_DBLCODA, text: 'D.C. al Doppia Coda', jumpTo: 'start', playUntil: 'varcoda', continueAt: 'codab' },
    { type: JumpType.DS_AL_DBLCODA, text: 'D.S. al Doppia Coda', jumpTo: 'segno', playUntil: 'varcoda', continueAt: 'codab' },
    { type: JumpType.DSS, text: 'Dal Doppio Segno', jumpTo: 'varsegno', playUntil: 'end', continueAt: '' },
    { type: JumpType.DSS_AL_CODA, text: 'D.D.S. al Coda', jumpTo: 'varsegno', playUntil: 'coda', continueAt: 'codab' },
    { type: JumpType.DSS_AL_DBLCODA, text: 'D.D.S. al Doppia Coda', jumpTo: 'varsegno', playUntil: 'varcoda', continueAt: 'codab' },
    { type: JumpType.DSS_AL_FINE, text: 'D.D.S. al Fine', jumpTo: 'varsegno', playUntil: 'fine', continueAt: '' },
];
export class Jump extends TextBase {
    m_jumpTo = '';
    m_playUntil = '';
    m_continueAt = '';
    m_playRepeats = false;
    constructor(parent) {
        super(ElementType.JUMP, parent, TextStyleType.REPEAT_RIGHT, ElementFlag.MOVABLE | ElementFlag.SYSTEM | ElementFlag.ON_STAFF);
        this.initElementStyle(jumpStyle);
        this.m_playRepeats = false;
    }
    setJumpType(t) {
        for (const p of jumpTypeTable) {
            if (p.type === t) {
                this.setXmlText(p.text);
                this.setJumpTo(p.jumpTo);
                this.setPlayUntil(p.playUntil);
                this.setContinueAt(p.continueAt);
                this.initTextStyleType(TextStyleType.REPEAT_RIGHT);
                break;
            }
        }
    }
    jumpType() {
        for (const t of jumpTypeTable) {
            if (this.m_jumpTo === t.jumpTo && this.m_playUntil === t.playUntil && this.m_continueAt === t.continueAt) {
                return t.type;
            }
        }
        return JumpType.USER;
    }
    subtype() { return this.jumpType(); }
    measure() { return this.explicitParent(); }
    jumpTo() { return this.m_jumpTo; }
    playUntil() { return this.m_playUntil; }
    continueAt() { return this.m_continueAt; }
    setJumpTo(s) { this.m_jumpTo = s; }
    setPlayUntil(s) { this.m_playUntil = s; }
    setContinueAt(s) { this.m_continueAt = s; }
    playRepeats() { return this.m_playRepeats; }
    setPlayRepeats(val) { this.m_playRepeats = val; }
    positionRelativeToNoteheadRest() { return false; }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.JUMP_TO:
                return this.jumpTo();
            case Pid.PLAY_UNTIL:
                return this.playUntil();
            case Pid.CONTINUE_AT:
                return this.continueAt();
            case Pid.PLAY_REPEATS:
                return this.playRepeats();
            default:
                break;
        }
        return super.getProperty(propertyId);
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.JUMP_TO:
                this.setJumpTo(v);
                break;
            case Pid.PLAY_UNTIL:
                this.setPlayUntil(v);
                break;
            case Pid.CONTINUE_AT:
                this.setContinueAt(v);
                break;
            case Pid.PLAY_REPEATS:
                this.setPlayRepeats(v);
                break;
            default:
                if (!super.setProperty(propertyId, v)) {
                    return false;
                }
                break;
        }
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.JUMP_TO:
            case Pid.PLAY_UNTIL:
            case Pid.CONTINUE_AT:
                return '';
            case Pid.PLAY_REPEATS:
                return false;
            case Pid.PLACEMENT:
                return PlacementV.ABOVE;
            default:
                break;
        }
        return super.propertyDefault(propertyId);
    }
    jumpTypeUserName() {
        return TConv.translatedUserNameJumpType(this.jumpType());
    }
    subtypeUserName() {
        return TConv.userNameJumpType(this.jumpType());
    }
    accessibleInfo() {
        return `${this.translatedTypeUserName()}: ${this.jumpTypeUserName()}`;
    }
}
