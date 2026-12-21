/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/infrastructure/eidregister.h/.cpp
 *
 * EIDs are kept in their string form (see eid.ts).
 */
import { EID } from './eid.js';
export class EIDRegister {
    /** C++ MScore::testMode: sequential EIDs */
    static testMode = false;
    m_eidToItem = new Map();
    m_itemToEid = new Map();
    m_maxValTestMode = { value: 0n };
    newEIDForItem(item) {
        const eid = (EIDRegister.testMode ? EID.newUniqueTestMode(this.m_maxValTestMode) : EID.newUnique()).toStdString();
        this.registerItemEID(eid, item);
        return eid;
    }
    registerItemEID(eid, item) {
        if (!eid) {
            return;
        }
        // C++ asserts that neither the EID nor the item is registered yet
        if (this.m_eidToItem.has(eid) || this.m_itemToEid.has(item)) {
            return;
        }
        this.m_eidToItem.set(eid, item);
        this.m_itemToEid.set(item, eid);
        if (EIDRegister.testMode) {
            const e = EID.fromStdString(eid);
            if (e.isValid()) {
                EID.updateMaxValTestMode(e, this.m_maxValTestMode);
            }
        }
    }
    removeItem(item) {
        const eid = this.m_itemToEid.get(item);
        if (eid === undefined) {
            return;
        }
        this.m_itemToEid.delete(item);
        this.m_eidToItem.delete(eid);
    }
    itemFromEID(eid) {
        return this.m_eidToItem.get(eid) ?? null;
    }
    /** empty string: invalid EID */
    EIDFromItem(item) {
        return this.m_itemToEid.get(item) ?? '';
    }
}
