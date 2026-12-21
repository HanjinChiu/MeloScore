/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/editexcerpt.h/.cpp (AddExcerpt, RemoveExcerpt, SwapExcerpt, ChangeExcerptTitle) and of
 * the MasterScore functions of excerpt.cpp/masterscore.cpp (deleteExcerpt, removeExcerpt, initAndAddExcerpt,
 * initExcerpt, initEmptyExcerpt) and Score::clone (score.cpp), which are added by this module (module augmentation).
 */
import { VOICES } from '../types/types.js';
import { MasterScore } from '../dom/masterscore.js';
import { CommandType, UndoCommand } from './undo.js';
import { Unlink } from './addremoveelement.js';
import { Score } from '../dom/score.js';
import { Excerpt } from '../dom/excerpt.js';
import { Sid } from '../style/styledef.js';
import './edit.js';
MasterScore.prototype.initAndAddExcerpt = function (excerpt, fakeUndo) {
    this.initExcerpt(excerpt);
    const excerptCmd = new AddExcerpt(excerpt);
    if (fakeUndo) {
        excerptCmd.redo(null);
    }
    else {
        excerpt.excerptScore().undo(excerptCmd);
    }
};
MasterScore.prototype.initExcerpt = function (excerpt) {
    if (excerpt.inited()) {
        excerpt.excerptScore().doLayout();
        return;
    }
    const score = new Score(this.masterScore());
    excerpt.setExcerptScore(score);
    score.style().set(Sid.createMultiMeasureRests, true);
    this.initParts(excerpt);
    Excerpt.createExcerpt(excerpt);
    excerpt.setInited(true);
    if (!score.style().isDefault(Sid.timeSigPlacement)) {
        score.resetStyleValue(Sid.timeSigPlacement);
    }
};
MasterScore.prototype.initEmptyExcerpt = function (excerpt) {
    if (excerpt.inited()) {
        return;
    }
    Excerpt.cloneMeasures(this, excerpt.excerptScore());
    excerpt.setInited(true);
};
Score.prototype.clone = function () {
    // TODO: see comments regarding setting version in corresponding code in 3.x branch
    // and also compare to MasterScore::clone()
    const excerpt = new Excerpt(this.masterScore());
    excerpt.setName(this.name());
    const tracks = [];
    for (const part of this.parts()) {
        excerpt.parts().push(part);
        for (let track = part.startTrack(); track < part.endTrack(); ++track) {
            tracks.push([track, track]);
        }
    }
    excerpt.setTracksMapping(tracks);
    this.masterScore().initAndAddExcerpt(excerpt, true);
    this.masterScore().removeExcerpt(excerpt);
    return excerpt.excerptScore();
};
MasterScore.prototype.removeExcerpt = function (ex) {
    const i = this.excerpts().indexOf(ex);
    if (i >= 0) {
        this.excerpts().splice(i, 1);
        this.setExcerptsChanged(true);
    }
};
MasterScore.prototype.deleteExcerpt = function (excerpt) {
    const partScore = excerpt.excerptScore();
    if (!partScore) {
        return;
    }
    // unlink the staves in the excerpt
    for (const st of partScore.staves()) {
        const hasLinksInMaster = !!st.links()?.some(le => le.score() === this);
        if (hasLinksInMaster) {
            const staffIdx = st.idx();
            // unlink the spanners
            for (const sp of partScore.spanner()) {
                if (sp.staffIdx() === staffIdx) {
                    sp.undoUnlink();
                }
            }
            const sTrack = staffIdx * VOICES;
            const eTrack = sTrack + VOICES;
            // unlink elements and annotation
            const fm = partScore.firstMeasureMM();
            for (let s = fm ? fm.first() : null; s; s = s.next1MM()) {
                for (let track = eTrack - 1; track >= sTrack; --track) {
                    const el = s.element(track);
                    if (el) {
                        el.undoUnlink();
                    }
                }
                for (const e of s.annotations()) {
                    if (e.staffIdx() === staffIdx) {
                        e.undoUnlink();
                    }
                }
            }
            // unlink the staff
            this.undo(new Unlink(st));
        }
    }
    this.undo(new RemoveExcerpt(excerpt));
};
export class AddExcerpt extends UndoCommand {
    excerpt;
    constructor(excerpt) {
        super();
        this.excerpt = excerpt;
    }
    undo(_ed) { this.excerpt.masterScore().removeExcerpt(this.excerpt); }
    redo(_ed) { this.excerpt.masterScore().addExcerpt(this.excerpt); }
    type() { return CommandType.AddExcerpt; }
    name() { return 'AddExcerpt'; }
    objectItems() {
        const score = this.excerpt.masterScore();
        return score ? [score] : [];
    }
}
export class RemoveExcerpt extends UndoCommand {
    excerpt;
    index;
    constructor(excerpt) {
        super();
        this.excerpt = excerpt;
        this.index = excerpt.masterScore().excerpts().indexOf(excerpt);
    }
    undo(_ed) { this.excerpt.masterScore().addExcerpt(this.excerpt, this.index); }
    redo(_ed) { this.excerpt.masterScore().removeExcerpt(this.excerpt); }
    type() { return CommandType.RemoveExcerpt; }
    name() { return 'RemoveExcerpt'; }
    objectItems() {
        const score = this.excerpt.masterScore();
        return score ? [score] : [];
    }
}
export class SwapExcerpt extends UndoCommand {
    score;
    pos1;
    pos2;
    constructor(score, pos1, pos2) {
        super();
        this.score = score;
        this.pos1 = pos1;
        this.pos2 = pos2;
    }
    type() { return CommandType.SwapExcerpt; }
    name() { return 'SwapExcerpt'; }
    objectItems() { return [this.score]; }
    flip(_ed) {
        const excerpts = this.score.excerpts();
        const tmp = excerpts[this.pos1];
        excerpts[this.pos1] = excerpts[this.pos2];
        excerpts[this.pos2] = tmp;
        this.score.setExcerptsChanged(true);
    }
}
export class ChangeExcerptTitle extends UndoCommand {
    excerpt;
    title;
    constructor(excerpt, title) {
        super();
        this.excerpt = excerpt;
        this.title = title;
    }
    type() { return CommandType.ChangeExcerptTitle; }
    name() { return 'ChangeExcerptTitle'; }
    flip(_ed) {
        const s = this.title;
        this.title = this.excerpt.name();
        this.excerpt.setName(s);
        this.excerpt.masterScore().setExcerptsChanged(true);
    }
}
// ---------------------------------------------------------
//   AddPartToExcerpt
// ---------------------------------------------------------
export class AddPartToExcerpt extends UndoCommand {
    m_excerpt;
    m_part;
    m_targetPartIdx;
    constructor(m_excerpt, m_part, m_targetPartIdx) {
        super();
        this.m_excerpt = m_excerpt;
        this.m_part = m_part;
        this.m_targetPartIdx = m_targetPartIdx;
    }
    undo(_ed) {
        const parts = this.m_excerpt.parts();
        const i = parts.indexOf(this.m_part);
        if (i >= 0) {
            parts.splice(i, 1);
        }
        const score = this.m_excerpt.excerptScore();
        if (score) {
            score.removePart(this.m_part);
        }
    }
    redo(_ed) {
        const excerptParts = this.m_excerpt.parts();
        if (this.m_targetPartIdx < excerptParts.length) {
            excerptParts.splice(this.m_targetPartIdx, 0, this.m_part);
        }
        else {
            excerptParts.push(this.m_part);
        }
        const score = this.m_excerpt.excerptScore();
        if (score) {
            score.insertPart(this.m_part, this.m_targetPartIdx);
        }
    }
    type() { return CommandType.AddPartToExcerpt; }
    name() { return 'AddPartToExcerpt'; }
    objectItems() { return [this.m_part]; }
}
