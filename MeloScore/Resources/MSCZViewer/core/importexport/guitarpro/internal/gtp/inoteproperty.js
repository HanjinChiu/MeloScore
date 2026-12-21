/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/gtp/inoteproperty.h
 */
export class INoteProperty {
}
export class BendProperty extends INoteProperty {
    _destinationOffset = -1;
    _destinationValue = -1;
    _middleOffset1 = -1;
    _middleOffset2 = -1;
    _middleValue = -1;
    _originOffset = -1;
    _originValue = -1;
    setDestinationOffset(v) { this._destinationOffset = v; }
    setDestinationValue(v) { this._destinationValue = v; }
    setMiddleOffset1(v) { this._middleOffset1 = v; }
    setMiddleOffset2(v) { this._middleOffset2 = v; }
    setMiddleValue(v) { this._middleValue = v; }
    setOriginOffset(v) { this._originOffset = v; }
    setOriginValue(v) { this._originValue = v; }
    destinationOffset() { return this._destinationOffset; }
    destinationValue() { return this._destinationValue; }
    middleOffset1() { return this._middleOffset1; }
    middleOffset2() { return this._middleOffset2; }
    middleValue() { return this._middleValue; }
    originOffset() { return this._originOffset; }
    originValue() { return this._originValue; }
}
