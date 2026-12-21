/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/midi/internal/midiimport/importmidi_drum.h/.cpp (namespace MidiDrum)
 */
import { StdMap } from '../../../../framework/global/stdmap.js';
import { smDrumset } from '../../../../engraving/dom/drumset.js';
import { BracketType } from '../../../../engraving/types/types.js';
import { midiImportOperations } from './importmidi_operations.js';
export function haveNonZeroVoices(chords) {
    for (const chordEvent of chords) {
        if (chordEvent.second.voice !== 0) {
            return false;
        }
    }
    return true;
}
/** C++ splitChord(iterator& chordIt, ...): returns the new value of chordIt */
function splitChord(chordIt, notesToMove, chords) {
    const chord = chordIt.second;
    const notes = chord.notes;
    if (notesToMove.size === notes.length) { // just move chord to another voice
        chord.voice = 1;
    }
    else { // split chord
        const newChord = chord.clone();
        newChord.notes = [];
        newChord.voice = 1;
        const updatedOldNotes = [];
        for (let i = 0; i !== notes.length; ++i) {
            if (notesToMove.has(i)) {
                newChord.notes.push(notes[i].clone());
            }
            else {
                updatedOldNotes.push(notes[i]);
            }
        }
        chord.notes = updatedOldNotes;
        chordIt = chords.insert(chordIt.first, newChord);
    }
    return chordIt;
}
export function splitDrumVoices(tracks) {
    for (const track of tracks) {
        const mtrack = track.second;
        const chords = mtrack.chords;
        if (chords.empty()) {
            continue;
        }
        const drumset = mtrack.mtrack.drumTrack() ? smDrumset() : null;
        if (!drumset) {
            continue;
        }
        // all chords of drum track should have voice == 0
        // because allowedVoices == V_1 (see MidiImportOperations)
        // also, all chords should have different onTime values
        for (let chordIt = chords.begin(); chordIt !== chords.end(); chordIt = chordIt.next()) {
            const notes = chordIt.second.notes;
            // search for the drumset pitches with voice = 1
            const notesToMove = new Set();
            for (let i = 0; i !== notes.length; ++i) {
                const pitch = notes[i].pitch;
                if (drumset.isValid(pitch) && drumset.voice(pitch) === 1) {
                    notesToMove.add(i);
                }
            }
            if (notesToMove.size === 0) {
                continue;
            }
            chordIt = splitChord(chordIt, notesToMove, chords);
        }
    }
}
function getNewTrack(newTracks, drumTrack, pitch) {
    let newTrackIt = newTracks.find(pitch);
    if (newTrackIt === newTracks.end()) {
        newTrackIt = newTracks.insert(pitch, drumTrack.clone())[0];
        const newTrack = newTrackIt.second;
        // chords are copied and then cleared -
        // not very efficient way but it's more safe for possible
        // future additions of new fields in MTrack
        newTrack.chords.clear();
        newTrack.name = smDrumset().name(pitch);
    }
    return newTrackIt.second;
}
function splitDrumTrack(drumTrack) {
    const newTracks = new StdMap(); // <percussion note pitch, track>
    if (drumTrack.chords.empty()) {
        return newTracks;
    }
    for (const chordEvent of drumTrack.chords) {
        const onTime = chordEvent.first;
        const chord = chordEvent.second;
        for (const note of chord.notes) {
            const newChord = chord.clone();
            newChord.notes = [];
            newChord.notes.push(note.clone());
            const newTrack = getNewTrack(newTracks, drumTrack, note.pitch);
            newTrack.chords.insert(onTime, newChord);
        }
    }
    return newTracks;
}
export function splitDrumTracks(tracks) {
    for (let it = tracks.begin(); it !== tracks.end(); it = it.next()) {
        if (!it.second.mtrack.drumTrack() || it.second.chords.empty()) {
            continue;
        }
        const opers = midiImportOperations.data().trackOpers;
        if (!opers.doStaffSplit.value(it.second.indexOfOperation)) {
            continue;
        }
        const newTracks = splitDrumTrack(it.second);
        const trackIndex = it.first;
        it = tracks.erase(it);
        for (let i = newTracks.last(); i !== newTracks.end(); i = i.prev()) {
            it = tracks.insert(trackIndex, i.second.clone());
        }
    }
}
/** C++ setBracket(Staff*& staff, int& counter): returns the new [staff, counter] */
function setBracket(staff, counter) {
    if (staff && counter > 1) {
        staff.setBracketType(0, BracketType.NORMAL);
        staff.setBracketSpan(0, counter);
    }
    if (counter) {
        counter = 0;
    }
    if (staff) {
        staff = null;
    }
    return [staff, counter];
}
export function setStaffBracketForDrums(tracks) {
    let counter = 0;
    let firstDrumStaff = null;
    let opIndex = -1;
    for (const track of tracks) {
        if (track.mtrack.drumTrack()) {
            if (opIndex !== track.indexOfOperation) {
                opIndex = track.indexOfOperation;
                [firstDrumStaff, counter] = setBracket(firstDrumStaff, counter);
                firstDrumStaff = track.staff;
            }
            ++counter;
        }
        else {
            [firstDrumStaff, counter] = setBracket(firstDrumStaff, counter);
        }
    }
    setBracket(firstDrumStaff, counter);
}
