/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/addremoveelement.h/.cpp
 */
import { staffTextHooks } from '../dom/stafftextbase.js';
import { VOICES } from '../types/types.js';
import { EngravingObject, linkHooks } from '../dom/engravingobject.js';
import { CommandType, UndoCommand, UndoCommandFilter, compoundObjects, updateStaffTextCache } from './undo.js';
import { ChangeProperty } from './editproperty.js';
function undoRemoveTuplet(cr) {
    const tuplet = cr.tuplet();
    if (tuplet) {
        tuplet.remove(cr);
        if (tuplet.elements().length === 0) {
            undoRemoveTuplet(tuplet);
        }
    }
}
function undoAddTuplet(cr) {
    const tuplet = cr.tuplet();
    if (tuplet) {
        tuplet.add(cr);
        if (tuplet.elements().length === 1) {
            undoAddTuplet(tuplet);
        }
    }
}
// ---------------------------------------------------------
//   AddElement
// ---------------------------------------------------------
export class AddElement extends UndoCommand {
    element;
    constructor(e) {
        super();
        // C++: DO_ASSERT_X(!e->generated()); DO_ASSERT_X(e->parent()->score() == e->score())
        this.element = e;
    }
    getElement() { return this.element; }
    cleanup(undo) {
        if (!undo) {
            this.element = null; // C++ deletes the element
        }
    }
    endUndoRedo(isUndo) {
        const element = this.element;
        if (element.isChordRest()) {
            if (isUndo) {
                undoRemoveTuplet(element);
            }
            else {
                undoAddTuplet(element);
            }
        }
        else if (element.isClef()) {
            element.triggerLayout();
            element.score().setLayout(element.staff().nextClefTick(element.tick()), element.staffIdx());
        }
        else if (element.isKeySig()) {
            element.triggerLayout();
            element.score().setLayout(element.staff().nextKeyTick(element.tick()), element.staffIdx());
        }
    }
    undo(_ed) {
        const element = this.element;
        const score = element.score();
        if (!element.isTuplet()) {
            score.removeElement(element);
        }
        if (element.isStaffTextBase()) {
            updateStaffTextCache(element, score);
        }
        this.endUndoRedo(true);
    }
    redo(_ed) {
        const element = this.element;
        const score = element.score();
        if (!element.isTuplet()) {
            score.addElement(element);
        }
        if (element.isStaffTextBase()) {
            updateStaffTextCache(element, score);
        }
        this.endUndoRedo(false);
    }
    name() {
        return `Add:    <${this.element?.typeName() ?? ''}>`;
    }
    type() { return CommandType.AddElement; }
    isFiltered(f, target) {
        switch (f) {
            case UndoCommandFilter.AddElement:
                return target === this.element;
            case UndoCommandFilter.AddElementLinked:
                return !!this.element && target.linkList().includes(this.element);
            default:
                break;
        }
        return false;
    }
    objectItems() {
        return this.element ? compoundObjects(this.element) : [];
    }
}
/** Helper function for RemoveElement class */
function removeNote(note) {
    const score = note.score();
    const tieFor = note.tieFor();
    const tieBack = note.tieBack();
    if (tieFor && tieFor.endNote()) {
        score.doUndoRemoveElement(tieFor);
    }
    if (tieBack) {
        // TODO(port): tie jump points (repeats): Tie::changeTieType(tieBack) if tieBack->tieJumpPoints()->size() > 1
        score.doUndoRemoveElement(tieBack);
    }
    for (const s of [...note.spannerBack()]) {
        score.doUndoRemoveElement(s);
    }
    for (const s of [...note.spannerFor()]) {
        score.doUndoRemoveElement(s);
    }
}
// ---------------------------------------------------------
//   RemoveElement
// ---------------------------------------------------------
export class RemoveElement extends UndoCommand {
    element;
    constructor(e) {
        super();
        // C++: DO_ASSERT_X(!e->generated())
        this.element = e;
        const score = e.score();
        if (e.isChordRest()) {
            const cr = e;
            if (cr.tuplet() && cr.tuplet().elements().length <= 1) {
                score.doUndoRemoveElement(cr.tuplet());
            }
            if (e.isChord()) {
                const chord = e;
                // remove tremolo between 2 notes
                if (chord.tremoloTwoChord()) {
                    score.doUndoRemoveElement(chord.tremoloTwoChord());
                }
                // TODO(port): Arpeggio::rebaseStartAnchor/rebaseEndAnchor (move the arpeggio to the next chord)
                for (const note of chord.notes()) {
                    removeNote(note);
                }
            }
        }
        else if (e.isNote()) {
            // Removing an individual note within a chord
            removeNote(e);
        }
    }
    getElement() { return this.element; }
    cleanup(undo) {
        if (undo) {
            this.element = null; // C++ deletes the element
        }
    }
    undo(_ed) {
        const element = this.element;
        const score = element.score();
        if (!element.isTuplet()) {
            score.addElement(element);
        }
        if (element.isStaffTextBase()) {
            updateStaffTextCache(element, score);
        }
        else if (element.isChordRest()) {
            if (element.isChord()) {
                for (const note of element.notes()) {
                    note.connectTiedNotes();
                }
            }
            undoAddTuplet(element);
        }
        else if (element.isClef()) {
            score.setLayout(element.staff().nextClefTick(element.tick()), element.staffIdx());
        }
        else if (element.isKeySig()) {
            score.setLayout(element.staff().nextKeyTick(element.tick()), element.staffIdx());
        }
    }
    redo(_ed) {
        const element = this.element;
        const score = element.score();
        if (!element.isTuplet()) {
            score.removeElement(element);
        }
        if (element.isStaffTextBase()) {
            updateStaffTextCache(element, score);
        }
        else if (element.isChordRest()) {
            undoRemoveTuplet(element);
            if (element.isChord()) {
                for (const note of element.notes()) {
                    note.disconnectTiedNotes();
                }
            }
        }
        else if (element.isClef()) {
            score.setLayout(element.staff().nextClefTick(element.tick()), element.staffIdx());
        }
        else if (element.isKeySig()) {
            score.setLayout(element.staff().nextKeyTick(element.tick()), element.staffIdx());
        }
    }
    name() {
        return `Remove: ${this.element?.typeName() ?? ''}`;
    }
    type() { return CommandType.RemoveElement; }
    isFiltered(f, target) {
        switch (f) {
            case UndoCommandFilter.RemoveElement:
                return target === this.element;
            case UndoCommandFilter.RemoveElementLinked:
                return !!this.element && target.linkList().includes(this.element);
            default:
                break;
        }
        return false;
    }
    objectItems() {
        return this.element ? compoundObjects(this.element) : [];
    }
}
// ---------------------------------------------------------
//   ChangeElement
// ---------------------------------------------------------
export class ChangeElement extends UndoCommand {
    oldElement;
    newElement;
    constructor(oe, ne) {
        super();
        this.oldElement = oe;
        this.newElement = ne;
    }
    type() { return CommandType.ChangeElement; }
    name() { return 'ChangeElement'; }
    objectItems() { return [this.oldElement, this.newElement]; }
    flip(_ed) {
        const oldElement = this.oldElement;
        const newElement = this.newElement;
        if (oldElement.links()) {
            newElement.linkTo(oldElement);
            oldElement.unlink();
        }
        newElement.setTrack(oldElement.track());
        if (newElement.isSpanner()) {
            newElement.setTrack2(oldElement.track2());
        }
        const score = oldElement.score();
        if (!score.selection().isRange()) {
            if (oldElement.selected()) {
                score.deselect(oldElement);
            }
            if (newElement.selected()) {
                score.select(newElement, 1 /* SelectType::ADD */);
            }
        }
        if (!oldElement.explicitParent()) {
            newElement.setScore(score);
            score.removeElement(oldElement);
            score.addElement(newElement);
        }
        else {
            oldElement.parentItem().change(oldElement, newElement);
        }
        if (newElement.isKeySig()) {
            const ks = newElement;
            if (!ks.generated()) {
                ks.staff().setKey(ks.tick(), ks.keySigEvent());
            }
        }
        else if (newElement.isTempoText()) {
            const t = oldElement;
            score.setTempo(t.segment().tick(), t.tempo());
        }
        if (newElement.isSpannerSegment()) {
            const os = oldElement;
            const ns = newElement;
            if (os.system()) {
                os.system().remove(os);
            }
            if (ns.system()) {
                ns.system().add(ns);
            }
        }
        if (newElement.isStaffTextBase()) {
            updateStaffTextCache(newElement, score);
        }
        this.oldElement = newElement;
        this.newElement = oldElement;
        this.oldElement.triggerLayout();
        this.newElement.triggerLayout();
    }
}
// ---------------------------------------------------------
//   ChangeParent
// ---------------------------------------------------------
export class ChangeParent extends UndoCommand {
    element;
    parent;
    staffIdx;
    constructor(element, parent, staffIdx) {
        super();
        this.element = element;
        this.parent = parent;
        this.staffIdx = staffIdx;
    }
    type() { return CommandType.ChangeParent; }
    name() { return 'ChangeParent'; }
    objectItems() { return [this.element]; }
    flip(_ed) {
        const p = this.element.parentItem();
        const si = this.element.staffIdx();
        p.remove(this.element);
        this.element.setParent(this.parent);
        this.element.setTrack(this.staffIdx * VOICES + this.element.voice());
        this.parent.add(this.element);
        this.staffIdx = si;
        this.parent = p;
        this.element.triggerLayout();
    }
}
// ---------------------------------------------------------
//   ChangeSegmentParent
// ---------------------------------------------------------
export class ChangeSegmentParent extends UndoCommand {
    segment;
    parent;
    tick;
    constructor(segment, parent, tick) {
        super();
        this.segment = segment;
        this.parent = parent;
        this.tick = tick;
    }
    type() { return CommandType.ChangeParent; }
    name() { return 'ChangeSegmentParent'; }
    objectItems() { return [this.segment]; }
    flip(_ed) {
        const p = this.segment.measure();
        const oldTick = this.segment.rtick();
        p.remove(this.segment);
        this.segment.setParent(this.parent);
        this.segment.setRtick(this.tick);
        this.parent.add(this.segment);
        this.parent = p;
        this.tick = oldTick;
        this.segment.triggerLayout();
    }
}
// ---------------------------------------------------------
//   LinkUnlink (the C++ LinkedObjects list is a shared array of the objects here)
// ---------------------------------------------------------
class LinkUnlink extends UndoCommand {
    le = [];
    e;
    link() {
        if (this.le.length === 1) {
            this.le[0].setLinks(this.le);
        }
        this.le.push(this.e);
        this.e.setLinks(this.le);
    }
    unlink() {
        const i = this.le.indexOf(this.e);
        if (i >= 0) {
            this.le.splice(i, 1);
        }
        if (this.le.length === 1) {
            this.le[0].setLinks(null);
        }
        this.e.setLinks(null);
    }
}
export class Unlink extends LinkUnlink {
    constructor(e) {
        super();
        this.e = e;
        this.le = e.links();
    }
    undo(_ed) { this.link(); }
    redo(_ed) { this.unlink(); }
    type() { return CommandType.Unlink; }
    name() { return 'Unlink'; }
}
/** C++ EngravingObject::undoUnlink() (engravingobject.cpp; the DOM module cannot create undo commands) */
EngravingObject.prototype.undoUnlink = function () {
    if (this.links()) {
        this.score().undo(new Unlink(this));
    }
};
staffTextHooks.undoLink = (e1, e2) => {
    e1.score().undo(new Link(e1, e2));
};
linkHooks.undoLink = (e1, e2) => {
    e2.score().undo(new Link(e1, e2));
};
linkHooks.undoChangePropertyCommand = (e, pid, v) => {
    e.score().undo(new ChangeProperty(e, pid, v));
};
/** link e1 to e2 */
export class Link extends LinkUnlink {
    constructor(e1, e2) {
        super();
        this.le = e2.links() ?? [e2];
        this.e = e1;
    }
    undo(_ed) { this.unlink(); }
    redo(_ed) { this.link(); }
    type() { return CommandType.Link; }
    name() { return 'Link'; }
    isFiltered(f, target) {
        if (f === UndoCommandFilter.Link) {
            return this.e === target || this.le.includes(target);
        }
        return false;
    }
}
