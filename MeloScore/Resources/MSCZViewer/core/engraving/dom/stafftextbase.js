/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/stafftextbase.h/.cpp, stafftext.h/.cpp and systemtext.h/.cpp
 *
 */
import { Constants } from '../types/constants.js';
import { ElementType, TextStyleType, VOICES } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { TextBase } from './textbase.js';
export class StaffTextBase extends TextBase {
    m_channelNames = ['', '', '', ''];
    m_channelActions = [];
    m_swingParameters = { swingUnit: 0, swingRatio: 0 };
    m_setAeolusStops = false;
    m_aeolusStops = [0, 0, 0, 0];
    m_swing = false;
    m_capo = 0;
    constructor(type, parent, tid, flags = ElementFlag.ON_STAFF) {
        super(type, parent, tid, flags);
        this.setSwingParameters(Constants.DIVISION / 2, 60);
    }
    /** C++ StaffTextBase::clear() (hides TextBase::clear()) */
    clearStaffTextBase() {
        for (let voice = 0; voice < VOICES; ++voice) {
            this.m_channelNames[voice] = '';
        }
        this.clearAeolusStops();
    }
    segment() {
        const p = this.explicitParent();
        return p && p.isSegment() ? p : null;
    }
    channelName(voice) { return this.m_channelNames[voice]; }
    setChannelName(v, s) { this.m_channelNames[v] = s; }
    setSwingParameters(unit, ratio) { this.m_swingParameters = { swingUnit: unit, swingRatio: ratio }; }
    swingParameters() { return this.m_swingParameters; }
    channelActions() { return this.m_channelActions; }
    clearAeolusStops() { this.m_aeolusStops = [0, 0, 0, 0]; }
    setAeolusStop(group, val) { this.m_aeolusStops[group] = val; }
    aeolusStop(group) { return this.m_aeolusStops[group]; }
    getAeolusStop(group, idx) { return (this.m_aeolusStops[group] & (1 << idx)) !== 0; }
    setSetAeolusStops(val) { this.m_setAeolusStops = val; }
    setAeolusStops() { return this.m_setAeolusStops; }
    setSwing(checked) { this.m_swing = checked; }
    swing() { return this.m_swing; }
    setCapo(fretId) { this.m_capo = fretId; }
    capo() { return this.m_capo; }
    positionRelativeToNoteheadRest() { return true; }
}
const STAFF_STYLE = [
    { sid: Sid.staffTextPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.staffTextMinDistance, pid: Pid.MIN_DISTANCE },
];
/** C++ undo command Link (editing/addremoveelement.ts sets it: the DOM cannot create undo commands) */
export const staffTextHooks = { undoLink: null };
export class StaffText extends StaffTextBase {
    m_soundFlag = null;
    constructor(parent, tid = TextStyleType.STAFF) {
        super(ElementType.STAFF_TEXT, parent, tid, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
        this.initElementStyle(STAFF_STYLE);
        this.resetProperty(Pid.MUSIC_SYMBOL_SIZE);
    }
    /** C++ copy constructor */
    onCloned(original) {
        super.onCloned(original);
        this.m_soundFlag = null;
        if (original.m_soundFlag) {
            this.setSoundFlag(original.m_soundFlag.clone());
        }
    }
    linkedClone() {
        const clone = super.linkedClone();
        if (clone.m_soundFlag && this.m_soundFlag) {
            staffTextHooks.undoLink?.(clone.m_soundFlag, this.m_soundFlag);
        }
        return clone;
    }
    scanElements(func) {
        if (this.m_soundFlag) {
            this.m_soundFlag.scanElements(func);
        }
        super.scanElements(func);
    }
    add(e) {
        e.setParent(this);
        e.setTrack(this.track());
        switch (e.type()) {
            case ElementType.SOUND_FLAG:
                this.setSoundFlag(e);
                e.added();
                return;
            default:
                break;
        }
        super.add(e);
    }
    remove(e) {
        switch (e.type()) {
            case ElementType.SOUND_FLAG: {
                if (this.soundFlag() === e) {
                    this.setSoundFlag(null);
                    e.removed();
                    return;
                }
                // else C++ LOGD("StaffText::remove: %s %p there is already another sound flag")
                break;
            }
            default:
                break;
        }
        super.remove(e);
    }
    setTrack(idx) {
        super.setTrack(idx);
        if (this.m_soundFlag) {
            this.m_soundFlag.setTrack(idx);
        }
    }
    hasSoundFlag() { return this.m_soundFlag !== null; }
    soundFlag() { return this.m_soundFlag; }
    setSoundFlag(flag) {
        if (this.m_soundFlag === flag) {
            return;
        }
        this.m_soundFlag = flag;
        if (this.m_soundFlag) {
            this.m_soundFlag.setParent(this);
            this.m_soundFlag.setTrack(this.track());
        }
        this.triggerLayout();
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.TEXT_STYLE:
                return TextStyleType.STAFF;
            default:
                return super.propertyDefault(id);
        }
    }
}
const SYSTEM_STYLE = [
    { sid: Sid.systemTextPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.systemTextMinDistance, pid: Pid.MIN_DISTANCE },
];
export class SystemText extends StaffTextBase {
    canBeExcludedFromOtherParts() { return true; }
    constructor(parent, tid = TextStyleType.SYSTEM, type = ElementType.SYSTEM_TEXT) {
        super(type, parent, tid, ElementFlag.SYSTEM | ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
        this.initElementStyle(SYSTEM_STYLE);
        this.resetProperty(Pid.MUSIC_SYMBOL_SIZE);
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.TEXT_STYLE:
                return TextStyleType.SYSTEM;
            default:
                return super.propertyDefault(id);
        }
    }
}
