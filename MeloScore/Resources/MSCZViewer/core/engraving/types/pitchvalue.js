/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/types/pitchvalue.h
 */
//---------------------------------------------------------
//   PitchValue
//    used in class Bend, SquareCanvas
//
//    - time is 0 - 60 for 0-100% of the chord duration the
//      bend is attached to
//    - pitch is 100 for one semitone
//---------------------------------------------------------
export class PitchValue {
    time;
    pitch;
    vibrato;
    static MAX_TIME = 60;
    static PITCH_FOR_SEMITONE = 100;
    constructor(time = 0, pitch = 0, vibrato = false) {
        this.time = time;
        this.pitch = pitch;
        this.vibrato = vibrato;
    }
    equals(pv) { return pv.time === this.time && pv.pitch === this.pitch && pv.vibrato === this.vibrato; }
    clone() { return new PitchValue(this.time, this.pitch, this.vibrato); }
}
export function pitchValuesEqual(a, b) {
    return a.length === b.length && a.every((v, i) => v.equals(b[i]));
}
