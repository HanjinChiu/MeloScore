/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/rehearsalmark.h/.cpp
 */
import { ElementType, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag } from './engravingitem.js';
import { Pid, PropertyFlags } from './property.js';
import { TextBase } from './textbase.js';
export var RehearsalMarkType;
(function (RehearsalMarkType) {
    RehearsalMarkType[RehearsalMarkType["Main"] = 0] = "Main";
    RehearsalMarkType[RehearsalMarkType["Additional"] = 1] = "Additional";
})(RehearsalMarkType || (RehearsalMarkType = {}));
const rehearsalMarkStyle = [
    { sid: Sid.rehearsalMarkPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.rehearsalMarkMinDistance, pid: Pid.MIN_DISTANCE },
];
const mainRehearsalMarkStyle = [
    { sid: Sid.rehearsalMarkFrameType, pid: Pid.FRAME_TYPE },
    { sid: Sid.rehearsalMarkFontSize, pid: Pid.FONT_SIZE },
    { sid: Sid.rehearsalMarkAlign, pid: Pid.ALIGN },
];
const additionalRehearsalMarkStyle = [
    { sid: Sid.tempoFrameType, pid: Pid.FRAME_TYPE },
    { sid: Sid.tempoFontSize, pid: Pid.FONT_SIZE },
    { sid: Sid.tempoAlign, pid: Pid.ALIGN },
];
export class RehearsalMark extends TextBase {
    m_markType = RehearsalMarkType.Main;
    constructor(parent) {
        super(ElementType.REHEARSAL_MARK, parent, TextStyleType.REHEARSAL_MARK, ElementFlag.ON_STAFF);
        this.initElementStyle(rehearsalMarkStyle);
        this.setSystemFlag(true);
    }
    segment() { return this.explicitParent(); }
    allowTimeAnchor() { return false; }
    positionRelativeToNoteheadRest() { return false; }
    /** C++ RehearsalMark::type() (name clash with EngravingObject::type()) */
    markType() { return this.m_markType; }
    setType(type) {
        if (type === this.m_markType) {
            return;
        }
        this.m_markType = type;
        this.applyTypeStyle();
    }
    applyTypeStyle() {
        const elemStyleMap = this.m_markType === RehearsalMarkType.Main ? mainRehearsalMarkStyle : additionalRehearsalMarkStyle;
        for (const elem of elemStyleMap) {
            if (this.propertyFlags(elem.pid) === PropertyFlags.STYLED) {
                this.setProperty(elem.pid, this.style().styleV(elem.sid));
            }
        }
    }
    styleChanged() {
        super.styleChanged();
        this.applyTypeStyle();
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.TEXT_STYLE:
                return TextStyleType.REHEARSAL_MARK;
            case Pid.PLACEMENT:
                return this.style().styleV(Sid.rehearsalMarkPlacement);
            default:
                return super.propertyDefault(id);
        }
    }
}
