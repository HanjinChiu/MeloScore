/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/voltaspagemodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
export class VoltasPageModel extends AbstractStyleDialogModel {
    constructor(style) {
        super(style, [
            Sid.voltaPosAbove,
            Sid.voltaHook,
            Sid.voltaLineWidth,
            Sid.voltaLineStyle,
            Sid.voltaDashLineLen,
            Sid.voltaDashGapLen,
            Sid.voltaAlignStartBeforeKeySig,
            Sid.voltaAlignEndLeftOfBarline,
        ]);
    }
    voltaPosAbove() { return this.styleItem(Sid.voltaPosAbove); }
    voltaHook() { return this.styleItem(Sid.voltaHook); }
    voltaLineWidth() { return this.styleItem(Sid.voltaLineWidth); }
    voltaLineStyle() { return this.styleItem(Sid.voltaLineStyle); }
    voltaDashLineLen() { return this.styleItem(Sid.voltaDashLineLen); }
    voltaDashGapLen() { return this.styleItem(Sid.voltaDashGapLen); }
    voltaAlignStartBeforeKeySig() { return this.styleItem(Sid.voltaAlignStartBeforeKeySig); }
    voltaAlignEndLeftOfBarline() { return this.styleItem(Sid.voltaAlignEndLeftOfBarline); }
}
