/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/tupletcenteringselectormodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
export class TupletCenteringSelectorModel extends AbstractStyleDialogModel {
    constructor(style) {
        super(style, [
            Sid.tupletNumberRythmicCenter,
        ]);
    }
    tupletNumberRythmicCenter() { return this.styleItem(Sid.tupletNumberRythmicCenter); }
}
