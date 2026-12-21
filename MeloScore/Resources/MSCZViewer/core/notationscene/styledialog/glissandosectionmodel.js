/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/glissandosectionmodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
export class GlissandoSectionModel extends AbstractStyleDialogModel {
    constructor(style) {
        super(style, [
            Sid.glissandoLineStyle,
            Sid.glissandoDashLineLen,
            Sid.glissandoDashGapLen,
            Sid.glissandoLineWidth,
            Sid.glissandoShowText,
            Sid.glissandoText,
            Sid.glissandoType,
        ]);
    }
    glissandoLineStyle() { return this.styleItem(Sid.glissandoLineStyle); }
    glissandoLineStyleDashSize() { return this.styleItem(Sid.glissandoDashLineLen); }
    glissandoLineStyleGapSize() { return this.styleItem(Sid.glissandoDashGapLen); }
    glissandoLineWidth() { return this.styleItem(Sid.glissandoLineWidth); }
    glissandoShowText() { return this.styleItem(Sid.glissandoShowText); }
    glissandoText() { return this.styleItem(Sid.glissandoText); }
    glissandoLineType() { return this.styleItem(Sid.glissandoType); }
}
