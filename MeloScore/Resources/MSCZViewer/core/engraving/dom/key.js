/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/key.h/.cpp and keylist.h/.cpp
 */
import { SortedMap } from '../../framework/global/sortedmap.js';
import { SymId } from '../types/symid.js';
import { AccidentalVal, Key, KeyMode } from '../types/types.js';
import { Tpc, tpc2step } from './pitchspelling.js';
const ACC_TABLE = [
    SymId.noSym,
    SymId.accidentalTripleFlat,
    SymId.accidentalDoubleFlat,
    SymId.accidentalFlat,
    SymId.accidentalNatural,
    SymId.accidentalSharp,
    SymId.accidentalDoubleSharp,
    SymId.accidentalTripleSharp,
    SymId.noSym,
    SymId.accidentalNatural,
    SymId.accidentalNaturalSharp,
    SymId.accidentalSharp,
    SymId.noSym,
    SymId.accidentalDoubleFlat,
    SymId.accidentalNaturalFlat,
    SymId.accidentalNatural,
    SymId.noSym,
    SymId.accidentalSharp,
    SymId.accidentalSharpSharp,
    SymId.accidentalTripleSharp,
    SymId.noSym,
    // TODO(port): microtonal entries of accTable (only relevant for custom key signatures)
];
export class KeySigEvent {
    m_concertKey = Key.INVALID; // -7 -> +7
    m_key = Key.INVALID; // actual key, depends on staff transposition
    m_mode = KeyMode.UNKNOWN;
    m_custom = false;
    m_forInstrumentChange = false;
    m_customKeyDefs = [];
    clone() {
        const k = new KeySigEvent();
        k.m_concertKey = this.m_concertKey;
        k.m_key = this.m_key;
        k.m_mode = this.m_mode;
        k.m_custom = this.m_custom;
        k.m_forInstrumentChange = this.m_forInstrumentChange;
        k.m_customKeyDefs = this.m_customKeyDefs.map(d => ({ ...d }));
        return k;
    }
    equals(e) {
        if (e.m_custom !== this.m_custom || e.m_mode !== this.m_mode || e.m_forInstrumentChange !== this.m_forInstrumentChange) {
            return false;
        }
        if (this.m_custom && !this.isAtonal()) {
            if (e.m_customKeyDefs.length !== this.m_customKeyDefs.length) {
                return false;
            }
            for (let i = 0; i < this.m_customKeyDefs.length; ++i) {
                if (e.m_customKeyDefs[i].degree !== this.m_customKeyDefs[i].degree
                    || e.m_customKeyDefs[i].sym !== this.m_customKeyDefs[i].sym) {
                    return false;
                }
            }
            return true;
        }
        return e.m_concertKey === this.m_concertKey && e.m_key === this.m_key;
    }
    enforceLimits(transposing = false) {
        if (this.m_key < Key.MIN) {
            this.m_key = Key.MIN;
        }
        else if (this.m_key > Key.MAX) {
            this.m_key = Key.MAX;
        }
        if (transposing) {
            return;
        }
        if (this.m_concertKey < Key.MIN) {
            this.m_concertKey = Key.MIN;
        }
        else if (this.m_concertKey > Key.MAX) {
            this.m_concertKey = Key.MAX;
        }
    }
    setKey(v) {
        this.m_key = v;
        this.enforceLimits(true);
    }
    setConcertKey(v) {
        this.m_key = v;
        this.m_concertKey = v;
        this.enforceLimits();
    }
    setCustom(val) {
        this.m_custom = val;
        if (this.m_key === Key.INVALID) {
            this.m_concertKey = Key.C;
            this.m_key = Key.C;
        }
    }
    concertKey() { return this.m_concertKey; }
    key() { return this.m_key; }
    mode() { return this.m_mode; }
    setMode(m) { this.m_mode = m; }
    custom() { return this.m_custom; }
    isValid() { return this.m_key !== Key.INVALID; }
    isAtonal() { return this.m_mode === KeyMode.NONE; }
    setForInstrumentChange(v) { this.m_forInstrumentChange = v; }
    forInstrumentChange() { return this.m_forInstrumentChange; }
    customKeyDefs() { return this.m_customKeyDefs; }
    /** for backward compatibility */
    initFromSubtype(st) {
        let key = st & 0xf;
        if (key & 0x8) {
            key -= 16; // signed 4 bit field
        }
        const custom = ((st >> 24) & 0x1) !== 0;
        const invalid = ((st >> 25) & 0x1) !== 0;
        this.m_key = key;
        this.m_concertKey = this.m_key;
        this.m_custom = custom;
        if (invalid) {
            this.m_key = Key.INVALID;
        }
        this.enforceLimits();
    }
    /** return "absolute degree" */
    degInKey(degree) {
        return (degree + ((this.key() + 7) * 4)) % 7;
    }
    symInKey(sym, degree) {
        degree = this.degInKey(degree);
        const keyval = this.key();
        let accIndex = ACC_TABLE.indexOf(sym);
        if (keyval === 0 || Math.abs(keyval) > 7) {
            return sym;
        }
        if (accIndex < 0) {
            return SymId.noSym;
        }
        for (let i = 1; i <= Math.abs(keyval); ++i) {
            if ((degree * 2 + 2) % 7 === (keyval < 0 ? 8 - i : i) % 7) {
                accIndex += keyval < 0 ? -1 : 1;
            }
        }
        return ACC_TABLE[accIndex] ?? SymId.noSym;
    }
}
export const TIE_CONTEXT = 0x10;
export const MIN_ACC_STATE = 0;
export const MAX_ACC_STATE = 75;
const ACC_STATE_NATURAL = AccidentalVal.NATURAL - AccidentalVal.MIN;
const ACC_STATE_FLAT = AccidentalVal.FLAT - AccidentalVal.MIN;
const ACC_STATE_SHARP = AccidentalVal.SHARP - AccidentalVal.MIN;
/** set by accidental.ts to avoid a dependency cycle */
export let sym2accidentalValHook = () => AccidentalVal.NATURAL;
export function setSym2accidentalValHook(f) { sym2accidentalValHook = f; }
export class AccidentalState {
    m_state = new Uint8Array(MAX_ACC_STATE);
    m_forceRestateAccidental = new Array(MAX_ACC_STATE).fill(false);
    clone() {
        const s = new AccidentalState();
        s.m_state = this.m_state.slice();
        s.m_forceRestateAccidental = [...this.m_forceRestateAccidental];
        return s;
    }
    init(key) {
        if (key instanceof KeySigEvent) {
            this.initKey(key.key());
            if (key.custom()) {
                for (const d of key.customKeyDefs()) {
                    const sym = key.symInKey(d.sym, d.degree);
                    const degree = key.degInKey(d.degree);
                    const a = sym2accidentalValHook(sym);
                    for (let octave = 0; octave < (11 * 7); octave += 7) {
                        const i = degree + octave;
                        if (i >= MAX_ACC_STATE) {
                            break;
                        }
                        this.m_state[i] = a - AccidentalVal.MIN;
                    }
                }
            }
            this.m_forceRestateAccidental.fill(false);
            return;
        }
        this.initKey(key);
    }
    initKey(key) {
        this.m_state.fill(ACC_STATE_NATURAL);
        if (key > 0 && key <= Key.MAX) {
            for (let i = 0; i < key; ++i) {
                const idx = tpc2step(Tpc.TPC_F_S + i);
                for (let octave = 0; octave < (11 * 7); octave += 7) {
                    const j = idx + octave;
                    if (j >= MAX_ACC_STATE) {
                        break;
                    }
                    this.m_state[j] = ACC_STATE_SHARP;
                }
            }
        }
        else if (key < 0 && key >= Key.MIN) {
            for (let i = 0; i > key; --i) {
                const idx = tpc2step(Tpc.TPC_B_B + i);
                for (let octave = 0; octave < (11 * 7); octave += 7) {
                    const j = idx + octave;
                    if (j >= MAX_ACC_STATE) {
                        break;
                    }
                    this.m_state[j] = ACC_STATE_FLAT;
                }
            }
        }
    }
    /** returns [value, error] */
    accidentalValChecked(line) {
        if (line < MIN_ACC_STATE || line >= MAX_ACC_STATE) {
            return [AccidentalVal.NATURAL, true];
        }
        return [((this.m_state[line] & 0x0f) + AccidentalVal.MIN), false];
    }
    accidentalVal(line) {
        return ((this.m_state[line] & 0x0f) + AccidentalVal.MIN);
    }
    forceRestateAccidental(line) { return this.m_forceRestateAccidental[line]; }
    tieContext(line) { return (this.m_state[line] & TIE_CONTEXT) !== 0; }
    setAccidentalVal(line, val, tieContext = false) {
        this.m_state[line] = (val - AccidentalVal.MIN) | (tieContext ? TIE_CONTEXT : 0);
    }
    setForceRestateAccidental(line, forceRestate) {
        this.m_forceRestateAccidental[line] = forceRestate;
    }
}
export class KeyList extends SortedMap {
    key(tick) {
        const ke = new KeySigEvent();
        ke.setConcertKey(Key.C);
        if (this.empty()) {
            return ke;
        }
        const i = this.upperBound(tick);
        if (i === 0) {
            return ke;
        }
        return this.valueAt(i - 1);
    }
    setKey(tick, k) {
        this.set(tick, k);
    }
    nextKeyTick(tick) {
        if (this.empty()) {
            return -1;
        }
        const i = this.upperBound(tick + 1);
        return i === this.size() ? -1 : this.keyAt(i);
    }
    prevKey(tick) {
        const kc = new KeySigEvent();
        kc.setConcertKey(Key.C);
        if (this.empty()) {
            return kc;
        }
        let i = this.upperBound(tick);
        if (i === 0) {
            return kc;
        }
        --i;
        if (i === 0) {
            return kc;
        }
        return this.valueAt(i - 1);
    }
    currentKeyTick(tick) {
        if (this.empty()) {
            return 0;
        }
        const i = this.upperBound(tick);
        if (i === 0) {
            return 0;
        }
        return this.keyAt(i - 1);
    }
}
