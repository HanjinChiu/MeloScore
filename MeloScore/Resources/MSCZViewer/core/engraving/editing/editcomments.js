/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Not in MuseScore: the undo command of the comments (dom/scorecomments.ts). It sets all comments of the main score;
 * the comments do not change the layout, so it lays out only the first measure (a command without a layout range
 * would lay out the whole score).
 */
import { CommandType, UndoCommand } from './undo.js';
import { scoreComments } from '../dom/scorecomments.js';
export class ChangeScoreComments extends UndoCommand {
    m_score;
    m_comments;
    constructor(m_score, comments) {
        super();
        this.m_score = m_score;
        this.m_comments = comments.map(c => ({ ...c }));
    }
    flip(_ed) {
        const model = scoreComments(this.m_score);
        const old = model.cloneComments();
        model.setComments(this.m_comments);
        this.m_comments = old;
        this.m_score.firstMeasure()?.triggerLayout();
    }
    type() { return CommandType.ChangeMetaInfo; }
    name() { return 'ChangeScoreComments'; }
    objectItems() { return [this.m_score]; }
}
