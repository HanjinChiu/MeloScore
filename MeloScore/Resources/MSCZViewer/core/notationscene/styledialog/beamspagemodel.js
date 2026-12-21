/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/beamspagemodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
export class BeamsPageModel extends AbstractStyleDialogModel {
    constructor(style) {
        super(style, [
            Sid.useWideBeams,
            Sid.beamWidth,
            Sid.beamMinLen,
            Sid.beamNoSlope,
            Sid.frenchStyleBeams,
        ]);
    }
    useWideBeams() { return this.styleItem(Sid.useWideBeams); }
    beamWidth() { return this.styleItem(Sid.beamWidth); }
    beamMinLen() { return this.styleItem(Sid.beamMinLen); }
    beamNoSlope() { return this.styleItem(Sid.beamNoSlope); }
    frenchStyleBeams() { return this.styleItem(Sid.frenchStyleBeams); }
}
