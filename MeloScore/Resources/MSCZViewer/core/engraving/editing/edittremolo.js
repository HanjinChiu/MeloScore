/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/edittremolo.h/.cpp (MoveTremolo)
 */
import { CommandType, UndoCommand } from './undo.js';
export class MoveTremolo extends UndoCommand {
    score;
    chord1Tick;
    chord2Tick;
    trem;
    track;
    oldC1 = null;
    oldC2 = null;
    constructor(score, chord1Tick, chord2Tick, trem, track) {
        super();
        this.score = score;
        this.chord1Tick = chord1Tick;
        this.chord2Tick = chord2Tick;
        this.trem = trem;
        this.track = track;
    }
    type() { return CommandType.MoveTremolo; }
    name() { return 'MoveTremolo'; }
    objectItems() { return [this.trem]; }
    redo(_ed) {
        // Find new tremolo chords
        const m1 = this.score.tick2measure(this.chord1Tick);
        const m2 = this.score.tick2measure(this.chord2Tick);
        if (!m1 || !m2) {
            return;
        }
        const c1 = m1.findChord(this.chord1Tick, this.track);
        const c2 = m2.findChord(this.chord2Tick, this.track);
        if (!c1 || !c2) {
            return;
        }
        // Remember the old tremolo chords
        this.oldC1 = this.trem.chord1();
        this.oldC2 = this.trem.chord2();
        // Move tremolo away from old chords
        this.trem.chord1().setTremoloTwoChord(null);
        this.trem.chord2().setTremoloTwoChord(null);
        // Delete old tremolo on c1 and c2, if present
        if (c1.tremoloTwoChord() && (c1.tremoloTwoChord() !== this.trem)) {
            if (c2.tremoloTwoChord() === c1.tremoloTwoChord()) {
                c2.tremoloTwoChord().setChords(c1, c2);
            }
            else {
                c1.tremoloTwoChord().setChords(c1, null);
            }
            c1.setTremoloTwoChord(null);
        }
        if (c2.tremoloTwoChord() && (c2.tremoloTwoChord() !== this.trem)) {
            c2.tremoloTwoChord().setChords(null, c2);
            c2.setTremoloTwoChord(null);
        }
        // Move tremolo to new chords
        c1.setTremoloTwoChord(this.trem);
        c2.setTremoloTwoChord(this.trem);
        this.trem.setChords(c1, c2);
        this.trem.setParent(c1);
        // Tremolo would cross barline, so remove it
        if (m1 !== m2) {
            this.score.undoRemoveElement(this.trem);
            return;
        }
        // One of the notes crosses a barline, so remove the tremolo
        if (!c1.ticks().eq(c2.ticks())) {
            this.score.undoRemoveElement(this.trem);
        }
    }
    undo(_ed) {
        // Move tremolo to old position
        this.trem.chord1().setTremoloTwoChord(null);
        this.trem.chord2().setTremoloTwoChord(null);
        this.oldC1.setTremoloTwoChord(this.trem);
        this.oldC2.setTremoloTwoChord(this.trem);
        this.trem.setChords(this.oldC1, this.oldC2);
        this.trem.setParent(this.oldC1);
    }
}
