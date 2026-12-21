/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/rendering/single/singledraw.h/.cpp: drawing of single elements (palette cells).
 * SingleDraw's functions are copies of TDraw's for most elements; here they delegate to TDraw (which handles
 * elements without staff) and only the differing ones are ported.
 *
 * Deviation: ActionIcon and LayoutBreak are glyphs of the UI icon font and are drawn by the UI (palette/api.ts).
 */
import { Brush, BrushStyle, Pen, PenCapStyle, PenStyle } from '../../../framework/draw/types/drawtypes.js';
import { LineF } from '../../../framework/draw/types/geometry.js';
import { SymId } from '../../types/symid.js';
import { Sid } from '../../style/styledef.js';
import { DirectionV, ElementType } from '../../types/types.js';
import { TDraw } from '../score/tdraw.js';
export class SingleDraw {
    static drawItem(item, painter, opt) {
        switch (item.type()) {
            case ElementType.ACTION_ICON:
            case ElementType.LAYOUT_BREAK:
                // drawn by the UI with the icon font
                break;
            case ElementType.SPACER:
                SingleDraw.drawSpacer(item, painter, opt);
                break;
            case ElementType.NOTEHEAD:
                TDraw.drawSymbol(item, painter, opt);
                break;
            case ElementType.PLAYTECH_ANNOTATION:
            case ElementType.CAPO:
            case ElementType.STICKING:
            case ElementType.HARP_DIAGRAM:
            case ElementType.STRING_TUNINGS:
                TDraw.drawTextBase(item, painter, opt);
                break;
            case ElementType.CHORD_BRACKET:
                SingleDraw.drawChordBracket(item, painter, opt);
                break;
            case ElementType.TAPPING: {
                const text = item.tappingText();
                if (text) {
                    TDraw.drawTextBase(text, painter, opt);
                }
                break;
            }
            case ElementType.TREMOLO_SINGLECHORD:
                SingleDraw.drawTremoloSingleChord(item, painter, opt);
                break;
            case ElementType.TREMOLO_TWOCHORD:
                SingleDraw.drawTremoloTwoChord(item, painter, opt);
                break;
            default:
                TDraw.drawItem(item, painter, opt);
                break;
        }
    }
    static drawChordBracket(item, painter, opt) {
        const ldata = item.ldata();
        const lineWidth = item.style().styleMM(Sid.chordBracketLineWidth);
        painter.setPen(new Pen(item.curColor(opt), lineWidth, PenStyle.SolidLine, PenCapStyle.FlatCap));
        const halfLineWidth = 0.5 * lineWidth;
        const y1 = ldata.bbox().top() + halfLineWidth;
        const y2 = ldata.bbox().bottom() - halfLineWidth;
        const w = item.hookLength().val() * item.spatium();
        if (item.hookPos() !== DirectionV.DOWN) {
            painter.drawLine(new LineF(0.0, y1, w, y1));
        }
        if (item.hookPos() !== DirectionV.UP) {
            painter.drawLine(new LineF(0.0, y2, w, y2));
        }
        const x = halfLineWidth;
        painter.drawLine(new LineF(x, y1, x, y2));
    }
    static drawSpacer(item, painter, opt) {
        painter.setPen(new Pen(item.curColor(opt), item.spatium() * 0.3));
        painter.setBrush(BrushStyle.NoBrush);
        painter.drawPath(item.ldata().path);
    }
    static drawTremoloSingleChord(item, painter, opt) {
        if (item.isBuzzRoll()) {
            painter.setPen(item.curColor(opt));
            item.drawSymbol(SymId.buzzRoll, painter);
        }
        else {
            painter.setBrush(new Brush(item.curColor(opt)));
            painter.setNoPen();
            painter.drawPath(item.path());
        }
        // vertical line (stem)
        const x = 0.0; // bbox().width() * .25
        painter.setPen(new Pen(item.curColor(opt), item.absoluteFromSpatium(item.style().styleS(Sid.stemWidth))));
        const sp = item.spatium();
        if (item.isBuzzRoll()) {
            painter.drawLine(new LineF(x, -sp, x, item.ldata().bbox().bottom() + sp));
        }
        else {
            painter.drawLine(new LineF(x, -sp * 0.5, x, item.path().boundingRect().height() + sp));
        }
    }
    static drawTremoloTwoChord(item, painter, opt) {
        painter.setBrush(new Brush(item.curColor(opt)));
        painter.setNoPen();
        painter.drawPath(item.path());
    }
}
