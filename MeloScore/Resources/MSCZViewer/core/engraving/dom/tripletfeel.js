/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/tripletfeel.h/.cpp
 */
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
import { Constants } from '../types/constants.js';
import { ElementType, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { EngravingItem } from './engravingitem.js';
import { Pid } from './property.js';
import { SystemText } from './stafftextbase.js';
export var TripletFeelType;
(function (TripletFeelType) {
    TripletFeelType[TripletFeelType["NONE"] = 0] = "NONE";
    TripletFeelType[TripletFeelType["TRIPLET_8TH"] = 1] = "TRIPLET_8TH";
    TripletFeelType[TripletFeelType["TRIPLET_16TH"] = 2] = "TRIPLET_16TH";
    TripletFeelType[TripletFeelType["DOTTED_8TH"] = 3] = "DOTTED_8TH";
    TripletFeelType[TripletFeelType["DOTTED_16TH"] = 4] = "DOTTED_16TH";
    TripletFeelType[TripletFeelType["SCOTTISH_8TH"] = 5] = "SCOTTISH_8TH";
    TripletFeelType[TripletFeelType["SCOTTISH_16TH"] = 6] = "SCOTTISH_16TH";
})(TripletFeelType || (TripletFeelType = {}));
const tripletFeelStyle = [
    { sid: Sid.subTitleFontSize, pid: Pid.FONT_SIZE }, // TODO: add styles
    { sid: Sid.tempoFontStyle, pid: Pid.FONT_STYLE },
];
const tupletSymbols = new Map([
    [TripletFeelType.TRIPLET_8TH, '%1textBlackNoteShortStem%2'
            + '%1textCont8thBeamShortStem%2'
            + '%1textBlackNoteFrac8thShortStem%2'
            + ' = '
            + '%1textBlackNoteShortStem%2'
            + '%1textTupletBracketStartShortStem%2'
            + '%1textTuplet3ShortStem%2'
            + '%1note8thUp%2'
            + '%1textTupletBracketEndShortStem%2'],
    [TripletFeelType.TRIPLET_16TH, '%1textBlackNoteShortStem%2'
            + '%1textCont16thBeamShortStem%2'
            + '%1textBlackNoteFrac16thShortStem%2'
            + ' = '
            + '%1textBlackNoteShortStem%2'
            + '%1textCont8thBeamShortStem%2'
            + '%1textTuplet3ShortStem%2'
            + '%1textBlackNoteFrac16thShortStem%2'],
    [TripletFeelType.DOTTED_8TH, '%1textBlackNoteShortStem%2'
            + '%1textCont8thBeamShortStem%2'
            + '%1textBlackNoteFrac8thShortStem%2'
            + ' = '
            + '%1textBlackNoteShortStem%2'
            + '%1textCont8thBeamShortStem%2'
            + '%1textAugmentationDot%2'
            + '%1textCont8thBeamShortStem%2'
            + '%1textBlackNoteFrac16thShortStem%2'],
    [TripletFeelType.DOTTED_16TH, '%1textBlackNoteShortStem%2'
            + '%1textCont16thBeamShortStem%2'
            + '%1textBlackNoteFrac16thShortStem%2'
            + ' = '
            + '%1textBlackNoteLongStem%2'
            + '%1textCont16thBeamLongStem%2'
            + '%1textAugmentationDot%2'
            + '%1textCont16thBeamLongStem%2'
            + '%1textBlackNoteFrac32ndLongStem%2'],
    [TripletFeelType.SCOTTISH_8TH, '%1textBlackNoteShortStem%2'
            + '%1textCont8thBeamShortStem%2'
            + '%1textBlackNoteFrac8thShortStem%2'
            + ' = '
            + '%1textBlackNoteShortStem%2'
            + '%1textCont16thBeamShortStem%2'
            + '%1textBlackNoteFrac8thShortStem%2'
            + '%1textAugmentationDot%2'],
    [TripletFeelType.SCOTTISH_16TH, '%1textBlackNoteShortStem%2'
            + '%1textCont16thBeamShortStem%2'
            + '%1textBlackNoteFrac16thShortStem%2'
            + ' = '
            + '%1textBlackNoteLongStem%2'
            + '%1textCont32ndBeamLongStem%2'
            + '%1textBlackNoteFrac16thLongStem%2'
            + '%1textAugmentationDot%2'],
    [TripletFeelType.NONE, '%1textBlackNoteShortStem%2'
            + '%1textCont8thBeamShortStem%2'
            + '%1textBlackNoteFrac8thShortStem%2'
            + ' = '
            + '%1textBlackNoteShortStem%2'
            + '%1textCont8thBeamShortStem%2'
            + '%1textBlackNoteFrac8thShortStem%2'],
]);
const tripletFeelNames = new Map([
    [TripletFeelType.TRIPLET_8TH, new TranslatableString('engraving/tripletfeel', 'Triplet 8th')],
    [TripletFeelType.TRIPLET_16TH, new TranslatableString('engraving/tripletfeel', 'Triplet 16th')],
    [TripletFeelType.DOTTED_8TH, new TranslatableString('engraving/tripletfeel', 'Dotted 8th')],
    [TripletFeelType.DOTTED_16TH, new TranslatableString('engraving/tripletfeel', 'Dotted 16th')],
    [TripletFeelType.SCOTTISH_8TH, new TranslatableString('engraving/tripletfeel', 'Scottish 8th')],
    [TripletFeelType.SCOTTISH_16TH, new TranslatableString('engraving/tripletfeel', 'Scottish 16th')],
    [TripletFeelType.NONE, new TranslatableString('engraving/tripletfeel', 'No triplet feel')],
]);
const eightDivision = 2;
const sixteenthDivision = 4;
const tripletRatio = 66;
const dottedRatio = 75;
const scottishRatio = 25;
const zeroRatio = 0;
export class TripletFeel extends SystemText {
    m_tripletFeelType = TripletFeelType.NONE;
    constructor(parent = null, tripletFillType = TripletFeelType.NONE) {
        super(parent, TextStyleType.SYSTEM, ElementType.TRIPLET_FEEL);
        this.m_tripletFeelType = tripletFillType;
        this.setTripletProperty();
        this.initElementStyle(tripletFeelStyle);
    }
    setTripletProperty() {
        this.setSwing(true);
        switch (this.m_tripletFeelType) {
            case TripletFeelType.TRIPLET_8TH:
                this.setSwingParameters(Constants.DIVISION / eightDivision, tripletRatio);
                break;
            case TripletFeelType.TRIPLET_16TH:
                this.setSwingParameters(Constants.DIVISION / sixteenthDivision, tripletRatio);
                break;
            case TripletFeelType.DOTTED_8TH:
                this.setSwingParameters(Constants.DIVISION / eightDivision, dottedRatio);
                break;
            case TripletFeelType.DOTTED_16TH:
                this.setSwingParameters(Constants.DIVISION / sixteenthDivision, dottedRatio);
                break;
            case TripletFeelType.SCOTTISH_8TH:
                this.setSwingParameters(Constants.DIVISION / eightDivision, scottishRatio);
                break;
            case TripletFeelType.SCOTTISH_16TH:
                this.setSwingParameters(Constants.DIVISION / sixteenthDivision, scottishRatio);
                break;
            case TripletFeelType.NONE:
                this.setSwingParameters(0, zeroRatio);
                break;
        }
        // String::arg(a1, a2): replaces all %1 and %2
        this.setXmlText(tupletSymbols.get(this.m_tripletFeelType)
            .replaceAll('%1', '<sym>staffPosLower3</sym><sym>').replaceAll('%2', '</sym>'));
    }
    getTripletFeelType() { return this.m_tripletFeelType; }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.FONT_SIZE:
                return this.style().styleV(Sid.subTitleFontSize);
            case Pid.FONT_STYLE:
                return this.style().styleV(Sid.tempoFontStyle);
            default:
                return super.propertyDefault(propertyId);
        }
    }
    getPropertyStyle(id) {
        switch (id) {
            case Pid.FONT_SIZE:
                return Sid.subTitleFontSize;
            case Pid.FONT_STYLE:
                return Sid.tempoFontStyle;
            default:
                break;
        }
        return super.getPropertyStyle(id);
    }
    subtypeUserName() {
        return tripletFeelNames.get(this.m_tripletFeelType);
    }
    accessibleInfo() {
        return `${EngravingItem.prototype.accessibleInfo.call(this)}: ${this.translatedTypeUserName()}`;
    }
}
