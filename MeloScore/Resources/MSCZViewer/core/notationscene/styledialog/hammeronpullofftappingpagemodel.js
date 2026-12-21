/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/hammeronpullofftappingpagemodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
export class HammerOnPullOffTappingPageModel extends AbstractStyleDialogModel {
    constructor(style) {
        super(style, [
            Sid.hopoShowOnStandardStaves,
            Sid.hopoShowOnTabStaves,
            Sid.hopoUpperCase,
            Sid.hopoShowAll,
            Sid.lhTappingSymbolNormalStave,
            Sid.lhTappingSymbolTab,
            Sid.lhTappingShowItemsNormalStave,
            Sid.lhTappingShowItemsTab,
            Sid.lhTappingSlurTopAndBottomNoteOnTab,
            Sid.rhTappingSymbolNormalStave,
            Sid.rhTappingSymbolTab,
            Sid.hopoAlignLettersStandardStaves,
            Sid.hopoAlignLettersTabStaves,
        ]);
    }
    showOnStandardStaves() { return this.styleItem(Sid.hopoShowOnStandardStaves); }
    showOnTabStaves() { return this.styleItem(Sid.hopoShowOnTabStaves); }
    hopoUpperCase() { return this.styleItem(Sid.hopoUpperCase); }
    hopoShowAll() { return this.styleItem(Sid.hopoShowAll); }
    lhTappingSymbolNormalStave() { return this.styleItem(Sid.lhTappingSymbolNormalStave); }
    lhTappingSymbolTab() { return this.styleItem(Sid.lhTappingSymbolTab); }
    lhTappingShowItemsNormalStave() { return this.styleItem(Sid.lhTappingShowItemsNormalStave); }
    lhTappingShowItemsTab() { return this.styleItem(Sid.lhTappingShowItemsTab); }
    lhTappingSlurTopAndBottomNoteOnTab() { return this.styleItem(Sid.lhTappingSlurTopAndBottomNoteOnTab); }
    rhTappingSymbolNormalStave() { return this.styleItem(Sid.rhTappingSymbolNormalStave); }
    rhTappingSymbolTab() { return this.styleItem(Sid.rhTappingSymbolTab); }
    hopoAlignLettersStandardStaves() { return this.styleItem(Sid.hopoAlignLettersStandardStaves); }
    hopoAlignLettersTabStaves() { return this.styleItem(Sid.hopoAlignLettersTabStaves); }
}
