/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Reading properties of the selected elements, the way AbstractInspectorModel::loadPropertyItem does for one
 * property over all elements that support it (not a C++ function: a small helper of the library API).
 */
import { PropertyFlags } from '../engraving/dom/property.js';
import { Sid } from '../engraving/style/styledef.js';
import { propertyValueEquals } from '../engraving/types/propertyvalue.js';
/** the given properties (Pid numbers) of the score's selected elements */
export function inspectorSelectionProperties(score, pids) {
    const elements = score.selection().elements();
    return pids.map((pid) => {
        let value;
        let defaultValue;
        let supported = false;
        let isUndefined = false;
        let isModified = false;
        let isStyled = false;
        for (const e of elements) {
            const v = e.getProperty(pid);
            if (v === undefined) {
                continue;
            }
            const def = e.propertyDefault(pid);
            if (!supported) {
                value = v;
                defaultValue = def;
                supported = true;
            }
            else if (!isUndefined && !propertyValueEquals(value, v)) {
                isUndefined = true;
            }
            if (e.propertyFlags(pid) === PropertyFlags.UNSTYLED || (def !== undefined && !propertyValueEquals(v, def))) {
                isModified = true;
            }
            if (e.getPropertyStyle(pid) !== Sid.NOSTYLE) {
                isStyled = true;
            }
        }
        return { pid, value: isUndefined ? undefined : value, isUndefined, isSupported: supported, isStyled, isModified, defaultValue };
    });
}
