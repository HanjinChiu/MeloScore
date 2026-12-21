/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/types/symnames.h/.cpp
 */
import { SymId } from './symid.js';
import { OLD_SYM_NAMES, SYM_NAMES, SYM_USER_NAMES, SYM_USER_NAMES_UNTRANSLATABLE } from './symnamesdata.js';
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
let s_nameToSymIdHash = null;
let s_oldNameToSymIdHash = null;
export class SymNames {
    static nameForSymId(id) {
        return SYM_NAMES[id] ?? '';
    }
    static userNameForSymId(id) {
        const str = SYM_USER_NAMES[id] ?? '';
        return SYM_USER_NAMES_UNTRANSLATABLE.has(id) ? TranslatableString.untranslatable(str) : new TranslatableString('engraving/sym', str);
    }
    static translatedUserNameForSymId(id) {
        return SymNames.userNameForSymId(id).translated();
    }
    static symIdByName(name, def = SymId.noSym) {
        if (!s_nameToSymIdHash) {
            s_nameToSymIdHash = new Map();
            for (let i = 0; i < SYM_NAMES.length; ++i) {
                s_nameToSymIdHash.set(SYM_NAMES[i], i);
            }
            // C++ s_symNames has lastSym + 1 entries, the last one (lastSym) is empty: "" is lastSym
            for (let i = SYM_NAMES.length; i <= SymId.lastSym; ++i) {
                if (!s_nameToSymIdHash.has('')) {
                    s_nameToSymIdHash.set('', i);
                }
            }
        }
        return s_nameToSymIdHash.get(name) ?? def;
    }
    static symIdByOldName(oldName) {
        if (!s_oldNameToSymIdHash) {
            s_oldNameToSymIdHash = new Map(OLD_SYM_NAMES);
        }
        return s_oldNameToSymIdHash.get(oldName) ?? SymId.noSym;
    }
}
