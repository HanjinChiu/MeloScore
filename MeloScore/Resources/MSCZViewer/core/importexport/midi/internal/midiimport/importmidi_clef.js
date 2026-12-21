/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/midi/internal/midiimport/importmidi_clef.h/.cpp (namespace MidiClef)
 */
import { Fraction } from '../../../../engraving/types/fraction.js';
import { ClefType, ElementType, VOICES } from '../../../../engraving/types/types.js';
import { SegmentType } from '../../../../engraving/dom/segment.js';
import { Clef } from '../../../../engraving/dom/clef.js';
import { ClefTypeList } from '../../../../engraving/dom/clefinfo.js';
import { ReducedFraction } from './importmidi_fraction.js';
import { beatLength } from './importmidi_meter.js';
import { midiImportOperations } from './importmidi_operations.js';
import { TieState, TieStateMachine } from './importmidi_tie.js';
const INT_MAX = 2147483647;
class AveragePitch {
    sumPitch_;
    count_;
    constructor(sumPitch_ = 0, count_ = 0) {
        this.sumPitch_ = sumPitch_;
        this.count_ = count_;
    }
    pitch() { return Math.round(this.sumPitch_ * 1.0 / this.count_); }
    addPitch(pitch) {
        this.sumPitch_ += pitch;
        ++this.count_;
    }
    /** operator+= */
    add(other) {
        this.sumPitch_ += other.sumPitch_;
        this.count_ += other.count_;
    }
}
class MinMaxPitch {
    minPitch_;
    maxPitch_;
    constructor(minPitch_ = INT_MAX, maxPitch_ = -1) {
        this.minPitch_ = minPitch_;
        this.maxPitch_ = maxPitch_;
    }
    minPitch() { return this.minPitch_; }
    maxPitch() { return this.maxPitch_; }
    empty() { return this.minPitch_ === INT_MAX || this.maxPitch_ === -1; }
    addPitch(pitch) {
        if (pitch < this.minPitch_) {
            this.minPitch_ = pitch;
        }
        if (pitch > this.maxPitch_) {
            this.maxPitch_ = pitch;
        }
    }
}
function clefMidPitch() {
    const midPitch = 60;
    return midPitch;
}
export function clefTypeFromAveragePitch(averagePitch) {
    return averagePitch < clefMidPitch() ? ClefType.F : ClefType.G;
}
//---------------------------------------------------------
//   createClef
//---------------------------------------------------------
function createClef(clefType, staff, tick, isSmall = false) {
    if (tick === 0) {
        staff.setDefaultClefType(new ClefTypeList(clefType, clefType));
    }
    else {
        const m = staff.score().tick2measure(Fraction.fromTicks(tick));
        const seg = m.getSegment(SegmentType.Clef, Fraction.fromTicks(tick));
        const clef = new Clef(seg); // Factory::createClef
        clef.setClefType(clefType);
        const track = staff.idx() * VOICES;
        clef.setTrack(track);
        clef.setGenerated(false);
        clef.mutldata().setMag(staff.staffMag(Fraction.fromTicks(tick)));
        clef.setSmall(isSmall);
        seg.add(clef);
    }
}
function chordRestAt(seg, track) {
    return seg.element(track);
}
function findAverageSegPitch(seg, strack) {
    const averagePitch = new AveragePitch();
    for (let voice = 0; voice < VOICES; ++voice) {
        const cr = chordRestAt(seg, strack + voice);
        if (cr && cr.isChord()) {
            const chord = cr;
            for (const note of chord.notes()) {
                averagePitch.addPitch(note.pitch());
            }
        }
    }
    return averagePitch;
}
function findMinMaxSegPitch(seg, strack) {
    const minMaxPitch = new MinMaxPitch();
    for (let voice = 0; voice < VOICES; ++voice) {
        const cr = chordRestAt(seg, strack + voice);
        if (cr && cr.isChord()) {
            const chord = cr;
            for (const note of chord.notes()) {
                minMaxPitch.addPitch(note.pitch());
            }
        }
    }
    return minMaxPitch;
}
// clef index: 0 - treble, 1 - bass
function findPitchPenaltyForClef(pitch, clefIndex) {
    const farPitchPenalty = 10000;
    const veryFarPitchPenalty = 20000;
    const approxPitchPenalty = 1;
    const dx = 5;
    const midPitch = clefMidPitch(); // all notes equal or upper - better in G clef
    const highPitch = midPitch + dx; // almost all notes equal or upper - in G clef
    const lowPitch = midPitch - dx; // almost all notes lower - in F clef
    const highestPitch = highPitch + dx; // all notes equal or upper - in G clef
    const lowestPitch = lowPitch - dx; // all notes lower - in F clef
    switch (clefIndex) {
        case 0:
            if (pitch < lowestPitch) {
                return veryFarPitchPenalty;
            }
            else if (pitch < lowPitch) {
                return farPitchPenalty;
            }
            else if (pitch < midPitch) {
                return approxPitchPenalty;
            }
            break;
        case 1:
            if (pitch >= highestPitch) {
                return veryFarPitchPenalty;
            }
            else if (pitch >= highPitch) {
                return farPitchPenalty;
            }
            else if (pitch >= midPitch) {
                return approxPitchPenalty;
            }
            break;
        default:
            break;
    }
    return 0;
}
function findChordRest(seg, strack) {
    let elType = ElementType.INVALID;
    let newRestLen = new ReducedFraction(0, 1);
    for (let voice = 0; voice < VOICES; ++voice) {
        const cr = chordRestAt(seg, strack + voice);
        if (!cr) {
            continue;
        }
        if (cr.isChord()) {
            elType = ElementType.CHORD;
            break;
        }
        else if (cr.isRest()) {
            elType = ElementType.REST;
            newRestLen = ReducedFraction.max(newRestLen, ReducedFraction.fromFraction(cr.globalTicks()));
        }
    }
    return [elType, newRestLen];
}
function findClefChangePenalty(pos, clefIndex, trebleBassPath, segment, staff) {
    if (pos === 0) {
        return 0;
    }
    const clefChangePenalty = 1000;
    const prevClefChangePenalty = 10001;
    const orphanChordPenalty = 2;
    const notesBetweenClefs = 5; // should be >= 2
    let j = pos;
    let totalRestLen = new ReducedFraction(0, 1);
    let penalty = 0;
    const strack = staff.idx() * VOICES;
    const barFraction = ReducedFraction.fromFraction(staff.score().sigmap().timesig(segment.tick()).timesig());
    const beatLen = beatLength(barFraction);
    // find backward penalty
    for (let segPrev = segment.prev1(SegmentType.ChordRest);; segPrev = segPrev.prev1(SegmentType.ChordRest)) {
        if (!segPrev) {
            penalty += clefChangePenalty;
            break;
        }
        const el = findChordRest(segPrev, strack);
        if (el[0] === ElementType.CHORD) {
            --j;
            if (j === pos - notesBetweenClefs) {
                break;
            }
            if (j === 0 || trebleBassPath[clefIndex][j] !== clefIndex) {
                if (j === pos - 1) {
                    penalty += prevClefChangePenalty;
                }
                else {
                    penalty += clefChangePenalty;
                }
                break;
            }
            totalRestLen = new ReducedFraction(0, 1);
        }
        else if (el[0] === ElementType.REST) {
            totalRestLen = totalRestLen.plus(el[1]);
            if (totalRestLen.ge(beatLen)) {
                if (j !== pos) {
                    penalty += orphanChordPenalty;
                }
                break;
            }
        }
    }
    // find forward penalty
    let chordCounter = 0;
    for (let seg = segment;; seg = seg.next1(SegmentType.ChordRest)) {
        if (!seg) {
            penalty += clefChangePenalty;
            break;
        }
        const el = findChordRest(seg, strack);
        if (el[0] === ElementType.CHORD) {
            ++chordCounter;
            if (chordCounter === notesBetweenClefs) {
                break;
            }
            totalRestLen = new ReducedFraction(0, 1);
        }
        else if (el[0] === ElementType.REST) {
            totalRestLen = totalRestLen.plus(el[1]);
            if (totalRestLen.ge(beatLen)) {
                penalty += orphanChordPenalty;
                break;
            }
        }
    }
    return penalty;
}
function clefFromIndex(index) {
    return (index === 0) ? ClefType.G : ClefType.F;
}
function makeDynamicProgrammingStep(penalties, optimalPaths, pos, tieState, minMaxPitch, seg, staff) {
    for (let clefIndex = 0; clefIndex !== 2; ++clefIndex) {
        // std::vector::resize(pos + 1): new elements are 0
        const path = optimalPaths[clefIndex];
        path.length = Math.min(path.length, pos + 1);
        while (path.length < pos + 1) {
            path.push(0);
        }
    }
    for (let curClef = 0; curClef !== 2; ++curClef) {
        const significantPitch = (curClef === 0) ? minMaxPitch.minPitch() : minMaxPitch.maxPitch();
        const pitchPenalty = findPitchPenaltyForClef(significantPitch, curClef);
        let minPenalty = INT_MAX;
        let minIndex = 0;
        for (let prevClef = 0; prevClef !== 2; ++prevClef) {
            let penalty = pitchPenalty;
            if (prevClef !== curClef) {
                if (tieState === TieState.TIED_BACK || tieState === TieState.TIED_BOTH) {
                    continue; // there is a tie breakage that is incorrect
                }
                penalty += findClefChangePenalty(pos, prevClef, optimalPaths, seg, staff);
            }
            penalty += (pos > 0) ? penalties[prevClef][(pos + 1) % 2] : 0;
            if ((prevClef !== curClef && penalty < minPenalty)
                || (prevClef === curClef && penalty <= minPenalty)) {
                minPenalty = penalty;
                minIndex = prevClef;
            }
        }
        penalties[curClef][pos % 2] = minPenalty;
        if (pos > 0) {
            optimalPaths[curClef][pos] = minIndex;
        }
    }
}
// clefs should be created from the beginning to the end of the score
// (otherwise clefs that are equal the default staff clef at the beginning
//  will be ignored),
// results of dynamic programming are collected from the end to the beginning
// so we need to store temporary results
/** C++ createClefs(Staff*, optimalPaths, lastClef, segments) (overload of createClefs) */
function createClefsFromPaths(staff, optimalPaths, lastClef, segments) {
    const clefsAndTicks = [];
    let currentClef = lastClef;
    for (let i = optimalPaths[0].length - 1; i; --i) {
        const prevClef = optimalPaths[currentClef][i];
        if (prevClef !== currentClef) {
            clefsAndTicks.push([clefFromIndex(currentClef), segments[i].tick().ticks()]);
            currentClef = prevClef;
        }
    }
    if (clefsAndTicks.length === 0) {
        return false;
    }
    createClef(clefFromIndex(currentClef), staff, 0); // main staff clef
    for (let i = clefsAndTicks.length; i; --i) { // clef changes
        createClef(clefsAndTicks[i - 1][0], staff, clefsAndTicks[i - 1][1], true);
    }
    return true;
}
function createMainClefFromAveragePitch(staff, strack) {
    const allAveragePitch = new AveragePitch();
    for (let seg = staff.score().firstSegment(SegmentType.ChordRest); seg; seg = seg.next1(SegmentType.ChordRest)) {
        allAveragePitch.add(findAverageSegPitch(seg, strack));
    }
    const mainClef = clefTypeFromAveragePitch(allAveragePitch.pitch());
    createClef(mainClef, staff, 0);
}
export function hasGFclefs(templ) {
    if (!templ) {
        return false;
    }
    const staveCount = templ.staffCount;
    let hasG = false;
    let hasF = false;
    for (let i = 0; i !== staveCount; ++i) {
        switch (templ.clefTypes[i].concertClef) {
            case ClefType.G:
                hasG = true;
                break;
            case ClefType.F:
                hasF = true;
                break;
            default:
                break;
        }
    }
    return hasG && hasF;
}
export function createClefs(staff, indexOfOperation, isDrumTrack) {
    const opers = midiImportOperations.data().trackOpers;
    const trackInstrList = opers.msInstrList.value(indexOfOperation);
    const msInstrIndex = opers.msInstrIndex.value(indexOfOperation);
    const hasInstrument = trackInstrList.length !== 0 && !!trackInstrList[msInstrIndex];
    if (isDrumTrack && !hasInstrument) {
        createClef(ClefType.PERC, staff, 0);
        return;
    }
    const strack = staff.idx() * VOICES;
    let mainClefWasSet = false;
    const canChangeClef = !hasInstrument || hasGFclefs(trackInstrList[msInstrIndex]);
    if (opers.changeClef.value(indexOfOperation) && canChangeClef) {
        const tieTracker = new TieStateMachine();
        // find optimal clef changes via dynamic programming
        // 0 - treble, 1 - bass; remember only 2 last positions to save memory (2 = current + prev)
        const penalties = [[0, 0], [0, 0]];
        const optimalPaths = [[], []]; // first col is unused
        const segments = [];
        let pos = 0;
        for (let seg = staff.score().firstSegment(SegmentType.ChordRest); seg; seg = seg.next1(SegmentType.ChordRest)) {
            const minMaxPitch = findMinMaxSegPitch(seg, strack);
            if (minMaxPitch.empty()) { // no chords
                continue;
            }
            tieTracker.addSeg(seg, strack);
            segments.push(seg);
            makeDynamicProgrammingStep(penalties, optimalPaths, pos, tieTracker.state(), minMaxPitch, seg, staff);
            ++pos;
        }
        if (optimalPaths[0].length !== 0) {
            const lastClef = (penalties[1][(pos - 1) % 2] < penalties[0][(pos - 1) % 2]) ? 1 : 0;
            // get the optimal clef changes found via dynamic programming
            if (createClefsFromPaths(staff, optimalPaths, lastClef, segments)) {
                mainClefWasSet = true;
            }
        }
    }
    if (!mainClefWasSet && canChangeClef) {
        createMainClefFromAveragePitch(staff, strack);
    }
}
