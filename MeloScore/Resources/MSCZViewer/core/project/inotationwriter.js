/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/project/inotationwriter.h (INotationWriter): a writer of an export format. A notation is its score
 * (the master score or a part score) with the names the writers use (ExportNotation). The writers return the file's
 * data instead of writing to a device; they are asynchronous (the PNG writer waits for the images of the score).
 */
export var UnitType;
(function (UnitType) {
    UnitType[UnitType["PER_PAGE"] = 0] = "PER_PAGE";
    UnitType[UnitType["PER_PART"] = 1] = "PER_PART";
    UnitType[UnitType["MULTI_PART"] = 2] = "MULTI_PART";
})(UnitType || (UnitType = {}));
/** the base of the writers (AbstractImageWriter's unit type handling) */
export class AbstractNotationWriter {
    supportsUnitType(unitType) {
        return this.supportedUnitTypes().includes(unitType);
    }
    writeList(_notations, _options) {
        return Promise.reject(new Error('not supported'));
    }
    unitTypeFromOptions(options = {}) {
        const supported = this.supportedUnitTypes();
        const unitType = options.unitType ?? supported[0];
        return this.supportsUnitType(unitType) ? unitType : supported[0];
    }
}
