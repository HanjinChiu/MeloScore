/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/bendspagemodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
export class BendsPageModel extends AbstractStyleDialogModel {
    constructor(style) {
        super(style, [
            Sid.guitarBendUseFull,
            Sid.guitarBendLineWidth,
            Sid.guitarBendLineWidthTab,
            Sid.guitarBendArrowWidth,
            Sid.guitarBendArrowHeight,
            Sid.guitarDivesAboveStaff,
            Sid.useCueSizeFretForGraceBends,
            Sid.useFractionCharacters,
            Sid.alignPreBendAndPreDiveToGraceNote,
            Sid.guitarDiveLineWidth,
            Sid.guitarDiveLineWidthTab,
            Sid.whammyBarText,
            Sid.whammyBarLineStyle,
            Sid.whammyBarDashLineLen,
            Sid.whammyBarDashGapLen,
            Sid.whammyBarLineWidth,
        ]);
    }
    guitarBendUseFull() { return this.styleItem(Sid.guitarBendUseFull); }
    guitarBendLineWidth() { return this.styleItem(Sid.guitarBendLineWidth); }
    guitarBendLineWidthTab() { return this.styleItem(Sid.guitarBendLineWidthTab); }
    guitarBendArrowWidth() { return this.styleItem(Sid.guitarBendArrowWidth); }
    guitarBendArrowHeight() { return this.styleItem(Sid.guitarBendArrowHeight); }
    guitarDivesAboveStaff() { return this.styleItem(Sid.guitarDivesAboveStaff); }
    useCueSizeFretForGraceBends() { return this.styleItem(Sid.useCueSizeFretForGraceBends); }
    useFractionCharacters() { return this.styleItem(Sid.useFractionCharacters); }
    alignPreBendAndPreDiveToGraceNote() { return this.styleItem(Sid.alignPreBendAndPreDiveToGraceNote); }
    guitarDiveLineWidth() { return this.styleItem(Sid.guitarDiveLineWidth); }
    guitarDiveLineWidthTab() { return this.styleItem(Sid.guitarDiveLineWidthTab); }
    whammyBarText() { return this.styleItem(Sid.whammyBarText); }
    whammyBarLineStyle() { return this.styleItem(Sid.whammyBarLineStyle); }
    whammyBarDashLineLen() { return this.styleItem(Sid.whammyBarDashLineLen); }
    whammyBarDashGapLen() { return this.styleItem(Sid.whammyBarDashGapLen); }
    whammyBarLineWidth() { return this.styleItem(Sid.whammyBarLineWidth); }
}
