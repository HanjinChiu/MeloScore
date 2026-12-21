/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/instrumentsscene/qml/MuseScore/InstrumentsScene/internal/layoutpanelitemtype.h
 */
export var LayoutPanelItemType;
(function (LayoutPanelItemType) {
    LayoutPanelItemType[LayoutPanelItemType["UNDEFINED"] = -1] = "UNDEFINED";
    LayoutPanelItemType[LayoutPanelItemType["ROOT"] = 0] = "ROOT";
    LayoutPanelItemType[LayoutPanelItemType["PART"] = 1] = "PART";
    LayoutPanelItemType[LayoutPanelItemType["INSTRUMENT"] = 2] = "INSTRUMENT";
    LayoutPanelItemType[LayoutPanelItemType["STAFF"] = 3] = "STAFF";
    LayoutPanelItemType[LayoutPanelItemType["SYSTEM_OBJECTS_LAYER"] = 4] = "SYSTEM_OBJECTS_LAYER";
    LayoutPanelItemType[LayoutPanelItemType["CONTROL_ADD_STAFF"] = 5] = "CONTROL_ADD_STAFF";
})(LayoutPanelItemType || (LayoutPanelItemType = {}));
