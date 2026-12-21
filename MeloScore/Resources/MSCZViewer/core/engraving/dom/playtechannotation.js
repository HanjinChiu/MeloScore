/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/playtechannotation.h/.cpp
 *
 * TODO(port): reading/writing, layout and drawing in scores (only used by the palettes so far)
 */
import { ElementType, PlayingTechniqueType, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
import { PLAY_TECH_TYPES } from '../types/typesconvdata.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { StaffTextBase } from './stafftextbase.js';
const ANNOTATION_STYLE = [
    { sid: Sid.staffTextPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.staffTextMinDistance, pid: Pid.MIN_DISTANCE },
];
export class PlayTechAnnotation extends StaffTextBase {
    m_techniqueType;
    m_playPlayTechAnnotation = true;
    constructor(parent, techniqueType = PlayingTechniqueType.Undefined, tid = TextStyleType.STAFF) {
        super(ElementType.PLAYTECH_ANNOTATION, parent, tid, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
        this.m_techniqueType = techniqueType;
        this.initElementStyle(ANNOTATION_STYLE);
    }
    techniqueType() { return this.m_techniqueType; }
    setTechniqueType(techniqueType) {
        this.m_techniqueType = techniqueType;
        this.resetProperty(Pid.TEXT_STYLE);
    }
    playPlayTechAnnotation() { return this.m_playPlayTechAnnotation; }
    setPlayPlayTechAnnotation(v) { this.m_playPlayTechAnnotation = v; }
    subtypeUserName() {
        return TranslatableString.from(PLAY_TECH_TYPES.find(i => i.type === this.m_techniqueType)?.tCapitalizedUserName);
    }
    isHandbellsSymbol() {
        return this.m_techniqueType >= PlayingTechniqueType.HandbellsSwing && this.m_techniqueType <= PlayingTechniqueType.HandbellsR;
    }
    getProperty(id) {
        switch (id) {
            case Pid.PLAY_TECH_TYPE:
                return this.m_techniqueType;
            case Pid.PLAY:
                return this.m_playPlayTechAnnotation;
            default:
                return super.getProperty(id);
        }
    }
    setProperty(propertyId, val) {
        switch (propertyId) {
            case Pid.PLAY_TECH_TYPE:
                this.setTechniqueType(val);
                break;
            case Pid.PLAY:
                this.setPlayPlayTechAnnotation(val);
                break;
            default:
                if (!super.setProperty(propertyId, val)) {
                    return false;
                }
                break;
        }
        // TODO(port): triggerLayout()
        return true;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.TEXT_STYLE:
                return this.isHandbellsSymbol() ? TextStyleType.ARTICULATION : TextStyleType.STAFF;
            case Pid.PLAY_TECH_TYPE:
                return PlayingTechniqueType.Natural;
            case Pid.PLAY:
                return true;
            default:
                return super.propertyDefault(id);
        }
    }
}
