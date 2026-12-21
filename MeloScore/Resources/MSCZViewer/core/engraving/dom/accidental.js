/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/accidental.h/.cpp
 */
import { RealIsEqual } from '../../framework/global/realfn.js';
import { SymId } from '../types/symid.js';
import { SymNames } from '../types/symnames.js';
import { AccidentalRole, AccidentalVal, ElementType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { EngravingItem, ElementFlag, LayoutData } from './engravingitem.js';
import { Pid } from './property.js';
import { setSym2accidentalValHook } from './key.js';
import { noteFactories } from './note.js';
import { ACC_LIST, AccidentalType } from './accidentaldata.js';
export { AccidentalType } from './accidentaldata.js';
export var AccidentalBracket;
(function (AccidentalBracket) {
    AccidentalBracket[AccidentalBracket["NONE"] = 0] = "NONE";
    AccidentalBracket[AccidentalBracket["PARENTHESIS"] = 1] = "PARENTHESIS";
    AccidentalBracket[AccidentalBracket["BRACKET"] = 2] = "BRACKET";
    AccidentalBracket[AccidentalBracket["BRACE"] = 3] = "BRACE";
})(AccidentalBracket || (AccidentalBracket = {}));
export function sym2accidentalVal(id) {
    for (const a of ACC_LIST) {
        if (a.sym === id) {
            return a.offset;
        }
    }
    return AccidentalVal.NATURAL;
}
export class AccidentalLayoutData extends LayoutData {
    syms = [];
    stackingNumber = 0;
    verticalSubgroup = 0;
    column = 0;
    octaves = [];
    seconds = [];
    isValid() { return super.isValid() && this.syms.length > 0; }
}
export class Accidental extends EngravingItem {
    m_accidentalType = AccidentalType.NONE;
    m_bracket = AccidentalBracket.NONE;
    m_role = AccidentalRole.AUTO;
    m_isSmall = false;
    m_stackingOrderOffset = 0;
    constructor(parent) {
        super(ElementType.ACCIDENTAL, parent, ElementFlag.MOVABLE);
    }
    createLayoutData() { return new AccidentalLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    note() {
        const p = this.explicitParent();
        return p && p.isNote() ? p : null;
    }
    acceptDrop(data) {
        const e = data.dropElement;
        if (e.isAccidental()) {
            return !!this.note();
        }
        // TODO(port): ActionIcon PARENTHESES / BRACKETS (ACCIDENTAL_BRACKET)
        return false;
    }
    drop(data) {
        const e = data.dropElement;
        switch (e.type()) {
            case ElementType.ACCIDENTAL:
                this.score().changeNoteAccidental(this.note(), e.accidentalType());
                break;
            default:
                break;
        }
        return null;
    }
    subtype() { return this.m_accidentalType; }
    setSubtype(tag) { this.setAccidentalType(Accidental.name2subtype(tag)); }
    setAccidentalType(t) {
        this.m_accidentalType = t;
        const n = this.note();
        if (n) {
            n.setCentOffset(Accidental.subtype2centOffset(t));
        }
    }
    accidentalType() { return this.m_accidentalType; }
    setRole(r) { this.m_role = r; }
    role() { return this.m_role; }
    bracket() { return this.m_bracket; }
    setBracket(val) { this.m_bracket = val; }
    isSmall() { return this.m_isSmall; }
    setSmall(val) { this.m_isSmall = val; }
    parentNoteHasParentheses() {
        return !!this.explicitParent() && this.parentItem().isNote() && !!this.parentItem().parenthesisInfo();
    }
    symId() { return ACC_LIST[this.accidentalType()].sym; }
    /** return effective pitch offset */
    static subtype2value(st) { return ACC_LIST[st].offset; }
    static subtype2symbol(st) { return ACC_LIST[st].sym; }
    static subtype2name(st) { return SymNames.nameForSymId(ACC_LIST[st].sym); }
    static subtype2centOffset(st) { return ACC_LIST[st].centOffset; }
    static centOffset2Subtype(centOffset) {
        for (let i = 0; i < AccidentalType.END; ++i) {
            if (RealIsEqual(ACC_LIST[i].centOffset, centOffset)) {
                return i;
            }
        }
        return AccidentalType.NONE;
    }
    static value2subtype(v) {
        switch (v) {
            case AccidentalVal.NATURAL: return AccidentalType.NONE;
            case AccidentalVal.SHARP: return AccidentalType.SHARP;
            case AccidentalVal.SHARP2: return AccidentalType.SHARP2;
            case AccidentalVal.SHARP3: return AccidentalType.SHARP3;
            case AccidentalVal.FLAT: return AccidentalType.FLAT;
            case AccidentalVal.FLAT2: return AccidentalType.FLAT2;
            case AccidentalVal.FLAT3: return AccidentalType.FLAT3;
            default:
                return AccidentalType.NONE;
        }
    }
    static value2MicrotonalSubtype(val, quarterOff) {
        if (quarterOff === 0 || quarterOff < -1 || quarterOff > 1) {
            return Accidental.value2subtype(val);
        }
        switch (val) {
            case AccidentalVal.NATURAL:
                return quarterOff === 1 ? AccidentalType.SHARP_ARROW_DOWN : AccidentalType.FLAT_ARROW_UP;
            case AccidentalVal.FLAT:
                return quarterOff === 1 ? AccidentalType.FLAT_ARROW_UP : AccidentalType.FLAT_ARROW_DOWN;
            case AccidentalVal.SHARP:
                return quarterOff === 1 ? AccidentalType.SHARP_ARROW_UP : AccidentalType.SHARP_ARROW_DOWN;
            case AccidentalVal.FLAT2:
                return quarterOff === 1 ? AccidentalType.FLAT2_ARROW_UP : AccidentalType.FLAT2_ARROW_DOWN;
            case AccidentalVal.SHARP2:
                return quarterOff === 1 ? AccidentalType.SHARP2_ARROW_UP : AccidentalType.SHARP2_ARROW_DOWN;
            default:
                return Accidental.value2subtype(val);
        }
    }
    static name2subtype(tag) {
        const symId = SymNames.symIdByName(tag);
        if (symId !== SymId.noSym) {
            const i = ACC_LIST.findIndex(acc => acc.sym === symId);
            if (i >= 0) {
                return i;
            }
        }
        return AccidentalType.NONE;
    }
    static isMicrotonal(t) { return t > AccidentalType.FLAT3; }
    stackingOrder() { return this.ldata().stackingNumber + this.m_stackingOrderOffset; }
    stackingOrderOffset() { return this.m_stackingOrderOffset; }
    setStackingOrderOffset(v) { this.m_stackingOrderOffset = v; }
    line() {
        const n = this.note();
        return n ? n.line() : 0;
    }
    computeMag() {
        let m = this.explicitParent() ? this.parentItem().mag() : 1.0;
        if (this.isSmall()) {
            m *= this.style().styleD(Sid.smallNoteMag);
        }
        this.mutldata().setMag(m);
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.ACCIDENTAL_TYPE: return this.m_accidentalType;
            case Pid.SMALL: return this.m_isSmall;
            case Pid.ACCIDENTAL_BRACKET: return this.bracket();
            case Pid.ACCIDENTAL_ROLE: return this.role();
            case Pid.ACCIDENTAL_STACKING_ORDER_OFFSET: return this.stackingOrderOffset();
            default:
                return super.getProperty(propertyId);
        }
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.ACCIDENTAL_TYPE: return AccidentalType.NONE;
            case Pid.SMALL: return false;
            case Pid.ACCIDENTAL_BRACKET: return AccidentalBracket.NONE;
            case Pid.ACCIDENTAL_ROLE: return AccidentalRole.AUTO;
            case Pid.ACCIDENTAL_STACKING_ORDER_OFFSET: return 0;
            default:
                return super.propertyDefault(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.ACCIDENTAL_TYPE:
                this.setAccidentalType(v);
                break;
            case Pid.SMALL:
                this.m_isSmall = !!v;
                break;
            case Pid.ACCIDENTAL_BRACKET:
                this.m_bracket = v;
                break;
            case Pid.ACCIDENTAL_ROLE:
                this.m_role = v;
                break;
            case Pid.ACCIDENTAL_STACKING_ORDER_OFFSET:
                this.setStackingOrderOffset(v);
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    subtypeUserName() {
        return SymNames.userNameForSymId(this.symId());
    }
    accessibleInfo() {
        return `${this.translatedTypeUserName()}: ${this.translatedSubtypeUserName()}`;
    }
}
setSym2accidentalValHook(sym2accidentalVal);
noteFactories.createAccidental = (note) => new Accidental(note);
noteFactories.accidental = {
    subtype2centOffset: Accidental.subtype2centOffset,
    centOffset2Subtype: Accidental.centOffset2Subtype,
    value2subtype: Accidental.value2subtype,
    value2MicrotonalSubtype: Accidental.value2MicrotonalSubtype,
    subtype2value: Accidental.subtype2value,
    isMicrotonal: Accidental.isMicrotonal,
    NONE: AccidentalType.NONE,
    NATURAL: AccidentalType.NATURAL,
};
