/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/deadslapped.h/.cpp
 */
import { PainterPath } from '../../framework/draw/types/painterpath.js';
import { ElementType } from '../types/types.js';
import { EngravingItem, LayoutData } from './engravingitem.js';
export class DeadSlappedLayoutData extends LayoutData {
    path1 = new PainterPath();
    path2 = new PainterPath();
}
///    This class implements a dead slapped element.
export class DeadSlapped extends EngravingItem {
    constructor(parent) {
        super(ElementType.DEAD_SLAPPED, parent);
    }
    createLayoutData() { return new DeadSlappedLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
}
