/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/editchord.h/.cpp (EditChord: the chord parentheses of notes; the undo commands
 * ChangeChordStaffMove, SwapCR, AddNoteParenthesisInfo, RemoveNoteParenthesisInfo, RemoveSingleNoteParentheses)
 *
 * TODO(port): ChangeSpanArpeggio
 */
import { DirectionH, ElementType } from '../types/types.js';
import { Factory } from '../dom/factory.js';
import { NoteParenthesisInfo } from '../dom/chord.js';
import { noteParenthesesHooks } from '../dom/note.js';
import { CommandType, UndoCommand } from './undo.js';
export class EditChord {
    static addChordParentheses(chord, notes, addToLinked = true, generated = false) {
        if (notes.length === 0) {
            return;
        }
        EditChord.undoAddParenthesesToNotes(chord, notes, addToLinked, generated);
    }
    static removeChordParentheses(chord, notes, addToLinked = true, generated = false) {
        if (notes.length === 0) {
            return;
        }
        // Split based on parentheses group
        const notesByGroup = new Map();
        for (const n of notes) {
            const noteParenInfo = chord.findNoteParenthesisInfo(n);
            if (!noteParenInfo) {
                continue;
            }
            const group = notesByGroup.get(noteParenInfo);
            if (!group) {
                notesByGroup.set(noteParenInfo, [n]);
                continue;
            }
            group.push(n);
        }
        // C++ iterates the std::map (ordered by pointer) in reverse; the groups are independent of each other
        for (const [parenInfo, groupNotes] of [...notesByGroup].reverse()) {
            if (parenInfo.notes().length === groupNotes.length) {
                // All notes marked for paren removal, clear parentheses group
                EditChord.undoClearParenthesisGroup(chord, [...parenInfo.notes()], parenInfo.leftParen(), parenInfo.rightParen(), addToLinked);
                continue;
            }
            // Only some notes marked for removal. Remove from lowest note up. This keeps the paren group splitting logic safe
            for (const note of groupNotes) {
                // Remove paren from single note and create new paren group for all notes below
                const curParenInfo = note.parenthesisInfo();
                const notesList = [...curParenInfo.notes()];
                const leftParen = curParenInfo.leftParen();
                const rightParen = curParenInfo.rightParen();
                const notePos = notesList.indexOf(note);
                if (notePos >= 0 && notePos + 1 !== notesList.length && notePos !== 0) {
                    // Create new group
                    const newNoteGroup = notesList.slice(notePos + 1);
                    for (const noteToRemove of newNoteGroup) {
                        if (curParenInfo.notes().length === 1) {
                            EditChord.undoClearParenthesisGroup(chord, [noteToRemove], leftParen, rightParen, addToLinked);
                        }
                        else {
                            EditChord.undoRemoveParenthesesFromNote(chord, noteToRemove, leftParen, addToLinked);
                        }
                    }
                    EditChord.undoAddParenthesesToNotes(chord, newNoteGroup, addToLinked, generated);
                }
                if (curParenInfo.notes().length === 1) {
                    EditChord.undoClearParenthesisGroup(chord, [note], leftParen, rightParen, addToLinked);
                }
                else {
                    EditChord.undoRemoveParenthesesFromNote(chord, note, leftParen, addToLinked);
                }
            }
        }
    }
    static undoAddParenthesesToNotes(chord, notes, addToLinked = true, generated = false) {
        const track = chord.track();
        const leftParen = Factory.createItem(ElementType.PARENTHESIS, chord);
        leftParen.setParent(chord);
        leftParen.setTrack(track);
        leftParen.setDirection(DirectionH.LEFT);
        leftParen.setGenerated(generated);
        const rightParen = Factory.createItem(ElementType.PARENTHESIS, chord);
        rightParen.setParent(chord);
        rightParen.setTrack(track);
        rightParen.setDirection(DirectionH.RIGHT);
        rightParen.setGenerated(generated);
        if (!addToLinked) {
            EditChord.doAddNoteParentheses(chord, notes, leftParen, rightParen);
            return;
        }
        for (const linkedObject of chord.linkList()) {
            if (linkedObject === chord) {
                EditChord.doAddNoteParentheses(chord, notes, leftParen, rightParen);
                continue;
            }
            const linkedChord = linkedObject;
            const linkedScore = linkedChord.score();
            const linkedStaff = linkedChord.staff();
            const linkedParenLeft = leftParen.linkedClone();
            linkedParenLeft.setScore(linkedScore);
            linkedParenLeft.setParent(linkedChord);
            linkedParenLeft.setTrack(linkedChord.track());
            const linkedParenRight = rightParen.linkedClone();
            linkedParenRight.setScore(linkedScore);
            linkedParenRight.setParent(linkedChord);
            linkedParenRight.setTrack(linkedChord.track());
            const linkedNotes = [];
            for (const note of notes) {
                linkedNotes.push(note.findLinkedInStaff(linkedStaff));
            }
            EditChord.doAddNoteParentheses(linkedChord, linkedNotes, linkedParenLeft, linkedParenRight);
        }
    }
    static undoRemoveParenthesesFromNote(chord, note, leftParen, removeFromLinked = true) {
        if (!removeFromLinked) {
            EditChord.doRemoveSingleNoteParenthesis(chord, note, leftParen);
            return;
        }
        for (const linkedObject of chord.linkList()) {
            if (linkedObject === chord) {
                EditChord.doRemoveSingleNoteParenthesis(chord, note, leftParen);
                continue;
            }
            const linkedChord = linkedObject;
            const linkedStaff = linkedChord.staff();
            const linkedLeftParen = leftParen.findLinkedInStaff(linkedStaff);
            if (!linkedLeftParen) {
                continue;
            }
            const linkedNote = note.findLinkedInStaff(linkedStaff);
            const noteParenInfo = linkedChord.findNoteParenthesisInfo(linkedNote);
            if (noteParenInfo) {
                EditChord.doRemoveSingleNoteParenthesis(linkedChord, linkedNote, linkedLeftParen);
            }
        }
    }
    static undoClearParenthesisGroup(chord, _notes, leftParen, rightParen, removeFromLinked = true) {
        if (!removeFromLinked) {
            EditChord.doRemoveAllNoteParentheses(chord, leftParen);
            return;
        }
        for (const linkedObject of chord.linkList()) {
            if (linkedObject === chord) {
                EditChord.doRemoveAllNoteParentheses(chord, leftParen);
                continue;
            }
            const linkedChord = linkedObject;
            const linkedStaff = linkedChord.staff();
            const linkedLeftParen = leftParen.findLinkedInStaff(linkedStaff);
            const linkedRightParen = rightParen.findLinkedInStaff(linkedStaff);
            if (!linkedLeftParen && !linkedRightParen) {
                continue;
            }
            // C++ passes linkedLeftParen even if only the right one was found
            EditChord.doRemoveAllNoteParentheses(linkedChord, linkedLeftParen ?? linkedRightParen);
        }
    }
    static doAddNoteParentheses(chord, notes, leftParen, rightParen) {
        const parenInfo = new NoteParenthesisInfo(leftParen, rightParen, notes);
        if (leftParen.generated()) {
            chord.addNoteParenthesisInfo(parenInfo);
        }
        else {
            chord.score().undo(new AddNoteParenthesisInfo(chord, parenInfo));
        }
    }
    static doRemoveSingleNoteParenthesis(chord, note, leftParen) {
        if (leftParen.generated()) {
            chord.removeNoteFromParenthesisInfo(note, leftParen);
            chord.triggerLayout();
        }
        else {
            chord.score().undo(new RemoveSingleNoteParentheses(chord, note, leftParen));
        }
    }
    static doRemoveAllNoteParentheses(chord, leftParen) {
        const noteParenInfo = chord.findNoteParenthesisInfo(leftParen);
        if (leftParen.generated()) {
            chord.removeNoteParenthesisInfo(noteParenInfo);
            chord.triggerLayout();
        }
        else if (noteParenInfo) {
            chord.score().undo(new RemoveNoteParenthesisInfo(chord, noteParenInfo));
        }
    }
}
export class ChangeChordStaffMove extends UndoCommand {
    chordRest;
    staffMove;
    constructor(chordRest, staffMove) {
        super();
        this.chordRest = chordRest;
        this.staffMove = staffMove;
    }
    type() { return CommandType.ChangeChordStaffMove; }
    name() { return 'ChangeChordStaffMove'; }
    objectItems() { return [this.chordRest]; }
    flip(_ed) {
        const v = this.chordRest.staffMove();
        const oldStaff = this.chordRest.vStaffIdx();
        this.chordRest.setStaffMove(this.staffMove);
        this.chordRest.checkStaffMoveValidity();
        this.chordRest.triggerLayout();
        if (this.chordRest.vStaffIdx() === oldStaff) {
            return;
        }
        for (const e of this.chordRest.linkList()) {
            const cr = e;
            if (cr === this.chordRest) {
                continue;
            }
            cr.setStaffMove(this.staffMove);
            cr.checkStaffMoveValidity();
            cr.triggerLayout();
        }
        this.staffMove = v;
    }
}
export class SwapCR extends UndoCommand {
    cr1;
    cr2;
    constructor(cr1, cr2) {
        super();
        this.cr1 = cr1;
        this.cr2 = cr2;
    }
    type() { return CommandType.SwapCR; }
    name() { return 'SwapCR'; }
    objectItems() { return [this.cr1, this.cr2]; }
    flip(_ed) {
        const s1 = this.cr1.segment();
        const s2 = this.cr2.segment();
        const track = this.cr1.track();
        if (this.cr1.isChord() && this.cr2.isChord() && this.cr1.tremoloTwoChord()
            && (this.cr1.tremoloTwoChord() === this.cr2.tremoloTwoChord())) {
            const t = this.cr1.tremoloTwoChord();
            const c1 = t.chord1();
            const c2 = t.chord2();
            t.setParent(c2);
            t.setChords(c2, c1);
        }
        const cr = s1.element(track);
        s1.setElement(track, s2.element(track));
        s2.setElement(track, cr);
        this.cr1.score().setLayout(s1.tick(), this.cr1.staffIdx(), this.cr1);
        this.cr1.score().setLayout(s2.tick(), this.cr1.staffIdx(), this.cr1);
    }
}
export class AddNoteParenthesisInfo extends UndoCommand {
    m_chord;
    m_noteParenInfo;
    constructor(m_chord, m_noteParenInfo) {
        super();
        this.m_chord = m_chord;
        this.m_noteParenInfo = m_noteParenInfo;
    }
    type() { return CommandType.AddNoteParenthesesInfo; }
    name() { return 'AddNoteParenthesesInfo'; }
    redo(_ed) {
        this.m_chord.addNoteParenthesisInfo(this.m_noteParenInfo);
        this.m_chord.triggerLayout();
    }
    undo(_ed) {
        this.m_chord.removeNoteParenthesisInfo(this.m_noteParenInfo);
        this.m_chord.triggerLayout();
    }
}
export class RemoveNoteParenthesisInfo extends UndoCommand {
    m_chord;
    m_noteParenInfo;
    constructor(m_chord, m_noteParenInfo) {
        super();
        this.m_chord = m_chord;
        this.m_noteParenInfo = m_noteParenInfo;
    }
    type() { return CommandType.RemoveNoteParenthesesInfo; }
    name() { return 'RemoveNoteParenthesesInfo'; }
    redo(_ed) {
        this.m_chord.removeNoteParenthesisInfo(this.m_noteParenInfo);
        this.m_chord.triggerLayout();
    }
    undo(_ed) {
        this.m_chord.addNoteParenthesisInfo(this.m_noteParenInfo);
        this.m_chord.triggerLayout();
    }
}
export class RemoveSingleNoteParentheses extends UndoCommand {
    m_chord;
    m_note;
    m_paren;
    constructor(m_chord, m_note, m_paren) {
        super();
        this.m_chord = m_chord;
        this.m_note = m_note;
        this.m_paren = m_paren;
    }
    type() { return CommandType.RemoveSingleNoteParentheses; }
    name() { return 'RemoveSingleNoteParentheses'; }
    objectItems() { return [this.m_chord, this.m_paren]; }
    redo(_ed) {
        this.m_chord.removeNoteFromParenthesisInfo(this.m_note, this.m_paren);
        this.m_chord.triggerLayout();
    }
    undo(_ed) {
        this.m_chord.addNoteToParenthesisInfo(this.m_note, this.m_paren);
        this.m_chord.triggerLayout();
    }
}
noteParenthesesHooks.addChordParentheses = (chord, notes, addToLinked, generated) => EditChord.addChordParentheses(chord, notes, addToLinked, generated);
noteParenthesesHooks.removeChordParentheses = (chord, notes, addToLinked, generated) => EditChord.removeChordParentheses(chord, notes, addToLinked, generated);
