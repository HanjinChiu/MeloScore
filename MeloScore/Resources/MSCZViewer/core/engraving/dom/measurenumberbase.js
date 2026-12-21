/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/measurenumberbase.h/.cpp
 */
import { TextStyleType } from '../types/types.js';
import { ElementFlag } from './engravingitem.js';
import { TextBase } from './textbase.js';
export class MeasureNumberBase extends TextBase {
    constructor(type, parent, tid = TextStyleType.DEFAULT) {
        super(type, parent, tid, ElementFlag.ON_STAFF);
    }
    measure() { return this.explicitParent(); }
    positionRelativeToNoteheadRest() { return false; }
}
