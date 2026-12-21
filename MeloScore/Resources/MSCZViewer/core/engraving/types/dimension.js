/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/types/dimension.h
 * Millimetre is represented as a plain number.
 */
import { isEqual } from '../../framework/global/realfn.js';
export class Spatium {
    m_val;
    constructor(m_val = 0) {
        this.m_val = m_val;
    }
    val() { return this.m_val; }
    toDouble() { return this.m_val; }
    equals(o) { return isEqual(this.m_val, o.m_val); }
    neg() { return new Spatium(-this.m_val); }
    plus(o) { return new Spatium(this.m_val + o.m_val); }
    minus(o) { return new Spatium(this.m_val - o.m_val); }
    times(v) { return new Spatium(this.m_val * v); }
    /** absolute value in "pixels" (1200 DPI) for the given spatium */
    toAbsolute(spatium) { return this.m_val * spatium; }
    static fromAbsolute(abs, spatium) { return new Spatium(abs / spatium); }
    static fromMM(mm, spatium) { return new Spatium(mm / spatium); }
    toString() { return `${this.m_val}sp`; }
}
/** shorthand for C++ `_sp` literal */
export function sp(v) { return new Spatium(v); }
