/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of parts of src/engraving/editing/editscoreproperties.h/.cpp
 */
import { CommandType, UndoCommand } from './undo.js';
export class ChangeMetaTags extends UndoCommand {
    score;
    metaTags;
    constructor(score, m) {
        super();
        this.score = score;
        this.metaTags = new Map(m);
    }
    flip(_ed) {
        const t = new Map(this.score.metaTags());
        this.score.setMetaTags(this.metaTags);
        this.score.setLayoutAll();
        this.metaTags = t;
    }
    type() { return CommandType.ChangeMetaInfo; }
    name() { return 'ChangeMetaTags'; }
    objectItems() { return [this.score]; }
}
export class ChangeMetaText extends UndoCommand {
    score;
    id;
    text;
    constructor(score, id, text) {
        super();
        this.score = score;
        this.id = id;
        this.text = text;
    }
    flip(_ed) {
        const s = this.score.metaTag(this.id);
        this.score.setMetaTag(this.id, this.text);
        this.score.setLayoutAll();
        this.text = s;
    }
    type() { return CommandType.ChangeMetaInfo; }
    name() { return 'ChangeMetaText'; }
    objectItems() { return [this.score]; }
}
export class ChangeScoreOrder extends UndoCommand {
    score;
    order;
    constructor(score, order) {
        super();
        this.score = score;
        this.order = order.clone();
    }
    flip(_ed) {
        const s = this.score.scoreOrder();
        this.score.setScoreOrder(this.order);
        this.order = s;
    }
    type() { return CommandType.ChangeScoreOrder; }
    name() { return 'ChangeScoreOrder'; }
    objectItems() { return [this.score]; }
}
export class ChangePageNumberOffset extends UndoCommand {
    score;
    pageOffset;
    constructor(score, pageOffset) {
        super();
        this.score = score;
        this.pageOffset = pageOffset;
    }
    flip(_ed) {
        const po = this.score.pageNumberOffset();
        this.score.setPageNumberOffset(this.pageOffset);
        this.score.setLayoutAll();
        this.pageOffset = po;
    }
    name() { return 'ChangePageNumberOffset'; }
    objectItems() { return [this.score]; }
}
