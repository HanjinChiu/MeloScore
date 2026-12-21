/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/bracket.h/.cpp (editing is not ported)
 */
import { PainterPath } from '../../framework/draw/types/painterpath.js';
import { SymId } from '../types/symid.js';
import { BracketType, ElementType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { Shape } from '../infrastructure/shape.js';
import { EngravingItem, LayoutData } from './engravingitem.js';
import { Pid } from './property.js';
export class BracketLayoutData extends LayoutData {
    braceSymbol = SymId.noSym;
    path = new PainterPath();
    bracketShape = new Shape(); // `shape` in C++ (name clash with LayoutData::shape())
    bracketHeight = 0.0;
    bracketWidth = 0.0;
    h2() { return this.bracketHeight * 0.5; }
}
export class Bracket extends EngravingItem {
    m_bi = null;
    m_firstStaff = 0;
    m_lastStaff = 0;
    m_braceSymbol = SymId.noSym;
    m_magx = 1.0;
    m_measure = null;
    constructor(parent) {
        super(ElementType.BRACKET, parent);
        this.setGenerated(true); // brackets are not saved
    }
    createLayoutData() { return new BracketLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    setBracketItem(i) { this.m_bi = i; }
    bracketItem() { return this.m_bi; }
    bracketType() { return this.m_bi.bracketType(); }
    subtype() { return this.bracketType(); }
    firstStaff() { return this.m_firstStaff; }
    lastStaff() { return this.m_lastStaff; }
    setStaffSpan(a, b) {
        this.m_firstStaff = a;
        this.m_lastStaff = b;
        const font = this.style().styleSt(Sid.musicalSymbolFont);
        if (this.bracketType() === BracketType.BRACE && font !== 'Emmentaler' && font !== 'Gonville') {
            let v = this.m_lastStaff - this.m_firstStaff + 1;
            // if staves inside are hidden, reduce v
            for (let staffIndex = this.m_firstStaff; staffIndex <= this.m_lastStaff; ++staffIndex) {
                if (this.explicitParent() && !this.system().staff(staffIndex).show()) {
                    --v;
                }
            }
            if (font === 'Leland') {
                v = Math.min(4, v);
            }
            this.m_magx = v + ((v - 1) * 1.625);
            if (v === 1) {
                this.m_braceSymbol = SymId.braceSmall;
            }
            else if (v <= 2) {
                this.m_braceSymbol = SymId.brace;
            }
            else if (v <= 3) {
                this.m_braceSymbol = SymId.braceLarge;
            }
            else {
                this.m_braceSymbol = SymId.braceLarger;
            }
        }
    }
    braceSymbol() { return this.m_braceSymbol; }
    setBraceSymbol(sym) { this.m_braceSymbol = sym; }
    column() { return this.m_bi.column(); }
    span() { return this.m_bi.bracketSpan(); }
    magx() { return this.m_magx; }
    system() { return this.explicitParent(); }
    measure() { return this.m_measure; }
    setMeasure(measure) { this.m_measure = measure; }
    bi() { return this.m_bi; }
    color() { return this.m_bi.color(); }
    getProperty(id) {
        let v = super.getProperty(id);
        if (v === undefined) {
            v = this.m_bi.getProperty(id);
        }
        return v;
    }
    setProperty(id, v) {
        return this.m_bi.setProperty(id, v);
    }
    propertyDefault(id) {
        if (id === Pid.BRACKET_COLUMN) {
            return 0;
        }
        let v = super.propertyDefault(id);
        if (v === undefined) {
            v = this.m_bi.propertyDefault(id);
        }
        return v;
    }
    tick() {
        if (this.m_measure) {
            return this.m_measure.tick();
        }
        return super.tick();
    }
}
