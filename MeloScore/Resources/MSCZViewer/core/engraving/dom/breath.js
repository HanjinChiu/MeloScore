/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/breath.h/.cpp
 */
import { SymId } from '../types/symid.js';
import { ElementType, PlacementV } from '../types/types.js';
import { EngravingItem, ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { SymNames } from '../types/symnames.js';
export class Breath extends EngravingItem {
    static BREATH_LIST = [
        { id: SymId.breathMarkComma, isCaesura: false, pause: 0.0 },
        { id: SymId.breathMarkTick, isCaesura: false, pause: 0.0 },
        { id: SymId.breathMarkSalzedo, isCaesura: false, pause: 0.0 },
        { id: SymId.breathMarkUpbow, isCaesura: false, pause: 0.0 },
        { id: SymId.caesuraCurved, isCaesura: true, pause: 2.0 },
        { id: SymId.caesura, isCaesura: true, pause: 2.0 },
        { id: SymId.caesuraShort, isCaesura: true, pause: 2.0 },
        { id: SymId.caesuraThick, isCaesura: true, pause: 2.0 },
        { id: SymId.chantCaesura, isCaesura: true, pause: 2.0 },
        { id: SymId.caesuraSingleStroke, isCaesura: true, pause: 2.0 },
    ];
    m_pause = 0.0;
    m_symId = SymId.breathMarkComma;
    constructor(parent) {
        super(ElementType.BREATH, parent, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
    }
    symId() { return this.m_symId; }
    setSymId(id) { this.m_symId = id; }
    pause() { return this.m_pause; }
    setPause(v) { this.m_pause = v; }
    segment() { return this.explicitParent(); }
    subtype() { return this.m_symId; }
    isCaesura() {
        return Breath.BREATH_LIST.find(bt => bt.id === this.m_symId)?.isCaesura ?? false;
    }
    mag() {
        return this.staff() ? this.staff().staffMag(this.tick()) : 1.0;
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.SYMBOL: return this.m_symId;
            case Pid.PAUSE: return this.m_pause;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.SYMBOL:
                this.setSymId(v);
                break;
            case Pid.PAUSE:
                this.setPause(v);
                this.score().setUpTempoMapLater();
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
            case Pid.PAUSE: return 0.0;
            case Pid.PLACEMENT: return this.track() & 1 ? PlacementV.BELOW : PlacementV.ABOVE;
            default: return super.propertyDefault(id);
        }
    }
    subtypeUserName() {
        return SymNames.userNameForSymId(this.symId());
    }
    accessibleInfo() {
        return SymNames.translatedUserNameForSymId(this.symId());
    }
    added() {
        this.score().setUpTempoMapLater();
    }
    removed() {
        this.score().setUpTempoMapLater();
    }
}
