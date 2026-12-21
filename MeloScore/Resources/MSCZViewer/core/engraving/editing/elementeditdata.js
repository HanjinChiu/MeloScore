/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/elementeditdata.h
 */
export var EditDataType;
(function (EditDataType) {
    EditDataType[EditDataType["ElementEditData"] = 0] = "ElementEditData";
    EditDataType[EditDataType["TextEditData"] = 1] = "TextEditData";
    EditDataType[EditDataType["BarLineEditData"] = 2] = "BarLineEditData";
    EditDataType[EditDataType["BeamEditData"] = 3] = "BeamEditData";
    EditDataType[EditDataType["NoteEditData"] = 4] = "NoteEditData";
})(EditDataType || (EditDataType = {}));
/**
 * holds element specific data during element editing:
 *
 *    startDragGrip(EditData&)    creates data and attaches it to EditData
 *         dragGrip(EditData&)
 *      endDragGrip(EditData&)    use data to create undo records
 */
export class ElementEditData {
    e = null;
    propertyData = [];
    pushProperty(pid) {
        this.propertyData.push({ id: pid, data: this.e.getProperty(pid), f: this.e.propertyFlags(pid) });
    }
    type() { return EditDataType.ElementEditData; }
}
