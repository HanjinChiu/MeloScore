/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/gradualtempochange.h/.cpp
 *
 * TODO(port): tempo map (requestToRebuildTempo)
 */
import { PointF, RectF } from '../../framework/draw/types/geometry.js';
import { RealIsEqualOrLess, RealIsEqualOrMore } from '../../framework/global/realfn.js';
import { ChangeMethod, ElementType, GradualTempoChangeType, HookType, TextPlace, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { Grip } from '../editing/editdata.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { SpannerAnchor } from './spanner.js';
import { TextLineBase, TextLineBaseSegment } from './textlinebase.js';
const tempoStyle = [
    { sid: Sid.tempoChangeSystemFlag, pid: Pid.SYSTEM_FLAG },
    { sid: Sid.tempoChangePlacement, pid: Pid.PLACEMENT },
    { sid: Sid.tempoChangeMinDistance, pid: Pid.MIN_DISTANCE },
    { sid: Sid.tempoChangeLineSpacing, pid: Pid.TEXT_LINE_SPACING },
    { sid: Sid.tempoChangeColor, pid: Pid.COLOR },
    { sid: Sid.tempoChangePosAbove, pid: Pid.OFFSET },
    { sid: Sid.tempoChangeFontFace, pid: Pid.BEGIN_FONT_FACE },
    { sid: Sid.tempoChangeFontFace, pid: Pid.CONTINUE_FONT_FACE },
    { sid: Sid.tempoChangeFontFace, pid: Pid.END_FONT_FACE },
    { sid: Sid.tempoChangeFontSize, pid: Pid.BEGIN_FONT_SIZE },
    { sid: Sid.tempoChangeFontSize, pid: Pid.CONTINUE_FONT_SIZE },
    { sid: Sid.tempoChangeFontSize, pid: Pid.END_FONT_SIZE },
    { sid: Sid.tempoChangeFontStyle, pid: Pid.BEGIN_FONT_STYLE },
    { sid: Sid.tempoChangeFontStyle, pid: Pid.CONTINUE_FONT_STYLE },
    { sid: Sid.tempoChangeFontStyle, pid: Pid.END_FONT_STYLE },
    { sid: Sid.tempoChangeAlign, pid: Pid.BEGIN_TEXT_ALIGN },
    { sid: Sid.tempoChangeAlign, pid: Pid.CONTINUE_TEXT_ALIGN },
    { sid: Sid.tempoChangeAlign, pid: Pid.END_TEXT_ALIGN },
    { sid: Sid.tempoChangePosition, pid: Pid.BEGIN_TEXT_POSITION },
    { sid: Sid.tempoChangePosition, pid: Pid.CONTINUE_TEXT_POSITION },
    { sid: Sid.tempoChangePosition, pid: Pid.END_TEXT_POSITION },
    { sid: Sid.tempoChangeFontSpatiumDependent, pid: Pid.SIZE_SPATIUM_DEPENDENT },
    { sid: Sid.tempoChangeLineWidth, pid: Pid.LINE_WIDTH },
    { sid: Sid.tempoChangeLineStyle, pid: Pid.LINE_STYLE },
    { sid: Sid.tempoChangeDashLineLen, pid: Pid.DASH_LINE_LEN },
    { sid: Sid.tempoChangeDashGapLen, pid: Pid.DASH_GAP_LEN },
    { sid: Sid.tempoChangeFontSpatiumDependent, pid: Pid.TEXT_SIZE_SPATIUM_DEPENDENT },
    { sid: Sid.gradualTempoChangeEndLineArrowHeight, pid: Pid.END_LINE_ARROW_HEIGHT },
    { sid: Sid.gradualTempoChangeEndLineArrowWidth, pid: Pid.END_LINE_ARROW_WIDTH },
    { sid: Sid.gradualTempoChangeBeginLineArrowHeight, pid: Pid.BEGIN_LINE_ARROW_HEIGHT },
    { sid: Sid.gradualTempoChangeBeginLineArrowWidth, pid: Pid.BEGIN_LINE_ARROW_WIDTH },
    { sid: Sid.gradualTempoChangeEndFilledArrowHeight, pid: Pid.END_FILLED_ARROW_HEIGHT },
    { sid: Sid.gradualTempoChangeEndFilledArrowWidth, pid: Pid.END_FILLED_ARROW_WIDTH },
    { sid: Sid.gradualTempoChangeBeginFilledArrowHeight, pid: Pid.BEGIN_FILLED_ARROW_HEIGHT },
    { sid: Sid.gradualTempoChangeBeginFilledArrowWidth, pid: Pid.BEGIN_FILLED_ARROW_WIDTH },
    { sid: Sid.tempoChangeMusicalSymbolSize, pid: Pid.BEGIN_TEXT_MUSIC_SYMBOLS_SIZE },
    { sid: Sid.tempoChangeMusicalSymbolSize, pid: Pid.CONTINUE_TEXT_MUSIC_SYMBOLS_SIZE },
    { sid: Sid.tempoChangeMusicalSymbolSize, pid: Pid.END_TEXT_MUSIC_SYMBOLS_SIZE },
    { sid: Sid.dummyMusicalSymbolsScale, pid: Pid.BEGIN_TEXT_MUSICAL_SYMBOLS_SCALE },
    { sid: Sid.dummyMusicalSymbolsScale, pid: Pid.CONTINUE_TEXT_MUSICAL_SYMBOLS_SCALE },
    { sid: Sid.dummyMusicalSymbolsScale, pid: Pid.END_TEXT_MUSICAL_SYMBOLS_SCALE },
];
const tempoSegmentStyle = [
    { sid: Sid.tempoChangePosAbove, pid: Pid.OFFSET },
    { sid: Sid.tempoChangeMinDistance, pid: Pid.MIN_DISTANCE },
];
const DEFAULT_FACTORS_MAP = new Map([
    [GradualTempoChangeType.Accelerando, 1.33],
    [GradualTempoChangeType.Allargando, 0.75],
    [GradualTempoChangeType.Calando, 0.5],
    [GradualTempoChangeType.Lentando, 0.75],
    [GradualTempoChangeType.Morendo, 0.5],
    [GradualTempoChangeType.Precipitando, 1.15],
    [GradualTempoChangeType.Rallentando, 0.75],
    [GradualTempoChangeType.Ritardando, 0.75],
    [GradualTempoChangeType.Smorzando, 0.5],
    [GradualTempoChangeType.Sostenuto, 0.95],
    [GradualTempoChangeType.Stringendo, 1.5],
]);
export class GradualTempoChange extends TextLineBase {
    m_tempoChangeType = GradualTempoChangeType.Undefined;
    m_tempoEasingMethod = ChangeMethod.NORMAL;
    m_tempoChangeFactor = null;
    m_snapToItemAfter = true;
    m_alignRightOfRehearsalMark = true;
    constructor(parent) {
        super(ElementType.GRADUAL_TEMPO_CHANGE, parent, ElementFlag.SYSTEM);
        this.initElementStyle(tempoStyle);
        this.setAnchor(SpannerAnchor.SEGMENT);
        this.resetProperty(Pid.LINE_VISIBLE);
        this.resetProperty(Pid.BEGIN_TEXT_PLACE);
        this.resetProperty(Pid.BEGIN_TEXT);
        this.resetProperty(Pid.CONTINUE_TEXT_PLACE);
        this.resetProperty(Pid.CONTINUE_TEXT);
        this.resetProperty(Pid.END_TEXT_PLACE);
        this.resetProperty(Pid.END_TEXT);
    }
    createLineSegment(parent) {
        const lineSegment = new GradualTempoChangeSegment(this, parent);
        lineSegment.setTrack(this.track());
        return lineSegment;
    }
    tempoChangeType() { return this.m_tempoChangeType; }
    easingMethod() { return this.m_tempoEasingMethod; }
    setTempoChangeType(type) { this.m_tempoChangeType = type; }
    tempoChangeFactor() {
        if (this.m_tempoChangeFactor !== null) {
            return this.m_tempoChangeFactor;
        }
        return DEFAULT_FACTORS_MAP.get(this.m_tempoChangeType) ?? 1.0;
    }
    snapToItemAfter() { return this.m_snapToItemAfter; }
    setSnapToItemAfter(v) { this.m_snapToItemAfter = v; }
    getProperty(id) {
        switch (id) {
            case Pid.TEMPO_CHANGE_TYPE:
                return this.m_tempoChangeType;
            case Pid.TEMPO_EASING_METHOD:
                return this.m_tempoEasingMethod;
            case Pid.TEMPO_CHANGE_FACTOR:
                return this.tempoChangeFactor();
            case Pid.SNAP_AFTER:
                return this.snapToItemAfter();
            case Pid.TEMPO_ALIGN_RIGHT_OF_REHEARSAL_MARK:
                return this.m_alignRightOfRehearsalMark;
            default:
                return super.getProperty(id);
        }
    }
    setProperty(id, val) {
        switch (id) {
            case Pid.TEMPO_CHANGE_TYPE:
                this.m_tempoChangeType = val;
                break;
            case Pid.TEMPO_EASING_METHOD:
                this.m_tempoEasingMethod = val;
                break;
            case Pid.TEMPO_CHANGE_FACTOR:
                this.m_tempoChangeFactor = val;
                break;
            case Pid.SNAP_AFTER:
                this.setSnapToItemAfter(!!val);
                break;
            case Pid.TEMPO_ALIGN_RIGHT_OF_REHEARSAL_MARK:
                this.m_alignRightOfRehearsalMark = !!val;
                break;
            default:
                return super.setProperty(id, val);
        }
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.ALIGN:
                return this.style().styleV(Sid.tempoChangeAlign);
            case Pid.LINE_WIDTH:
                return this.style().styleV(Sid.tempoChangeLineWidth);
            case Pid.LINE_STYLE:
                return this.style().styleV(Sid.tempoChangeLineStyle);
            case Pid.LINE_VISIBLE:
                return true;
            case Pid.CONTINUE_TEXT_OFFSET:
            case Pid.END_TEXT_OFFSET:
                return new PointF(0, 0);
            case Pid.BEGIN_FONT_STYLE:
                return this.style().styleV(Sid.tempoChangeFontStyle);
            case Pid.BEGIN_TEXT:
            case Pid.CONTINUE_TEXT:
            case Pid.END_TEXT:
                return '';
            case Pid.BEGIN_HOOK_TYPE:
                return HookType.NONE;
            case Pid.BEGIN_TEXT_PLACE:
            case Pid.CONTINUE_TEXT_PLACE:
            case Pid.END_TEXT_PLACE:
                return TextPlace.AUTO;
            case Pid.TEMPO_CHANGE_TYPE:
                return GradualTempoChangeType.Undefined;
            case Pid.TEMPO_EASING_METHOD:
                return ChangeMethod.NORMAL;
            case Pid.TEMPO_CHANGE_FACTOR:
                return DEFAULT_FACTORS_MAP.get(this.m_tempoChangeType) ?? 1.0;
            case Pid.SNAP_AFTER:
                return true;
            case Pid.TEMPO_ALIGN_RIGHT_OF_REHEARSAL_MARK:
                return true;
            case Pid.TEXT_STYLE:
                return TextStyleType.TEMPO_CHANGE;
            default:
                return super.propertyDefault(propertyId);
        }
    }
    getPropertyStyle(id) {
        switch (id) {
            case Pid.PLACEMENT:
                return Sid.tempoChangePlacement;
            case Pid.BEGIN_FONT_FACE:
            case Pid.CONTINUE_FONT_FACE:
            case Pid.END_FONT_FACE:
                return Sid.tempoChangeFontFace;
            case Pid.BEGIN_FONT_SIZE:
            case Pid.CONTINUE_FONT_SIZE:
            case Pid.END_FONT_SIZE:
                return Sid.tempoChangeFontSize;
            case Pid.BEGIN_FONT_STYLE:
            case Pid.CONTINUE_FONT_STYLE:
            case Pid.END_FONT_STYLE:
                return Sid.tempoChangeFontStyle;
            case Pid.BEGIN_TEXT_ALIGN:
            case Pid.CONTINUE_TEXT_ALIGN:
            case Pid.END_TEXT_ALIGN:
                return Sid.tempoChangeAlign;
            case Pid.BEGIN_TEXT:
                return Sid.letRingText;
            case Pid.OFFSET:
                if (this.placeAbove()) {
                    return Sid.tempoChangePosAbove;
                }
                else {
                    return Sid.tempoChangePosBelow;
                }
            default:
                break;
        }
        return super.getPropertyStyle(id);
    }
    adjustForRehearsalMark(start) {
        const segment = start ? this.startSegment() : this.endSegment();
        if (!this.m_alignRightOfRehearsalMark || !segment) {
            return false;
        }
        const rehearsalMark = segment.findAnnotation(ElementType.REHEARSAL_MARK, this.track(), this.track());
        if (!rehearsalMark) {
            return false;
        }
        const thisBbox = this.ldata().bbox().translated(this.pos());
        const rehearsalMarkBbox = rehearsalMark.ldata().bbox().translated(rehearsalMark.pos());
        const sameSide = this.placeAbove() === rehearsalMark.placeAbove();
        const collision = this.placeAbove() ? RealIsEqualOrMore(rehearsalMarkBbox.bottom(), thisBbox.top())
            : RealIsEqualOrLess(rehearsalMarkBbox.top(), thisBbox.bottom());
        return sameSide && collision;
    }
    linePos(grip) {
        const start = grip === Grip.START;
        const defaultPos = super.linePos(grip);
        if (!this.adjustForRehearsalMark(start)) {
            return defaultPos;
        }
        const segment = (start ? this.startSegment() : this.endSegment());
        const rehearsalMark = segment.findAnnotation(ElementType.REHEARSAL_MARK, this.track(), this.track());
        let rehearsalMarkBbox = rehearsalMark ? rehearsalMark.ldata().bbox().translated(rehearsalMark.pos()) : new RectF();
        const rehearsalMarkPos = segment.pos().plus(segment.measure().pos());
        rehearsalMarkBbox = rehearsalMarkBbox.translated(rehearsalMarkPos);
        const text = start ? this.frontSegment().text()
            : this.backSegment().endText();
        const sp = this.spatium();
        let padding = sp;
        if (text) {
            const fontSizeScaleFactor = text.size() / 10.0;
            padding = 0.5 * sp * fontSizeScaleFactor;
        }
        padding *= start ? 1.0 : -1.0;
        let x = (start ? rehearsalMarkBbox.right() : rehearsalMarkBbox.left()) + padding;
        const system = segment.measure().system();
        x = start ? Math.max(x, defaultPos.pos.x()) : x;
        return { pos: new PointF(x, 0.0), system };
    }
    added() {
        this.requestToRebuildTempo();
    }
    removed() {
        this.requestToRebuildTempo();
    }
    requestToRebuildTempo() {
        this.score().setUpTempoMapLater();
    }
}
export class GradualTempoChangeSegment extends TextLineBaseSegment {
    constructor(annotation, parent) {
        super(ElementType.GRADUAL_TEMPO_CHANGE_SEGMENT, annotation, parent, ElementFlag.MOVABLE | ElementFlag.ON_STAFF | ElementFlag.SYSTEM);
        this.initElementStyle(tempoSegmentStyle);
        this.m_text.setTextStyleType(this.propertyDefault(Pid.TEXT_STYLE));
        this.m_endText.setTextStyleType(this.propertyDefault(Pid.TEXT_STYLE));
    }
    tempoChange() { return this.spanner(); }
    getPropertyStyle(id) {
        if (id === Pid.OFFSET) {
            if (this.placeAbove()) {
                return Sid.tempoPosAbove;
            }
            else {
                return Sid.tempoPosBelow;
            }
        }
        return super.getPropertyStyle(id);
    }
    findElementToSnapBefore() {
        const sys = this.system();
        if (!sys) {
            return null;
        }
        const thisTempoChange = this.tempoChange();
        const startTick = thisTempoChange.tick();
        if (sys.measures().length && startTick.eq(sys.measures()[0].tick())) {
            return null;
        }
        for (const spanner of this.score().spannerMap().findOverlapping(startTick.ticks(), startTick.ticks())) {
            const isValidTempoChange = spanner.isGradualTempoChange() && !spanner.segmentsEmpty() && spanner.visible()
                && spanner !== thisTempoChange;
            if (!isValidTempoChange) {
                continue;
            }
            const precedingTempoChange = spanner;
            const endsMatch = precedingTempoChange.track() === thisTempoChange.track()
                && precedingTempoChange.tick2().eq(startTick)
                && precedingTempoChange.placeAbove() === thisTempoChange.placeAbove();
            if (endsMatch && precedingTempoChange.snapToItemAfter()) {
                return precedingTempoChange.backSegment();
            }
        }
        return null;
    }
    findElementToSnapAfter() {
        if (!this.tempoChange().snapToItemAfter()) {
            return null;
        }
        const sys = this.system();
        if (!sys) {
            return null;
        }
        const refTick = this.tempoChange().tick2();
        const measure = this.score().tick2measureMM(refTick);
        if (!measure) {
            return null;
        }
        for (let segment = measure.last(); segment; segment = segment.prev1()) {
            if (segment.system() !== sys) {
                continue;
            }
            const segmentTick = segment.tick();
            if (segmentTick.gt(refTick)) {
                continue;
            }
            if (segmentTick.lt(refTick)) {
                break;
            }
            const tempoText = segment.findAnnotation(ElementType.TEMPO_TEXT, this.track(), this.track());
            if (tempoText && tempoText.placeAbove() === this.placeAbove() && tempoText.visible()) {
                return tempoText;
            }
        }
        return null;
    }
    added() {
        this.spanner().requestToRebuildTempo();
    }
    removed() {
        this.spanner().requestToRebuildTempo();
    }
}
