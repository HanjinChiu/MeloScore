/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/symbol.h/.cpp (FSymbol is not ported yet)
 */
import { SymId } from '../types/symid.js';
import { SymNames } from '../types/symnames.js';
import { ElementType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { engravingFonts } from '../infrastructure/engravingfont.js';
import { BSymbol } from './bsymbol.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
export class Symbol extends BSymbol {
    m_sym = SymId.accidentalSharp; // arbitrary valid default
    m_scoreFont = null;
    m_symbolsSize = 1.0;
    m_symAngle = 0.0;
    constructor(parent, f = ElementFlag.MOVABLE, type = ElementType.SYMBOL) {
        super(type, parent, f);
    }
    setSym(s, sf = null) {
        this.m_sym = s;
        if (sf) {
            this.m_scoreFont = sf;
        }
    }
    sym() { return this.m_sym; }
    scoreFont() { return this.m_scoreFont; }
    symbolsSize() { return this.m_symbolsSize; }
    symAngle() { return this.m_symAngle; }
    symName() { return SymNames.nameForSymId(this.m_sym); }
    subtype() { return this.m_sym; }
    baseLine() { return 0.0; }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.SYMBOL: return this.m_sym;
            case Pid.SCORE_FONT: return this.m_scoreFont ? this.m_scoreFont.name() : '';
            case Pid.SYMBOLS_SIZE: return this.m_symbolsSize;
            case Pid.SYMBOL_ANGLE: return this.m_symAngle;
            default:
                return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.SYMBOL:
                this.m_sym = v;
                break;
            case Pid.SCORE_FONT:
                this.m_scoreFont = engravingFonts().fontByName(v);
                break;
            case Pid.SYMBOLS_SIZE:
                this.m_symbolsSize = v;
                break;
            case Pid.SYMBOL_ANGLE:
                this.m_symAngle = v;
                break;
            default:
                break;
        }
        return super.setProperty(propertyId, v);
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.SYMBOL: return SymId.accidentalSharp;
            case Pid.SYMBOL_ANGLE: return 0.0;
            case Pid.SYMBOLS_SIZE: return 1.0;
            case Pid.SCORE_FONT: return this.m_scoreFont ? this.style().styleSt(Sid.musicalSymbolFont) : '';
            default:
                return super.propertyDefault(propertyId);
        }
    }
    accessibleInfo() {
        return `${this.translatedTypeUserName()}: ${SymNames.userNameForSymId(this.m_sym).translated()}`;
    }
}
