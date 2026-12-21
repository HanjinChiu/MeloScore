/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/fretboardspagemodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
export class FretboardsPageModel extends AbstractStyleDialogModel {
    constructor(style) {
        super(style, [
            Sid.fretY,
            Sid.fretMinDistance,
            Sid.fretMag,
            Sid.fretOrientation,
            Sid.fretNutThickness,
            Sid.fretNumPos,
            Sid.fretUseCustomSuffix,
            Sid.fretCustomSuffix,
            Sid.fretDotSpatiumSize,
            Sid.barreAppearanceSlur,
            Sid.barreLineWidth,
            Sid.fretShowFingerings,
            Sid.fretStyleExtended,
            Sid.fretStringSpacing,
            Sid.fretFretSpacing,
        ]);
    }
    fretY() { return this.styleItem(Sid.fretY); }
    fretMinDistance() { return this.styleItem(Sid.fretMinDistance); }
    fretMag() { return this.styleItem(Sid.fretMag); }
    fretOrientation() { return this.styleItem(Sid.fretOrientation); }
    fretNutThickness() { return this.styleItem(Sid.fretNutThickness); }
    fretNumPos() { return this.styleItem(Sid.fretNumPos); }
    fretUseCustomSuffix() { return this.styleItem(Sid.fretUseCustomSuffix); }
    fretCustomSuffix() { return this.styleItem(Sid.fretCustomSuffix); }
    fretDotSpatiumSize() { return this.styleItem(Sid.fretDotSpatiumSize); }
    barreAppearanceSlur() { return this.styleItem(Sid.barreAppearanceSlur); }
    barreLineWidth() { return this.styleItem(Sid.barreLineWidth); }
    fretShowFingerings() { return this.styleItem(Sid.fretShowFingerings); }
    fretStyleExtended() { return this.styleItem(Sid.fretStyleExtended); }
    fretStringSpacing() { return this.styleItem(Sid.fretStringSpacing); }
    fretFretSpacing() { return this.styleItem(Sid.fretFretSpacing); }
}
