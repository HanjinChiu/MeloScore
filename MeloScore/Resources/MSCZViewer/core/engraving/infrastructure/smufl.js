/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/infrastructure/smufl.h/.cpp
 * (the code points are generated into symnamesdata.ts instead of loading glyphnames.json at runtime, the ranges into
 * smuflranges.ts instead of reading ranges.json)
 */
import { SymId } from '../types/symid.js';
import { SMUFL_ALT_CODES, SMUFL_CODES } from '../types/symnamesdata.js';
import { SymNames } from '../types/symnames.js';
import { SMUFL_RANGES } from './smuflranges.js';
export const SMUFL_ALL_SYMBOLS = 'All symbols';
export class Smufl {
    static code(id) {
        return { smuflCode: SMUFL_CODES[id] ?? 0, musicSymBlockCode: SMUFL_ALT_CODES[id] ?? 0 };
    }
    static smuflCode(id) {
        return SMUFL_CODES[id] ?? 0;
    }
    static isValid(c) {
        return c.smuflCode !== 0 || c.musicSymBlockCode !== 0;
    }
    static s_ranges = null;
    /** the symbols of the SMuFL ranges by their description, and SMUFL_ALL_SYMBOLS */
    static smuflRanges() {
        if (!Smufl.s_ranges) {
            const ranges = new Map();
            const allSymbols = [];
            for (const [desc, glyphs] of SMUFL_RANGES) {
                const rangeSymbols = [];
                for (const symName of glyphs.split(' ')) {
                    const symId = SymNames.symIdByName(symName);
                    if (symId !== SymId.noSym) {
                        rangeSymbols.push(symId);
                        allSymbols.push(symId);
                    }
                }
                ranges.set(desc, rangeSymbols);
            }
            ranges.set(SMUFL_ALL_SYMBOLS, allSymbols);
            Smufl.s_ranges = ranges;
        }
        return Smufl.s_ranges;
    }
}
