/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of TabDurationSymbol (src/engraving/dom/stafftype.h/.cpp)
 */
import { DurationType, ElementType } from '../types/types.js';
import { ElementFlag, EngravingItem, LayoutData } from './engravingitem.js';
export var TabBeamGrid;
(function (TabBeamGrid) {
    TabBeamGrid[TabBeamGrid["NONE"] = 0] = "NONE";
    TabBeamGrid[TabBeamGrid["INITIAL"] = 1] = "INITIAL";
    TabBeamGrid[TabBeamGrid["MEDIALFINAL"] = 2] = "MEDIALFINAL";
    TabBeamGrid[TabBeamGrid["NUM_OF"] = 3] = "NUM_OF";
})(TabBeamGrid || (TabBeamGrid = {}));
export class TabDurationSymbolLayoutData extends LayoutData {
    beamGrid = TabBeamGrid.NONE; // value for special 'English' grid display
    beamLength = 0.0; // if _grid==MEDIALFINAL, length of the beam toward previous grid element
    beamLevel = 0; // if _grid==MEDIALFINAL, the number of beams
}
export class TabDurationSymbol extends EngravingItem {
    m_tab = null;
    m_text = '';
    m_repeat = false;
    constructor(parent, tab = null, type = DurationType.V_INVALID, dots = 0) {
        super(ElementType.TAB_DURATION_SYMBOL, parent, ElementFlag.NOT_SELECTABLE);
        this.setGenerated(true);
        if (tab) {
            this.setDuration(type, dots, tab);
        }
    }
    createLayoutData() { return new TabDurationSymbolLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    tab() { return this.m_tab; }
    text() { return this.m_text; }
    setDuration(type, dots, tab) {
        this.m_tab = tab;
        this.m_text = tab.durationString(type, dots);
    }
    isRepeat() { return this.m_repeat; }
    setRepeat(val) { this.m_repeat = val; }
}
