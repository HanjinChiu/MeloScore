/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/textbase.h/.cpp
 *
 * Only the parts needed for reading and layout are ported: text editing (cursor movement,
 * insert/remove, drag, accessibility) is not.
 */
import { MoveElementAnchors } from './anchors.js';
import { XmlReader } from '../rw/xmlreader.js';
import { Color } from '../../framework/draw/types/color.js';
import { Font, FontType } from '../../framework/draw/types/font.js';
import { FontMetrics } from '../../framework/draw/fontmetrics.js';
import { PointF, RectF } from '../../framework/draw/types/geometry.js';
import { Spatium } from '../types/dimension.js';
import { SymId } from '../types/symid.js';
import { SymNames } from '../types/symnames.js';
import { Align, AlignH, AlignV, AutoOnOff, DirectionV, FontStyle, TextStyleType, VoiceAssignment, } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { DEFAULT_SMUFL_POINT_SIZE } from '../infrastructure/engravingfont.js';
import { textStyle } from '../style/textstyle.js';
import { Shape } from '../infrastructure/shape.js';
import { engravingFonts } from '../infrastructure/engravingfont.js';
import { EngravingItem, ElementFlag, LayoutData } from './engravingitem.js';
import { Pid, PropertyFlags, PropertyGroup, propertyGroup } from './property.js';
import { TConv } from '../types/typesconv.js';
// (imports of the editing section)
import { DPMM, ElementType as ElementTypeValue } from '../types/types.js';
import { EditDataType } from '../editing/elementeditdata.js';
import { MScore } from './mscore.js';
import { TextEditingControlModifier } from '../editing/editdata.js';
/** C++ renderer()->layoutText1() / layoutItem() calls of the text editing; set by rendering/score/scorerenderer.ts */
export const textBaseRenderer = {
    layoutText1: () => { },
    layoutItem: () => { },
};
// Optional website typography override. It is applied at the final font-selection
// stage because MSCX rich-text fragments can carry their own font-family values;
// changing MStyle alone after loading does not replace those cached formats.
let s_scoreTextFontFamilyOverride = '';
let s_uploadedScoreTextFontFamilies = new Set();
const SCORE_TEXT_FONT_OVERRIDE_TYPES = new Set([
    TextStyleType.TITLE,
    TextStyleType.SUBTITLE,
    TextStyleType.COMPOSER,
    TextStyleType.LYRICIST,
    TextStyleType.LYRICS_ODD,
    TextStyleType.LYRICS_EVEN,
]);
/**
 * Use an uploaded family only when the score requests that exact family;
 * otherwise use the user's chosen fallback. Chord and music-symbol fonts are untouched.
 */
export function setScoreTextFontFamilyOverride(family, uploadedFamilies = []) {
    s_scoreTextFontFamilyOverride = family?.trim() ?? '';
    s_uploadedScoreTextFontFamilies = new Set(
        uploadedFamilies.map(name => String(name).trim().toLocaleLowerCase()).filter(Boolean)
    );
}
export const SUBSCRIPT_SIZE = 0.6;
export const SUBSCRIPT_OFFSET = 0.5; // of x-height
export const SUPERSCRIPT_OFFSET = -0.9; // of x-height
const FALLBACK_SYMBOL_FONT = 'Bravura';
const FALLBACK_SYMBOLTEXT_FONT = 'Bravura Text';
export var FrameType;
(function (FrameType) {
    FrameType[FrameType["NO_FRAME"] = 0] = "NO_FRAME";
    FrameType[FrameType["SQUARE"] = 1] = "SQUARE";
    FrameType[FrameType["CIRCLE"] = 2] = "CIRCLE";
})(FrameType || (FrameType = {}));
export var VerticalAlignment;
(function (VerticalAlignment) {
    VerticalAlignment[VerticalAlignment["AlignUndefined"] = -1] = "AlignUndefined";
    VerticalAlignment[VerticalAlignment["AlignNormal"] = 0] = "AlignNormal";
    VerticalAlignment[VerticalAlignment["AlignSuperScript"] = 1] = "AlignSuperScript";
    VerticalAlignment[VerticalAlignment["AlignSubScript"] = 2] = "AlignSubScript";
})(VerticalAlignment || (VerticalAlignment = {}));
export var FormatId;
(function (FormatId) {
    FormatId[FormatId["Bold"] = 0] = "Bold";
    FormatId[FormatId["Italic"] = 1] = "Italic";
    FormatId[FormatId["Underline"] = 2] = "Underline";
    FormatId[FormatId["Strike"] = 3] = "Strike";
    FormatId[FormatId["Valign"] = 4] = "Valign";
    FormatId[FormatId["FontSize"] = 5] = "FontSize";
    FormatId[FormatId["FontFamily"] = 6] = "FontFamily";
})(FormatId || (FormatId = {}));
function isHighSurrogate(c) { return c >= 0xD800 && c <= 0xDBFF; }
// ---------------------------------------------------------
//   CharFormat
// ---------------------------------------------------------
export class CharFormat {
    m_style = FontStyle.Normal;
    m_valign = VerticalAlignment.AlignNormal;
    m_fontSize = 12.0;
    m_fontFamily = '';
    clone() {
        const f = new CharFormat();
        f.assign(this);
        return f;
    }
    assign(cf) {
        this.m_style = cf.m_style;
        this.m_valign = cf.m_valign;
        this.m_fontSize = cf.m_fontSize;
        this.m_fontFamily = cf.m_fontFamily;
    }
    equals(cf) {
        return cf.style() === this.style()
            && cf.valign() === this.valign()
            && cf.fontSize() === this.fontSize()
            && cf.fontFamily() === this.fontFamily();
    }
    style() { return this.m_style; }
    setStyle(s) { this.m_style = s; }
    bold() { return (this.m_style & FontStyle.Bold) !== 0; }
    italic() { return (this.m_style & FontStyle.Italic) !== 0; }
    underline() { return (this.m_style & FontStyle.Underline) !== 0; }
    strike() { return (this.m_style & FontStyle.Strike) !== 0; }
    setBold(val) { this.setFlag(FontStyle.Bold, val); }
    setItalic(val) { this.setFlag(FontStyle.Italic, val); }
    setUnderline(val) { this.setFlag(FontStyle.Underline, val); }
    setStrike(val) { this.setFlag(FontStyle.Strike, val); }
    setFlag(f, val) { this.m_style = val ? (this.m_style | f) : (this.m_style & ~f); }
    valign() { return this.m_valign; }
    fontSize() { return this.m_fontSize; }
    fontFamily() { return this.m_fontFamily; }
    setValign(val) { this.m_valign = val; }
    setFontSize(val) { this.m_fontSize = val; }
    setFontFamily(val) { this.m_fontFamily = val; }
    formatValue(id) {
        switch (id) {
            case FormatId.Bold: return this.bold();
            case FormatId.Italic: return this.italic();
            case FormatId.Underline: return this.underline();
            case FormatId.Strike: return this.strike();
            case FormatId.Valign: return this.valign();
            case FormatId.FontSize: return this.fontSize();
            case FormatId.FontFamily: return this.fontFamily();
        }
        return undefined;
    }
    setFormatValue(id, val) {
        switch (id) {
            case FormatId.Bold:
                this.setBold(!!val);
                break;
            case FormatId.Italic:
                this.setItalic(!!val);
                break;
            case FormatId.Underline:
                this.setUnderline(!!val);
                break;
            case FormatId.Strike:
                this.setStrike(!!val);
                break;
            case FormatId.Valign:
                this.m_valign = val;
                break;
            case FormatId.FontSize:
                this.m_fontSize = val;
                break;
            case FormatId.FontFamily:
                this.m_fontFamily = val;
                break;
        }
    }
}
// ---------------------------------------------------------
//   TextCursor (format handling only)
// ---------------------------------------------------------
export class TextCursor {
    m_text;
    m_format = new CharFormat();
    m_row = 0;
    m_column = 0;
    m_selectLine = 0; // start of selection
    m_selectColumn = 0;
    m_editing = false;
    constructor(t) {
        this.m_text = t;
    }
    clone(t = this.m_text) {
        const c = new TextCursor(t);
        c.m_format = this.m_format.clone();
        c.m_row = this.m_row;
        c.m_column = this.m_column;
        c.m_selectLine = this.m_selectLine;
        c.m_selectColumn = this.m_selectColumn;
        c.m_editing = this.m_editing;
        return c;
    }
    text() { return this.m_text; }
    hasSelection() { return (this.m_selectLine !== this.m_row) || (this.m_selectColumn !== this.m_column); }
    clearSelection() {
        this.m_selectLine = this.m_row;
        this.m_selectColumn = this.m_column;
    }
    editing() { return this.m_editing; }
    format() { return this.m_format; }
    setFormatObj(f) { this.m_format = f.clone(); }
    row() { return this.m_row; }
    column() { return this.m_column; }
    selectLine() { return this.m_selectLine; }
    selectColumn() { return this.m_selectColumn; }
    setRow(val) { this.m_row = val; }
    setColumn(val) { this.m_column = val; }
    setSelectLine(val) { this.m_selectLine = val; }
    setSelectColumn(val) { this.m_selectColumn = val; }
    init() {
        this.m_format.setFontFamily(this.m_text.propertyDefault(Pid.FONT_FACE));
        this.m_format.setFontSize(this.m_text.propertyDefault(Pid.FONT_SIZE));
        this.m_format.setStyle(this.m_text.propertyDefault(Pid.FONT_STYLE));
        this.m_format.setValign(this.m_text.propertyDefault(Pid.TEXT_SCRIPT_ALIGN));
    }
    curLine() { return this.m_text.ldata().blocks[this.m_row]; }
    setFormat(id, val) {
        if (!this.hasSelection()) {
            if (!this.editing()) {
                this.m_text.selectAll(this);
            }
            else if (this.format().formatValue(id) === val) {
                return;
            }
        }
        this.format().setFormatValue(id, val);
        this.changeSelectionFormat(id, val);
        if (this.hasSelection()) {
            this.m_text.setTextInvalid();
        }
        if (!this.editing()) {
            this.clearSelection();
        }
    }
    changeSelectionFormat(id, val) {
        const ldata = this.m_text.mutldata();
        let [r1, c1, r2, c2] = [this.selectLine(), this.selectColumn(), this.row(), this.column()];
        [r1, c1, r2, c2] = TextBase.sort(r1, c1, r2, c2);
        for (let row = 0; row < ldata.blocks.length; ++row) {
            const t = ldata.blocks[row];
            if (row < r1) {
                continue;
            }
            if (row > r2) {
                break;
            }
            if (row === r1 && r1 === r2) {
                t.changeFormat(id, val, c1, c2 - c1);
            }
            else if (row === r1) {
                t.changeFormat(id, val, c1, t.columns() - c1);
            }
            else if (row === r2) {
                t.changeFormat(id, val, 0, c2);
            }
            else {
                t.changeFormat(id, val, 0, t.columns());
            }
        }
        // C++ calls renderer()->layoutText1() here; the layout is done later in the layout pass
    }
    selectedFragmentsFormat() {
        if (!this.hasSelection() && this.editing()) {
            return this.m_format;
        }
        const ldata = this.m_text.ldata();
        if (ldata.blocks.length === 0) {
            return this.m_format;
        }
        let startRow = this.hasSelection() ? this.m_selectLine : 0;
        let endRow = this.hasSelection() ? this.m_row : ldata.blocks.length - 1;
        let selectionStartCol = this.hasSelection() ? this.m_selectColumn : 0;
        let selectionEndCol = this.hasSelection() ? this.m_column : 1 // corrected below at `endColumn`
        ;
        [startRow, selectionStartCol, endRow, selectionEndCol] = TextBase.sort(startRow, selectionStartCol, endRow, selectionEndCol);
        const tf = ldata.blocks[startRow].fragment(selectionStartCol);
        const resultFormat = tf ? tf.format.clone() : new CharFormat();
        let allBlocksEmpty = true;
        for (let row = startRow; row <= endRow; ++row) {
            const block = ldata.blocks[row];
            if (block.fragments().length === 0) {
                continue;
            }
            allBlocksEmpty = false;
            const startColumn = (row === startRow) ? selectionStartCol : 0;
            const endColumn = (row === endRow && this.hasSelection()) ? selectionEndCol : block.columns();
            let column = 0;
            const isSingleFragment = block.fragments().length === 1;
            for (const fragment of block.fragments()) {
                const fragCols = fragment.columns();
                if (!isSingleFragment) {
                    if (column + fragCols <= startColumn) {
                        column += fragCols;
                        continue;
                    }
                    if (column > 0 && column >= endColumn) {
                        break;
                    }
                }
                resultFormat.setStyle(resultFormat.style() & fragment.format.style());
                if (resultFormat.fontFamily() === 'ScoreText') {
                    resultFormat.setFontFamily(fragment.format.fontFamily());
                }
                if (fragment.format.fontFamily() !== 'ScoreText' && resultFormat.fontFamily() !== fragment.format.fontFamily()) {
                    resultFormat.setFontFamily(TextBase.UNDEFINED_FONT_FAMILY);
                }
                if (resultFormat.fontSize() !== fragment.format.fontSize()) {
                    resultFormat.setFontSize(TextBase.UNDEFINED_FONT_SIZE);
                }
                if (resultFormat.valign() !== fragment.format.valign()) {
                    resultFormat.setValign(VerticalAlignment.AlignUndefined);
                }
                column += fragCols;
            }
        }
        if (!allBlocksEmpty) {
            return resultFormat;
        }
        const defaultFormat = new CharFormat();
        defaultFormat.setStyle(this.m_text.propertyDefault(Pid.FONT_STYLE));
        defaultFormat.setFontFamily(this.m_text.propertyDefault(Pid.FONT_FACE));
        defaultFormat.setFontSize(this.m_text.propertyDefault(Pid.FONT_SIZE));
        defaultFormat.setValign(this.m_text.propertyDefault(Pid.TEXT_SCRIPT_ALIGN));
        return defaultFormat;
    }
    // -----------------------------------------------------------------------------------------------------------------
    //   editing (cursor movement, selection)
    // -----------------------------------------------------------------------------------------------------------------
    /** C++ operator= (the edit data's cursor is the text's cursor; undo commands keep copies) */
    assign(c) {
        this.m_text = c.m_text;
        this.m_format = c.m_format.clone();
        this.m_row = c.m_row;
        this.m_column = c.m_column;
        this.m_selectLine = c.m_selectLine;
        this.m_selectColumn = c.m_selectColumn;
        this.m_editing = c.m_editing;
    }
    startEdit() {
        this.setRow(0);
        this.setColumn(0);
        this.clearSelection();
        this.m_editing = true;
    }
    endEdit() {
        this.setRow(0);
        this.setColumn(0);
        this.clearSelection();
        this.m_editing = false;
    }
    currentPosition() {
        return this.position(this.row(), this.column());
    }
    columns() {
        return this.m_text.ldata().textBlock(this.m_row).columns();
    }
    /** the character at the cursor ('' if none) */
    currentCharacter() {
        const ldata = this.m_text.ldata();
        const t = ldata.blocks[this.row()];
        let s = t.text(this.column(), 1);
        s = TextBase.unEscape(s);
        if (s.length === 0) {
            return '';
        }
        return s[0];
    }
    updateCursorFormat() {
        const ldata = this.m_text.ldata();
        const block = ldata.blocks[this.m_row];
        const col = this.hasSelection() ? this.selectColumn() : this.column();
        // Get format at the LEFT of the cursor position
        const format = block.formatAt(Math.max(col - 1, 0));
        if (!format) {
            this.init();
        }
        else {
            this.setFormatObj(format);
        }
    }
    cursorRect() {
        const tline = this.curLine();
        const fragment = tline.fragment(this.column());
        const font = fragment ? fragment.font(this.m_text) : this.m_text.font();
        if (fragment && font.type() === FontType.MusicSymbol) {
            // Ensure the cursor height matches that of the associated text font
            const textFontId = font.family() + ' Text';
            font.setFamily(textFontId, FontType.MusicSymbolText);
            font.setPointSizeF(fragment.format.fontSize());
        }
        const ascent = FontMetrics.ascent(font);
        const h = ascent;
        const x = tline.xpos(this.column(), this.m_text);
        const y = tline.y() - ascent * 0.9;
        return new RectF(x, y, 4.0, h);
    }
    movePosition(op, mode = TextCursorMoveMode.MoveAnchor, count = 1) {
        for (let i = 0; i < count; i++) {
            switch (op) {
                case TextCursorMoveOperation.Left:
                    if (this.hasSelection() && mode === TextCursorMoveMode.MoveAnchor) {
                        const [r1, c1] = TextBase.sort(this.m_selectLine, this.m_selectColumn, this.m_row, this.m_column);
                        this.clearSelection();
                        this.m_row = r1;
                        this.m_column = c1;
                    }
                    else if (this.m_column === 0) {
                        if (this.m_row === 0) {
                            return false;
                        }
                        --this.m_row;
                        this.m_column = this.curLine().columns();
                    }
                    else {
                        --this.m_column;
                    }
                    break;
                case TextCursorMoveOperation.Right:
                    if (this.hasSelection() && mode === TextCursorMoveMode.MoveAnchor) {
                        const [, , r2, c2] = TextBase.sort(this.m_selectLine, this.m_selectColumn, this.m_row, this.m_column);
                        this.clearSelection();
                        this.m_row = r2;
                        this.m_column = c2;
                    }
                    else if (this.column() >= this.curLine().columns()) {
                        if (this.m_row >= this.m_text.ldata().rows() - 1) {
                            return false;
                        }
                        ++this.m_row;
                        this.m_column = 0;
                    }
                    else {
                        ++this.m_column;
                    }
                    break;
                case TextCursorMoveOperation.Up:
                    if (this.m_row === 0) {
                        return false;
                    }
                    --this.m_row;
                    if (this.m_column > this.curLine().columns()) {
                        this.m_column = this.curLine().columns();
                    }
                    break;
                case TextCursorMoveOperation.Down:
                    if (this.m_row >= this.m_text.ldata().rows() - 1) {
                        return false;
                    }
                    ++this.m_row;
                    if (this.m_column > this.curLine().columns()) {
                        this.m_column = this.curLine().columns();
                    }
                    break;
                case TextCursorMoveOperation.Start:
                    this.m_row = 0;
                    this.m_column = 0;
                    break;
                case TextCursorMoveOperation.End:
                    this.m_row = this.m_text.ldata().rows() - 1;
                    this.m_column = this.curLine().columns();
                    break;
                case TextCursorMoveOperation.StartOfLine:
                    this.m_column = 0;
                    break;
                case TextCursorMoveOperation.EndOfLine:
                    this.m_column = this.curLine().columns();
                    break;
                case TextCursorMoveOperation.WordLeft:
                    if (this.m_column > 0) {
                        --this.m_column;
                        while (this.m_column > 0 && isSpace(this.currentCharacter())) {
                            --this.m_column;
                        }
                        while (this.m_column > 0 && !isSpace(this.currentCharacter())) {
                            --this.m_column;
                        }
                        if (isSpace(this.currentCharacter())) {
                            ++this.m_column;
                        }
                    }
                    break;
                case TextCursorMoveOperation.NextWord: {
                    const cols = this.columns();
                    if (this.m_column < cols) {
                        ++this.m_column;
                        while (this.m_column < cols && !isSpace(this.currentCharacter())) {
                            ++this.m_column;
                        }
                        while (this.m_column < cols && isSpace(this.currentCharacter())) {
                            ++this.m_column;
                        }
                    }
                    break;
                }
                default:
                    return false;
            }
            if (mode === TextCursorMoveMode.MoveAnchor) {
                this.clearSelection();
            }
        }
        this.updateCursorFormat();
        return true;
    }
    moveCursorToEnd() { this.movePosition(TextCursorMoveOperation.End); }
    moveCursorToStart() { this.movePosition(TextCursorMoveOperation.Start); }
    /** C++ doubleClickSelect */
    selectWord() {
        this.clearSelection();
        // if clicked on a space, select surrounding spaces
        // otherwise select surround non-spaces
        const selectSpaces = isSpace(this.currentCharacter());
        //handle double-clicking inside a word
        const startPosition = this.m_column;
        while (this.m_column > 0 && isSpace(this.currentCharacter()) === selectSpaces) {
            --this.m_column;
        }
        if (isSpace(this.currentCharacter()) !== selectSpaces) {
            ++this.m_column;
        }
        this.m_selectColumn = this.m_column;
        this.m_column = startPosition;
        while (this.m_column < this.curLine().columns() && isSpace(this.currentCharacter()) === selectSpaces) {
            ++this.m_column;
        }
        this.updateCursorFormat();
    }
    /** sets the cursor to the canvas position p; returns false if p is not in the text */
    set(p, mode = TextCursorMoveMode.MoveAnchor) {
        const pt = p.minus(this.m_text.canvasPos());
        if (!this.m_text.ldata().bbox().contains(pt)) {
            return false;
        }
        this.m_row = 0;
        const ldata = this.m_text.ldata();
        for (let row = 0; row < ldata.blocks.length; ++row) {
            const l = ldata.blocks[row];
            if (l.y() > pt.y()) {
                this.m_row = row;
                break;
            }
        }
        this.m_column = this.curLine().column(pt.x(), this.m_text);
        if (mode === TextCursorMoveMode.MoveAnchor) {
            this.clearSelection();
        }
        this.updateCursorFormat();
        return true;
    }
    /** return current selection */
    selectedText(withFormat = false) {
        const [r1, c1, r2, c2] = TextBase.sort(this.selectLine(), this.selectColumn(), this.m_row, this.column());
        return this.extractText(r1, c1, r2, c2, withFormat);
    }
    /** return text between (r1,c1) and (r2,c2). */
    extractText(r1, c1, r2, c2, withFormat = false) {
        const tb = this.m_text.ldata().blocks;
        if (r1 === r2) {
            return tb[r1].text(c1, c2 - c1, withFormat);
        }
        let str = tb[r1].text(c1, -1, withFormat) + '\n';
        for (let r = r1 + 1; r < r2; ++r) {
            str += tb[r].text(0, -1, withFormat) + '\n';
        }
        str += tb[r2].text(0, c2, withFormat);
        return str;
    }
    position(row, column) {
        const ldata = this.m_text.ldata();
        let result = 0;
        for (let i = 0; i < row; ++i) {
            result += ldata.blocks[i].columns();
        }
        result += column;
        return result;
    }
}
export var TextCursorMoveOperation;
(function (TextCursorMoveOperation) {
    TextCursorMoveOperation[TextCursorMoveOperation["Start"] = 0] = "Start";
    TextCursorMoveOperation[TextCursorMoveOperation["Up"] = 1] = "Up";
    TextCursorMoveOperation[TextCursorMoveOperation["StartOfLine"] = 2] = "StartOfLine";
    TextCursorMoveOperation[TextCursorMoveOperation["Left"] = 3] = "Left";
    TextCursorMoveOperation[TextCursorMoveOperation["WordLeft"] = 4] = "WordLeft";
    TextCursorMoveOperation[TextCursorMoveOperation["End"] = 5] = "End";
    TextCursorMoveOperation[TextCursorMoveOperation["Down"] = 6] = "Down";
    TextCursorMoveOperation[TextCursorMoveOperation["EndOfLine"] = 7] = "EndOfLine";
    TextCursorMoveOperation[TextCursorMoveOperation["NextWord"] = 8] = "NextWord";
    TextCursorMoveOperation[TextCursorMoveOperation["Right"] = 9] = "Right";
})(TextCursorMoveOperation || (TextCursorMoveOperation = {}));
export var TextCursorMoveMode;
(function (TextCursorMoveMode) {
    TextCursorMoveMode[TextCursorMoveMode["MoveAnchor"] = 0] = "MoveAnchor";
    TextCursorMoveMode[TextCursorMoveMode["KeepAnchor"] = 1] = "KeepAnchor";
})(TextCursorMoveMode || (TextCursorMoveMode = {}));
export var SelectTextType;
(function (SelectTextType) {
    SelectTextType[SelectTextType["Word"] = 0] = "Word";
    SelectTextType[SelectTextType["All"] = 1] = "All";
})(SelectTextType || (SelectTextType = {}));
/** textbase.h isTextNavigationKey(): Space (without TextEditingControlModifier) and Tab */
export function isTextNavigationKey(key, modifiers) {
    // space + TextEditingControlModifier = insert nonbreaking space, so that's *not* a navigation key
    return (key === 0x20 /* Key_Space */ && modifiers !== TextEditingControlModifier) || key === 0x01000001; /* Key_Tab */
}
/** QChar::isSpace */
function isSpace(c) {
    return c.length > 0 && /\s/.test(c);
}
// ---------------------------------------------------------
//   TextFragment
//    contains a styled text
// ---------------------------------------------------------
export class TextFragment {
    format = new CharFormat();
    pos = new PointF(); // y is relative to TextBlock->y()
    text = '';
    constructor(s = '', cursor) {
        this.text = s;
        if (cursor) {
            this.format = cursor.format().clone();
        }
    }
    clone() {
        const f = new TextFragment(this.text);
        f.format = this.format.clone();
        f.pos = this.pos.clone();
        return f;
    }
    equals(f) { return this.format.equals(f.format) && this.text === f.text; }
    split(column) {
        let idx = 0;
        let col = 0;
        const f = new TextFragment();
        f.format = this.format.clone();
        for (let i = 0; i < this.text.length; ++i) {
            const c = this.text.charCodeAt(i);
            if (col === column) {
                if (idx) {
                    if (idx < this.text.length) {
                        f.text = this.text.substring(idx);
                        this.text = this.text.substring(0, idx);
                    }
                }
                return f;
            }
            ++idx;
            if (isHighSurrogate(c)) {
                continue;
            }
            ++col;
        }
        return f;
    }
    columns() {
        let col = 0;
        for (let i = 0; i < this.text.length; ++i) {
            if (!isHighSurrogate(this.text.charCodeAt(i))) {
                ++col;
            }
        }
        return col;
    }
    changeFormat(id, data) { this.format.setFormatValue(id, data); }
    font(t) {
        const font = new Font();
        let m = this.format.fontSize();
        let spatiumScaling = 0.0;
        if (t.isInstrumentName()) {
            spatiumScaling = t.largestStaffSpatium() / t.defaultSpatium();
        }
        else {
            spatiumScaling = t.spatium() / t.defaultSpatium();
        }
        if (t.sizeIsSpatiumDependent()) {
            m *= spatiumScaling;
        }
        if (this.format.valign() !== VerticalAlignment.AlignNormal) {
            m *= SUBSCRIPT_SIZE;
        }
        let family = '';
        let fontType = FontType.Unknown;
        if (this.format.fontFamily() === 'ScoreText') {
            if (t.hasSymbolScale()) {
                family = engravingFonts().fontByName(t.style().styleSt(Sid.musicalSymbolFont)).family();
                fontType = FontType.MusicSymbol;
                m = DEFAULT_SMUFL_POINT_SIZE();
                m *= t.getProperty(Pid.MUSICAL_SYMBOLS_SCALE);
                if (t.sizeIsSpatiumDependent()) {
                    m *= spatiumScaling;
                }
                if (t.style().styleB(Sid.dynamicsOverrideFont)) {
                    family = engravingFonts().fontByName(t.style().styleSt(Sid.dynamicsFont)).family();
                }
                m *= t.mag();
            }
            else if (t.hasSymbolSize()) {
                family = t.style().styleSt(Sid.musicalTextFont);
                fontType = FontType.MusicSymbolText;
                m = t.getProperty(Pid.MUSIC_SYMBOL_SIZE);
                if (t.sizeIsSpatiumDependent()) {
                    m *= spatiumScaling;
                }
            }
            font.setFamily(family, fontType);
            font.setNoFontMerging(true);
            family = this.resolveFallback(fontType, new FontMetrics(font), family);
        }
        else {
            const useScoreTextOverride = s_scoreTextFontFamilyOverride
                && SCORE_TEXT_FONT_OVERRIDE_TYPES.has(t.textStyleType());
            const requestedFamily = this.format.fontFamily()?.trim() ?? '';
            family = useScoreTextOverride
                ? (s_uploadedScoreTextFontFamilies.has(requestedFamily.toLocaleLowerCase())
                    ? requestedFamily
                    : s_scoreTextFontFamilyOverride)
                : this.format.fontFamily();
            fontType = FontType.Unknown;
            font.setBold(this.format.bold());
            font.setItalic(this.format.italic());
            font.setUnderline(this.format.underline());
            font.setStrike(this.format.strike());
        }
        font.setFamily(family, fontType);
        font.setPointSizeF(m * t.mag());
        return font;
    }
    resolveFallback(fontType, fm, family) {
        const missingChars = [];
        for (const ch of this.text) {
            const v = ch.codePointAt(0);
            if (!fm.inFont(v)) {
                missingChars.push(v);
            }
        }
        if (fontType === FontType.MusicSymbol) {
            const fallbackSymbolFM = new FontMetrics(new Font(FALLBACK_SYMBOL_FONT, FontType.MusicSymbol));
            for (const missingChar of missingChars) {
                if (fallbackSymbolFM.inFont(missingChar)) {
                    return FALLBACK_SYMBOL_FONT;
                }
            }
        }
        else {
            const fallbackSymbolTextFM = new FontMetrics(new Font(FALLBACK_SYMBOLTEXT_FONT, FontType.MusicSymbolText));
            for (const missingChar of missingChars) {
                if (fallbackSymbolTextFM.inFont(missingChar)) {
                    return FALLBACK_SYMBOLTEXT_FONT;
                }
            }
        }
        return family;
    }
}
// ---------------------------------------------------------
//   TextBlock
//    represents a block of formatted text
// ---------------------------------------------------------
export class TextBlock {
    m_fragments = [];
    m_y = 0.0;
    m_lineSpacing = 0.0;
    m_shape = new Shape();
    m_eol = false;
    clone() {
        const b = new TextBlock();
        b.m_fragments = this.m_fragments.map(f => f.clone());
        b.m_y = this.m_y;
        b.m_lineSpacing = this.m_lineSpacing;
        b.m_shape = this.m_shape.clone();
        b.m_eol = this.m_eol;
        return b;
    }
    fragments() { return this.m_fragments; }
    setFragments(f) { this.m_fragments = f; }
    fragmentsWithoutEmpty() { return this.m_fragments.filter(x => x.text.length > 0); }
    shape() { return this.m_shape; }
    /** C++ boundingRect() and boundingRect(col1, col2, t) */
    boundingRect(col1, col2, t) {
        if (col1 === undefined || col2 === undefined || !t) {
            return this.m_shape.bbox();
        }
        const x1 = this.xpos(col1, t);
        const x2 = this.xpos(col2, t);
        const bbox = this.m_shape.bbox();
        return new RectF(x1, bbox.y(), x2 - x1, bbox.height());
    }
    /** Return nearest column for position x. X is in Text coordinate system */
    column(x, t) {
        let col = 0;
        for (const f of this.m_fragments) {
            let idx = 0;
            if (x <= f.pos.x()) {
                return col;
            }
            let px = 0.0;
            for (let i = 0; i < f.text.length; ++i) {
                ++idx;
                if (isHighSurrogate(f.text.charCodeAt(i))) {
                    continue;
                }
                const fm = new FontMetrics(f.font(t));
                const xo = fm.width(f.text.substring(0, idx));
                if (x <= f.pos.x() + px + (xo - px) * 0.5) {
                    return col;
                }
                ++col;
                px = xo;
            }
        }
        return this.columns();
    }
    /** removes the character at column; returns it */
    remove(column, cursor) {
        let col = 0;
        let s = '';
        for (let it = 0; it < this.m_fragments.length; ++it) {
            const f = this.m_fragments[it];
            let idx = 0;
            for (let i = 0; i < f.text.length; ++i) {
                if (col === column) {
                    const c = f.text.charCodeAt(i);
                    if (c >= 0xD800 && c <= 0xDFFF) { // isSurrogate
                        s = f.text.substring(idx, idx + 2);
                        f.text = f.text.substring(0, idx) + f.text.substring(idx + 2);
                    }
                    else {
                        s = f.text.substring(idx, idx + 1);
                        f.text = f.text.substring(0, idx) + f.text.substring(idx + 1);
                    }
                    if (f.text.length === 0) {
                        this.m_fragments.splice(it, 1);
                    }
                    this.simplify();
                    this.insertEmptyFragmentIfNeeded(cursor); // without this, cursorRect can't calculate the y position of the cursor correctly
                    return s;
                }
                ++idx;
                if (isHighSurrogate(f.text.charCodeAt(i))) {
                    continue;
                }
                ++col;
            }
        }
        this.insertEmptyFragmentIfNeeded(cursor); // without this, cursorRect can't calculate the y position of the cursor correctly
        return s;
    }
    simplify() {
        if (this.m_fragments.length < 2) {
            return;
        }
        let fi = 0;
        let i = 1;
        while (i < this.m_fragments.length) {
            const f = this.m_fragments[fi];
            while (i < this.m_fragments.length && this.m_fragments[i].format.equals(f.format)) {
                f.text += this.m_fragments[i].text;
                this.m_fragments.splice(i, 1);
            }
            if (i >= this.m_fragments.length) {
                break;
            }
            fi = i;
            ++i;
        }
    }
    /** C++ remove(int start, int n, TextCursor*) (renamed: no overloads in TS) */
    removeRange(start, n, cursor) {
        if (n === 0) {
            return '';
        }
        let col = 0;
        let s = '';
        for (let i = 0; i < this.m_fragments.length;) {
            let inc = true;
            const f = this.m_fragments[i];
            for (let idx = 0; idx < f.text.length;) {
                let c = f.text[idx];
                if (col === start) {
                    if (isHighSurrogate(c.charCodeAt(0))) {
                        s += c;
                        f.text = f.text.substring(0, idx) + f.text.substring(idx + 1);
                        c = f.text[idx];
                    }
                    s += c;
                    f.text = f.text.substring(0, idx) + f.text.substring(idx + 1);
                    if (f.text.length === 0 && this.m_fragments.length > 1) {
                        this.m_fragments.splice(i, 1);
                        inc = false;
                    }
                    --n;
                    if (n === 0) {
                        this.insertEmptyFragmentIfNeeded(cursor); // without this, cursorRect can't calculate the y position of the cursor correctly
                        return s;
                    }
                    if (!inc) {
                        break;
                    }
                    continue;
                }
                ++idx;
                if (isHighSurrogate(c.charCodeAt(0))) {
                    continue;
                }
                ++col;
            }
            if (inc) {
                ++i;
            }
        }
        this.insertEmptyFragmentIfNeeded(cursor); // without this, cursorRect can't calculate the y position of the cursor correctly
        return s;
    }
    /** splits the block at column: this keeps the text before, the returned block gets the rest */
    split(column, cursor) {
        const tl = new TextBlock();
        let col = 0;
        for (let it = 0; it < this.m_fragments.length; ++it) {
            const f = this.m_fragments[it];
            let idx = 0;
            for (let i = 0; i < f.text.length; ++i) {
                if (col === column) {
                    if (idx) {
                        if (idx < f.text.length) {
                            const tf = new TextFragment(f.text.substring(idx));
                            tf.format = f.format.clone();
                            tl.m_fragments.push(tf);
                            f.text = f.text.substring(0, idx);
                            ++it;
                        }
                    }
                    tl.m_fragments.push(...this.m_fragments.splice(it));
                    if (this.m_fragments.length === 0) {
                        this.insertEmptyFragmentIfNeeded(cursor);
                    }
                    return tl;
                }
                ++idx;
                if (isHighSurrogate(f.text.charCodeAt(i))) {
                    continue;
                }
                ++col;
            }
        }
        const tf = new TextFragment('');
        if (this.m_fragments.length > 0) {
            tf.format = this.m_fragments[this.m_fragments.length - 1].format.clone();
        }
        else {
            this.insertEmptyFragmentIfNeeded(cursor);
        }
        tl.m_fragments.push(tf);
        return tl;
    }
    columns() {
        let col = 0;
        for (const f of this.m_fragments) {
            col += f.columns();
        }
        return col;
    }
    insert(cursor, s) {
        this.removeEmptyFragment(); // since we are going to write text, we don't need an empty fragment to hold format info. if such exists, delete it
        const [i, rcol, ridx] = this.fragmentIdx(cursor.column());
        if (i < this.m_fragments.length) {
            const f = this.m_fragments[i];
            if (!f.format.equals(cursor.format())) {
                if (rcol === 0) {
                    this.m_fragments.splice(i, 0, new TextFragment(s, cursor));
                }
                else {
                    const f2 = f.split(rcol);
                    this.m_fragments.splice(i + 1, 0, new TextFragment(s, cursor), f2);
                }
            }
            else {
                f.text = f.text.substring(0, ridx) + s + f.text.substring(ridx);
            }
        }
        else {
            const last = this.m_fragments[this.m_fragments.length - 1];
            if (last && last.format.equals(cursor.format())) {
                last.text += s;
            }
            else {
                this.m_fragments.push(new TextFragment(s, cursor));
            }
        }
    }
    /** used to preserve the Font size of the line (font info is held in TextFragments, see PR #5881) */
    insertEmptyFragmentIfNeeded(cursor) {
        if (this.m_fragments.length === 0 || this.m_fragments[0].text.length === 0) {
            this.m_fragments.unshift(new TextFragment('', cursor));
        }
    }
    removeEmptyFragment() {
        if (this.m_fragments.length > 0 && this.m_fragments[0].text.length === 0) {
            this.m_fragments.pop(); // sic, same as C++
        }
    }
    /** returns [fragment index, column in fragment, string index in fragment] */
    fragmentIdx(column) {
        let col = 0;
        let rcol = 0;
        let ridx = 0;
        for (let it = 0; it < this.m_fragments.length; ++it) {
            rcol = 0;
            ridx = 0;
            const text = this.m_fragments[it].text;
            for (let i = 0; i < text.length; ++i) {
                if (col === column) {
                    return [it, rcol, ridx];
                }
                ++ridx;
                if (isHighSurrogate(text.charCodeAt(i))) {
                    continue;
                }
                ++col;
                ++rcol;
            }
        }
        return [this.m_fragments.length, rcol, ridx];
    }
    fragment(column) {
        if (this.m_fragments.length === 0) {
            return null;
        }
        let col = 0;
        for (const f of this.m_fragments) {
            for (let i = 0; i < f.text.length; ++i) {
                if (isHighSurrogate(f.text.charCodeAt(i))) {
                    continue;
                }
                if (column === col) {
                    return f;
                }
                ++col;
            }
        }
        if (column === col) {
            return this.m_fragments[this.m_fragments.length - 1];
        }
        return null;
    }
    formatAt(column) {
        const f = this.fragment(column);
        return f ? f.format : null;
    }
    xpos(column, t) {
        let col = 0;
        for (const f of this.m_fragments) {
            if (column === col) {
                return f.pos.x();
            }
            const fm = new FontMetrics(f.font(t));
            let idx = 0;
            for (let i = 0; i < f.text.length; ++i) {
                ++idx;
                if (isHighSurrogate(f.text.charCodeAt(i))) {
                    continue;
                }
                ++col;
                if (column === col) {
                    return f.pos.x() + fm.width(f.text.substring(0, idx));
                }
            }
        }
        return this.m_shape.bbox().x();
    }
    y() { return this.m_y; }
    setY(val) { this.m_y = val; }
    lineSpacing() { return this.m_lineSpacing; }
    setLineSpacing(val) { this.m_lineSpacing = val; }
    eol() { return this.m_eol; }
    setEol(val) { this.m_eol = val; }
    changeFormat(id, data, start, n) {
        let col = 0;
        for (let i = 0; i < this.m_fragments.length; ++i) {
            const f = this.m_fragments[i];
            const columns = f.columns();
            if (start + n <= col) {
                if (columns === 0) {
                    f.changeFormat(id, data);
                }
                break;
            }
            if (start >= col + columns) {
                col += columns;
                continue;
            }
            const endCol = col + columns;
            if ((start <= col) && (start < endCol) && ((start + n) < endCol)) {
                // left
                const nf = f.split(start + n - col);
                f.changeFormat(id, data);
                this.m_fragments.splice(++i, 0, nf);
            }
            else if (start > col && ((start + n) < endCol)) {
                // middle
                const lf = f.split(start + n - col);
                const mf = f.split(start - col);
                mf.changeFormat(id, data);
                this.m_fragments.splice(++i, 0, mf);
                this.m_fragments.splice(++i, 0, lf);
            }
            else if (start > col) {
                // right
                const nf = f.split(start - col);
                nf.changeFormat(id, data);
                this.m_fragments.splice(++i, 0, nf);
            }
            else if (!(id === FormatId.FontFamily && f.format.fontFamily() === 'ScoreText')) {
                // complete fragment (leave the ScoreText family as is)
                f.changeFormat(id, data);
            }
            col = endCol;
        }
    }
    text(col1, len, withFormat = false) {
        let s = '';
        let col = 0;
        const curSize = { v: 0 };
        const curFamily = { v: '' };
        for (const f of this.m_fragments) {
            if (f.text.length === 0) {
                continue;
            }
            if (withFormat) {
                s += TextBase.getHtmlStartTag(f.format.fontSize(), curSize, f.format.fontFamily(), curFamily, f.format.style(), f.format.valign());
            }
            for (let i = 0; i < f.text.length; ++i) {
                const c = f.text.charCodeAt(i);
                if (col >= col1 && (len < 0 || ((col - col1) < len))) {
                    if (f.format.fontFamily() === 'ScoreText' && withFormat) {
                        s += toSymbolXml(c);
                    }
                    else {
                        s += xmlEscape(f.text[i]);
                    }
                }
                if (!isHighSurrogate(c)) {
                    ++col;
                }
            }
            if (withFormat) {
                s += TextBase.getHtmlEndTag(f.format.style(), f.format.valign());
            }
        }
        return s;
    }
}
function toSymbolXml(c) {
    const symId = engravingFonts().fallbackFont().fromCode(c);
    return `<sym>${SymNames.nameForSymId(symId)}</sym>`;
}
function xmlEscape(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function parseStringProperty(s) {
    const i = s.indexOf('"');
    return i >= 0 ? s.substring(0, i) : s;
}
function parseNumProperty(s) {
    return parseFloat(parseStringProperty(s)) || 0;
}
/** helper for genText(): keeps track of the open html tags */
class XmlNesting {
    m_s;
    m_stack = [];
    constructor(m_s) {
        this.m_s = m_s;
    }
    empty() { return this.m_stack.length === 0; }
    pushToken(t) {
        this.m_s.v += `<${t}>`;
        this.m_stack.push(t);
    }
    popToken(t) {
        if (t === undefined) {
            const s = this.m_stack.pop();
            this.m_s.v += `</${s}>`;
            return s;
        }
        const ps = [];
        for (;;) {
            const s = this.popToken();
            if (s === t) {
                break;
            }
            ps.push(s);
        }
        for (const s of ps) {
            this.pushToken(s);
        }
        return t;
    }
}
// ---------------------------------------------------------
//   TextBase
// ---------------------------------------------------------
export class TextBaseLayoutData extends LayoutData {
    blocks = [];
    layoutInvalid = true;
    frame = new RectF();
    highResShape = new Shape();
    rows() { return this.blocks.length; }
    textBlock(i) { return this.blocks[i]; }
}
export class TextBase extends EngravingItem {
    static UNDEFINED_FONT_FAMILY = 'Undefined';
    static UNDEFINED_FONT_SIZE = -1.0;
    m_layoutToParentWidth = false;
    m_isTextLinkedToMaster = true;
    m_align = new Align(AlignH.LEFT, AlignV.TOP);
    m_position = AlignH.LEFT;
    m_frameType = FrameType.NO_FRAME;
    m_textLineSpacing = 1.0;
    m_bgColor = Color.transparent;
    m_frameColor = Color.BLACK;
    m_frameWidth = new Spatium(0.1);
    m_paddingWidth = new Spatium(0.2);
    m_frameRound = new Spatium(0);
    m_text = ''; // cached
    m_textInvalid = true;
    m_textStyleType = TextStyleType.DEFAULT;
    m_symbolSize = 18.0;
    m_symbolScale = 1.0;
    m_cursor;
    m_voiceAssignment = VoiceAssignment.ALL_VOICE_IN_INSTRUMENT;
    m_direction = DirectionV.AUTO;
    m_centerBetweenStaves = AutoOnOff.AUTO;
    m_anchorToEndOfPrevious = false;
    constructor(type, parent, tid = TextStyleType.DEFAULT, f = ElementFlag.NOTHING) {
        super(type, parent, f | ElementFlag.MOVABLE);
        this.m_textStyleType = tid;
        this.m_cursor = new TextCursor(this);
        this.m_cursor.init();
    }
    createLayoutData() { return new TextBaseLayoutData(this); }
    onCloned(original) {
        super.onCloned(original);
        this.m_cursor = original.m_cursor.clone(this);
    }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    isTextLinkedToMaster() { return this.m_isTextLinkedToMaster; }
    isPropertyLinkedToMaster(id) {
        if (propertyGroup(id) === PropertyGroup.TEXT) {
            return this.isTextLinkedToMaster();
        }
        return super.isPropertyLinkedToMaster(id);
    }
    isUnlinkedFromMaster() {
        const parent = this.parentItem();
        if (parent && parent.isUnlinkedFromMaster()) {
            return true;
        }
        return !this.getProperty(Pid.TEXT_LINKED_TO_MASTER) || super.isUnlinkedFromMaster();
    }
    setTextLinkedToMaster(v) { this.m_isTextLinkedToMaster = v; }
    align() { return this.m_align; }
    setAlign(a) { this.m_align = a; }
    position() { return this.m_position; }
    setPosition(val) { this.m_position = val; }
    static plainToXmlText(s) { return xmlEscape(s); }
    /**
     * C++ validateText(String& s): check if s is a valid musescore xml text string; simple bugs are automatically
     * adjusted. Returns the (fixed) text, or null if it is not valid (this is incomplete/experimental)
     */
    static validateText(s) {
        let d = '';
        for (let i = 0; i < s.length; ++i) {
            const c = s[i];
            if (c === '&') {
                const ok = ['amp;', 'lt;', 'gt;', 'quot;'];
                const t = s.substring(i + 1);
                let found = false;
                for (const k of ok) {
                    if (t.startsWith(k)) {
                        d += c + k;
                        i += k.length;
                        found = true;
                        break;
                    }
                }
                if (!found) {
                    d += '&amp;';
                }
            }
            else if (c === '<') {
                const ok = ['b>', '/b>', 'i>', '/i>', 'u>', '/u', 's>', '/s>', 'font ', '/font>', 'sym>', '/sym>', 'sub>', '/sub>',
                    'sup>', '/sup>'];
                const t = s.substring(i + 1);
                let found = false;
                for (const k of ok) {
                    if (t.startsWith(k)) {
                        d += c + k;
                        i += k.length;
                        found = true;
                        break;
                    }
                }
                if (!found) {
                    d += '&lt;';
                }
            }
            else {
                d += c;
            }
        }
        const xml = new XmlReader('<data>' + d + '</data>\n');
        while (xml.readNextStartElement()) {
            // C++ LOGD("  token %d <%s>", int(xml.tokenType()), muPrintable(xml.name().toString()))
        }
        if (!xml.error()) {
            return d;
        }
        return null;
    }
    setPlainText(t) { this.setXmlText(TextBase.plainToXmlText(t)); }
    setXmlText(s) {
        this.m_text = s;
        this.m_textInvalid = false;
        this.mutldata().layoutInvalid = true;
    }
    checkCustomFormatting(s) {
        if (s.includes('<font size')) {
            this.setPropertyFlags(Pid.FONT_SIZE, PropertyFlags.UNSTYLED);
        }
        if (s.includes('<b>') || s.includes('<i>') || s.includes('<u>') || s.includes('<s>')) {
            this.setPropertyFlags(Pid.FONT_STYLE, PropertyFlags.UNSTYLED);
        }
    }
    xmlText() {
        if (!this.m_textInvalid) {
            return this.m_text;
        }
        return this.genTextFrom(this.ldata());
    }
    plainText() {
        let ldata = this.ldata();
        if (ldata.layoutInvalid) {
            ldata = new TextBaseLayoutData(this);
            this.createBlocks(ldata);
        }
        let s = '';
        for (const block of ldata.blocks) {
            for (const f of block.fragments()) {
                s += f.text;
            }
            if (block.eol()) {
                s += '\n';
            }
        }
        return s;
    }
    /**
     * C++ fragmentList(): the text as a single list of TextFragments (used by the MusicXML formatted export to
     * avoid parsing the xml text format). Like C++ every fragment of a block ending a line gets a newline.
     */
    fragmentList() {
        let ldata = this.ldata();
        if (ldata.layoutInvalid) {
            // C++ creates the blocks of a temporary clone to avoid side effects
            ldata = new TextBaseLayoutData(this);
            this.createBlocks(ldata);
        }
        const res = [];
        for (const block of ldata.blocks) {
            for (const f of block.fragments()) {
                const c = f.clone();
                res.push(c);
                if (block.eol()) {
                    c.text += '\n';
                }
            }
        }
        return res;
    }
    resetFormatting() {
        this.cursor().format().setFontFamily(this.propertyDefault(Pid.FONT_FACE));
        this.cursor().format().setFontSize(this.propertyDefault(Pid.FONT_SIZE));
        this.cursor().format().setStyle(this.propertyDefault(Pid.FONT_STYLE));
        this.cursor().format().setValign(VerticalAlignment.AlignNormal);
    }
    lineSpacing() { return this.fontMetrics().lineSpacing(); }
    lineHeight() { return this.fontMetrics().height(); }
    baseLine() { return this.fontMetrics().ascent(); }
    empty() { return this.xmlText().length === 0; }
    clear() { this.setXmlText(''); }
    fontStyle() { return this.m_cursor.format().style(); }
    family() { return this.m_cursor.format().fontFamily(); }
    size() { return this.m_cursor.format().fontSize(); }
    setFontStyle(val) {
        this.m_cursor.setFormat(FormatId.Bold, (val & FontStyle.Bold) !== 0);
        this.m_cursor.setFormat(FormatId.Italic, (val & FontStyle.Italic) !== 0);
        this.m_cursor.setFormat(FormatId.Underline, (val & FontStyle.Underline) !== 0);
        this.m_cursor.setFormat(FormatId.Strike, (val & FontStyle.Strike) !== 0);
    }
    setFamily(val) { this.m_cursor.setFormat(FormatId.FontFamily, val); }
    setSize(val) { this.m_cursor.setFormat(FormatId.FontSize, val); }
    setBold(val) { this.setFontStyle(val ? (this.fontStyle() | FontStyle.Bold) : (this.fontStyle() & ~FontStyle.Bold)); }
    setItalic(val) {
        this.setFontStyle(val ? (this.fontStyle() | FontStyle.Italic) : (this.fontStyle() & ~FontStyle.Italic));
    }
    setUnderline(val) {
        this.setFontStyle(val ? (this.fontStyle() | FontStyle.Underline) : (this.fontStyle() & ~FontStyle.Underline));
    }
    setStrike(val) {
        this.setFontStyle(val ? (this.fontStyle() | FontStyle.Strike) : (this.fontStyle() & ~FontStyle.Strike));
    }
    bold() { return (this.fontStyle() & FontStyle.Bold) !== 0; }
    italic() { return (this.fontStyle() & FontStyle.Italic) !== 0; }
    underline() { return (this.fontStyle() & FontStyle.Underline) !== 0; }
    strike() { return (this.fontStyle() & FontStyle.Strike) !== 0; }
    anchorToEndOfPrevious() { return this.m_anchorToEndOfPrevious; }
    setAnchorToEndOfPrevious(v) { this.m_anchorToEndOfPrevious = v; }
    allowTimeAnchor() { return this.hasParentSegment(); }
    hasParentSegment() { return !!this.explicitParent() && this.parent().isSegment(); }
    selectAll(cursor) {
        const ldata = this.ldata();
        if (ldata.blocks.length === 0) {
            return;
        }
        cursor.setSelectColumn(0);
        cursor.setSelectLine(0);
        cursor.setRow(ldata.rows() - 1);
        cursor.setColumn(cursor.curLine().columns());
    }
    static isSorted(r1, c1, r2, c2) {
        if (r1 === r2) {
            return c1 <= c2;
        }
        return r1 < r2;
    }
    /** C++ sorts the references in place; here the sorted values are returned */
    static sort(r1, c1, r2, c2) {
        if (!TextBase.isSorted(r1, c1, r2, c2)) {
            return [r2, c2, r1, c1];
        }
        return [r1, c1, r2, c2];
    }
    static unEscape(s) {
        return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&apos;/g, '\'')
            .replace(/&quot;/g, '"');
    }
    static escape(s) {
        return s.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/&/g, '&amp;').replace(/'/g, '&apos;')
            .replace(/"/g, '&quot;');
    }
    subtype() { return this.textStyleType(); }
    font() {
        let m = this.size();
        if (this.sizeIsSpatiumDependent()) {
            m *= this.spatium() / this.defaultSpatium();
        }
        const f = new Font(this.family(), FontType.Unknown);
        f.setPointSizeF(m);
        f.setBold(this.bold());
        f.setItalic(this.italic());
        if (this.underline()) {
            f.setUnderline(this.underline());
        }
        if (this.strike()) {
            f.setStrike(this.strike());
        }
        return f;
    }
    fontMetrics() { return new FontMetrics(this.font()); }
    cursor() { return this.m_cursor; }
    setTextInvalid() { this.m_textInvalid = true; }
    isTextInvalid() { return this.m_textInvalid; }
    hasFrame() { return this.m_frameType !== FrameType.NO_FRAME; }
    circle() { return this.m_frameType === FrameType.CIRCLE; }
    square() { return this.m_frameType === FrameType.SQUARE; }
    textStyleType() { return this.m_textStyleType; }
    setTextStyleType(id) { this.m_textStyleType = id; }
    textColor(opt = {}) { return this.curColor(opt); }
    frameType() { return this.m_frameType; }
    setFrameType(val) { this.m_frameType = val; }
    textLineSpacing() { return this.m_textLineSpacing; }
    setTextLineSpacing(val) { this.m_textLineSpacing = val; }
    bgColor() { return this.m_bgColor; }
    setBgColor(val) { this.m_bgColor = val; }
    frameColor() { return this.m_frameColor; }
    setFrameColor(val) { this.m_frameColor = val; }
    frameWidth() { return this.m_frameWidth; }
    setFrameWidth(val) { this.m_frameWidth = val; }
    paddingWidth() { return this.m_paddingWidth; }
    setPaddingWidth(val) { this.m_paddingWidth = val; }
    frameRound() { return this.m_frameRound; }
    setFrameRound(val) { this.m_frameRound = val; }
    layoutToParentWidth() { return this.m_layoutToParentWidth; }
    setVoiceAssignment(v) { this.m_voiceAssignment = v; }
    voiceAssignment() { return this.m_voiceAssignment; }
    setDirection(v) { this.m_direction = v; }
    direction() { return this.m_direction; }
    setCenterBetweenStaves(v) { this.m_centerBetweenStaves = v; }
    centerBetweenStaves() { return this.m_centerBetweenStaves; }
    symbolSize() { return this.m_symbolSize; }
    setSymbolSize(v) { this.m_symbolSize = v; }
    symbolScale() { return this.m_symbolScale; }
    setSymbolScale(v) { this.m_symbolScale = v; }
    hasSymbolScale() {
        const p = this.parent();
        return this.isDynamic()
            || this.isStringTunings()
            || this.isPlayTechAnnotation()
            || (this.isHarpPedalDiagram() && this.isDiagram())
            || (!!p && p.isOttavaSegment())
            || (!!p && p.isTuplet())
            || (!!p && p.isPedalSegment());
    }
    hasSymbolSize() { return !this.hasSymbolScale(); }
    // ---------------------------------------------------------
    //   createBlocks
    //    create text blocks from the xml text
    // ---------------------------------------------------------
    insertChar(cursor, code, ldata) {
        if (cursor.row() >= ldata.blocks.length) {
            ldata.blocks.push(new TextBlock());
        }
        if (code === 0x09 /* \t */) {
            code = 0x20;
        }
        if (cursor.row() < ldata.blocks.length) {
            ldata.blocks[cursor.row()].insert(cursor, String.fromCodePoint(code));
        }
        cursor.setColumn(cursor.column() + 1);
        cursor.clearSelection();
    }
    createBlocks(ldata = this.mutldata()) {
        ldata.blocks = [];
        const cursor = this.m_cursor.clone();
        cursor.setRow(0);
        cursor.setColumn(0);
        let state = 0;
        let token = '';
        let sym = '';
        let symState = false;
        const text = this.m_text;
        for (let i = 0; i < text.length; i++) {
            const c = text[i];
            if (state === 0) {
                if (c === '<') {
                    state = 1;
                    token = '';
                }
                else if (c === '&') {
                    state = 2;
                    token = '';
                }
                else if (c === '\n') {
                    if (ldata.rows() <= cursor.row()) {
                        ldata.blocks.push(new TextBlock());
                    }
                    if (cursor.row() < ldata.rows()) {
                        if (ldata.blocks[cursor.row()].fragments().length === 0) {
                            ldata.blocks[cursor.row()].insertEmptyFragmentIfNeeded(cursor); // used to preserve the Font size of the line (font info is held in TextFragments, see PR #5881)
                        }
                        ldata.blocks[cursor.row()].setEol(true);
                    }
                    cursor.setRow(cursor.row() + 1);
                    cursor.setColumn(0);
                    if (ldata.rows() <= cursor.row()) {
                        ldata.blocks.push(new TextBlock());
                    }
                    if (cursor.row() < ldata.rows()) {
                        if (ldata.blocks[cursor.row()].fragments().length === 0) {
                            ldata.blocks[cursor.row()].insertEmptyFragmentIfNeeded(cursor); // an empty fragment may be needed on either side of the newline
                        }
                    }
                }
                else if (symState) {
                    sym += c;
                }
                else {
                    const code = text.codePointAt(i);
                    if (code > 0xFFFF) {
                        i++;
                    }
                    this.insertChar(cursor, code, ldata);
                }
            }
            else if (state === 1) {
                if (c === '>') {
                    state = 0;
                    this.prepareFormatCursor(token, cursor);
                    if (token === 'sym') {
                        symState = true;
                        sym = '';
                    }
                    else if (token === '/sym') {
                        symState = false;
                        const id = SymNames.symIdByName(sym);
                        if (id !== SymId.noSym) {
                            const fmt = cursor.format().clone(); // save format
                            const code = id === SymId.space ? 0x20 : engravingFonts().fallbackFont().symCode(id);
                            cursor.format().setFontFamily('ScoreText');
                            this.insertChar(cursor, code, ldata);
                            cursor.setFormatObj(fmt); // restore format
                        }
                    }
                }
                else {
                    token += c;
                }
            }
            else if (state === 2) {
                if (c === ';') {
                    state = 0;
                    if (token === 'lt') {
                        this.insertChar(cursor, 0x3C, ldata);
                    }
                    else if (token === 'gt') {
                        this.insertChar(cursor, 0x3E, ldata);
                    }
                    else if (token === 'amp') {
                        this.insertChar(cursor, 0x26, ldata);
                    }
                    else if (token === 'quot') {
                        this.insertChar(cursor, 0x22, ldata);
                    }
                    else if (token.startsWith('#')) {
                        // numeric character references are resolved by the xml reader in C++
                        const code = token[1] === 'x' ? parseInt(token.substring(2), 16) : parseInt(token.substring(1), 10);
                        if (!isNaN(code)) {
                            this.insertChar(cursor, code, ldata);
                        }
                    }
                }
                else {
                    token += c;
                }
            }
        }
        if (ldata.blocks.length === 0) {
            ldata.blocks.push(new TextBlock());
        }
        ldata.layoutInvalid = false;
    }
    prepareFormat(token, format) {
        if (token === 'b') {
            format.setBold(true);
            return true;
        }
        else if (token === '/b') {
            format.setBold(false);
        }
        else if (token === 'i') {
            format.setItalic(true);
            return true;
        }
        else if (token === '/i') {
            format.setItalic(false);
        }
        else if (token === 'u') {
            format.setUnderline(true);
            return true;
        }
        else if (token === '/u') {
            format.setUnderline(false);
        }
        else if (token === 's') {
            format.setStrike(true);
            return true;
        }
        else if (token === '/s') {
            format.setStrike(false);
        }
        else if (token === 'sub') {
            format.setValign(VerticalAlignment.AlignSubScript);
        }
        else if (token === '/sub') {
            format.setValign(VerticalAlignment.AlignNormal);
        }
        else if (token === 'sup') {
            format.setValign(VerticalAlignment.AlignSuperScript);
        }
        else if (token === '/sup') {
            format.setValign(VerticalAlignment.AlignNormal);
        }
        else if (token.startsWith('font ')) {
            const remainder = token.substring(5);
            if (remainder.startsWith('size="')) {
                format.setFontSize(parseNumProperty(remainder.substring(6)));
                return true;
            }
            else if (remainder.startsWith('face="')) {
                let face = parseStringProperty(remainder.substring(6));
                face = TextBase.unEscape(face);
                format.setFontFamily(face);
                return true;
            }
        }
        return false;
    }
    prepareFormatCursor(token, cursor) {
        if (this.prepareFormat(token, cursor.format()) && cursor.format().fontFamily() !== this.propertyDefault(Pid.FONT_FACE)) {
            this.setPropertyFlags(Pid.FONT_FACE, PropertyFlags.UNSTYLED);
        }
    }
    layoutFrame(ldata = this.mutldata()) {
        if (ldata.bbox().width() <= 1.0 || ldata.bbox().height() < 1.0) { // or bbox.width() <= 1.0
            // this does not work for Harmony:
            const fm = new FontMetrics(this.font());
            const ch = fm.ascent();
            const cw = fm.width('n');
            ldata.frame = new RectF(0.0, -ch, cw, ch);
        }
        else {
            ldata.frame = ldata.bbox().clone();
        }
        if (this.square()) {
            // make sure width >= height
            if (ldata.frame.height() > ldata.frame.width()) {
                const w = ldata.frame.height() - ldata.frame.width();
                ldata.frame.adjust(-w * 0.5, 0.0, w * 0.5, 0.0);
            }
        }
        else if (this.circle()) {
            if (ldata.frame.width() > ldata.frame.height()) {
                ldata.frame.setTop(ldata.frame.y() + (ldata.frame.width() - ldata.frame.height()) * -0.5);
                ldata.frame.setHeight(ldata.frame.width());
            }
            else {
                ldata.frame.setLeft(ldata.frame.x() + (ldata.frame.height() - ldata.frame.width()) * -0.5);
                ldata.frame.setWidth(ldata.frame.height());
            }
        }
        const sp = this.spatium();
        // C++ computes frameWidth() * .5f in float precision
        let w = (this.paddingWidth().val() + Math.fround(this.frameWidth().val() * Math.fround(0.5))) * sp;
        ldata.frame.adjust(-w, -w, w, w);
        w = 0.5 * this.frameWidth().val() * sp;
        ldata.setBbox(ldata.frame.adjusted(-w, -w, w, w));
    }
    // ---------------------------------------------------------
    //   genText
    // ---------------------------------------------------------
    genTextFrom(ldata) {
        const text = { v: '' };
        const xmlNesting = new XmlNesting(text);
        let fmt = new CharFormat();
        fmt.setFontFamily(this.propertyDefault(Pid.FONT_FACE));
        fmt.setFontSize(this.propertyDefault(Pid.FONT_SIZE));
        fmt.setStyle(this.propertyDefault(Pid.FONT_STYLE));
        let bold_ = false;
        let italic_ = false;
        let underline_ = false;
        let strike_ = false;
        for (const block of ldata.blocks) {
            for (const f of block.fragments()) {
                if (!f.format.bold() && fmt.bold()) {
                    bold_ = true;
                }
                if (!f.format.italic() && fmt.italic()) {
                    italic_ = true;
                }
                if (!f.format.underline() && fmt.underline()) {
                    underline_ = true;
                }
                if (!f.format.strike() && fmt.strike()) {
                    strike_ = true;
                }
            }
        }
        if (bold_) {
            xmlNesting.pushToken('b');
        }
        if (italic_) {
            xmlNesting.pushToken('i');
        }
        if (underline_) {
            xmlNesting.pushToken('u');
        }
        if (strike_) {
            xmlNesting.pushToken('s');
        }
        for (const block of ldata.blocks) {
            for (const f of block.fragments()) {
                const format = f.format;
                if (fmt.bold() !== format.bold()) {
                    if (format.bold()) {
                        xmlNesting.pushToken('b');
                    }
                    else {
                        xmlNesting.popToken('b');
                    }
                }
                if (fmt.italic() !== format.italic()) {
                    if (format.italic()) {
                        xmlNesting.pushToken('i');
                    }
                    else {
                        xmlNesting.popToken('i');
                    }
                }
                if (fmt.underline() !== format.underline()) {
                    if (format.underline()) {
                        xmlNesting.pushToken('u');
                    }
                    else {
                        xmlNesting.popToken('u');
                    }
                }
                if (fmt.strike() !== format.strike()) {
                    if (format.strike()) {
                        xmlNesting.pushToken('s');
                    }
                    else {
                        xmlNesting.popToken('s');
                    }
                }
                if (format.fontSize() !== fmt.fontSize()) {
                    text.v += `<font size="${format.fontSize()}"/>`;
                }
                if (format.fontFamily() !== 'ScoreText' && format.fontFamily() !== fmt.fontFamily()) {
                    text.v += `<font face="${TextBase.escape(format.fontFamily())}"/>`;
                }
                const va = format.valign();
                const cva = fmt.valign();
                if (cva !== va) {
                    switch (va) {
                        case VerticalAlignment.AlignNormal:
                            xmlNesting.popToken(cva === VerticalAlignment.AlignSuperScript ? 'sup' : 'sub');
                            break;
                        case VerticalAlignment.AlignSuperScript:
                            xmlNesting.pushToken('sup');
                            break;
                        case VerticalAlignment.AlignSubScript:
                            xmlNesting.pushToken('sub');
                            break;
                        default:
                            break;
                    }
                }
                if (format.fontFamily() === 'ScoreText') {
                    for (let i = 0; i < f.text.length; ++i) {
                        text.v += toSymbolXml(f.text.charCodeAt(i));
                    }
                }
                else {
                    text.v += xmlEscape(f.text);
                }
                fmt = format.clone();
            }
            if (block.eol()) {
                text.v += '\n';
            }
        }
        while (!xmlNesting.empty()) {
            xmlNesting.popToken();
        }
        return text.v;
    }
    genText() {
        this.m_text = this.genTextFrom(this.ldata());
        this.m_textInvalid = false;
    }
    static getHtmlStartTag(newSize, curSize, newFamily, curFamily, style, vAlign) {
        let s = '';
        if (Math.abs(newSize - curSize.v) > 0.1) {
            curSize.v = newSize;
            s += `<font size="${newSize}"/>`;
        }
        if (newFamily !== curFamily.v && newFamily !== 'ScoreText') {
            curFamily.v = newFamily;
            s += `<font face="${newFamily}"/>`;
        }
        if (style & FontStyle.Bold) {
            s += '<b>';
        }
        if (style & FontStyle.Italic) {
            s += '<i>';
        }
        if (style & FontStyle.Underline) {
            s += '<u>';
        }
        if (style & FontStyle.Strike) {
            s += '<s>';
        }
        if (vAlign === VerticalAlignment.AlignSubScript) {
            s += '<sub>';
        }
        else if (vAlign === VerticalAlignment.AlignSuperScript) {
            s += '<sup>';
        }
        return s;
    }
    static getHtmlEndTag(style, vAlign) {
        let s = '';
        if (vAlign === VerticalAlignment.AlignSubScript) {
            s += '</sub>';
        }
        else if (vAlign === VerticalAlignment.AlignSuperScript) {
            s += '</sup>';
        }
        if (style & FontStyle.Strike) {
            s += '</s>';
        }
        if (style & FontStyle.Underline) {
            s += '</u>';
        }
        if (style & FontStyle.Italic) {
            s += '</i>';
        }
        if (style & FontStyle.Bold) {
            s += '</b>';
        }
        return s;
    }
    hasCustomFormatting() {
        const fmt = new CharFormat();
        fmt.setFontFamily(this.family());
        fmt.setFontSize(this.size());
        fmt.setStyle(this.fontStyle());
        fmt.setValign(VerticalAlignment.AlignNormal);
        for (const block of this.ldata().blocks) {
            for (const f of block.fragments()) {
                if (f.text.length === 0) { // skip empty fragments, not to
                    continue; // insert extra HTML formatting
                }
                const format = f.format;
                if (fmt.style() !== format.style() || format.fontSize() !== fmt.fontSize()
                    || format.fontFamily() !== fmt.fontFamily() || fmt.valign() !== format.valign()) {
                    return true;
                }
            }
        }
        return false;
    }
    // ---------------------------------------------------------
    //   properties
    // ---------------------------------------------------------
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.TEXT_STYLE: return this.textStyleType();
            case Pid.FONT_FACE: return this.m_cursor.selectedFragmentsFormat().fontFamily();
            case Pid.FONT_SIZE: return this.m_cursor.selectedFragmentsFormat().fontSize();
            case Pid.FONT_STYLE: return this.m_cursor.selectedFragmentsFormat().style();
            case Pid.TEXT_LINE_SPACING: return this.textLineSpacing();
            case Pid.FRAME_TYPE: return this.frameType();
            case Pid.FRAME_WIDTH: return this.frameWidth();
            case Pid.FRAME_PADDING: return this.paddingWidth();
            case Pid.FRAME_ROUND: return this.frameRound();
            case Pid.FRAME_FG_COLOR: return this.frameColor();
            case Pid.FRAME_BG_COLOR: return this.bgColor();
            case Pid.ALIGN: return this.align();
            case Pid.POSITION: return this.position();
            case Pid.TEXT_SCRIPT_ALIGN: return this.m_cursor.selectedFragmentsFormat().valign();
            case Pid.TEXT: return this.xmlText();
            case Pid.TEXT_LINKED_TO_MASTER: return this.isTextLinkedToMaster();
            case Pid.DIRECTION: return this.direction();
            case Pid.CENTER_BETWEEN_STAVES: return this.centerBetweenStaves();
            case Pid.VOICE_ASSIGNMENT: return this.voiceAssignment();
            case Pid.MUSIC_SYMBOL_SIZE: return this.symbolSize();
            case Pid.MUSICAL_SYMBOLS_SCALE: return this.symbolScale();
            default:
                return super.getProperty(propertyId);
        }
    }
    setProperty(pid, v) {
        if (this.m_textInvalid && this.ldata().isValid()) {
            this.genText();
        }
        let rv = true;
        switch (pid) {
            case Pid.COLOR:
                if (this.color().equals(this.frameColor())) {
                    this.setFrameColor(v);
                }
                super.setProperty(pid, v);
                break;
            case Pid.TEXT_STYLE:
                this.initTextStyleType(v);
                break;
            case Pid.FONT_FACE:
                this.setFamily(v);
                break;
            case Pid.FONT_SIZE:
                this.setSize(v);
                break;
            case Pid.FONT_STYLE:
                this.setFontStyle(v);
                break;
            case Pid.TEXT_LINE_SPACING:
                this.setTextLineSpacing(v);
                break;
            case Pid.FRAME_TYPE:
                this.setFrameType(v);
                break;
            case Pid.FRAME_WIDTH:
                this.setFrameWidth(v);
                break;
            case Pid.FRAME_PADDING:
                this.setPaddingWidth(v);
                break;
            case Pid.FRAME_ROUND:
                this.setFrameRound(v);
                break;
            case Pid.FRAME_FG_COLOR:
                this.setFrameColor(v);
                break;
            case Pid.FRAME_BG_COLOR:
                this.setBgColor(v);
                break;
            case Pid.TEXT:
                this.setXmlText(v);
                break;
            case Pid.ALIGN:
                this.setAlign(v);
                break;
            case Pid.POSITION:
                this.setPosition(v);
                break;
            case Pid.TEXT_SCRIPT_ALIGN:
                this.m_cursor.setFormat(FormatId.Valign, v);
                break;
            case Pid.TEXT_LINKED_TO_MASTER:
                if (this.isTextLinkedToMaster() === !!v) {
                    break;
                }
                if (!this.isTextLinkedToMaster()) {
                    this.relinkPropertiesToMaster(PropertyGroup.TEXT);
                }
                this.setTextLinkedToMaster(!!v);
                break;
            case Pid.DIRECTION:
                this.setDirection(v);
                break;
            case Pid.CENTER_BETWEEN_STAVES:
                this.setCenterBetweenStaves(v);
                break;
            case Pid.VOICE_ASSIGNMENT:
                this.setVoiceAssignment(v);
                break;
            case Pid.MUSIC_SYMBOL_SIZE:
                this.setSymbolSize(v);
                break;
            case Pid.MUSICAL_SYMBOLS_SCALE:
                this.setSymbolScale(v);
                break;
            default:
                rv = super.setProperty(pid, v);
                break;
        }
        return rv;
    }
    propertyDefault(id) {
        if (id === Pid.Z) {
            return super.propertyDefault(id);
        }
        if (this.composition()) {
            const v = this.explicitParent().propertyDefault(id);
            if (v !== undefined) {
                return v;
            }
        }
        const sid = this.getPropertyStyle(id);
        if (sid !== Sid.NOSTYLE) {
            return this.styleValue(id, sid);
        }
        switch (id) {
            case Pid.TEXT_STYLE: return TextStyleType.DEFAULT;
            case Pid.TEXT: return '';
            case Pid.TEXT_SCRIPT_ALIGN: return VerticalAlignment.AlignNormal;
            case Pid.TEXT_LINKED_TO_MASTER: return true;
            case Pid.DIRECTION: return DirectionV.AUTO;
            case Pid.CENTER_BETWEEN_STAVES: return AutoOnOff.AUTO;
            case Pid.VOICE_ASSIGNMENT: return VoiceAssignment.ALL_VOICE_IN_INSTRUMENT;
            default:
                for (const p of textStyle(TextStyleType.DEFAULT)) {
                    if (p.pid === id) {
                        return this.styleValue(id, p.sid);
                    }
                }
        }
        return super.propertyDefault(id);
    }
    getPropertyFlagsIdx(id) {
        let i = 0;
        for (const p of this.m_elementStyle) {
            if (p.pid === id) {
                return i;
            }
            ++i;
        }
        for (const p of textStyle(this.textStyleType())) {
            if (p.pid === id) {
                return i;
            }
            ++i;
        }
        return -1;
    }
    offsetSid() {
        const defaultTid = this.propertyDefault(Pid.TEXT_STYLE);
        if (this.textStyleType() !== defaultTid) {
            return Sid.NOSTYLE;
        }
        const above = this.placeAbove();
        switch (this.textStyleType()) {
            case TextStyleType.DYNAMICS: return above ? Sid.dynamicsPosAbove : Sid.dynamicsPosBelow;
            case TextStyleType.EXPRESSION: return above ? Sid.expressionPosAbove : Sid.expressionPosBelow;
            case TextStyleType.LYRICS_ODD:
            case TextStyleType.LYRICS_EVEN: return above ? Sid.lyricsPosAbove : Sid.lyricsPosBelow;
            case TextStyleType.REHEARSAL_MARK: return above ? Sid.rehearsalMarkPosAbove : Sid.rehearsalMarkPosBelow;
            case TextStyleType.STAFF: return above ? Sid.staffTextPosAbove : Sid.staffTextPosBelow;
            case TextStyleType.STICKING: return above ? Sid.stickingPosAbove : Sid.stickingPosBelow;
            case TextStyleType.SYSTEM: return above ? Sid.systemTextPosAbove : Sid.systemTextPosBelow;
            case TextStyleType.TEMPO: return above ? Sid.tempoPosAbove : Sid.tempoPosBelow;
            case TextStyleType.MEASURE_NUMBER: return above ? Sid.measureNumberPosAbove : Sid.measureNumberPosBelow;
            case TextStyleType.MEASURE_NUMBER_ALTERNATE:
                return above ? Sid.measureNumberAlternatePosAbove : Sid.measureNumberAlternatePosBelow;
            case TextStyleType.MMREST_RANGE: return above ? Sid.mmRestRangePosAbove : Sid.mmRestRangePosBelow;
            default:
                break;
        }
        return Sid.NOSTYLE;
    }
    getPropertyStyle(id) {
        if (id === Pid.OFFSET) {
            const sid = this.offsetSid();
            if (sid !== Sid.NOSTYLE) {
                return sid;
            }
        }
        for (const p of this.m_elementStyle) {
            if (p.pid === id) {
                return p.sid;
            }
        }
        for (const p of textStyle(this.textStyleType())) {
            if (p.pid === id) {
                return p.sid;
            }
        }
        return Sid.NOSTYLE;
    }
    styleChanged() {
        let i = 0;
        for (const spp of this.m_elementStyle) {
            if (this.m_propertyFlagsList[i] === PropertyFlags.STYLED) {
                this.setProperty(spp.pid, this.styleValue(spp.pid, this.getPropertyStyle(spp.pid)));
            }
            ++i;
        }
        for (const spp of textStyle(this.textStyleType())) {
            if (this.m_propertyFlagsList[i] === PropertyFlags.STYLED) {
                this.setProperty(spp.pid, this.styleValue(spp.pid, this.getPropertyStyle(spp.pid)));
            }
            ++i;
        }
    }
    initElementStyle(ss) {
        this.m_elementStyle = ss;
        const n = ss.length + textStyle(TextStyleType.DEFAULT).length;
        this.m_propertyFlagsList = new Array(n).fill(PropertyFlags.STYLED);
        for (const p of this.m_elementStyle) {
            this.setProperty(p.pid, this.styleValue(p.pid, p.sid));
        }
        for (const p of textStyle(this.textStyleType())) {
            this.setProperty(p.pid, this.styleValue(p.pid, p.sid));
        }
    }
    initTextStyleType(tid, preserveDifferent = false) {
        if (preserveDifferent) {
            if (this.ldata().layoutInvalid) {
                this.createBlocks();
            }
            const hadCustomFragments = this.hasCustomFormatting();
            this.setTextStyleType(tid);
            for (const p of textStyle(tid)) {
                const isFragmentStyle = p.pid === Pid.FONT_FACE || p.pid === Pid.FONT_SIZE || p.pid === Pid.FONT_STYLE;
                if (isFragmentStyle && hadCustomFragments) {
                    continue;
                }
                if (propertyValueEquals(this.getProperty(p.pid), this.propertyDefault(p.pid))) {
                    this.setProperty(p.pid, this.styleValue(p.pid, p.sid));
                }
            }
            return;
        }
        const TEXT_LINE_PID_MAP = [
            [Pid.FONT_FACE, Pid.BEGIN_FONT_FACE],
            [Pid.FONT_SIZE, Pid.BEGIN_FONT_SIZE],
            [Pid.FONT_STYLE, Pid.BEGIN_FONT_STYLE],
            [Pid.ALIGN, Pid.BEGIN_TEXT_ALIGN],
            [Pid.POSITION, Pid.BEGIN_TEXT_POSITION],
        ];
        const getTextPID = (p) => {
            const isTextLine = !!this.parent() && this.parent().isTextLineBaseSegment();
            for (const [textPid, textLinePid] of TEXT_LINE_PID_MAP) {
                if (p === textLinePid || p === textPid) {
                    return isTextLine ? textLinePid : textPid;
                }
            }
            return p;
        };
        this.setTextStyleType(tid);
        for (const p of textStyle(tid)) {
            this.setProperty(getTextPID(p.pid), this.styleValue(p.pid, p.sid));
        }
    }
    subtypeUserName() {
        return this.score() ? this.score().getTextStyleUserName(this.textStyleType()) : TConv.userNameTextStyleType(this.textStyleType());
    }
    // =================================================================================================================
    //   editing (textbase.cpp; the edit functions of editing/textedit.cpp are added by that module)
    // =================================================================================================================
    /** C++ m_hexState: -1 = not in hex input state */
    m_hexState = -1;
    m_primed = false;
    isPrimed() { return this.m_primed; }
    setPrimed(primed) { this.m_primed = primed; }
    inHexState() { return this.m_hexState >= 0; }
    select(editData, type) {
        switch (type) {
            case SelectTextType.Word:
                this.cursorFromEditData(editData).selectWord();
                break;
            case SelectTextType.All:
                this.selectAll(this.cursorFromEditData(editData));
                break;
        }
    }
    pageRectangle() {
        const p = this.explicitParent();
        if (p && (p.isHBox() || p.isVBox() || p.isTBox())) {
            const box = p;
            const r = box.pageBoundingRect();
            const x = r.x() + box.leftMargin() * DPMM;
            const y = r.y() + box.topMargin() * DPMM;
            const h = r.height() - (box.topMargin() + box.bottomMargin()) * DPMM;
            const w = r.width() - (box.leftMargin() + box.rightMargin()) * DPMM;
            return new RectF(x, y, w, h);
        }
        if (p && p.isPage()) {
            const box = p;
            const r = box.pageBoundingRect();
            const x = r.x() + box.lm();
            const y = r.y() + box.tm();
            const h = r.height() - box.tm() - box.bm();
            const w = r.width() - box.lm() - box.rm();
            return new RectF(x, y, w, h);
        }
        return this.pageBoundingRect();
    }
    dragTo(ed) {
        const cursor = this.cursorFromEditData(ed);
        cursor.set(ed.pos, TextCursorMoveMode.KeepAnchor);
    }
    dragAnchorLines() {
        const result = this.genericDragAnchorLines();
        if (this.layoutToParentWidth() && result.length) {
            const line = result[0];
            line.setP2(line.p2().plus(this.ldata().bbox().topLeft()));
        }
        return result;
    }
    /** set text cursor */
    mousePress(ed) {
        const shift = (ed.modifiers & 0x02000000) !== 0; // ShiftModifier
        if (!this.cursorFromEditData(ed).set(ed.startMove, shift ? TextCursorMoveMode.KeepAnchor : TextCursorMoveMode.MoveAnchor)) {
            return false;
        }
        return true;
    }
    acceptDrop(data) {
        // do not accept the drop if this text element is not being edited
        const eed = data.getData(this);
        if (!eed || eed.type() !== EditDataType.TextEditData) {
            return false;
        }
        const type = data.dropElement.type();
        return type === ElementTypeValue.SYMBOL || type === ElementTypeValue.FSYMBOL;
    }
    drag(ed) {
        const result = super.drag(ed);
        MoveElementAnchors.moveElementAnchorsOnDrag(this, ed);
        return result;
    }
    endDrag(ed) {
        if (this.m_cursor.editing()) {
            return;
        }
        super.endDrag(ed);
    }
    editCut(ed) {
        const ted = ed.getData(this);
        const cursor = this.cursorFromEditData(ed);
        const s = cursor.selectedText(true);
        if (s.length) {
            ted.selectedText = cursor.selectedText(true);
            ed.curGrip = 0; // Grip::START
            ed.key = 0x01000007; // Key_Delete
            ed.s = '';
            this.edit(ed);
        }
    }
    /** store selection as rich and plain text */
    editCopy(ed) {
        const ted = ed.getData(this);
        const cursor = this.cursorFromEditData(ed);
        ted.selectedText = cursor.selectedText(true);
        ted.selectedPlainText = cursor.selectedText(false);
    }
    nudge(ed) {
        const ctrlMod = (ed.modifiers & 0x04000000) !== 0; // ControlModifier
        const step = this.spatium() * (ctrlMod ? MScore.nudgeStep10 : MScore.nudgeStep);
        let addOffset = new PointF();
        switch (ed.key) {
            case 0x01000013: // Key_Up
                addOffset = new PointF(0.0, -step);
                break;
            case 0x01000015: // Key_Down
                addOffset = new PointF(0.0, step);
                break;
            case 0x01000012: // Key_Left
                addOffset = new PointF(-step, 0.0);
                break;
            case 0x01000014: // Key_Right
                addOffset = new PointF(step, 0.0);
                break;
            default:
                return false;
        }
        this.undoChangeProperty(Pid.OFFSET, this.offset().plus(addOffset), PropertyFlags.UNSTYLED);
        return true;
    }
    /** the cursor of the text edit data (the text's own cursor) */
    cursorFromEditData(ed) {
        const ted = ed.getData(this);
        if (!ted) {
            throw new Error('TextBase::cursorFromEditData: no edit data');
        }
        return this.m_cursor;
    }
    accessibleInfo() {
        let rez;
        switch (this.textStyleType()) {
            case TextStyleType.TITLE:
            case TextStyleType.SUBTITLE:
            case TextStyleType.COMPOSER:
            case TextStyleType.LYRICIST:
            case TextStyleType.TRANSLATOR:
            case TextStyleType.MEASURE_NUMBER:
            case TextStyleType.MMREST_RANGE:
                rez = this.translatedSubtypeUserName();
                break;
            default:
                rez = this.translatedTypeUserName();
                break;
        }
        let s = simplified(this.plainText());
        if (s.length > 20) {
            s = s.slice(0, 20);
            s += '…';
        }
        return `${rez}: ${s}`;
    }
}
function propertyValueEquals(a, b) {
    if (a === b) {
        return true;
    }
    if (a && b && typeof a === 'object' && 'equals' in a && typeof a.equals === 'function') {
        return a.equals(b);
    }
    return false;
}
/** QString::simplified: whitespace trimmed, internal whitespace sequences replaced by one space */
export function simplified(s) {
    return s.replace(/\s+/g, ' ').trim();
}
