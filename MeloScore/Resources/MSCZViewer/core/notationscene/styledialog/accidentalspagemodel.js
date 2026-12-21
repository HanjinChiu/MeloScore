/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/accidentalspagemodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
export class AccidentalsPageModel extends AbstractStyleDialogModel {
    constructor(style) {
        super(style, [
            Sid.bracketedAccidentalPadding,
            Sid.accidentalOrderFollowsNoteDisplacement,
            Sid.alignAccidentalOctavesAcrossSubChords,
            Sid.keepAccidentalSecondsTogether,
            Sid.alignOffsetOctaveAccidentals,
        ]);
    }
    bracketedAccidentalPadding() { return this.styleItem(Sid.bracketedAccidentalPadding); }
    accidFollowNoteOffset() { return this.styleItem(Sid.accidentalOrderFollowsNoteDisplacement); }
    alignAccidentalOctavesAcrossSubChords() { return this.styleItem(Sid.alignAccidentalOctavesAcrossSubChords); }
    keepAccidentalSecondsTogether() { return this.styleItem(Sid.keepAccidentalSecondsTogether); }
    alignOffsetOctaveAccidentals() { return this.styleItem(Sid.alignOffsetOctaveAccidentals); }
}
