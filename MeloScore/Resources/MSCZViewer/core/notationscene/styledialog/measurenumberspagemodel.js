/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/measurenumberspagemodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
import { Notification } from '../../notation/internal/notationundostack.js';
import { TextStyleType } from '../../engraving/types/types.js';
import { TConv } from '../../engraving/types/typesconv.js';
import { TextStylePropertyType, allTextStyles, textStyle } from '../../engraving/style/textstyle.js';
export class MeasureNumbersPageModel extends AbstractStyleDialogModel {
    m_measureNumberPosAboveChanged = new Notification();
    constructor(style) {
        super(style, [
            Sid.showMeasureNumber,
            Sid.showMeasureNumberOne,
            Sid.measureNumberInterval,
            Sid.measureNumberSystem,
            Sid.measureNumberVPlacement,
            Sid.measureNumberHPlacement,
            Sid.measureNumberPlacementMode,
            Sid.measureNumberPosAbove,
            Sid.measureNumberPosBelow,
            Sid.measureNumberAlternatePosBelow,
            Sid.measureNumberAlignToBarline,
            Sid.mmRestShowMeasureNumberRange,
            Sid.mmRestRangeBracketType,
            Sid.mmRestRangePosAbove,
            Sid.mmRestRangePosBelow,
            Sid.mmRestRangeVPlacement,
            Sid.mmRestRangeHPlacement,
            Sid.measureNumberTextStyle,
            Sid.mmRestRangeTextStyle,
        ]);
        for (const textStyleType of allTextStyles()) {
            const style = textStyle(textStyleType);
            const offsetPropertyIdx = TextStylePropertyType.Offset - 1;
            this.addStyleId(style[offsetPropertyIdx].sid);
        }
    }
    showMeasureNumber() { return this.styleItem(Sid.showMeasureNumber); }
    showMeasureNumberOne() { return this.styleItem(Sid.showMeasureNumberOne); }
    measureNumberInterval() { return this.styleItem(Sid.measureNumberInterval); }
    measureNumberSystem() { return this.styleItem(Sid.measureNumberSystem); }
    measureNumberVPlacement() { return this.styleItem(Sid.measureNumberVPlacement); }
    measureNumberHPlacement() { return this.styleItem(Sid.measureNumberHPlacement); }
    measureNumberPlacementMode() { return this.styleItem(Sid.measureNumberPlacementMode); }
    measureNumberAlignToBarline() { return this.styleItem(Sid.measureNumberAlignToBarline); }
    mmRestShowMeasureNumberRange() { return this.styleItem(Sid.mmRestShowMeasureNumberRange); }
    mmRestRangeBracketType() { return this.styleItem(Sid.mmRestRangeBracketType); }
    mmRestRangePosAbove() { return this.styleItem(Sid.mmRestRangePosAbove); }
    mmRestRangePosBelow() { return this.styleItem(Sid.mmRestRangePosBelow); }
    mmRestRangeVPlacement() { return this.styleItem(Sid.mmRestRangeVPlacement); }
    mmRestRangeHPlacement() { return this.styleItem(Sid.mmRestRangeHPlacement); }
    measureNumberTextStyle() { return this.styleItem(Sid.measureNumberTextStyle); }
    mmRestRangeTextStyle() { return this.styleItem(Sid.mmRestRangeTextStyle); }
    measureNumberPosAbove() {
        const textStyleType = this.styleItem(Sid.measureNumberTextStyle).value();
        const ts = textStyle(textStyleType);
        const offsetPropertyIdx = TextStylePropertyType.Offset - 1;
        return this.styleItem(ts[offsetPropertyIdx].sid);
    }
    measureNumberPosBelow() {
        const textStyleType = this.styleItem(Sid.measureNumberTextStyle).value();
        return textStyleType === TextStyleType.MEASURE_NUMBER_ALTERNATE
            ? this.styleItem(Sid.measureNumberAlternatePosBelow)
            : this.styleItem(Sid.measureNumberPosBelow);
    }
    /** the signal measureNumberPosAboveChanged: the text style of measure numbers changed */
    measureNumberPosAboveChanged() { return this.m_measureNumberPosAboveChanged; }
    buildStyleItem(id) {
        const item = super.buildStyleItem(id);
        if (id === Sid.measureNumberTextStyle) {
            item.valueChanged().onNotify(() => this.m_measureNumberPosAboveChanged.notify());
        }
        return item;
    }
    textStyles() {
        const textStyles = [];
        for (const type of allTextStyles()) {
            textStyles.push({ text: TConv.userNameTextStyleType(type).translated(), value: type });
        }
        return textStyles;
    }
}
