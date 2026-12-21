/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/noteevent.h/.cpp (the play events of a note; only kept for reading and writing here)
 */
export class NoteEvent {
    static NOTE_LENGTH = 1000;
    static GHOST_VELOCITY_MULTIPLIER = 0.6;
    static DEFAULT_VELOCITY_MULTIPLIER = 1.0;
    static SLIDE_AMOUNT = 3;
    m_pitch = 0; // relative pitch to note pitch
    m_ontime = 0; // one unit is 1/1000 of nominal note len
    m_len = NoteEvent.NOTE_LENGTH; // one unit is 1/1000 of nominal note len
    m_velocityMultiplier = NoteEvent.DEFAULT_VELOCITY_MULTIPLIER; // can be used to lower sound (0-1)
    m_play = true; // when 'false', note event is used only for length calculation
    m_offset = 0;
    m_slide = false; // event is slide or glissando
    constructor(a = 0, b = 0, c = NoteEvent.NOTE_LENGTH, d = 1.0, play = true, offset = 0) {
        this.m_pitch = a;
        this.m_ontime = b;
        this.m_len = c;
        this.m_velocityMultiplier = d;
        this.m_play = play;
        this.m_offset = offset;
    }
    clone() {
        const e = new NoteEvent(this.m_pitch, this.m_ontime, this.m_len, this.m_velocityMultiplier, this.m_play, this.m_offset);
        e.m_slide = this.m_slide;
        return e;
    }
    pitch() { return this.m_pitch; }
    ontime() { return this.m_ontime; }
    offtime() { return this.m_ontime + this.m_len; }
    len() { return this.m_len; }
    velocityMultiplier() { return this.m_velocityMultiplier; }
    play() { return this.m_play; }
    offset() { return this.m_offset; }
    slide() { return this.m_slide; }
    setPitch(v) { this.m_pitch = v; }
    setOntime(v) { this.m_ontime = v; }
    setLen(v) { this.m_len = v; }
    setVelocityMultiplier(v) { this.m_velocityMultiplier = v; }
    setOffset(v) { this.m_offset = v; }
    setSlide(slide) { this.m_slide = slide; }
}
