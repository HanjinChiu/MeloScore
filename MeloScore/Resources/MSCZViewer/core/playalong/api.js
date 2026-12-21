/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Playalong (not in MuseScore): the measures of a score in the order they are played (repeats, voltas, jumps and
 * codas unrolled by the RepeatList) with the pitches the player is expected to play, and the rectangle of a measure
 * to highlight. The score following itself is done by the app (editor/playalong).
 * Rectangles are in inches from the top left of their page, like the other view APIs.
 */
import { DPI } from '../engraving/types/types.js';
import { SegmentType } from '../engraving/dom/segment.js';
import { Fraction } from '../engraving/types/fraction.js';
import { PlaybackCursor } from '../notationscene/playbackcursor.js';
function measureEvents(score, m, partIds) {
    const events = [];
    const staves = [];
    for (let staffIdx = 0; staffIdx < score.nstaves(); ++staffIdx) {
        const staff = score.staff(staffIdx);
        if (!staff || !staff.part()?.show()) {
            continue;
        }
        if (partIds && !partIds.includes(staff.part().id())) {
            continue;
        }
        staves.push(staffIdx);
    }
    for (let s = m.first(SegmentType.ChordRest); s; s = s.next(SegmentType.ChordRest)) {
        const pitches = [];
        for (const staffIdx of staves) {
            for (let track = staffIdx * 4; track < staffIdx * 4 + 4; ++track) {
                const e = s.element(track);
                if (!e || !e.isChord()) {
                    continue;
                }
                for (const note of e.notes()) {
                    // tied notes are not played again
                    if (!note.play() || note.tieBack()) {
                        continue;
                    }
                    const p = note.ppitch();
                    if (!pitches.includes(p)) {
                        pitches.push(p);
                    }
                }
            }
        }
        if (pitches.length) {
            events.push({ tick: s.tick().ticks(), pitches: pitches.sort((a, b) => a - b) });
        }
    }
    return events;
}
/**
 * the measures of the score in the order they are played (repeats expanded); `partIds`: the parts the player plays
 * (null: all parts)
 */
export function playalongMeasures(score, partIds = null) {
    const master = score.masterScore();
    const repeatList = master.repeatList(true);
    const result = [];
    const cache = new Map();
    repeatList.forEach((rs, segmentIdx) => {
        const offset = rs.utick - rs.tick;
        for (const m of rs.measureList()) {
            let events = cache.get(m);
            if (!events) {
                events = measureEvents(master, m, partIds);
                cache.set(m, events);
            }
            result.push({
                index: result.length,
                tick: m.tick().ticks(),
                utick: m.tick().ticks() + offset,
                ticks: m.ticks().ticks(),
                number: m.no() + 1,
                repeatSegment: segmentIdx,
                events,
            });
        }
    });
    return result;
}
/**
 * the rectangle of the measure at a raw tick (the height of its system; a multimeasure rest if it covers it) and its
 * number shown to the user
 */
export function playalongMeasureBounds(score, tick) {
    const m = score.tick2measureMM(Fraction.fromTicks(tick));
    const page = m?.system()?.page();
    if (!m || !page) {
        return null;
    }
    const pageIdx = score.pages().indexOf(page);
    const cursor = new PlaybackCursor(score).resolveCursorRectByTick(m.tick().ticks());
    if (pageIdx < 0 || !cursor.isValid()) {
        return null;
    }
    const pos = m.canvasPos();
    const pp = page.pos();
    return {
        page: pageIdx,
        x: (pos.x() - pp.x()) / DPI,
        y: (cursor.y() - pp.y()) / DPI,
        width: m.ldata().bbox().width() / DPI,
        height: cursor.height() / DPI,
        number: m.no() + 1,
    };
}
