/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/editproperty.h/.cpp
 */
import { Pid, PropertyFlags } from '../dom/property.js';
import { CommandType, UndoCommand, UndoCommandFilter, compoundObjects, updateStaffTextCache } from './undo.js';
export class ChangeProperty extends UndoCommand {
    element;
    id;
    property;
    flags;
    constructor(e, i, v, ps = PropertyFlags.NOSTYLE) {
        super();
        this.element = e;
        this.id = i;
        this.property = v;
        this.flags = ps;
    }
    getId() { return this.id; }
    getElement() { return this.element; }
    data() { return this.property; }
    type() { return CommandType.ChangeProperty; }
    name() { return 'ChangeProperty'; }
    objectItems() {
        return this.element ? compoundObjects(this.element) : [];
    }
    isFiltered(f, target) {
        return f === UndoCommandFilter.ChangePropertyLinked && !!this.element && target.linkList().includes(this.element);
    }
    flip(_ed) {
        const element = this.element;
        const v = element.getProperty(this.id);
        const ps = element.propertyFlags(this.id);
        element.setProperty(this.id, this.property);
        element.setPropertyFlags(this.id, this.flags);
        if (element.isStaffTextBase()) {
            updateStaffTextCache(element, element.score());
        }
        // the C++ setProperty() implementations call triggerLayout(); most of the port's don't
        if (element.isEngravingItem()) {
            element.triggerLayout();
        }
        else {
            element.score().setLayoutAll();
        }
        this.property = v;
        this.flags = ps;
    }
}
export class ChangeBracketProperty extends ChangeProperty {
    staff;
    level;
    constructor(s, l, i, v, ps = PropertyFlags.NOSTYLE) {
        super(null, i, v, ps);
        this.staff = s;
        this.level = l;
    }
    name() { return 'ChangeBracketProperty'; }
    objectItems() { return this.staff ? [this.staff] : []; }
    flip(ed) {
        if (!this.staff) {
            return;
        }
        this.element = this.staff.brackets()[this.level];
        super.flip(ed);
        this.level = this.element.column();
    }
}
export class ChangeTextLineProperty extends ChangeProperty {
    constructor(e, v) {
        super(e, Pid.SYSTEM_FLAG, v, PropertyFlags.NOSTYLE);
    }
    name() { return 'ChangeTextLineProperty'; }
    flip(ed) {
        super.flip(ed);
        if (this.element.isTextLine()) {
            this.element.initStyle();
        }
    }
}
