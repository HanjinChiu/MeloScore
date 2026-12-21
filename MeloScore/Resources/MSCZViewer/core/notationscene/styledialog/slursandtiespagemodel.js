/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/slursandtiespagemodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
export class SlursAndTiesPageModel extends AbstractStyleDialogModel {
    constructor(style) {
        super(style, [
            Sid.slurEndWidth,
            Sid.slurMidWidth,
            Sid.slurDottedWidth,
            Sid.slurMinDistance,
            Sid.angleHangingSlursAwayFromStaff,
            Sid.tieEndWidth,
            Sid.tieMidWidth,
            Sid.tieDottedWidth,
            Sid.tieMinDistance,
            Sid.minTieLength,
            Sid.minHangingTieLength,
            Sid.tiePlacementSingleNote,
            Sid.tiePlacementChord,
            Sid.tieDotsPlacement,
            Sid.minLaissezVibLength,
            Sid.laissezVibUseSmuflSym,
        ]);
    }
    slurEndWidth() { return this.styleItem(Sid.slurEndWidth); }
    slurMidWidth() { return this.styleItem(Sid.slurMidWidth); }
    slurDottedWidth() { return this.styleItem(Sid.slurDottedWidth); }
    slurMinDistance() { return this.styleItem(Sid.slurMinDistance); }
    angleHangingSlursAwayFromStaff() { return this.styleItem(Sid.angleHangingSlursAwayFromStaff); }
    tieEndWidth() { return this.styleItem(Sid.tieEndWidth); }
    tieMidWidth() { return this.styleItem(Sid.tieMidWidth); }
    tieDottedWidth() { return this.styleItem(Sid.tieDottedWidth); }
    tieMinDistance() { return this.styleItem(Sid.tieMinDistance); }
    minTieLength() { return this.styleItem(Sid.minTieLength); }
    minHangingTieLength() { return this.styleItem(Sid.minHangingTieLength); }
    tiePlacementSingleNote() { return this.styleItem(Sid.tiePlacementSingleNote); }
    tiePlacementChord() { return this.styleItem(Sid.tiePlacementChord); }
    tieDotsPlacement() { return this.styleItem(Sid.tieDotsPlacement); }
    minLaissezVibLength() { return this.styleItem(Sid.minLaissezVibLength); }
    laissezVibUseSmuflSym() { return this.styleItem(Sid.laissezVibUseSmuflSym); }
}
