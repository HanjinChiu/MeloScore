/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/editharppedaldiagram.h/.cpp
 */
import { harpPedalDiagramHooks } from '../dom/harppedaldiagram.js';
import { UndoCommand } from './undo.js';
import './edit.js';
import '../dom/navigate.js';
function objectItemsFor(diagram) {
    const part = diagram.part();
    const objs = [diagram];
    if (!part) {
        return objs;
    }
    const nextDiagram = part.nextHarpDiagram(diagram.tick());
    if (nextDiagram) {
        objs.push(nextDiagram);
    }
    else {
        const last = diagram.score().lastElement();
        if (last) {
            objs.push(last);
        }
    }
    return objs;
}
//---------------------------------------------------------
//   ChangeHarpPedalState
//---------------------------------------------------------
export class ChangeHarpPedalState extends UndoCommand {
    diagram;
    pedalState;
    constructor(diagram, pedalState) {
        super();
        this.diagram = diagram;
        this.pedalState = pedalState;
    }
    flip(_ed) {
        const fState = this.diagram.getPedalState();
        if (fState.every((v, i) => v === this.pedalState[i])) {
            return;
        }
        this.diagram.setPedalState(this.pedalState);
        this.pedalState = fState;
        this.diagram.triggerLayout();
    }
    name() { return 'ChangeHarpPedalState'; }
    objectItems() { return objectItemsFor(this.diagram); }
}
//---------------------------------------------------------
//   ChangeSingleHarpPedal
//---------------------------------------------------------
export class ChangeSingleHarpPedal extends UndoCommand {
    diagram;
    pos;
    harpString;
    constructor(diagram, harpString, pos) {
        super();
        this.diagram = diagram;
        this.pos = pos;
        this.harpString = harpString;
    }
    flip(_ed) {
        const fType = this.harpString;
        const fPos = this.diagram.getPedalState()[this.harpString];
        if (fPos === this.pos) {
            return;
        }
        this.diagram.setPedal(this.harpString, this.pos);
        this.harpString = fType;
        this.pos = fPos;
        this.diagram.triggerLayout();
    }
    name() { return 'ChangeSingleHarpPedal'; }
    objectItems() { return objectItemsFor(this.diagram); }
}
harpPedalDiagramHooks.changeHarpPedalState = (item, state) => {
    item.score().undo(new ChangeHarpPedalState(item, state));
};
