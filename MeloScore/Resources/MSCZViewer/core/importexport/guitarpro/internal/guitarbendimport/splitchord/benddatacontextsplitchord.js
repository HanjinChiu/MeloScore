/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/guitarbendimport/splitchord/benddatacontextsplitchord.h
 *
 * The std::map<int, ...> members are Maps; their users iterate them in ascending key order.
 */
export class BendDataContextSplitChord {
    bendDataByEndTick = new Map();
    bendChordDurations = new Map();
    reduntantChordTicks = new Map();
    chordTicksForTieBack = new Map();
}
