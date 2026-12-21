/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/editnote.h/.cpp
 *
 * TODO(port): ChangeNoteEventList, ChangeNoteEvent, ChangeChordPlayEventType (playback)
 */
import { CommandType, UndoCommand } from './undo.js';
export class ChangePitch extends UndoCommand {
    note;
    pitch;
    tpc1;
    tpc2;
    constructor(note, pitch, tpc1, tpc2) {
        super();
        this.note = note;
        this.pitch = pitch;
        this.tpc1 = tpc1;
        this.tpc2 = tpc2;
    }
    type() { return CommandType.ChangePitch; }
    name() { return 'ChangePitch'; }
    objectItems() { return [this.note]; }
    flip(_ed) {
        const fPitch = this.note.pitch();
        const fTpc1 = this.note.tpc1();
        const fTpc2 = this.note.tpc2();
        // do not change unless necessary
        if (fPitch === this.pitch && fTpc1 === this.tpc1 && fTpc2 === this.tpc2) {
            return;
        }
        this.note.setPitch(this.pitch, this.tpc1, this.tpc2);
        this.pitch = fPitch;
        this.tpc1 = fTpc1;
        this.tpc2 = fTpc2;
        this.note.triggerLayout();
    }
}
/**
 * To use with tablatures to force a specific note fretting;
 * Pitch, string and fret must be changed all together; otherwise,
 * if they are not consistent among themselves, the refretting algorithm may re-assign
 * fret and string numbers for (potentially) all the notes of all the chords of a segment.
 */
export class ChangeFretting extends UndoCommand {
    note;
    pitch;
    string;
    fret;
    tpc1;
    tpc2;
    constructor(note, pitch, string, fret, tpc1, tpc2) {
        super();
        this.note = note;
        this.pitch = pitch;
        this.string = string;
        this.fret = fret;
        this.tpc1 = tpc1;
        this.tpc2 = tpc2;
    }
    type() { return CommandType.ChangeFretting; }
    name() { return 'ChangeFretting'; }
    objectItems() { return [this.note]; }
    flip(_ed) {
        const fPitch = this.note.pitch();
        const fString = this.note.string();
        const fFret = this.note.fret();
        const fTpc1 = this.note.tpc1();
        const fTpc2 = this.note.tpc2();
        // do not change unless necessary
        if (fPitch === this.pitch && fString === this.string && fFret === this.fret && fTpc1 === this.tpc1 && fTpc2 === this.tpc2) {
            return;
        }
        this.note.setPitch(this.pitch, this.tpc1, this.tpc2);
        this.note.setString(this.string);
        this.note.setFret(this.fret);
        this.pitch = fPitch;
        this.string = fString;
        this.fret = fFret;
        this.tpc1 = fTpc1;
        this.tpc2 = fTpc2;
        this.note.triggerLayout();
    }
}
export class ChangeVelocity extends UndoCommand {
    note;
    userVelocity;
    constructor(note, userVelocity) {
        super();
        this.note = note;
        this.userVelocity = userVelocity;
    }
    type() { return CommandType.ChangeVelocity; }
    name() { return 'ChangeVelocity'; }
    objectItems() { return [this.note]; }
    flip(_ed) {
        const v = this.note.userVelocity();
        this.note.setUserVelocity(this.userVelocity);
        this.userVelocity = v;
    }
}
