/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/capo.h/.cpp
 */
import { CapoParams, CapoTransposeMode, ElementType, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { arg, mtrc } from '../../framework/global/translation.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { StaffTextBase } from './stafftextbase.js';
const CAPO_STYLE = [
    { sid: Sid.staffTextPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.staffTextMinDistance, pid: Pid.MIN_DISTANCE },
];
export class Capo extends StaffTextBase {
    m_params = new CapoParams();
    m_shouldAutomaticallyGenerateText = true;
    m_customText = '';
    constructor(parent, textStyleType = TextStyleType.STAFF) {
        super(ElementType.CAPO, parent, textStyleType, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
        this.initElementStyle(CAPO_STYLE);
        this.m_params.active = true;
        this.m_params.fretPosition = 1;
    }
    onCloned(original) {
        super.onCloned(original);
        this.m_params = original.m_params.clone();
    }
    getProperty(id) {
        if (id === Pid.ACTIVE) {
            return this.m_params.active;
        }
        else if (id === Pid.CAPO_FRET_POSITION) {
            return this.m_params.fretPosition;
        }
        else if (id === Pid.CAPO_IGNORED_STRINGS) {
            return [...this.m_params.ignoredStrings];
        }
        else if (id === Pid.CAPO_GENERATE_TEXT) {
            return this.m_shouldAutomaticallyGenerateText;
        }
        else if (id === Pid.CAPO_TRANSPOSE_MODE) {
            return this.m_params.transposeMode;
        }
        return super.getProperty(id);
    }
    propertyDefault(id) {
        if (id === Pid.ACTIVE) {
            return true;
        }
        else if (id === Pid.CAPO_FRET_POSITION) {
            return 1;
        }
        else if (id === Pid.CAPO_IGNORED_STRINGS) {
            return [];
        }
        else if (id === Pid.CAPO_GENERATE_TEXT) {
            return true;
        }
        else if (id === Pid.CAPO_TRANSPOSE_MODE) {
            return CapoTransposeMode.PLAYBACK_ONLY;
        }
        return super.propertyDefault(id);
    }
    setProperty(id, val) {
        if (id === Pid.ACTIVE) {
            this.m_params.active = val;
        }
        else if (id === Pid.CAPO_FRET_POSITION) {
            this.m_params.fretPosition = val;
        }
        else if (id === Pid.CAPO_IGNORED_STRINGS) {
            this.m_params.ignoredStrings.clear();
            for (const string of val) {
                this.m_params.ignoredStrings.add(string);
            }
        }
        else if (id === Pid.CAPO_GENERATE_TEXT) {
            this.m_shouldAutomaticallyGenerateText = val;
            if (!this.m_shouldAutomaticallyGenerateText) {
                this.setXmlText(this.m_customText);
            }
        }
        else if (id === Pid.CAPO_TRANSPOSE_MODE) {
            this.m_params.transposeMode = val;
        }
        else {
            return super.setProperty(id, val);
        }
        this.triggerLayout();
        return true;
    }
    setXmlText(text) {
        if (!this.m_shouldAutomaticallyGenerateText) {
            this.m_customText = text;
        }
        super.setXmlText(text);
    }
    isEditable() { return false; }
    params() { return this.m_params; }
    setParams(params) { this.m_params = params; }
    shouldAutomaticallyGenerateText() { return this.m_shouldAutomaticallyGenerateText; }
    generateText(stringCount) {
        if (!this.m_params.active || this.m_params.fretPosition === 0) {
            return mtrc('engraving', 'No capo');
        }
        if (this.m_params.ignoredStrings.size === 0) {
            return arg(mtrc('engraving', 'Capo %1'), this.m_params.fretPosition);
        }
        const stringsToApply = [];
        for (let idx = 0; idx < stringCount; ++idx) {
            if (this.m_params.ignoredStrings.has(idx)) {
                continue;
            }
            stringsToApply.push(String(idx + 1));
        }
        if (stringsToApply.length === 0) {
            return mtrc('engraving', 'No capo');
        }
        return arg(mtrc('engraving', 'Partial capo:\nFret %1 on strings %2'), this.m_params.fretPosition, stringsToApply.join(', '));
    }
}
