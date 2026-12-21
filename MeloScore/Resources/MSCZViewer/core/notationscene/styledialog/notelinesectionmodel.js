/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/notelinesectionmodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
export class NoteLineSectionModel extends AbstractStyleDialogModel {
    constructor(style) {
        super(style, [
            Sid.noteLineStyle,
            Sid.noteLineDashLineLen,
            Sid.noteLineDashGapLen,
            Sid.noteLineWidth,
        ]);
    }
    noteLineStyle() { return this.styleItem(Sid.noteLineStyle); }
    noteLineStyleDashSize() { return this.styleItem(Sid.noteLineDashLineLen); }
    noteLineStyleGapSize() { return this.styleItem(Sid.noteLineDashGapLen); }
    noteLineWidth() { return this.styleItem(Sid.noteLineWidth); }
}
