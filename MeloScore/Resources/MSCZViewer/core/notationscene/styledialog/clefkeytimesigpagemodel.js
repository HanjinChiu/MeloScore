/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/clefkeytimesigpagemodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
import { TimeSigPlacement } from '../../engraving/types/types.js';
export class ClefKeyTimeSigPageModel extends AbstractStyleDialogModel {
    constructor(style) {
        super(style, [
            Sid.genClef,
            Sid.hideTabClefAfterFirst,
            Sid.genCourtesyClef,
            Sid.tabClef,
            Sid.timeSigPlacement,
            Sid.timeSigNormalStyle,
            Sid.timeSigAboveStyle,
            Sid.timeSigAcrossStyle,
            Sid.timeSigNormalScale,
            Sid.timeSigAboveScale,
            Sid.timeSigAcrossScale,
            Sid.timeSigNormalScaleLock,
            Sid.timeSigAboveScaleLock,
            Sid.timeSigAcrossScaleLock,
            Sid.timeSigNormalNumDist,
            Sid.timeSigAboveNumDist,
            Sid.timeSigAcrossNumDist,
            Sid.timeSigNormalY,
            Sid.timeSigAboveY,
            Sid.timeSigAcrossY,
            Sid.timeSigCenterOnBarline,
            Sid.timeSigVSMarginCentered,
            Sid.timeSigVSMarginNonCentered,
            Sid.timeSigCenterAcrossStaveGroup,
            Sid.genCourtesyTimesig,
            Sid.genKeysig,
            Sid.genCourtesyKeysig,
            Sid.changesBeforeBarlineRepeats,
            Sid.changesBeforeBarlineOtherJumps,
            Sid.placeClefsBeforeRepeats,
            Sid.changesBetweenEndStartRepeat,
            Sid.showCourtesiesRepeats,
            Sid.useParensRepeatCourtesies,
            Sid.showCourtesiesOtherJumps,
            Sid.useParensOtherJumpCourtesies,
            Sid.showCourtesiesAfterCancellingRepeats,
            Sid.useParensRepeatCourtesiesAfterCancelling,
            Sid.showCourtesiesAfterCancellingOtherJumps,
            Sid.useParensOtherJumpCourtesiesAfterCancelling,
            Sid.smallParens,
            Sid.keySigNaturals,
            Sid.keySigShowNaturalsChangingSharpsFlats,
        ]);
    }
    genClef() { return this.styleItem(Sid.genClef); }
    hideTabClefAfterFirst() { return this.styleItem(Sid.hideTabClefAfterFirst); }
    genCourtesyClef() { return this.styleItem(Sid.genCourtesyClef); }
    tabClef() { return this.styleItem(Sid.tabClef); }
    timeSigPlacement() { return this.styleItem(Sid.timeSigPlacement); }
    timeSigNormalStyle() { return this.styleItem(Sid.timeSigNormalStyle); }
    timeSigAboveStyle() { return this.styleItem(Sid.timeSigAboveStyle); }
    timeSigAcrossStyle() { return this.styleItem(Sid.timeSigAcrossStyle); }
    timeSigNormalNumDist() { return this.styleItem(Sid.timeSigNormalNumDist); }
    timeSigAboveNumDist() { return this.styleItem(Sid.timeSigAboveNumDist); }
    timeSigAcrossNumDist() { return this.styleItem(Sid.timeSigAcrossNumDist); }
    timeSigNormalY() { return this.styleItem(Sid.timeSigNormalY); }
    timeSigAboveY() { return this.styleItem(Sid.timeSigAboveY); }
    timeSigAcrossY() { return this.styleItem(Sid.timeSigAcrossY); }
    timeSigCenterOnBarline() { return this.styleItem(Sid.timeSigCenterOnBarline); }
    timeSigVSMarginCentered() { return this.styleItem(Sid.timeSigVSMarginCentered); }
    timeSigVSMarginNonCentered() { return this.styleItem(Sid.timeSigVSMarginNonCentered); }
    timeSigCenterAcrossStaveGroup() { return this.styleItem(Sid.timeSigCenterAcrossStaveGroup); }
    timeSigNormalScale() { return this.styleItem(Sid.timeSigNormalScale); }
    timeSigAboveScale() { return this.styleItem(Sid.timeSigAboveScale); }
    timeSigAcrossScale() { return this.styleItem(Sid.timeSigAcrossScale); }
    timeSigNormalScaleLock() { return this.styleItem(Sid.timeSigNormalScaleLock); }
    timeSigAboveScaleLock() { return this.styleItem(Sid.timeSigAboveScaleLock); }
    timeSigAcrossScaleLock() { return this.styleItem(Sid.timeSigAcrossScaleLock); }
    genCourtesyTimesig() { return this.styleItem(Sid.genCourtesyTimesig); }
    genKeysig() { return this.styleItem(Sid.genKeysig); }
    genCourtesyKeysig() { return this.styleItem(Sid.genCourtesyKeysig); }
    changesBeforeBarlineRepeats() { return this.styleItem(Sid.changesBeforeBarlineRepeats); }
    changesBeforeBarlineOtherJumps() { return this.styleItem(Sid.changesBeforeBarlineOtherJumps); }
    placeClefsBeforeRepeats() { return this.styleItem(Sid.placeClefsBeforeRepeats); }
    changesBetweenEndStartRepeat() { return this.styleItem(Sid.changesBetweenEndStartRepeat); }
    showCourtesiesRepeats() { return this.styleItem(Sid.showCourtesiesRepeats); }
    useParensRepeatCourtesies() { return this.styleItem(Sid.useParensRepeatCourtesies); }
    showCourtesiesOtherJumps() { return this.styleItem(Sid.showCourtesiesOtherJumps); }
    useParensOtherJumpCourtesies() { return this.styleItem(Sid.useParensOtherJumpCourtesies); }
    showCourtesiesAfterCancellingRepeats() { return this.styleItem(Sid.showCourtesiesAfterCancellingRepeats); }
    useParensRepeatCourtesiesAfterCancelling() { return this.styleItem(Sid.useParensRepeatCourtesiesAfterCancelling); }
    showCourtesiesAfterCancellingOtherJumps() { return this.styleItem(Sid.showCourtesiesAfterCancellingOtherJumps); }
    useParensOtherJumpCourtesiesAfterCancelling() { return this.styleItem(Sid.useParensOtherJumpCourtesiesAfterCancelling); }
    smallParens() { return this.styleItem(Sid.smallParens); }
    keySigNaturals() { return this.styleItem(Sid.keySigNaturals); }
    keySigShowNaturalsChangingSharpsFlats() { return this.styleItem(Sid.keySigShowNaturalsChangingSharpsFlats); }
    resetStyleAndSize() {
        const NORMAL_IDS = [
            Sid.timeSigNormalStyle,
            Sid.timeSigNormalScale,
            Sid.timeSigNormalScaleLock,
            Sid.timeSigNormalNumDist,
            Sid.timeSigNormalY,
        ];
        const ABOVE_IDS = [
            Sid.timeSigAboveStyle,
            Sid.timeSigAboveScale,
            Sid.timeSigAboveScaleLock,
            Sid.timeSigAboveNumDist,
            Sid.timeSigAboveY,
            Sid.timeSigCenterOnBarline,
            Sid.timeSigVSMarginCentered,
            Sid.timeSigVSMarginNonCentered,
        ];
        const ACROSS_IDS = [
            Sid.timeSigAcrossStyle,
            Sid.timeSigAcrossScale,
            Sid.timeSigAcrossScaleLock,
            Sid.timeSigAcrossNumDist,
            Sid.timeSigAcrossY,
            Sid.timeSigCenterAcrossStaveGroup,
        ];
        switch (this.styleItem(Sid.timeSigPlacement).value()) {
            case TimeSigPlacement.NORMAL: return this.currentNotationStyle().resetStyleValues(NORMAL_IDS);
            case TimeSigPlacement.ABOVE_STAVES: return this.currentNotationStyle().resetStyleValues(ABOVE_IDS);
            case TimeSigPlacement.ACROSS_STAVES: return this.currentNotationStyle().resetStyleValues(ACROSS_IDS);
            default:
                return;
        }
    }
}
