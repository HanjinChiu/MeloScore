/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/stemslash.h/.cpp
 */
import { LineF } from '../../framework/draw/types/geometry.js';
import { ElementType } from '../types/types.js';
import { EngravingItem, LayoutData } from './engravingitem.js';
export class StemSlashLayoutData extends LayoutData {
    line = new LineF();
    stemWidth = 0.0;
}
export class StemSlash extends EngravingItem {
    constructor(parent) {
        super(ElementType.STEM_SLASH, parent);
    }
    createLayoutData() { return new StemSlashLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    mag() { return this.parentItem().mag(); }
    chord() { return this.explicitParent(); }
}
