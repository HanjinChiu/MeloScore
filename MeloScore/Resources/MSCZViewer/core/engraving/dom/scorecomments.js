/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Not in MuseScore: comments (notes, memos) on the score. They are not part of the engraving; they are changed through
 * the undo stack (editing/editcomments.ts). They are saved as JSON in the metaTag COMMENTS_META_TAG of the main score:
 * MuseScore reads unknown metaTags and writes them again (it shows them as an additional property in File > Project
 * properties), so the files stay valid MuseScore files and the comments survive a re-save in MuseScore.
 * A comment is attached to an element (a note, rest, text, ...: its EID, which MuseScore keeps) or to a position: its
 * measure (EID, so inserted or removed measures before it do not move it) with the offset in the measure and its staff
 * (EID and index). The position is also the fallback of an element that no longer exists; the absolute tick and the
 * staff index are the fallback when the measure or the staff no longer exists (like text attached to music, a comment
 * is relative to its anchor: dx/dy in spatium).
 */
import { Fraction } from '../types/fraction.js';
import { SegmentType } from './segment.js';
export const COMMENTS_META_TAG = 'msczViewerComments';
function newId() {
    const c = globalThis.crypto;
    if (c && 'randomUUID' in c) {
        return c.randomUUID();
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
function sanitize(c) {
    if (!c || typeof c !== 'object') {
        return null;
    }
    const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : d);
    const real = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 1000) / 1000 : 0);
    const str = (v) => (typeof v === 'string' ? v : '');
    return {
        id: str(c.id) || newId(),
        text: str(c.text),
        element: str(c.element),
        dx: real(c.dx),
        dy: real(c.dy),
        measure: str(c.measure),
        rtick: num(c.rtick),
        tick: num(c.tick),
        staff: str(c.staff),
        staffIdx: num(c.staffIdx),
        author: str(c.author),
        created: str(c.created),
        modified: str(c.modified),
    };
}
/**
 * The elements of the laid out score, to know whether the element of a comment is (still) in the score: removed
 * elements keep their EID (the undo stack can add them again). Created once for a list of comments.
 */
export class CommentResolver {
    score;
    m_elements = null;
    constructor(score) {
        this.score = score;
    }
    isInScore(el) {
        if (!this.m_elements) {
            this.m_elements = new Set();
            for (const page of this.score.pages()) {
                page.scanElements(e => this.m_elements.add(e));
            }
        }
        return this.m_elements.has(el);
    }
}
/** the comments of a main score */
export class ScoreComments {
    m_score;
    m_comments = [];
    m_listeners = new Set();
    /** a value of the metaTag that could not be read: written again unchanged until comments are added */
    m_unreadable = '';
    constructor(m_score) {
        this.m_score = m_score;
        this.read(m_score.metaTag(COMMENTS_META_TAG));
    }
    read(json) {
        if (!json.trim()) {
            return;
        }
        try {
            const data = JSON.parse(json);
            const list = Array.isArray(data?.comments) ? data.comments : [];
            this.m_comments = list.map(c => sanitize(c)).filter((c) => !!c);
        }
        catch {
            // not ours or broken: keep the text so that saving does not lose it
            this.m_comments = [];
            this.m_unreadable = json;
        }
    }
    /** the value of the metaTag to save ('' = no comments: the tag is not written) */
    metaTagValue() {
        if (!this.m_comments.length) {
            return this.m_unreadable;
        }
        const data = { version: 1, comments: this.m_comments };
        return JSON.stringify(data);
    }
    score() { return this.m_score; }
    comments() { return this.m_comments; }
    comment(id) { return this.m_comments.find(c => c.id === id) ?? null; }
    /** a copy of all comments (to change it and set it with the undo command ChangeScoreComments) */
    cloneComments() { return this.m_comments.map(c => ({ ...c })); }
    /** sets all comments (the undo command; outside of a command the change cannot be undone) */
    setComments(list) {
        this.m_comments = list.map(c => ({ ...c }));
        this.m_unreadable = '';
        for (const l of this.m_listeners) {
            l();
        }
    }
    /** sorted by their position in the score (tick, then staff) */
    sortedComments(resolver = new CommentResolver(this.m_score)) {
        const key = (c) => {
            const p = this.position(c, resolver);
            return p ? [p.tick.ticks(), p.staffIdx] : [c.tick, c.staffIdx];
        };
        return this.m_comments
            .map(c => ({ c, k: key(c) }))
            .sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.c.created.localeCompare(b.c.created))
            .map(x => x.c);
    }
    /**
     * a new comment (not added) at a tick and staff of a score (the main score or a part: a part's staff is mapped to
     * the main score's staff); null if there is no measure at the tick
     */
    makeComment(score, tick, staffIdx, text = '', author = '') {
        const master = this.m_score;
        let staff = score.staff(staffIdx);
        if (score !== master && staff) {
            staff = staff.findLinkedInScore(master) ?? null;
        }
        const measure = master.tick2measure(tick);
        if (!measure || !staff) {
            return null;
        }
        const now = new Date().toISOString();
        return {
            id: newId(),
            text,
            element: '',
            dx: 0,
            dy: 0,
            measure: measure.eid() || measure.assignNewEID(),
            rtick: tick.minus(measure.tick()).ticks(),
            tick: tick.ticks(),
            staff: staff.eid() || staff.assignNewEID(),
            staffIdx: staff.idx(),
            author,
            created: now,
            modified: now,
        };
    }
    /**
     * a new comment (not added) attached to an element (a note, rest, text, ...; a measure: its start), with its
     * position as the fallback: its tick and staff, or for an element outside of measures (a text in a frame) the
     * start of the nearest measure
     */
    makeCommentAt(element, text = '', author = '') {
        const score = element.score();
        if (element.isMeasure()) {
            return this.makeComment(score, element.tick(), element.staffIdx(), text, author);
        }
        let c = null;
        if (element.findMeasure()) {
            c = this.makeComment(score, element.tick(), Math.max(0, element.staffIdx()), text, author);
        }
        else {
            // a frame (or an element in one): the next measure, else the previous one
            let mb = element;
            while (mb && !mb.isMeasureBase()) {
                mb = mb.parentItem();
            }
            const base = mb;
            const m = base?.nextMeasure() ?? base?.prevMeasure() ?? score.firstMeasure();
            c = m ? this.makeComment(score, m.tick(), 0, text, author) : null;
        }
        if (c) {
            c.element = element.eid() || element.assignNewEID();
        }
        return c;
    }
    /** the element a comment is attached to, if it is in the score now */
    element(c, resolver = new CommentResolver(this.m_score)) {
        if (!c.element) {
            return null;
        }
        const item = this.m_score.eidRegister().itemFromEID(c.element);
        return item && item.isEngravingItem() && resolver.isInScore(item) ? item : null;
    }
    /** the position of a comment in the main score now (null if the score has no measures) */
    position(c, resolver = new CommentResolver(this.m_score)) {
        const score = this.m_score;
        const element = this.element(c, resolver);
        const em = element?.findMeasure();
        if (element && em && em.isMeasure()) {
            const tick = element.isMeasure() ? element.tick() : element.tick();
            return { measure: em, tick, staffIdx: Math.max(0, element.staffIdx()), element };
        }
        let measure = null;
        if (c.measure) {
            const item = score.eidRegister().itemFromEID(c.measure);
            if (item && item.isMeasure() && score.tick2measure(item.tick()) === item) {
                measure = item;
            }
        }
        let tick;
        if (measure) {
            tick = measure.tick().plus(Fraction.fromTicks(Math.min(c.rtick, Math.max(0, measure.ticks().ticks() - 1))));
        }
        else {
            const last = score.lastMeasure();
            if (!last) {
                return null;
            }
            tick = Fraction.fromTicks(Math.min(c.tick, Math.max(0, last.endTick().ticks() - 1)));
            measure = score.tick2measure(tick);
            if (!measure) {
                return null;
            }
        }
        let staffIdx = -1;
        if (c.staff) {
            const item = score.eidRegister().itemFromEID(c.staff);
            const idx = item ? score.staves().indexOf(item) : -1;
            if (idx >= 0) {
                staffIdx = idx;
            }
        }
        if (staffIdx < 0) {
            staffIdx = Math.min(c.staffIdx, Math.max(0, score.nstaves() - 1));
        }
        return { measure, tick, staffIdx, element };
    }
    onChanged(listener) {
        this.m_listeners.add(listener);
        return () => this.m_listeners.delete(listener);
    }
}
const s_comments = new WeakMap();
/** the comments of a score (of its main score for a part) */
export function scoreComments(score) {
    const master = score.masterScore();
    let c = s_comments.get(master);
    if (!c) {
        c = new ScoreComments(master);
        s_comments.set(master, c);
    }
    return c;
}
/** the metaTags to write for a score: the main score's comments from the model (if it was used), none in parts */
export function metaTagsToWrite(score) {
    const tags = new Map(score.metaTags());
    if (!score.isMaster()) {
        tags.delete(COMMENTS_META_TAG);
        return tags;
    }
    const c = s_comments.get(score);
    if (c) {
        const v = c.metaTagValue();
        if (v) {
            tags.set(COMMENTS_META_TAG, v);
        }
        else {
            tags.delete(COMMENTS_META_TAG);
        }
    }
    return tags;
}
/** the x position of a tick in a measure (canvas coordinates), like PlaybackCursor::resolveCursorRectByTick */
export function tickCanvasX(measure, tick) {
    let s = measure.first(SegmentType.ChordRest);
    while (s) {
        let ns = s.next(SegmentType.ChordRest);
        while (ns && !ns.visible()) {
            ns = ns.next(SegmentType.ChordRest);
        }
        const t2 = ns ? ns.tick() : measure.endTick();
        if (tick.ge(s.tick()) && tick.lt(t2)) {
            const x1 = s.canvasPos().x();
            let x2;
            if (ns) {
                x2 = ns.canvasPos().x();
            }
            else {
                const seg = measure.findSegment(SegmentType.EndBarLine, measure.endTick());
                x2 = seg ? seg.canvasPos().x() : measure.canvasPos().x() + measure.width();
            }
            const dt = t2.minus(s.tick()).ticks();
            return x1 + (dt > 0 ? (x2 - x1) * tick.minus(s.tick()).ticks() / dt : 0);
        }
        s = ns;
    }
    return measure.canvasPos().x();
}
