/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/editstaff.h/.cpp (the staff and MStaff undo commands) and of
 * Measure::cmdAddStaves / Measure::cmdRemoveStaves (measure.cpp), which create these commands: they are added to
 * Measure by this module (module augmentation).
 *
 * Deviation: the commands that insert, remove or sort staves lay out the whole score (setLayoutAll()); in C++ the
 * relayout of these changes is requested by the callers.
 */
import { Fraction } from '../types/fraction.js';
import { ElementType, VOICES } from '../types/types.js';
import { Measure, MStaff } from '../dom/measure.js';
import { SegmentType } from '../dom/segment.js';
import { StaffLines } from '../dom/stafflines.js';
import { Factory } from '../dom/factory.js';
import { allowRemoveWhenRemovingStaves } from '../dom/utils.js';
import { scoreDummy } from '../compat/dummyelement.js';
import { CommandType, UndoCommand } from './undo.js';
import { RemoveElement } from './addremoveelement.js';
import './edit.js';
// ---------------------------------------------------------
//   InsertStaff
// ---------------------------------------------------------
export class InsertStaff extends UndoCommand {
    staff;
    ridx;
    constructor(staff, ridx) {
        super();
        this.staff = staff;
        this.ridx = ridx;
    }
    undo(_ed) {
        this.staff.score().removeStaff(this.staff);
        this.staff.score().setLayoutAll();
    }
    redo(_ed) {
        this.staff.score().insertStaff(this.staff, this.ridx);
        this.staff.score().setLayoutAll();
    }
    type() { return CommandType.InsertStaff; }
    name() { return 'InsertStaff'; }
    objectItems() { return [this.staff]; }
}
// ---------------------------------------------------------
//   RemoveStaff
// ---------------------------------------------------------
export class RemoveStaff extends UndoCommand {
    staff;
    ridx;
    wasSystemObjectStaff;
    constructor(staff) {
        super();
        this.staff = staff;
        this.ridx = staff.rstaff();
        this.wasSystemObjectStaff = staff.isSystemObjectStaff();
    }
    undo(_ed) {
        this.staff.score().insertStaff(this.staff, this.ridx);
        if (this.wasSystemObjectStaff) {
            this.staff.score().addSystemObjectStaff(this.staff);
        }
        this.staff.score().setLayoutAll();
    }
    redo(_ed) {
        this.staff.score().removeStaff(this.staff);
        if (this.wasSystemObjectStaff) {
            this.staff.score().removeSystemObjectStaff(this.staff);
        }
        this.staff.score().setLayoutAll();
    }
    type() { return CommandType.RemoveStaff; }
    name() { return 'RemoveStaff'; }
    objectItems() { return [this.staff]; }
}
// ---------------------------------------------------------
//   AddSystemObjectStaff / RemoveSystemObjectStaff
// ---------------------------------------------------------
export class AddSystemObjectStaff extends UndoCommand {
    staff;
    constructor(staff) {
        super();
        this.staff = staff;
    }
    undo(_ed) { this.staff.score().removeSystemObjectStaff(this.staff); }
    redo(_ed) { this.staff.score().addSystemObjectStaff(this.staff); }
    type() { return CommandType.AddSystemObjectStaff; }
    name() { return 'AddSystemObjectStaff'; }
    objectItems() { return [this.staff]; }
}
export class RemoveSystemObjectStaff extends UndoCommand {
    staff;
    constructor(staff) {
        super();
        this.staff = staff;
    }
    undo(_ed) { this.staff.score().addSystemObjectStaff(this.staff); }
    redo(_ed) { this.staff.score().removeSystemObjectStaff(this.staff); }
    type() { return CommandType.RemoveSystemObjectStaff; }
    name() { return 'RemoveSystemObjectStaff'; }
    objectItems() { return [this.staff]; }
}
// ---------------------------------------------------------
//   InsertMStaff / RemoveMStaff
// ---------------------------------------------------------
export class InsertMStaff extends UndoCommand {
    measure;
    mstaff;
    idx;
    constructor(measure, mstaff, idx) {
        super();
        this.measure = measure;
        this.mstaff = mstaff;
        this.idx = idx;
    }
    undo(_ed) { this.measure.removeMStaff(this.mstaff, this.idx); }
    redo(_ed) { this.measure.insertMStaff(this.mstaff, this.idx); }
    type() { return CommandType.InsertMStaff; }
    name() { return 'InsertMStaff'; }
    objectItems() { return [this.measure]; }
}
export class RemoveMStaff extends UndoCommand {
    measure;
    mstaff;
    idx;
    constructor(measure, mstaff, idx) {
        super();
        this.measure = measure;
        this.mstaff = mstaff;
        this.idx = idx;
    }
    undo(_ed) { this.measure.insertMStaff(this.mstaff, this.idx); }
    redo(_ed) { this.measure.removeMStaff(this.mstaff, this.idx); }
    type() { return CommandType.RemoveMStaff; }
    name() { return 'RemoveMStaff'; }
    objectItems() { return [this.measure]; }
}
// ---------------------------------------------------------
//   InsertStaves / RemoveStaves
// ---------------------------------------------------------
export class InsertStaves extends UndoCommand {
    measure;
    a;
    b;
    constructor(measure, a, b) {
        super();
        this.measure = measure;
        this.a = a;
        this.b = b;
    }
    undo(_ed) { this.measure.removeStaves(this.a, this.b); }
    redo(_ed) { this.measure.insertStaves(this.a, this.b); }
    type() { return CommandType.InsertStaves; }
    name() { return 'InsertStaves'; }
    objectItems() { return [this.measure]; }
}
export class RemoveStaves extends UndoCommand {
    measure;
    a;
    b;
    constructor(measure, a, b) {
        super();
        this.measure = measure;
        this.a = a;
        this.b = b;
    }
    undo(_ed) { this.measure.insertStaves(this.a, this.b); }
    redo(_ed) { this.measure.removeStaves(this.a, this.b); }
    type() { return CommandType.RemoveStaves; }
    name() { return 'RemoveStaves'; }
    objectItems() { return [this.measure]; }
}
// ---------------------------------------------------------
//   SortStaves
// ---------------------------------------------------------
export class SortStaves extends UndoCommand {
    score;
    list;
    rlist = [];
    constructor(score, l) {
        super();
        this.score = score;
        for (let i = 0; i < l.length; i++) {
            this.rlist.push(l.indexOf(i));
        }
        this.list = [...l];
    }
    redo(_ed) { this.score.sortStaves(this.list); }
    undo(_ed) { this.score.sortStaves(this.rlist); }
    type() { return CommandType.SortStaves; }
    name() { return 'SortStaves'; }
    objectItems() { return [this.score]; }
}
// ---------------------------------------------------------
//   ChangeStaff
//   TODO(port): reflectTranspositionInLinkedTab (not in the port's Staff)
// ---------------------------------------------------------
export class ChangeStaff extends UndoCommand {
    staff;
    visible;
    clefType;
    userDist;
    cutaway;
    hideSystemBarLine;
    mergeMatchingRests;
    reflectTranspositionInLinkedTab;
    constructor(staff, visible, clefType, userDist, cutaway, hideSystemBarLine, mergeMatchingRests, reflectTranspositionInLinkedTab) {
        super();
        this.staff = staff;
        this.visible = visible ?? staff.visible();
        this.clefType = (clefType ?? staff.defaultClefType()).clone();
        this.userDist = userDist ?? staff.userDist();
        this.cutaway = cutaway ?? staff.cutaway();
        this.hideSystemBarLine = hideSystemBarLine ?? staff.hideSystemBarLine();
        this.mergeMatchingRests = mergeMatchingRests ?? staff.mergeMatchingRests();
        this.reflectTranspositionInLinkedTab = reflectTranspositionInLinkedTab ?? staff.reflectTranspositionInLinkedTab();
    }
    flip(_ed) {
        const staff = this.staff;
        const oldVisible = staff.visible();
        const oldClefType = staff.defaultClefType().clone();
        const oldUserDist = staff.userDist();
        const oldCutaway = staff.cutaway();
        const oldHideSystemBarLine = staff.hideSystemBarLine();
        const oldMergeMatchingRests = staff.mergeMatchingRests();
        const oldReflectTranspositionInLinkedTab = staff.reflectTranspositionInLinkedTab();
        staff.setVisible(this.visible);
        staff.setDefaultClefType(this.clefType);
        staff.setUserDist(this.userDist);
        staff.setCutaway(this.cutaway);
        staff.setHideSystemBarLine(this.hideSystemBarLine);
        staff.setMergeMatchingRests(this.mergeMatchingRests);
        staff.setReflectTranspositionInLinkedTab(this.reflectTranspositionInLinkedTab);
        this.visible = oldVisible;
        this.clefType = oldClefType;
        this.userDist = oldUserDist;
        this.cutaway = oldCutaway;
        this.hideSystemBarLine = oldHideSystemBarLine;
        this.mergeMatchingRests = oldMergeMatchingRests;
        this.reflectTranspositionInLinkedTab = oldReflectTranspositionInLinkedTab;
        staff.triggerLayout();
        staff.masterScore().rebuildMidiMapping();
        staff.masterScore().setPlaylistDirty();
    }
    type() { return CommandType.ChangeStaff; }
    name() { return 'ChangeStaff'; }
    objectItems() { return [this.staff]; }
}
// ---------------------------------------------------------
//   ChangeStaffType
// ---------------------------------------------------------
export class ChangeStaffType extends UndoCommand {
    staff;
    staffType;
    constructor(staff, st) {
        super();
        this.staff = staff;
        this.staffType = st.clone();
    }
    flip(_ed) {
        const staff = this.staff;
        const oldStaffType = staff.staffType(new Fraction(0, 1)).clone(); // TODO
        staff.setStaffType(new Fraction(0, 1), this.staffType);
        const invisibleChanged = oldStaffType.invisible() !== this.staffType.invisible();
        const fromTabToStandard = oldStaffType.isTabStaff() && !this.staffType.isTabStaff();
        this.staffType = oldStaffType;
        const score = staff.score();
        if (invisibleChanged) {
            const staffIdx = staff.idx();
            for (let m = score.firstMeasure(); m; m = m.nextMeasure()) {
                m.staffLines(staffIdx).setVisible(!staff.isLinesInvisible(new Fraction(0, 1)));
            }
        }
        if (fromTabToStandard) {
            // TODO(port): GuitarBend::adaptBendsFromTabToStandardStaff(staff)
        }
        staff.triggerLayout();
    }
    type() { return CommandType.ChangeStaffType; }
    name() { return 'ChangeStaffType'; }
    objectItems() { return [this.staff]; }
}
Measure.prototype.cmdRemoveStaves = function (sStaff, eStaff) {
    const sTrack = sStaff * VOICES;
    const eTrack = eStaff * VOICES;
    const score = this.score();
    for (let s = this.first(); s; s = s.next()) {
        for (let track = eTrack - 1; track >= sTrack; --track) {
            const el = s.element(track);
            if (el) {
                el.undoUnlink();
                if (el.isTimeTickAnchor()) {
                    // Deviation: C++ removes the generated anchor without undo (doUndoRemoveElement); the layout
                    // does not create it again for the empty TimeTick segment, so undo would not restore the layout
                    score.undo(new RemoveElement(el));
                }
                else {
                    score.doUndoRemoveElement(el);
                }
            }
        }
        // Create copy, because s->annotations() will be modified during the loop
        const annotations = [...s.annotations()];
        for (const e of annotations) {
            if (allowRemoveWhenRemovingStaves(e, sStaff, eStaff)) {
                e.undoUnlink();
                score.doUndoRemoveElement(e);
            }
        }
    }
    for (const e of [...this.el()]) {
        if (e.track() === -1) {
            continue;
        }
        if (allowRemoveWhenRemovingStaves(e, sStaff, eStaff)) {
            e.undoUnlink();
            score.doUndoRemoveElement(e);
        }
    }
    score.undo(new RemoveStaves(this, sStaff, eStaff));
    for (let i = eStaff - 1; i >= sStaff; --i) {
        const ms = this.mstaves()[i];
        score.undo(new RemoveMStaff(this, ms, i));
    }
    score.undoUpdatePlayCountText(this);
};
Measure.prototype.cmdAddStaves = function (sStaff, eStaff, createRest) {
    const score = this.score();
    score.undo(new InsertStaves(this, sStaff, eStaff));
    const ts = this.findSegment(SegmentType.TimeSig, this.tick());
    const bs = this.findSegmentR(SegmentType.EndBarLine, this.ticks());
    for (let i = sStaff; i < eStaff; ++i) {
        const staff = score.staff(i);
        const ms = new MStaff();
        ms.setLines(new StaffLines(this)); // C++ Factory::createStaffLines(this)
        ms.lines().setTrack(i * VOICES);
        ms.lines().setParent(this);
        ms.lines().setVisible(!staff.isLinesInvisible(this.tick()));
        score.undo(new InsertMStaff(this, ms, i));
    }
    if (!createRest && !ts) {
        return;
    }
    // collect unique staves (only one instance for linked staves):
    const sl = [];
    for (let staffIdx = sStaff; staffIdx < eStaff; ++staffIdx) {
        const s = score.staff(staffIdx);
        const links = s.links();
        if (links) {
            let alreadyInList = false;
            for (const idx of sl) {
                if (links.includes(score.staff(idx))) {
                    alreadyInList = true;
                    break;
                }
            }
            if (alreadyInList) {
                continue;
            }
        }
        sl.push(staffIdx);
    }
    for (const staffIdx of sl) {
        if (createRest) {
            score.setRest(this.tick(), staffIdx * VOICES, this.ticks(), false, null, this.timesig().eq(this.ticks()));
        }
        // replicate time signature
        if (ts) {
            let ots = null;
            for (let track = 0; track < this.mstaves().length * VOICES; ++track) {
                const e = ts.element(track);
                if (e) {
                    ots = e;
                    break;
                }
            }
            if (!ots) {
                // no time signature found; use measure timesig to construct one
                ots = Factory.createItem(ElementType.TIMESIG, scoreDummy(score).segment());
                ots.setSig(this.timesig());
            }
            // do no replicate local time signatures
            if (ots && !ots.isLocal()) {
                const timesig = ots.clone(); // C++ Factory::copyTimeSig
                timesig.setTrack(staffIdx * VOICES);
                timesig.setParent(ts);
                timesig.setSig(ots.sig(), ots.timeSigType());
                score.undoAddElement(timesig);
            }
        }
        // replicate barline
        if (bs) {
            let obl = null;
            for (let track = 0; track < this.mstaves().length * VOICES; ++track) {
                const e = bs.element(track);
                if (e && !e.generated()) {
                    obl = e;
                    break;
                }
            }
            if (obl) {
                const barline = obl.clone(); // C++ Factory::copyBarLine
                barline.setSpanStaff(score.staff(staffIdx).barLineSpan());
                barline.setTrack(staffIdx * VOICES);
                barline.setParent(bs);
                barline.setGenerated(false);
                score.undoAddElement(barline);
            }
        }
    }
};
