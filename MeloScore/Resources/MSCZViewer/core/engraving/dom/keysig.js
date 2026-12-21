/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/keysig.h/.cpp
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { ElementType, Key, KeyMode } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { Transpose } from '../editing/transpose.js';
import { EngravingItem, ElementFlag, LayoutData } from './engravingitem.js';
import { KeySigEvent } from './key.js';
import { Pid } from './property.js';
import { SegmentType } from './segment.js';
import { KeyboardModifier } from '../editing/editdata.js';
import { TConv } from '../types/typesconv.js';
export class KeySigLayoutData extends LayoutData {
    keySymbols = [];
}
export class KeySig extends EngravingItem {
    m_isCourtesy = false;
    m_showCourtesy = true;
    m_hideNaturals = false; // used in layout to override score style (needed for the Continuous panel)
    m_sig = new KeySigEvent();
    constructor(s) {
        super(ElementType.KEYSIG, s, ElementFlag.ON_STAFF);
    }
    createLayoutData() { return new KeySigLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    isCourtesy() { return this.m_isCourtesy; }
    setIsCourtesy(v) { this.m_isCourtesy = v; }
    mag() { return this.staff() ? this.staff().staffMag(this) : 1.0; }
    setKey(concertKey, transposedKey) {
        const e = new KeySigEvent();
        e.setConcertKey(concertKey);
        if (transposedKey !== undefined) {
            e.setKey(transposedKey);
        }
        else if (this.staff() && !this.style().styleB(Sid.concertPitch)) {
            const v = this.staff().part().instrument(this.tick()).transpose().clone();
            if (!v.isZero()) {
                v.flip();
                const tk = Transpose.transposeKey(concertKey, v, this.staff().part().preferSharpFlat());
                e.setKey(tk);
            }
        }
        this.setKeySigEvent(e);
    }
    segment() { return this.explicitParent(); }
    acceptDrop(data) {
        return data.dropElement.isKeySig();
    }
    drop(data) {
        const ks = data.dropElement;
        if (!ks.isKeySig()) {
            return null;
        }
        const k = ks.keySigEvent();
        if (data.modifiers & KeyboardModifier.ControlModifier) {
            // apply only to this stave
            if (!k.equals(this.keySigEvent())) {
                this.score().undoChangeKeySig(this.staff(), this.tick(), k);
            }
        }
        else {
            // apply to all staves:
            for (const s of this.score().masterScore().staves()) {
                this.score().undoChangeKeySig(s, this.tick(), k);
            }
        }
        return this;
    }
    measure() {
        return this.explicitParent() ? this.explicitParent().explicitParent() : null;
    }
    key() { return this.m_sig.key(); }
    concertKey() { return this.m_sig.concertKey(); }
    customKeyDefs() { return this.m_sig.customKeyDefs(); }
    degInKey(degree) { return this.m_sig.degInKey(degree); }
    symInKey(sym, degree) { return this.m_sig.symInKey(sym, degree); }
    isCustom() { return this.m_sig.custom(); }
    isAtonal() { return this.m_sig.isAtonal(); }
    isChange() {
        if (!this.staff()) {
            return false;
        }
        if (!this.explicitParent() || this.segment().segmentType() !== SegmentType.KeySig) {
            return false;
        }
        const keyTick = this.tick();
        return this.staff().currentKeyTick(keyTick).eq(keyTick);
    }
    keySigEvent() { return this.m_sig; }
    setKeySigEvent(e) { this.m_sig = e.clone(); }
    changeKeySigEvent(t) {
        if (this.m_sig.equals(t)) {
            return;
        }
        this.setKeySigEvent(t);
    }
    showCourtesy() { return this.m_showCourtesy; }
    setShowCourtesy(v) { this.m_showCourtesy = v; }
    mode() { return this.m_sig.mode(); }
    setMode(v) { this.m_sig.setMode(v); }
    staffOffset() {
        const seg = this.explicitParent() ? this.segment() : null;
        const meas = seg ? seg.measure() : null;
        if (meas && meas.endTick().eq(this.tick())) {
            return super.staffOffset();
        }
        return new PointF(0.0, 0.0);
    }
    hideNaturals() { return this.m_hideNaturals; }
    setHideNaturals(hide) { this.m_hideNaturals = hide; }
    setForInstrumentChange(v) { this.m_sig.setForInstrumentChange(v); }
    forInstrumentChange() { return this.m_sig.forInstrumentChange(); }
    subtype() { return this.key() + 7; }
    propertyDelegate(propertyId) {
        if (!this.m_isCourtesy) {
            return null;
        }
        switch (propertyId) {
            case Pid.KEY:
            case Pid.KEY_CONCERT:
            case Pid.SHOW_COURTESY:
            case Pid.KEYSIG_MODE:
            case Pid.IS_COURTESY: {
                const thisSeg = this.explicitParent() ? this.segment() : null;
                const nextKSSeg = thisSeg ? thisSeg.next1(SegmentType.KeySig) : null;
                if (nextKSSeg && nextKSSeg.tick().eq(thisSeg.tick())) {
                    return nextKSSeg.element(this.track());
                }
                break;
            }
            default:
                break;
        }
        return null;
    }
    getProperty(propertyId) {
        const e = this.propertyDelegate(propertyId);
        if (e) {
            return e.getProperty(propertyId);
        }
        switch (propertyId) {
            case Pid.KEY: return this.key();
            case Pid.KEY_CONCERT: return this.concertKey();
            case Pid.SHOW_COURTESY: return this.showCourtesy();
            case Pid.KEYSIG_MODE: return this.mode();
            case Pid.IS_COURTESY: return this.m_isCourtesy;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        const e = this.propertyDelegate(propertyId);
        if (e) {
            return e.setProperty(propertyId, v);
        }
        switch (propertyId) {
            case Pid.KEY:
                if (this.generated()) {
                    return false;
                }
                this.setKey(this.m_sig.concertKey(), v);
                break;
            case Pid.KEY_CONCERT:
                if (this.generated()) {
                    return false;
                }
                this.setKey(v);
                break;
            case Pid.SHOW_COURTESY:
                if (this.generated()) {
                    return false;
                }
                this.setShowCourtesy(!!v);
                break;
            case Pid.KEYSIG_MODE:
                if (this.generated()) {
                    return false;
                }
                this.setMode(v);
                this.staff().setKey(this.tick(), this.keySigEvent());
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
            case Pid.KEY: return Key.INVALID;
            case Pid.KEY_CONCERT: return Key.INVALID;
            case Pid.SHOW_COURTESY: return true;
            case Pid.KEYSIG_MODE: return KeyMode.UNKNOWN;
            case Pid.IS_COURTESY: return false;
            default: return super.propertyDefault(id);
        }
    }
    accessibleInfo() {
        const keySigType = TConv.translatedUserNameKey(this.key(), this.isAtonal(), this.isCustom());
        return `${this.translatedTypeUserName()}: ${keySigType}`;
    }
}
