/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/property.h/.cpp (the table is generated into propertydata.ts)
 */
import { P_TYPE } from '../types/propertyvalue.js';
import { Pid, PROPERTY_LIST, PropertyGroup } from './propertydata.js';
export { Pid, PropertyGroup };
export var PropertyFlags;
(function (PropertyFlags) {
    PropertyFlags[PropertyFlags["NOSTYLE"] = 0] = "NOSTYLE";
    PropertyFlags[PropertyFlags["UNSTYLED"] = 1] = "UNSTYLED";
    PropertyFlags[PropertyFlags["STYLED"] = 2] = "STYLED";
})(PropertyFlags || (PropertyFlags = {}));
let s_nameToPid = null;
export function propertyId(name) {
    if (!s_nameToPid) {
        s_nameToPid = new Map();
        for (const p of PROPERTY_LIST) {
            if (p[4] && !s_nameToPid.has(p[4])) { // the first property with the name (e.g. "color": COLOR, not STAFF_COLOR)
                s_nameToPid.set(p[4], p[0]);
            }
        }
    }
    return s_nameToPid.get(name) ?? Pid.END;
}
export function propertyType(id) {
    return PROPERTY_LIST[id]?.[1] ?? P_TYPE.UNDEFINED;
}
export function propertyGroup(id) {
    return PROPERTY_LIST[id]?.[2] ?? PropertyGroup.NONE;
}
export function propertyLink(id) {
    return PROPERTY_LIST[id]?.[3] ?? false;
}
export function propertyLinkSameScore(id) {
    switch (id) {
        case Pid.STAFF_BARLINE_SPAN:
        case Pid.STAFF_BARLINE_SPAN_FROM:
        case Pid.STAFF_BARLINE_SPAN_TO:
            return false;
        default:
            return true;
    }
}
export function propertyName(id) {
    return PROPERTY_LIST[id]?.[4] ?? '';
}
export function propertyUserName(id) {
    return PROPERTY_LIST[id]?.[5] ?? '';
}
