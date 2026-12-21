/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/midi/internal/midiimport/importmidi_tie.h/.cpp (namespace MidiTie)
 */
import { VOICES } from '../../../../engraving/types/types.js';
import { SegmentType } from '../../../../engraving/dom/segment.js';
import { StdSet } from '../../../../framework/global/stdmap.js';
function isTied(seg, strack, voice, tieFunc) {
    const cr = seg.element(strack + voice);
    if (cr && cr.isChord()) {
        const chord = cr;
        const notes = chord.notes();
        for (const note of notes) {
            if (tieFunc(note)) {
                return true;
            }
        }
    }
    return false;
}
export function isTiedFor(seg, strack, voice) {
    return isTied(seg, strack, voice, n => n.tieFor());
}
export function isTiedBack(seg, strack, voice) {
    return isTied(seg, strack, voice, n => n.tieBack());
}
export var TieState;
(function (TieState) {
    TieState[TieState["UNTIED"] = 0] = "UNTIED";
    TieState[TieState["TIED_FOR"] = 1] = "TIED_FOR";
    TieState[TieState["TIED_BOTH"] = 2] = "TIED_BOTH";
    TieState[TieState["TIED_BACK"] = 3] = "TIED_BACK";
})(TieState || (TieState = {}));
export class TieStateMachine {
    static State = TieState;
    tiedVoices = new StdSet();
    state_ = TieState.UNTIED;
    state() { return this.state_; }
    addSeg(seg, strack) {
        let isChord = false;
        for (let voice = 0; voice < VOICES; ++voice) {
            const cr = seg.element(strack + voice);
            if (!cr || !cr.isChord()) {
                continue;
            }
            if (!isChord) {
                isChord = true;
            }
            const tiedFor = isTiedFor(seg, strack, voice);
            const tiedBack = isTiedBack(seg, strack, voice);
            if (tiedFor && !tiedBack) {
                this.tiedVoices.insert(voice);
            }
            else if (!tiedFor && tiedBack) {
                this.tiedVoices.eraseKey(voice);
            }
        }
        if (!isChord) {
            return;
        }
        if (this.tiedVoices.empty() && (this.state_ === TieState.TIED_FOR
            || this.state_ === TieState.TIED_BOTH)) {
            this.state_ = TieState.TIED_BACK;
        }
        else if (this.tiedVoices.empty() && this.state_ === TieState.TIED_BACK) {
            this.state_ = TieState.UNTIED;
        }
        else if (!this.tiedVoices.empty() && (this.state_ === TieState.TIED_BACK
            || this.state_ === TieState.UNTIED)) {
            this.state_ = TieState.TIED_FOR;
        }
        else if (!this.tiedVoices.empty() && this.state_ === TieState.TIED_FOR) {
            this.state_ = TieState.TIED_BOTH;
        }
    }
}
/** (C++ QT_DEBUG only) */
export function areTiesConsistent(staff) {
    const strack = staff.idx() * VOICES;
    for (let voice = 0; voice < VOICES; ++voice) {
        let isTie = false;
        for (let seg = staff.score().firstSegment(SegmentType.All); seg; seg = seg.next1()) {
            if (seg.segmentType() === SegmentType.ChordRest) {
                const cr = seg.element(strack + voice);
                if (cr && cr.isRest() && isTie) {
                    return false;
                }
                if (isTiedBack(seg, strack, voice)) {
                    if (!isTie) {
                        return false;
                    }
                    isTie = false;
                }
                if (isTiedFor(seg, strack, voice)) {
                    if (isTie) {
                        return false;
                    }
                    isTie = true;
                }
            }
        }
        if (isTie) {
            return false;
        }
    }
    return true;
}
