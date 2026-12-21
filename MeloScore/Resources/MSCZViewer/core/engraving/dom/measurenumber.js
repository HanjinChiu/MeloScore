/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/measurenumber.h/.cpp
 */
import { ElementType, MeasureNumberPlacement, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { Pid } from './property.js';
import { MeasureNumberBase } from './measurenumberbase.js';
const measureNumberStyle = [
    { sid: Sid.measureNumberVPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.measureNumberMinDistance, pid: Pid.MIN_DISTANCE },
    { sid: Sid.measureNumberTextStyle, pid: Pid.TEXT_STYLE },
];
export class MeasureNumber extends MeasureNumberBase {
    constructor(parent, tid = TextStyleType.MEASURE_NUMBER) {
        super(ElementType.MEASURE_NUMBER, parent, tid);
        this.initElementStyle(measureNumberStyle);
    }
    isSystemObjectBelowBottomStaff() {
        return this.style().styleV(Sid.measureNumberPlacementMode) === MeasureNumberPlacement.BELOW_SYSTEM
            || super.isSystemObjectBelowBottomStaff();
    }
}
