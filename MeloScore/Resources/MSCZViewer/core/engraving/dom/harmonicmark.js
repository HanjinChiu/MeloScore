/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/harmonicmark.h/.cpp
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { Align, AlignH, AlignV, ElementType, HookType, TextPlace, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ChordTextLineBase } from './chordtextlinebase.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { TextLineBaseSegment } from './textlinebase.js';
const harmonicMarkStyle = [
    { sid: Sid.letRingFontFace, pid: Pid.BEGIN_FONT_FACE },
    { sid: Sid.letRingFontFace, pid: Pid.CONTINUE_FONT_FACE },
    { sid: Sid.letRingFontFace, pid: Pid.END_FONT_FACE },
    { sid: Sid.letRingFontSize, pid: Pid.BEGIN_FONT_SIZE },
    { sid: Sid.letRingFontSize, pid: Pid.CONTINUE_FONT_SIZE },
    { sid: Sid.letRingFontSize, pid: Pid.END_FONT_SIZE },
    { sid: Sid.letRingFontStyle, pid: Pid.BEGIN_FONT_STYLE },
    { sid: Sid.letRingFontStyle, pid: Pid.CONTINUE_FONT_STYLE },
    { sid: Sid.letRingFontStyle, pid: Pid.END_FONT_STYLE },
    { sid: Sid.letRingTextAlign, pid: Pid.BEGIN_TEXT_ALIGN },
    { sid: Sid.letRingTextAlign, pid: Pid.CONTINUE_TEXT_ALIGN },
    { sid: Sid.letRingTextAlign, pid: Pid.END_TEXT_ALIGN },
    { sid: Sid.letRingPosition, pid: Pid.BEGIN_TEXT_POSITION },
    { sid: Sid.letRingPosition, pid: Pid.CONTINUE_TEXT_POSITION },
    { sid: Sid.letRingPosition, pid: Pid.END_TEXT_POSITION },
    { sid: Sid.letRingHookHeight, pid: Pid.BEGIN_HOOK_HEIGHT },
    { sid: Sid.letRingHookHeight, pid: Pid.END_HOOK_HEIGHT },
    { sid: Sid.letRingLineStyle, pid: Pid.LINE_STYLE },
    { sid: Sid.letRingDashLineLen, pid: Pid.DASH_LINE_LEN },
    { sid: Sid.letRingDashGapLen, pid: Pid.DASH_GAP_LEN },
    { sid: Sid.letRingFontSpatiumDependent, pid: Pid.TEXT_SIZE_SPATIUM_DEPENDENT },
    { sid: Sid.letRingEndHookType, pid: Pid.END_HOOK_TYPE },
    { sid: Sid.letRingLineWidth, pid: Pid.LINE_WIDTH },
    { sid: Sid.ottava8VAPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.letRingMusicalSymbolSize, pid: Pid.BEGIN_TEXT_MUSIC_SYMBOLS_SIZE },
    { sid: Sid.letRingMusicalSymbolSize, pid: Pid.CONTINUE_TEXT_MUSIC_SYMBOLS_SIZE },
    { sid: Sid.letRingMusicalSymbolSize, pid: Pid.END_TEXT_MUSIC_SYMBOLS_SIZE },
    { sid: Sid.dummyMusicalSymbolsScale, pid: Pid.BEGIN_TEXT_MUSICAL_SYMBOLS_SCALE },
    { sid: Sid.dummyMusicalSymbolsScale, pid: Pid.CONTINUE_TEXT_MUSICAL_SYMBOLS_SCALE },
    { sid: Sid.dummyMusicalSymbolsScale, pid: Pid.END_TEXT_MUSICAL_SYMBOLS_SCALE },
];
const harmonicMarkSegmentStyle = [
    { sid: Sid.letRingMinDistance, pid: Pid.MIN_DISTANCE },
];
export class HarmonicMarkSegment extends TextLineBaseSegment {
    constructor(sp, parent) {
        super(ElementType.HARMONIC_MARK_SEGMENT, sp, parent, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
        this.m_text.setTextStyleType(this.propertyDefault(Pid.TEXT_STYLE));
        this.m_endText.setTextStyleType(this.propertyDefault(Pid.TEXT_STYLE));
    }
    harmonicMark() { return this.spanner(); }
}
export class HarmonicMark extends ChordTextLineBase {
    m_text = '';
    constructor(parent) {
        super(ElementType.HARMONIC_MARK, parent);
        this.initElementStyle(harmonicMarkStyle);
        this.resetProperty(Pid.LINE_VISIBLE);
        this.resetProperty(Pid.BEGIN_TEXT_PLACE);
        this.resetProperty(Pid.BEGIN_TEXT);
        this.resetProperty(Pid.CONTINUE_TEXT_PLACE);
        this.resetProperty(Pid.CONTINUE_TEXT);
        this.resetProperty(Pid.END_TEXT_PLACE);
        this.resetProperty(Pid.END_TEXT);
    }
    setProperty(propertyId, v) {
        if (propertyId === Pid.BEGIN_TEXT || propertyId === Pid.CONTINUE_TEXT) {
            this.m_text = v;
        }
        return super.setProperty(propertyId, v);
    }
    createLineSegment(parent) {
        const seg = new HarmonicMarkSegment(this, parent);
        seg.setTrack(this.track());
        seg.initElementStyle(harmonicMarkSegmentStyle);
        return seg;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.LINE_WIDTH:
                return this.style().styleV(Sid.letRingLineWidth);
            case Pid.ALIGN:
                return new Align(AlignH.LEFT, AlignV.BASELINE);
            case Pid.LINE_STYLE:
                return this.style().styleV(Sid.letRingLineStyle);
            case Pid.LINE_VISIBLE:
                return true;
            case Pid.CONTINUE_TEXT_OFFSET:
            case Pid.END_TEXT_OFFSET:
                return new PointF(0, 0);
            case Pid.BEGIN_FONT_STYLE:
                return this.style().styleV(Sid.letRingFontStyle);
            case Pid.BEGIN_TEXT:
            case Pid.CONTINUE_TEXT:
                return this.m_text; // TODO: fix the style
            case Pid.END_TEXT:
                return '';
            case Pid.BEGIN_HOOK_TYPE:
                return HookType.NONE;
            case Pid.BEGIN_TEXT_PLACE:
            case Pid.CONTINUE_TEXT_PLACE:
            case Pid.END_TEXT_PLACE:
                return TextPlace.AUTO;
            case Pid.TEXT_STYLE:
                return TextStyleType.LET_RING;
            case Pid.BEGIN_FILLED_ARROW_HEIGHT: // No arrow endings for harmonic mark
            case Pid.BEGIN_FILLED_ARROW_WIDTH:
            case Pid.END_FILLED_ARROW_HEIGHT:
            case Pid.END_FILLED_ARROW_WIDTH:
            case Pid.BEGIN_LINE_ARROW_HEIGHT:
            case Pid.BEGIN_LINE_ARROW_WIDTH:
            case Pid.END_LINE_ARROW_HEIGHT:
            case Pid.END_LINE_ARROW_WIDTH:
                return 0.0;
            default:
                return super.propertyDefault(propertyId);
        }
    }
    getPropertyStyle(id) {
        switch (id) {
            case Pid.PLACEMENT:
                return Sid.ottava8VAPlacement;
            case Pid.BEGIN_FONT_FACE:
                return Sid.letRingFontFace;
            case Pid.BEGIN_FONT_SIZE:
            case Pid.CONTINUE_FONT_SIZE:
            case Pid.END_FONT_SIZE:
                return Sid.letRingFontSize;
            case Pid.BEGIN_FONT_STYLE:
            case Pid.CONTINUE_FONT_STYLE:
            case Pid.END_FONT_STYLE:
                return Sid.letRingFontStyle;
            case Pid.BEGIN_TEXT_ALIGN:
            case Pid.CONTINUE_TEXT_ALIGN:
            case Pid.END_TEXT_ALIGN:
                return Sid.letRingTextAlign;
            case Pid.BEGIN_HOOK_HEIGHT:
            case Pid.END_HOOK_HEIGHT:
                return Sid.letRingHookHeight;
            default:
                break;
        }
        return super.getPropertyStyle(id);
    }
}
