/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/indicatoricon.h/.cpp and of SystemLockIndicator (src/engraving/dom/systemlock.h/.cpp).
 * The indicator glyph is an editor-only overlay; MeloScore's read-only viewer does not load its UI icon font.
 */
import { RectF } from '../../framework/draw/types/geometry.js';
import { Font, FontType } from '../../framework/draw/types/font.js';
import { arg, mtrc } from '../../framework/global/translation.js';
import { ElementType } from '../types/types.js';
import { EngravingItem, ElementFlag, LayoutData } from './engravingitem.js';
import { scoreRendererHooks } from './score.js';
/** C++ mscore.h UI_ICONS_DEFAULT_FONT_SIZE */
const UI_ICONS_DEFAULT_FONT_SIZE = 12.0;
export class IndicatorIconLayoutData extends LayoutData {
    rangeRect = new RectF();
}
export class IndicatorIcon extends EngravingItem {
    constructor(type, parent = null, flags = ElementFlag.NOTHING) {
        super(type, parent, flags);
    }
    system() { return this.explicitParent(); }
    createLayoutData() { return new IndicatorIconLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    font() {
        // No editor icon font is bundled in MeloScore. Bravura is a safe registered fallback
        // for this editor-only class; the viewer never enables layout of these UI indicators.
        const font = new Font('Bravura', FontType.Icon);
        font.setPointSizeF(UI_ICONS_DEFAULT_FONT_SIZE * this.magS());
        return font;
    }
    iconCode() { return 0x000; }
    undoChangeProperty(_id, _v, _ps) { } // not editable
}
export class SystemLockIndicator extends IndicatorIcon {
    m_systemLock;
    constructor(parent, m_systemLock) {
        super(ElementType.SYSTEM_LOCK_INDICATOR, parent, ElementFlag.SYSTEM | ElementFlag.GENERATED);
        this.m_systemLock = m_systemLock;
    }
    setSelected(v) {
        super.setSelected(v);
        scoreRendererHooks.layoutItem(this); // (the port's pages have no bsp tree to invalidate)
    }
    systemLock() { return this.m_systemLock; }
    iconCode() { return 0xF487; }
    formatBarsAndBeats() {
        const startMeas = this.systemLock().startMB().no() + 1;
        const endMeas = this.systemLock().endMB().no() + 1;
        return arg(mtrc('engraving', 'Start measure: %1; End measure: %2'), startMeas, endMeas);
    }
}
