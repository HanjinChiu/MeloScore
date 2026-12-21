/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/rendering/score/scorerenderer.h/.cpp
 *
 * TODO(port): painting (paintScore/paintItem), layoutTextLineBaseSegment
 */
import { LayoutMode, scoreRendererHooks } from '../../dom/score.js';
import { chordRestRenderer } from '../../dom/chordrest.js';
import { ldataShapeHooks } from '../../dom/engravingitem.js';
import { anchorsLayoutHooks } from '../../dom/anchors.js';
import { ElementType } from '../../types/types.js';
import { LayoutContext } from './layoutcontext.js';
import { ScoreLayout, ScorePageViewLayout } from './scorelayout.js';
import { TLayout } from './tlayout.js';
import { ChordLayout } from './chordlayout.js';
import { MeasureLayout } from './measurelayout.js';
import { textBaseRenderer } from '../../dom/textbase.js';
import { TextLayout } from './textlayout.js';
import { HarmonyLayout } from './harmonylayout.js';
// the layout uses the undo functions of the editing modules (e.g. Measure.undoGetSegment -> Score.undoAddElement)
import '../../editing/edit.js';
import '../../editing/cmd.js';
export class ScoreRenderer {
    static layoutScore(score, st, et) {
        ScoreLayout.layoutRange(score, st, et);
    }
    static layoutHeadersFooters(score) {
        const ctx = new LayoutContext(score);
        if (!ctx.conf().isMode(LayoutMode.PAGE) && !ctx.conf().isMode(LayoutMode.FLOAT)) {
            return;
        }
        ScorePageViewLayout.layoutHeadersFooters(ctx);
    }
    static layoutItem(item) {
        TLayout.layoutItem(item, new LayoutContext(item.score()));
    }
    static layoutBeam1(item) {
        TLayout.layoutBeam1(item, new LayoutContext(item.score()));
    }
    static layoutStem(item) {
        ChordLayout.layoutStem(item, new LayoutContext(item.score()));
    }
    static layoutText1(item, base = false) {
        const ctx = new LayoutContext(item.score());
        if (base) {
            TextLayout.layoutBaseTextBase1(item);
        }
        else if (item.isHarmony()) {
            HarmonyLayout.layoutHarmony(item, ctx);
        }
        else {
            TextLayout.layoutBaseTextBase1(item);
        }
    }
}
scoreRendererHooks.layoutScore = (score, st, et) => ScoreRenderer.layoutScore(score, st, et);
scoreRendererHooks.layoutItem = (e) => ScoreRenderer.layoutItem(e);
chordRestRenderer.layoutBeam1 = (b) => ScoreRenderer.layoutBeam1(b);
chordRestRenderer.layoutStem = (c) => ScoreRenderer.layoutStem(c);
textBaseRenderer.layoutText1 = (t, base) => ScoreRenderer.layoutText1(t, base);
textBaseRenderer.layoutItem = (e) => ScoreRenderer.layoutItem(e);
// C++ EngravingItem::LayoutData::shape(): "Temporary fix" refilling shapes on access
ldataShapeHooks[ElementType.GUITAR_BEND_SEGMENT] = (item) => TLayout.fillGuitarBendSegmentShape(item);
ldataShapeHooks[ElementType.TRILL_SEGMENT] = (item) => TLayout.fillTrillSegmentShape(item);
ldataShapeHooks[ElementType.TUPLET] = (item) => TLayout.fillTupletShape(item);
// ChordLayout::checkAndFillShape(): "Temporary fix" until the layout order of the elements is figured out
const fillChordRestShape = (item) => ChordLayout.fillShape(item, new LayoutContext(item.score()));
anchorsLayoutHooks.layoutTimeTickAnchors = (measure) => MeasureLayout.layoutTimeTickAnchors(measure, new LayoutContext(measure.score()));
ldataShapeHooks[ElementType.CHORD] = fillChordRestShape;
ldataShapeHooks[ElementType.REST] = fillChordRestShape;
ldataShapeHooks[ElementType.MEASURE_REPEAT] = fillChordRestShape;
ldataShapeHooks[ElementType.MMREST] = fillChordRestShape;
