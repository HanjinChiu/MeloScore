/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notation/internal/masternotationparts.h/.cpp: the part commands of the main score, which also change
 * the part scores (excerpts). There are no excerpt notations in the port: the excerpts' parts are changed through
 * NotationParts of the excerpt scores (without interaction; the master score's undo stack is locked meanwhile, so the
 * changes are recorded in the master command, like in C++).
 */
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
import { NotationParts } from './notationparts.js';
import { Part } from '../../engraving/dom/part.js';
import { isMainInstrumentForPart } from '../notationtypes.js';
import { ChangeExcerptTitle } from '../../engraving/editing/editexcerpt.js';
import { formatUniqueExcerptName } from '../../engraving/dom/utils.js';
import { Interval } from '../../engraving/dom/interval.js';
import { Transpose } from '../../engraving/editing/transpose.js';
import '../../engraving/editing/editexcerpt.js';
export class MasterNotationParts extends NotationParts {
    m_masterInteraction;
    constructor(score, m_masterInteraction = null) {
        super(score, m_masterInteraction);
        this.m_masterInteraction = m_masterInteraction;
    }
    masterScore() { return this.score(); }
    startGlobalEdit(actionName) {
        super.startEdit(actionName);
        if (this.m_masterInteraction) {
            this.m_masterInteraction.undoStack().lock();
        }
    }
    endGlobalEdit() {
        if (this.m_masterInteraction) {
            this.m_masterInteraction.undoStack().unlock();
        }
        super.apply();
    }
    setParts(partList, order) {
        const keyList = this.score().keyList();
        this.endInteractionWithScore();
        this.startGlobalEdit(new TranslatableString('undoableAction', 'Add/remove instruments'));
        this.doSetScoreOrder(order);
        this.removeMissingParts(partList);
        this.insertNewParts(partList, keyList);
        this.updateSoloist(partList);
        this.sortParts(partList);
        this.setBracketsAndBarlines();
        for (const impl of this.excerptsParts()) {
            impl.removeMissingParts(partList);
            const excerptPartList = [];
            for (const part of impl.score().parts()) {
                excerptPartList.push({ isExistingPart: true, partId: part.id() });
            }
            impl.sortParts(excerptPartList);
            impl.setBracketsAndBarlines();
        }
        // updatePartsAndSystemObjectStaves(): notifications only
        this.endGlobalEdit();
    }
    removeParts(partsIds) {
        this.startGlobalEdit(new TranslatableString('undoableAction', 'Remove instruments'));
        super.removeParts(partsIds);
        for (const parts of this.excerptsParts()) {
            parts.removeParts(partsIds);
        }
        this.endGlobalEdit();
    }
    removeStaves(stavesIds) {
        this.startGlobalEdit(new TranslatableString('undoableAction', 'Remove staves'));
        super.removeStaves(stavesIds);
        for (const parts of this.excerptsParts()) {
            parts.removeStaves(stavesIds);
        }
        this.endGlobalEdit();
    }
    appendStaff(staff, destinationPartId) {
        this.startGlobalEdit(new TranslatableString('undoableAction', 'Add staff'));
        //! NOTE: will be generated later after adding to the score
        staff.setId('');
        super.appendStaff(staff, destinationPartId);
        for (const parts of this.excerptsParts()) {
            const excerptStaff = staff.clone();
            if (!parts.appendStaffLinkedToMaster(excerptStaff, staff, destinationPartId)) {
                excerptStaff.undoUnlink();
            }
        }
        this.endGlobalEdit();
        return true;
    }
    replaceDrumset(instrumentKey, newDrumset, undoable = true) {
        this.startGlobalEdit(new TranslatableString('undoableAction', 'Edit drumset'));
        super.replaceDrumset(instrumentKey, newDrumset, undoable);
        for (const parts of this.excerptsParts()) {
            parts.replaceDrumset(instrumentKey, newDrumset, undoable);
        }
        this.endGlobalEdit();
    }
    appendLinkedStaff(staff, sourceStaffId, destinationPartId) {
        this.startGlobalEdit(new TranslatableString('undoableAction', 'Add linked staff'));
        //! NOTE: will be generated later after adding to the score
        staff.setId('');
        super.appendLinkedStaff(staff, sourceStaffId, destinationPartId);
        for (const parts of this.excerptsParts()) {
            const excerptStaff = staff.clone();
            if (!parts.appendLinkedStaff(excerptStaff, sourceStaffId, destinationPartId)) {
                excerptStaff.unlink();
            }
        }
        this.endGlobalEdit();
        return true;
    }
    onPartsRemoved(parts) {
        const master = this.masterScore();
        const excerpts = [...master.excerpts()];
        for (const excerpt of excerpts) {
            const initialPartId = excerpt.initialPartId();
            if (!initialPartId) {
                continue;
            }
            const deleteExcerpt = parts.some(part => part.id() === initialPartId);
            if (deleteExcerpt) {
                master.deleteExcerpt(excerpt);
            }
        }
    }
    addSystemObjects(stavesIds) {
        if (!stavesIds.length) {
            return;
        }
        this.startGlobalEdit(new TranslatableString('undoableAction', 'Add system markings'));
        super.addSystemObjects(stavesIds);
        this.endGlobalEdit();
    }
    removeSystemObjects(stavesIds) {
        if (!stavesIds.length) {
            return;
        }
        this.startGlobalEdit(new TranslatableString('undoableAction', 'Remove system markings'));
        super.removeSystemObjects(stavesIds);
        this.endGlobalEdit();
    }
    moveSystemObjects(sourceStaffId, destinationStaffId) {
        this.startGlobalEdit(new TranslatableString('undoableAction', 'Move system markings'));
        super.moveSystemObjects(sourceStaffId, destinationStaffId);
        for (const parts of this.excerptsParts()) {
            parts.moveSystemObjects(sourceStaffId, destinationStaffId);
        }
        this.endGlobalEdit();
    }
    moveSystemObjectLayerBelowBottomStaff() {
        if (this.score().nstaves() <= 1) {
            return;
        }
        this.startGlobalEdit(new TranslatableString('undoableAction', 'Add system object layer below the bottom staff'));
        super.moveSystemObjectLayerBelowBottomStaff();
        this.endGlobalEdit();
    }
    moveSystemObjectLayerAboveBottomStaff() {
        if (this.score().nstaves() <= 1) {
            return;
        }
        this.startGlobalEdit(new TranslatableString('undoableAction', 'Remove system object layer below the bottom staff'));
        super.moveSystemObjectLayerAboveBottomStaff();
        this.endGlobalEdit();
    }
    replaceInstrument(instrumentKey, newInstrument, newStaffType = null) {
        this.startGlobalEdit(new TranslatableString('undoableAction', 'Replace instrument'));
        const part = this.partModifiable(instrumentKey.partId);
        const isMainInstrument = !!part && isMainInstrumentForPart(instrumentKey, part);
        const oldTranspose = part ? part.instrument().transpose().clone() : new Interval(0, 0);
        super.replaceInstrument(instrumentKey, newInstrument, newStaffType);
        for (const parts of this.excerptsParts()) {
            parts.replaceInstrument(instrumentKey, newInstrument, newStaffType);
        }
        // this also transposes all linked parts
        if (part) {
            Transpose.transpositionChangedAt(this.score(), part, Part.MAIN_INSTRUMENT_TICK, oldTranspose);
        }
        if (part && isMainInstrument) {
            const excerpt = this.findExcerpt(part.id());
            if (excerpt) {
                const allExcerptLowerNames = this.masterScore().excerpts().map(e => e.name().toLowerCase());
                const newName = formatUniqueExcerptName(part.partName(), allExcerptLowerNames);
                excerpt.excerptScore().undo(new ChangeExcerptTitle(excerpt, newName));
            }
        }
        this.endGlobalEdit();
    }
    findExcerpt(initialPartId) {
        for (const excerpt of this.masterScore().excerpts()) {
            if (excerpt.initialPartId() === initialPartId) {
                return excerpt;
            }
        }
        return null;
    }
    /** the NotationParts of the part scores (C++: the excerpt notations' parts) */
    excerptsParts() {
        const result = [];
        for (const excerpt of this.masterScore().excerpts()) {
            const score = excerpt.excerptScore();
            if (score) {
                result.push(new NotationParts(score));
            }
        }
        return result;
    }
}
