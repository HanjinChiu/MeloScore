/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/measurerepeatmodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
export class MeasureRepeatModel extends AbstractStyleDialogModel {
    constructor(style) {
        super(style, [
            Sid.measureRepeatNumberPos,
            Sid.mrNumberSeries,
            Sid.oneMeasureRepeatShow1,
            Sid.fourMeasureRepeatShowExtenders,
            Sid.mrNumberEveryXMeasures,
            Sid.mrNumberSeriesWithParentheses,
        ]);
    }
    measureRepeatNumberPos() { return this.styleItem(Sid.measureRepeatNumberPos); }
    mrNumberSeries() { return this.styleItem(Sid.mrNumberSeries); }
    oneMeasureRepeatShow1() { return this.styleItem(Sid.oneMeasureRepeatShow1); }
    fourMeasureRepeatShowExtenders() { return this.styleItem(Sid.fourMeasureRepeatShowExtenders); }
    mrNumberEveryXMeasures() { return this.styleItem(Sid.mrNumberEveryXMeasures); }
    mrNumberSeriesWithParentheses() { return this.styleItem(Sid.mrNumberSeriesWithParentheses); }
}
