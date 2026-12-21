/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/editbrackets.h/.cpp
 */
import { BracketType } from '../types/types.js';
import { CommandType, UndoCommand } from './undo.js';
export class RemoveBracket extends UndoCommand {
    staff;
    level;
    bracketType;
    span;
    constructor(staff, level, bracketType, span) {
        super();
        this.staff = staff;
        this.level = level;
        this.bracketType = bracketType;
        this.span = span;
    }
    undo(_ed) {
        this.staff.setBracketType(this.level, this.bracketType);
        this.staff.setBracketSpan(this.level, this.span);
        this.staff.triggerLayout();
    }
    redo(_ed) {
        this.staff.setBracketType(this.level, BracketType.NO_BRACKET);
        this.staff.triggerLayout();
    }
    type() { return CommandType.RemoveBracket; }
    name() { return 'RemoveBracket'; }
    objectItems() { return [this.staff]; }
}
/**
 * Deviation: undo restores the bracket that was at that level before (C++ sets NO_BRACKET, which loses a bracket that
 * was replaced, e.g. by the brace of a removed staff moved to the next staff in Score::adjustBracketsDel)
 */
export class AddBracket extends UndoCommand {
    staff;
    level;
    bracketType;
    span;
    m_oldType = BracketType.NO_BRACKET;
    m_oldSpan = 0;
    constructor(staff, level, bracketType, span) {
        super();
        this.staff = staff;
        this.level = level;
        this.bracketType = bracketType;
        this.span = span;
    }
    undo(_ed) {
        this.staff.setBracketType(this.level, this.m_oldType);
        if (this.m_oldType !== BracketType.NO_BRACKET) {
            this.staff.setBracketSpan(this.level, this.m_oldSpan);
        }
        this.staff.triggerLayout();
    }
    redo(_ed) {
        this.m_oldType = this.staff.bracketType(this.level);
        this.m_oldSpan = this.staff.bracketSpan(this.level);
        this.staff.setBracketType(this.level, this.bracketType);
        this.staff.setBracketSpan(this.level, this.span);
        this.staff.triggerLayout();
    }
    type() { return CommandType.AddBracket; }
    name() { return 'AddBracket'; }
    objectItems() { return [this.staff]; }
}
