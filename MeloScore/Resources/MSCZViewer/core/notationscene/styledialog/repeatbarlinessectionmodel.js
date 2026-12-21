/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/repeatbarlinessectionmodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
export class RepeatBarlinesSectionModel extends AbstractStyleDialogModel {
    constructor(style) {
        super(style, [
            Sid.barlineBeforeSigChange,
            Sid.doubleBarlineBeforeKeySig,
            Sid.doubleBarlineBeforeTimeSig,
        ]);
    }
    barlineBeforeSigChange() { return this.styleItem(Sid.barlineBeforeSigChange); }
    doubleBarlineBeforeKeySig() { return this.styleItem(Sid.doubleBarlineBeforeKeySig); }
    doubleBarlineBeforeTimeSig() { return this.styleItem(Sid.doubleBarlineBeforeTimeSig); }
}
