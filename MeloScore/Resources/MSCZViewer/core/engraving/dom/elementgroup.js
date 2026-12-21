/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/elementgroup.h/.cpp
 */
import { RectF } from '../../framework/draw/types/geometry.js';
/** Base class for implementing logic to handle groups of elements together in certain operations. */
export class ElementGroup {
    enabled() { return true; }
}
export class DisabledElementGroup extends ElementGroup {
    enabled() { return false; }
    startDrag(_ed) { }
    drag(_ed) { return new RectF(); }
    endDrag(_ed) { }
}
/** EngravingItem group for single element. */
export class SingleElementGroup extends ElementGroup {
    m_e;
    constructor(m_e) {
        super();
        this.m_e = m_e;
    }
    startDrag(ed) {
        this.m_e.startDrag(ed);
    }
    drag(ed) {
        return this.m_e.drag(ed);
    }
    endDrag(ed) {
        this.m_e.endDrag(ed);
        this.m_e.triggerLayout();
    }
}
