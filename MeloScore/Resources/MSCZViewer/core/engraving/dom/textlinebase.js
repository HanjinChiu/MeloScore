/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/textlinebase.h/.cpp
 */
import { PointF, PolygonF, RectF } from '../../framework/draw/types/geometry.js';
import { Spatium } from '../types/dimension.js';
import { Align, AlignH, FontStyle, HookType, TextPlace, TextStyleType } from '../types/types.js';
import { ElementFlag, LayoutData } from './engravingitem.js';
import { Pid } from './property.js';
import { LineSegment, SLine } from './line.js';
import { Text } from './text.js';
export const TextLineBasePropertyId = [
    Pid.LINE_VISIBLE,
    Pid.BEGIN_HOOK_TYPE,
    Pid.BEGIN_HOOK_HEIGHT,
    Pid.BEGIN_LINE_ARROW_HEIGHT,
    Pid.BEGIN_LINE_ARROW_WIDTH,
    Pid.BEGIN_FILLED_ARROW_HEIGHT,
    Pid.BEGIN_FILLED_ARROW_WIDTH,
    Pid.END_HOOK_TYPE,
    Pid.END_HOOK_HEIGHT,
    Pid.END_LINE_ARROW_HEIGHT,
    Pid.END_LINE_ARROW_WIDTH,
    Pid.END_FILLED_ARROW_HEIGHT,
    Pid.END_FILLED_ARROW_WIDTH,
    Pid.GAP_BETWEEN_TEXT_AND_LINE,
    Pid.BEGIN_TEXT,
    Pid.BEGIN_TEXT_ALIGN,
    Pid.BEGIN_TEXT_POSITION,
    Pid.BEGIN_TEXT_PLACE,
    Pid.BEGIN_FONT_FACE,
    Pid.BEGIN_FONT_SIZE,
    Pid.BEGIN_FONT_STYLE,
    Pid.BEGIN_TEXT_MUSICAL_SYMBOLS_SCALE,
    Pid.BEGIN_TEXT_MUSIC_SYMBOLS_SIZE,
    Pid.CONTINUE_TEXT_MUSICAL_SYMBOLS_SCALE,
    Pid.CONTINUE_TEXT_MUSIC_SYMBOLS_SIZE,
    Pid.END_TEXT_MUSICAL_SYMBOLS_SCALE,
    Pid.END_TEXT_MUSIC_SYMBOLS_SIZE,
    Pid.BEGIN_TEXT_OFFSET,
    Pid.CONTINUE_TEXT,
    Pid.CONTINUE_TEXT_ALIGN,
    Pid.CONTINUE_TEXT_POSITION,
    Pid.CONTINUE_TEXT_PLACE,
    Pid.CONTINUE_FONT_FACE,
    Pid.CONTINUE_FONT_SIZE,
    Pid.CONTINUE_FONT_STYLE,
    Pid.CONTINUE_TEXT_OFFSET,
    Pid.END_TEXT,
    Pid.END_TEXT_ALIGN,
    Pid.END_TEXT_POSITION,
    Pid.END_TEXT_PLACE,
    Pid.END_FONT_FACE,
    Pid.END_FONT_SIZE,
    Pid.END_FONT_STYLE,
    Pid.END_TEXT_OFFSET,
];
export class TextLineBaseSegmentLayoutData extends LayoutData {
    points = [new PointF(), new PointF(), new PointF(), new PointF(), new PointF(), new PointF()];
    joinedHairpin = new PolygonF();
    beginArrow = new PolygonF();
    endArrow = new PolygonF();
    npoints = 0;
    lineLength = 0;
}
export class TextLineBaseSegment extends LineSegment {
    m_text;
    m_endText;
    m_twoLines = false;
    constructor(type, sp, parent, f = ElementFlag.NOTHING) {
        super(type, sp, parent, f);
        this.m_text = new Text(this, TextStyleType.DEFAULT);
        this.m_endText = new Text(this, TextStyleType.DEFAULT);
        this.m_text.setParent(this);
        this.m_endText.setParent(this);
        this.m_text.setFlag(ElementFlag.MOVABLE, false);
        this.m_endText.setFlag(ElementFlag.MOVABLE, false);
    }
    onCloned(original) {
        super.onCloned(original);
        this.m_text = original.m_text.clone();
        this.m_endText = original.m_endText.clone();
        this.m_text.setParent(this);
        this.m_endText.setParent(this);
    }
    createLayoutData() { return new TextLineBaseSegmentLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    textLineBase() { return this.spanner(); }
    twoLines() { return this.m_twoLines; }
    setTwoLines(val) { this.m_twoLines = val; }
    text() { return this.m_text; }
    endText() { return this.m_endText; }
    static boundingBoxOfLine(p1, p2, lw2, isDottedLine) {
        if (isDottedLine) {
            return RectF.fromPoints(p1, p2).normalized().adjusted(-lw2, -lw2, lw2, lw2);
        }
        const a = p2.minus(p1).normalized().times(lw2);
        const b = new PointF(-a.y(), a.x());
        return RectF.fromPoints(p1.minus(b), p1.plus(b)).normalized().united(RectF.fromPoints(p2.minus(b), p2.plus(b)).normalized());
    }
    setProperty(id, v) {
        if (id === Pid.COLOR) {
            this.m_text.setColor(v);
            this.m_endText.setColor(v);
        }
        return super.setProperty(id, v);
    }
    propertyDelegate(pid) {
        if (pid === Pid.TEXT_STYLE) {
            return this.spanner();
        }
        if (TextLineBasePropertyId.includes(pid)) {
            return this.spanner();
        }
        return super.propertyDelegate(pid);
    }
    spatiumChanged(ov, nv) {
        super.spatiumChanged(ov, nv);
        // TextLineBase::spatiumChanged does nothing
        this.m_text.spatiumChanged(ov, nv);
        this.m_endText.spatiumChanged(ov, nv);
    }
}
export class TextLineBase extends SLine {
    m_lineVisible = true;
    m_beginHookType = HookType.NONE;
    m_endHookType = HookType.NONE;
    m_beginHookHeight = new Spatium(1.9);
    m_endHookHeight = new Spatium(1.9);
    m_beginLineArrowHeight = new Spatium(0);
    m_beginLineArrowWidth = new Spatium(0);
    m_beginFilledArrowHeight = new Spatium(0);
    m_beginFilledArrowWidth = new Spatium(0);
    m_endLineArrowHeight = new Spatium(0);
    m_endLineArrowWidth = new Spatium(0);
    m_endFilledArrowHeight = new Spatium(0);
    m_endFilledArrowWidth = new Spatium(0);
    m_gapBetweenTextAndLine = new Spatium(0.5);
    m_beginTextPlace = TextPlace.AUTO;
    m_beginText = '';
    m_beginTextAlign = new Align();
    m_beginTextPosition = AlignH.LEFT;
    m_beginFontFamily = '';
    m_beginFontSize = 10.0;
    m_beginFontStyle = FontStyle.Normal;
    m_beginTextMusicalSymbolsScale = 1.0;
    m_beginTextMusicSymbolsSize = 12.0;
    m_beginTextOffset = new PointF();
    m_continueTextPlace = TextPlace.AUTO;
    m_continueTextMusicalSymbolsScale = 1.0;
    m_continueTextMusicSymbolsSize = 12.0;
    m_continueText = '';
    m_continueTextAlign = new Align();
    m_continueTextPosition = AlignH.LEFT;
    m_continueFontFamily = '';
    m_continueFontSize = 10.0;
    m_continueFontStyle = FontStyle.Normal;
    m_continueTextOffset = new PointF();
    m_endTextPlace = TextPlace.AUTO;
    m_endTextMusicalSymbolsScale = 1.0;
    m_endTextMusicSymbolsSize = 12.0;
    m_endText = '';
    m_endTextAlign = new Align();
    m_endTextPosition = AlignH.LEFT;
    m_endFontFamily = '';
    m_endFontSize = 10.0;
    m_endFontStyle = FontStyle.Normal;
    m_endTextOffset = new PointF();
    m_textSizeSpatiumDependent = true;
    constructor(type, parent, f = ElementFlag.NOTHING) {
        super(type, parent, f);
        this.setBeginHookHeight(new Spatium(1.9));
        this.setEndHookHeight(new Spatium(1.9));
        this.setGapBetweenTextAndLine(new Spatium(0.5));
    }
    lineVisible() { return this.m_lineVisible; }
    setLineVisible(v) { this.m_lineVisible = v; }
    beginHookType() { return this.m_beginHookType; }
    setBeginHookType(v) { this.m_beginHookType = v; }
    endHookType() { return this.m_endHookType; }
    setEndHookType(v) { this.m_endHookType = v; }
    beginHookHeight() { return this.m_beginHookHeight; }
    setBeginHookHeight(v) { this.m_beginHookHeight = v; }
    endHookHeight() { return this.m_endHookHeight; }
    setEndHookHeight(v) { this.m_endHookHeight = v; }
    beginLineArrowHeight() { return this.m_beginLineArrowHeight; }
    setBeginLineArrowHeight(v) { this.m_beginLineArrowHeight = v; }
    beginLineArrowWidth() { return this.m_beginLineArrowWidth; }
    setBeginLineArrowWidth(v) { this.m_beginLineArrowWidth = v; }
    beginFilledArrowHeight() { return this.m_beginFilledArrowHeight; }
    setBeginFilledArrowHeight(v) { this.m_beginFilledArrowHeight = v; }
    beginFilledArrowWidth() { return this.m_beginFilledArrowWidth; }
    setBeginFilledArrowWidth(v) { this.m_beginFilledArrowWidth = v; }
    endLineArrowHeight() { return this.m_endLineArrowHeight; }
    setEndLineArrowHeight(v) { this.m_endLineArrowHeight = v; }
    endLineArrowWidth() { return this.m_endLineArrowWidth; }
    setEndLineArrowWidth(v) { this.m_endLineArrowWidth = v; }
    endFilledArrowHeight() { return this.m_endFilledArrowHeight; }
    setEndFilledArrowHeight(v) { this.m_endFilledArrowHeight = v; }
    endFilledArrowWidth() { return this.m_endFilledArrowWidth; }
    setEndFilledArrowWidth(v) { this.m_endFilledArrowWidth = v; }
    gapBetweenTextAndLine() { return this.m_gapBetweenTextAndLine; }
    setGapBetweenTextAndLine(v) { this.m_gapBetweenTextAndLine = v; }
    beginTextPlace() { return this.m_beginTextPlace; }
    setBeginTextPlace(v) { this.m_beginTextPlace = v; }
    beginText() { return this.m_beginText; }
    setBeginText(v) { this.m_beginText = v; }
    beginTextAlign() { return this.m_beginTextAlign; }
    setBeginTextAlign(v) { this.m_beginTextAlign = v; }
    beginTextPosition() { return this.m_beginTextPosition; }
    setBeginTextPosition(v) { this.m_beginTextPosition = v; }
    beginFontFamily() { return this.m_beginFontFamily; }
    setBeginFontFamily(v) { this.m_beginFontFamily = v; }
    beginFontSize() { return this.m_beginFontSize; }
    setBeginFontSize(v) { this.m_beginFontSize = v; }
    beginFontStyle() { return this.m_beginFontStyle; }
    setBeginFontStyle(v) { this.m_beginFontStyle = v; }
    beginTextMusicalSymbolsScale() { return this.m_beginTextMusicalSymbolsScale; }
    setBeginTextMusicalSymbolsScale(v) { this.m_beginTextMusicalSymbolsScale = v; }
    beginTextMusicSymbolsSize() { return this.m_beginTextMusicSymbolsSize; }
    setBeginTextMusicSymbolsSize(v) { this.m_beginTextMusicSymbolsSize = v; }
    beginTextOffset() { return this.m_beginTextOffset; }
    setBeginTextOffset(v) { this.m_beginTextOffset = v; }
    continueTextPlace() { return this.m_continueTextPlace; }
    setContinueTextPlace(v) { this.m_continueTextPlace = v; }
    continueTextMusicalSymbolsScale() { return this.m_continueTextMusicalSymbolsScale; }
    setContinueTextMusicalSymbolsScale(v) { this.m_continueTextMusicalSymbolsScale = v; }
    continueTextMusicSymbolsSize() { return this.m_continueTextMusicSymbolsSize; }
    setContinueTextMusicSymbolsSize(v) { this.m_continueTextMusicSymbolsSize = v; }
    continueText() { return this.m_continueText; }
    setContinueText(v) { this.m_continueText = v; }
    continueTextAlign() { return this.m_continueTextAlign; }
    setContinueTextAlign(v) { this.m_continueTextAlign = v; }
    continueTextPosition() { return this.m_continueTextPosition; }
    setContinueTextPosition(v) { this.m_continueTextPosition = v; }
    continueFontFamily() { return this.m_continueFontFamily; }
    setContinueFontFamily(v) { this.m_continueFontFamily = v; }
    continueFontSize() { return this.m_continueFontSize; }
    setContinueFontSize(v) { this.m_continueFontSize = v; }
    continueFontStyle() { return this.m_continueFontStyle; }
    setContinueFontStyle(v) { this.m_continueFontStyle = v; }
    continueTextOffset() { return this.m_continueTextOffset; }
    setContinueTextOffset(v) { this.m_continueTextOffset = v; }
    endTextPlace() { return this.m_endTextPlace; }
    setEndTextPlace(v) { this.m_endTextPlace = v; }
    endTextMusicalSymbolsScale() { return this.m_endTextMusicalSymbolsScale; }
    setEndTextMusicalSymbolsScale(v) { this.m_endTextMusicalSymbolsScale = v; }
    endTextMusicSymbolsSize() { return this.m_endTextMusicSymbolsSize; }
    setEndTextMusicSymbolsSize(v) { this.m_endTextMusicSymbolsSize = v; }
    endText() { return this.m_endText; }
    setEndText(v) { this.m_endText = v; }
    endTextAlign() { return this.m_endTextAlign; }
    setEndTextAlign(v) { this.m_endTextAlign = v; }
    endTextPosition() { return this.m_endTextPosition; }
    setEndTextPosition(v) { this.m_endTextPosition = v; }
    endFontFamily() { return this.m_endFontFamily; }
    setEndFontFamily(v) { this.m_endFontFamily = v; }
    endFontSize() { return this.m_endFontSize; }
    setEndFontSize(v) { this.m_endFontSize = v; }
    endFontStyle() { return this.m_endFontStyle; }
    setEndFontStyle(v) { this.m_endFontStyle = v; }
    endTextOffset() { return this.m_endTextOffset; }
    setEndTextOffset(v) { this.m_endTextOffset = v; }
    textSizeSpatiumDependent() { return this.m_textSizeSpatiumDependent; }
    setTextSizeSpatiumDependent(v) { this.m_textSizeSpatiumDependent = v; }
    static textLineBasePropertyIds() { return TextLineBasePropertyId; }
    getProperty(id) {
        switch (id) {
            // Redirect to begin text...
            case Pid.ALIGN: return this.m_beginTextAlign;
            case Pid.POSITION: return this.m_beginTextPosition;
            case Pid.FONT_FACE: return this.m_beginFontFamily;
            case Pid.FONT_SIZE: return this.m_beginFontSize;
            case Pid.FONT_STYLE: return this.m_beginFontStyle;
            case Pid.MUSIC_SYMBOL_SIZE: return this.m_beginTextMusicSymbolsSize;
            case Pid.MUSICAL_SYMBOLS_SCALE: return this.m_beginTextMusicalSymbolsScale;
            case Pid.LINE_VISIBLE: return this.m_lineVisible;
            case Pid.BEGIN_HOOK_TYPE: return this.m_beginHookType;
            case Pid.END_HOOK_TYPE: return this.m_endHookType;
            case Pid.BEGIN_HOOK_HEIGHT: return this.m_beginHookHeight;
            case Pid.END_HOOK_HEIGHT: return this.m_endHookHeight;
            case Pid.BEGIN_LINE_ARROW_HEIGHT: return this.m_beginLineArrowHeight;
            case Pid.BEGIN_LINE_ARROW_WIDTH: return this.m_beginLineArrowWidth;
            case Pid.BEGIN_FILLED_ARROW_HEIGHT: return this.m_beginFilledArrowHeight;
            case Pid.BEGIN_FILLED_ARROW_WIDTH: return this.m_beginFilledArrowWidth;
            case Pid.END_LINE_ARROW_HEIGHT: return this.m_endLineArrowHeight;
            case Pid.END_LINE_ARROW_WIDTH: return this.m_endLineArrowWidth;
            case Pid.END_FILLED_ARROW_HEIGHT: return this.m_endFilledArrowHeight;
            case Pid.END_FILLED_ARROW_WIDTH: return this.m_endFilledArrowWidth;
            case Pid.GAP_BETWEEN_TEXT_AND_LINE: return this.m_gapBetweenTextAndLine;
            case Pid.BEGIN_TEXT_PLACE: return this.m_beginTextPlace;
            case Pid.BEGIN_TEXT: return this.m_beginText;
            case Pid.BEGIN_TEXT_ALIGN: return this.m_beginTextAlign;
            case Pid.BEGIN_TEXT_POSITION: return this.m_beginTextPosition;
            case Pid.BEGIN_FONT_FACE: return this.m_beginFontFamily;
            case Pid.BEGIN_FONT_SIZE: return this.m_beginFontSize;
            case Pid.BEGIN_FONT_STYLE: return this.m_beginFontStyle;
            case Pid.BEGIN_TEXT_MUSICAL_SYMBOLS_SCALE: return this.m_beginTextMusicalSymbolsScale;
            case Pid.BEGIN_TEXT_MUSIC_SYMBOLS_SIZE: return this.m_beginTextMusicSymbolsSize;
            case Pid.BEGIN_TEXT_OFFSET: return this.m_beginTextOffset;
            case Pid.CONTINUE_TEXT_PLACE: return this.m_continueTextPlace;
            case Pid.CONTINUE_TEXT_MUSICAL_SYMBOLS_SCALE: return this.m_continueTextMusicalSymbolsScale;
            case Pid.CONTINUE_TEXT_MUSIC_SYMBOLS_SIZE: return this.m_continueTextMusicSymbolsSize;
            case Pid.CONTINUE_TEXT: return this.m_continueText;
            case Pid.CONTINUE_TEXT_ALIGN: return this.m_continueTextAlign;
            case Pid.CONTINUE_TEXT_POSITION: return this.m_continueTextPosition;
            case Pid.CONTINUE_FONT_FACE: return this.m_continueFontFamily;
            case Pid.CONTINUE_FONT_SIZE: return this.m_continueFontSize;
            case Pid.CONTINUE_FONT_STYLE: return this.m_continueFontStyle;
            case Pid.CONTINUE_TEXT_OFFSET: return this.m_continueTextOffset;
            case Pid.END_TEXT_PLACE: return this.m_endTextPlace;
            case Pid.END_TEXT_MUSICAL_SYMBOLS_SCALE: return this.m_endTextMusicalSymbolsScale;
            case Pid.END_TEXT_MUSIC_SYMBOLS_SIZE: return this.m_endTextMusicSymbolsSize;
            case Pid.END_TEXT: return this.m_endText;
            case Pid.END_TEXT_ALIGN: return this.m_endTextAlign;
            case Pid.END_TEXT_POSITION: return this.m_endTextPosition;
            case Pid.END_FONT_FACE: return this.m_endFontFamily;
            case Pid.END_FONT_SIZE: return this.m_endFontSize;
            case Pid.END_FONT_STYLE: return this.m_endFontStyle;
            case Pid.END_TEXT_OFFSET: return this.m_endTextOffset;
            case Pid.TEXT_SIZE_SPATIUM_DEPENDENT: return this.m_textSizeSpatiumDependent;
            default: return super.getProperty(id);
        }
    }
    setProperty(id, v) {
        switch (id) {
            case Pid.LINE_VISIBLE:
                this.m_lineVisible = v;
                break;
            case Pid.BEGIN_HOOK_TYPE:
                this.m_beginHookType = v;
                break;
            case Pid.END_HOOK_TYPE:
                this.m_endHookType = v;
                break;
            case Pid.BEGIN_HOOK_HEIGHT:
                this.m_beginHookHeight = v;
                break;
            case Pid.END_HOOK_HEIGHT:
                this.m_endHookHeight = v;
                break;
            case Pid.BEGIN_LINE_ARROW_HEIGHT:
                this.m_beginLineArrowHeight = v;
                break;
            case Pid.BEGIN_LINE_ARROW_WIDTH:
                this.m_beginLineArrowWidth = v;
                break;
            case Pid.BEGIN_FILLED_ARROW_HEIGHT:
                this.m_beginFilledArrowHeight = v;
                break;
            case Pid.BEGIN_FILLED_ARROW_WIDTH:
                this.m_beginFilledArrowWidth = v;
                break;
            case Pid.END_LINE_ARROW_HEIGHT:
                this.m_endLineArrowHeight = v;
                break;
            case Pid.END_LINE_ARROW_WIDTH:
                this.m_endLineArrowWidth = v;
                break;
            case Pid.END_FILLED_ARROW_HEIGHT:
                this.m_endFilledArrowHeight = v;
                break;
            case Pid.END_FILLED_ARROW_WIDTH:
                this.m_endFilledArrowWidth = v;
                break;
            case Pid.GAP_BETWEEN_TEXT_AND_LINE:
                this.m_gapBetweenTextAndLine = v;
                break;
            case Pid.BEGIN_TEXT_PLACE:
                this.m_beginTextPlace = v;
                break;
            case Pid.BEGIN_TEXT:
                this.m_beginText = v;
                break;
            case Pid.BEGIN_TEXT_ALIGN:
                this.m_beginTextAlign = v;
                break;
            case Pid.BEGIN_TEXT_POSITION:
                this.m_beginTextPosition = v;
                break;
            case Pid.BEGIN_FONT_FACE:
                this.m_beginFontFamily = v;
                break;
            case Pid.BEGIN_FONT_SIZE:
                this.m_beginFontSize = v;
                break;
            case Pid.BEGIN_FONT_STYLE:
                this.m_beginFontStyle = v;
                break;
            case Pid.BEGIN_TEXT_MUSICAL_SYMBOLS_SCALE:
                this.m_beginTextMusicalSymbolsScale = v;
                break;
            case Pid.BEGIN_TEXT_MUSIC_SYMBOLS_SIZE:
                this.m_beginTextMusicSymbolsSize = v;
                break;
            case Pid.BEGIN_TEXT_OFFSET:
                this.m_beginTextOffset = v;
                break;
            case Pid.CONTINUE_TEXT_PLACE:
                this.m_continueTextPlace = v;
                break;
            case Pid.CONTINUE_TEXT_MUSICAL_SYMBOLS_SCALE:
                this.m_continueTextMusicalSymbolsScale = v;
                break;
            case Pid.CONTINUE_TEXT_MUSIC_SYMBOLS_SIZE:
                this.m_continueTextMusicSymbolsSize = v;
                break;
            case Pid.CONTINUE_TEXT:
                this.m_continueText = v;
                break;
            case Pid.CONTINUE_TEXT_ALIGN:
                this.m_continueTextAlign = v;
                break;
            case Pid.CONTINUE_TEXT_POSITION:
                this.m_continueTextPosition = v;
                break;
            case Pid.CONTINUE_FONT_FACE:
                this.m_continueFontFamily = v;
                break;
            case Pid.CONTINUE_FONT_SIZE:
                this.m_continueFontSize = v;
                break;
            case Pid.CONTINUE_FONT_STYLE:
                this.m_continueFontStyle = v;
                break;
            case Pid.CONTINUE_TEXT_OFFSET:
                this.m_continueTextOffset = v;
                break;
            case Pid.END_TEXT_PLACE:
                this.m_endTextPlace = v;
                break;
            case Pid.END_TEXT_MUSICAL_SYMBOLS_SCALE:
                this.m_endTextMusicalSymbolsScale = v;
                break;
            case Pid.END_TEXT_MUSIC_SYMBOLS_SIZE:
                this.m_endTextMusicSymbolsSize = v;
                break;
            case Pid.END_TEXT:
                this.m_endText = v;
                break;
            case Pid.END_TEXT_ALIGN:
                this.m_endTextAlign = v;
                break;
            case Pid.END_TEXT_POSITION:
                this.m_endTextPosition = v;
                break;
            case Pid.END_FONT_FACE:
                this.m_endFontFamily = v;
                break;
            case Pid.END_FONT_SIZE:
                this.m_endFontSize = v;
                break;
            case Pid.END_FONT_STYLE:
                this.m_endFontStyle = v;
                break;
            case Pid.END_TEXT_OFFSET:
                this.m_endTextOffset = v;
                break;
            case Pid.TEXT_SIZE_SPATIUM_DEPENDENT:
                this.m_textSizeSpatiumDependent = v;
                break;
            /// In >=4.6 text line begin, continue, and end text should all have the same style. This preserves backwards
            /// compatibility and will allow us to style these text items separately in the future if desired
            // These are TextBase properties - updating these should update begin, continue, and end text...
            case Pid.ALIGN: {
                const align = v;
                this.m_beginTextAlign = align.clone();
                this.m_continueTextAlign = align.clone();
                this.m_endTextAlign = align.clone();
                break;
            }
            case Pid.POSITION:
                this.m_beginTextPosition = this.m_continueTextPosition = this.m_endTextPosition = v;
                break;
            case Pid.FONT_FACE:
                this.m_beginFontFamily = this.m_continueFontFamily = this.m_endFontFamily = v;
                break;
            case Pid.FONT_SIZE:
                this.m_beginFontSize = this.m_continueFontSize = this.m_endFontSize = v;
                break;
            case Pid.FONT_STYLE:
                this.m_beginFontStyle = this.m_continueFontStyle = this.m_endFontStyle = v;
                break;
            case Pid.MUSIC_SYMBOL_SIZE:
                this.m_beginTextMusicSymbolsSize = this.m_continueTextMusicSymbolsSize = this.m_endTextMusicSymbolsSize = v;
                break;
            case Pid.MUSICAL_SYMBOLS_SCALE:
                this.m_beginTextMusicalSymbolsScale = this.m_continueTextMusicalSymbolsScale = this.m_endTextMusicalSymbolsScale = v;
                break;
            default:
                return super.setProperty(id, v);
        }
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.GAP_BETWEEN_TEXT_AND_LINE: return new Spatium(0.5);
            // Redirect to begin text for these...
            case Pid.ALIGN: return this.propertyDefault(Pid.BEGIN_TEXT_ALIGN);
            case Pid.POSITION: return this.propertyDefault(Pid.BEGIN_TEXT_POSITION);
            case Pid.FONT_FACE: return this.propertyDefault(Pid.BEGIN_FONT_FACE);
            case Pid.FONT_SIZE: return this.propertyDefault(Pid.BEGIN_FONT_SIZE);
            case Pid.FONT_STYLE: return this.propertyDefault(Pid.BEGIN_FONT_STYLE);
            case Pid.MUSICAL_SYMBOLS_SCALE: return this.propertyDefault(Pid.BEGIN_TEXT_MUSICAL_SYMBOLS_SCALE);
            case Pid.MUSIC_SYMBOL_SIZE: return this.propertyDefault(Pid.BEGIN_TEXT_MUSIC_SYMBOLS_SIZE);
            default: return super.propertyDefault(propertyId);
        }
    }
    setPropertyFlags(id, f) {
        const triple = (a, b, c) => {
            this.setPropertyFlags(a, f);
            this.setPropertyFlags(b, f);
            this.setPropertyFlags(c, f);
        };
        switch (id) {
            case Pid.ALIGN:
                triple(Pid.BEGIN_TEXT_ALIGN, Pid.CONTINUE_TEXT_ALIGN, Pid.END_TEXT_ALIGN);
                break;
            case Pid.POSITION:
                triple(Pid.BEGIN_TEXT_POSITION, Pid.CONTINUE_TEXT_POSITION, Pid.END_TEXT_POSITION);
                break;
            case Pid.FONT_FACE:
                triple(Pid.BEGIN_FONT_FACE, Pid.CONTINUE_FONT_FACE, Pid.END_FONT_FACE);
                break;
            case Pid.FONT_SIZE:
                triple(Pid.BEGIN_FONT_SIZE, Pid.CONTINUE_FONT_SIZE, Pid.END_FONT_SIZE);
                break;
            case Pid.FONT_STYLE:
                triple(Pid.BEGIN_FONT_STYLE, Pid.CONTINUE_FONT_STYLE, Pid.END_FONT_STYLE);
                break;
            case Pid.MUSICAL_SYMBOLS_SCALE:
                triple(Pid.BEGIN_TEXT_MUSICAL_SYMBOLS_SCALE, Pid.CONTINUE_TEXT_MUSICAL_SYMBOLS_SCALE, Pid.END_TEXT_MUSICAL_SYMBOLS_SCALE);
                break;
            case Pid.MUSIC_SYMBOL_SIZE:
                triple(Pid.BEGIN_TEXT_MUSIC_SYMBOLS_SIZE, Pid.CONTINUE_TEXT_MUSIC_SYMBOLS_SIZE, Pid.END_TEXT_MUSIC_SYMBOLS_SIZE);
                break;
            default:
                super.setPropertyFlags(id, f);
        }
    }
}
export function isSystemTextLine(element) {
    return !!element && element instanceof TextLineBase && element.systemFlag();
}
