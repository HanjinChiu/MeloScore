/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notation/internal/notationparts.h/.cpp: the part and staff commands of a notation (the Layout panel,
 * the instruments dialog, creating a score). The commands go through the notation's undo stack (startEdit/apply of
 * NotationInteraction); without an interaction (creating a score) the changes are applied directly.
 * The notifications (partList()/staffList() NotifyLists, partsChanged, ...) are not ported: the UI reloads the
 * Layout panel's tree after every change.
 * TODO(port): the notifications of replaceDrumset (noteInput()->stateChanged())
 */
import { Fraction } from '../../engraving/types/fraction.js';
import { Factory } from '../../engraving/dom/factory.js';
import { Instrument, StaffName } from '../../engraving/dom/instrument.js';
import { MAX_STAVES, TraitType } from '../../engraving/dom/instrtemplate.js';
import { KeyList } from '../../engraving/dom/key.js';
import { Part } from '../../engraving/dom/part.js';
import { StaffType, StaffTypes } from '../../engraving/dom/stafftype.js';
import { Sid } from '../../engraving/style/styledef.js';
import { EditPart, SetSoloist } from '../../engraving/editing/editpart.js';
import { ChangeStaff, ChangeStaffType, SortStaves } from '../../engraving/editing/editstaff.js';
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
import { mtrc, qtrc } from '../../framework/global/translation.js';
import { formatInstrumentTitle, isMainInstrumentForPart, staffConfigEquals } from '../notationtypes.js';
import { Pid } from '../../engraving/dom/property.js';
import { PreferSharpFlat } from '../../engraving/types/types.js';
import '../../engraving/editing/edit.js';
import { Excerpt } from '../../engraving/dom/excerpt.js';
import { Link } from '../../engraving/editing/addremoveelement.js';
import { AddPartToExcerpt } from '../../engraving/editing/editexcerpt.js';
import { EditSystemLocks } from '../../engraving/editing/editsystemlocks.js';
import { InstrumentList } from '../../engraving/dom/instrument.js';
/** INotationParts::InsertMode */
export var InsertMode;
(function (InsertMode) {
    InsertMode[InsertMode["Before"] = 0] = "Before";
    InsertMode[InsertMode["After"] = 1] = "After";
})(InsertMode || (InsertMode = {}));
function formatInstrumentTitleOnScore(instrumentName, trait, instrumentNumber = 0) {
    // Comments for translators start with //:
    if (instrumentNumber === 0) {
        // Only one instance of this instrument in the score
        if (trait.type === TraitType.Transposition && !trait.isHiddenOnScore) {
            //: %1=name ("Horn"), %2=transposition ("C alto"). Example: "Horn in C alto"
            return qtrc('notation', '%1 in %2', 'Transposing instrument displayed in the score')
                .replace('%1', instrumentName).replace('%2', trait.name);
        }
        return instrumentName; // Example: "Flute"
    }
    const num = String(instrumentNumber);
    if (trait.type === TraitType.Transposition && !trait.isHiddenOnScore) {
        //: %1=name ("Horn"), %2=transposition ("C alto"), %3=number ("2"). Example: "Horn in C alto 2"
        return mtrc('notation', '%1 in %2 %3', 'One of several transposing instruments displayed in the score')
            .replace('%1', instrumentName).replace('%2', trait.name).replace('%3', num);
    }
    //: %1=name ("Flute"), %2=number ("2"). Example: "Flute 2"
    return mtrc('notation', '%1 %2', 'One of several instruments displayed in the score')
        .replace('%1', instrumentName).replace('%2', num);
}
export class NotationParts {
    m_score;
    m_interaction;
    constructor(m_score, m_interaction = null) {
        this.m_score = m_score;
        this.m_interaction = m_interaction;
    }
    score() { return this.m_score; }
    hasParts() {
        return this.score().parts().length > 0;
    }
    part(partId) { return this.partModifiable(partId); }
    partExists(partId) { return this.part(partId) !== null; }
    staff(staffId) { return this.staffModifiable(staffId); }
    staffExists(staffId) { return this.staff(staffId) !== null; }
    scoreOrder() { return this.score().scoreOrder(); }
    partModifiable(partId) {
        return this.score().parts().find(p => p.id() === partId) ?? null;
    }
    staffModifiable(staffId) {
        return this.score().staves().find(s => s.id() === staffId) ?? null;
    }
    staves(stavesIds) {
        if (!stavesIds.length) {
            return [];
        }
        return this.score().staves().filter(staff => stavesIds.includes(staff.id()));
    }
    parts(partsIds) {
        return this.score().parts().filter(part => partsIds.includes(part.id()));
    }
    setParts(parts, order) {
        this.endInteractionWithScore();
        this.startEdit(new TranslatableString('undoableAction', 'Add/remove instruments'));
        this.doSetScoreOrder(order);
        this.removeMissingParts(parts);
        this.insertNewParts(parts);
        this.updateSoloist(parts);
        this.sortParts(parts);
        this.setBracketsAndBarlines();
        // updatePartsAndSystemObjectStaves(): notifications only
        this.apply();
    }
    setScoreOrder(order) {
        if (this.score().scoreOrder().equals(order)) {
            return;
        }
        this.startEdit(new TranslatableString('undoableAction', 'Set score order'));
        this.doSetScoreOrder(order);
        this.setBracketsAndBarlines();
        this.apply();
    }
    setPartVisible(partId, visible) {
        const part = this.partModifiable(partId);
        if (!part) {
            return;
        }
        if (part.show() === visible) {
            return;
        }
        const actionName = visible
            ? new TranslatableString('undoableAction', 'Show instrument')
            : new TranslatableString('undoableAction', 'Hide instrument');
        this.startEdit(actionName);
        EditPart.setPartVisible(this.score(), part, visible);
        if (visible) {
            EditSystemLocks.removeSystemLocksContainingMMRests(this.score());
        }
        this.apply();
    }
    setPartSharpFlat(partId, sharpFlat) {
        const part = this.partModifiable(partId);
        if (!part) {
            return;
        }
        if (part.getProperty(Pid.PREFER_SHARP_FLAT) === sharpFlat) {
            return;
        }
        const calcActionName = (sharpFlat) => {
            switch (sharpFlat) {
                case PreferSharpFlat.NONE: return new TranslatableString('undoableAction', 'Set sharps/flats no preference');
                case PreferSharpFlat.FLATS: return new TranslatableString('undoableAction', 'Set prefer flats');
                case PreferSharpFlat.SHARPS: return new TranslatableString('undoableAction', 'Set prefer sharps');
                case PreferSharpFlat.AUTO: return new TranslatableString('undoableAction', 'Set sharps/flats automatic');
            }
            return new TranslatableString('undoableAction', 'Set sharps/flats preference');
        };
        this.startEdit(calcActionName(sharpFlat));
        EditPart.setPartSharpFlat(this.score(), part, sharpFlat);
        this.apply();
    }
    replaceInstrument(instrumentKey, newInstrument, newStaffType = null) {
        const part = this.partModifiable(instrumentKey.partId);
        if (!part) {
            return;
        }
        this.startEdit(new TranslatableString('undoableAction', 'Replace instrument'));
        if (isMainInstrumentForPart(instrumentKey, part)) {
            const newInstrumentPartName = formatInstrumentTitle(newInstrument.trackName(), newInstrument.trait());
            EditPart.replacePartInstrument(this.score(), part, newInstrument, newStaffType, newInstrumentPartName);
        }
        else {
            if (!EditPart.replaceInstrumentAtTick(this.score(), part, instrumentKey.tick, newInstrument)) {
                this.rollback();
                return;
            }
        }
        this.apply();
    }
    setStaffVisible(staffId, visible) {
        const staff = this.staffModifiable(staffId);
        if (!staff) {
            return;
        }
        const config = this.staffConfig(staff);
        if (config.visible === visible) {
            return;
        }
        const actionName = visible
            ? new TranslatableString('undoableAction', 'Show staff')
            : new TranslatableString('undoableAction', 'Hide staff');
        this.startEdit(actionName);
        config.visible = visible;
        this.doSetStaffConfig(staff, config);
        if (visible) {
            EditSystemLocks.removeSystemLocksContainingMMRests(this.score());
        }
        this.apply();
    }
    setInstrumentName(instrumentKey, name) {
        const part = this.partModifiable(instrumentKey.partId);
        if (!part) {
            return;
        }
        const instrument = part.instrument(instrumentKey.tick);
        if (!instrument) {
            return;
        }
        const names = instrument.longNames();
        const newName = new StaffName(name, 0);
        if (names.length === 1 && names[0].name() === newName.name() && names[0].pos() === newName.pos()) {
            return;
        }
        this.startEdit(new TranslatableString('undoableAction', 'Set instrument name'));
        EditPart.setInstrumentName(this.score(), part, instrumentKey.tick, name);
        this.apply();
    }
    setInstrumentAbbreviature(instrumentKey, abbreviature) {
        const part = this.partModifiable(instrumentKey.partId);
        if (!part) {
            return;
        }
        const instrument = part.instrument(instrumentKey.tick);
        if (!instrument) {
            return;
        }
        if (instrument.abbreviatureAsPlainText() === abbreviature) {
            return;
        }
        this.startEdit(new TranslatableString('undoableAction', 'Set abbreviated instrument name'));
        EditPart.setInstrumentAbbreviature(this.score(), part, instrumentKey.tick, abbreviature);
        this.apply();
    }
    /** the drumset of the part's instruments with the key's id (CustomizeKitDialog); undoable or set directly */
    replaceDrumset(instrumentKey, newDrumset, undoable = true) {
        const part = this.partModifiable(instrumentKey.partId);
        if (!part) {
            return;
        }
        const instruments = part.instruments();
        if (undoable) {
            this.startEdit(new TranslatableString('undoableAction', 'Edit drumset'));
            for (let i = 0; i < instruments.size(); ++i) {
                const instrument = instruments.valueAt(i);
                if (instrument && instrument.drumset() && instrument.id() === instrumentKey.instrumentId) {
                    EditPart.replaceDrumset(this.score(), part, Fraction.fromTicks(instruments.keyAt(i)), newDrumset);
                }
            }
            this.apply();
        }
        else {
            for (let i = 0; i < instruments.size(); ++i) {
                const instrument = instruments.valueAt(i);
                if (instrument && instrument.drumset() && instrument.id() === instrumentKey.instrumentId) {
                    instrument.setDrumset(newDrumset);
                }
            }
        }
    }
    /** shows or hides a voice of a staff of an excerpt (Excerpt::setVoiceVisible); false if not possible */
    setVoiceVisible(staffId, voiceIndex, visible) {
        const staff = this.staffModifiable(staffId);
        if (!staff) {
            return false;
        }
        const actionName = visible
            ? new TranslatableString('undoableAction', 'Show voice %1').arg(voiceIndex + 1)
            : new TranslatableString('undoableAction', 'Hide voice %1').arg(voiceIndex + 1);
        this.startEdit(actionName);
        const result = EditPart.setVoiceVisible(this.score(), staff, voiceIndex, visible);
        if (!result) {
            this.rollback();
            return false;
        }
        this.apply();
        return true;
    }
    setStaffType(staffId, type) {
        const staff = this.staffModifiable(staffId);
        const staffType = StaffType.preset(type);
        if (!staff || !staffType) {
            return;
        }
        // C++ compares the pointers here (staff->staffType(DEFAULT_TICK) == staffType), which never are the same
        this.startEdit(new TranslatableString('undoableAction', 'Set staff type'));
        EditPart.setStaffType(this.score(), staff, type);
        this.apply();
    }
    /** C++ staffConfig(staffId) */
    staffConfig(staff) {
        const staffType = staff.staffType(new Fraction(0, 1));
        return {
            visible: staff.visible(),
            userDistance: staff.userDist(),
            cutaway: staff.cutaway(),
            hideSystemBarline: staff.hideSystemBarLine(),
            mergeMatchingRests: staff.mergeMatchingRests(),
            clefTypeList: staff.defaultClefType().clone(),
            reflectTranspositionInLinkedTab: staff.reflectTranspositionInLinkedTab(),
            staffType: staffType.clone(),
        };
    }
    setStaffConfig(staffId, config) {
        const staff = this.staffModifiable(staffId);
        if (!staff) {
            return;
        }
        if (staffConfigEquals(this.staffConfig(staff), config)) {
            return;
        }
        this.startEdit(new TranslatableString('undoableAction', 'Edit staff properties'));
        this.doSetStaffConfig(staff, config);
        this.apply();
    }
    appendStaff(staff, destinationPartId) {
        const destinationPart = this.partModifiable(destinationPartId);
        if (!destinationPart) {
            return false;
        }
        this.startEdit(new TranslatableString('undoableAction', 'Add staff'));
        this.doAppendStaff(staff, destinationPart);
        this.apply();
        return true;
    }
    /** the staff of a part score linked to the master score's staff (the master's MasterNotationParts::appendStaff) */
    appendStaffLinkedToMaster(staff, masterSourceStaff, destinationPartId) {
        const destinationPart = this.partModifiable(destinationPartId);
        if (!destinationPart) {
            return false;
        }
        this.startEdit(new TranslatableString('undoableAction', 'Add staff'));
        this.doAppendStaff(staff, destinationPart, /*createRests*/ false);
        this.score().undo(new Link(staff, masterSourceStaff));
        Excerpt.cloneStaff2(masterSourceStaff, staff, new Fraction(0, 1), this.score().endTick());
        return true;
    }
    appendLinkedStaff(staff, sourceStaffId, destinationPartId) {
        const sourceStaff = this.staffModifiable(sourceStaffId);
        const destinationPart = this.partModifiable(destinationPartId);
        if (!sourceStaff || !destinationPart) {
            return false;
        }
        this.startEdit(new TranslatableString('undoableAction', 'Add linked staff'));
        this.doAppendStaff(staff, destinationPart, false);
        ///! NOTE: need to unlink before linking
        staff.setLinks(null);
        Excerpt.cloneStaff(sourceStaff, staff);
        this.apply();
        return true;
    }
    addSystemObjects(stavesIds) {
        const staves = this.staves(stavesIds);
        if (!staves.length) {
            return;
        }
        this.startEdit(new TranslatableString('undoableAction', 'Add system markings'));
        EditPart.addSystemObjects(this.score(), staves);
        this.apply();
    }
    removeSystemObjects(stavesIds) {
        const staves = this.staves(stavesIds);
        if (!staves.length) {
            return;
        }
        this.startEdit(new TranslatableString('undoableAction', 'Remove system markings'));
        EditPart.removeSystemObjects(this.score(), staves);
        this.apply();
    }
    moveSystemObjects(sourceStaffId, destinationStaffId) {
        const srcStaff = this.staffModifiable(sourceStaffId);
        if (!srcStaff || !srcStaff.isSystemObjectStaff()) {
            return;
        }
        const dstStaff = this.staffModifiable(destinationStaffId);
        if (!dstStaff) {
            return;
        }
        this.startEdit(new TranslatableString('undoableAction', 'Move system markings'));
        EditPart.moveSystemObjects(this.score(), srcStaff, dstStaff);
        this.apply();
    }
    moveSystemObjectLayerBelowBottomStaff() {
        this.startEdit(new TranslatableString('undoableAction', 'Add system object layer below the bottom staff'));
        this.score().undoChangeStyleVal(Sid.systemObjectsBelowBottomStaff, true);
        this.apply();
    }
    moveSystemObjectLayerAboveBottomStaff() {
        this.startEdit(new TranslatableString('undoableAction', 'Remove system object layer below the bottom staff'));
        this.score().undoChangeStyleVal(Sid.systemObjectsBelowBottomStaff, false);
        this.apply();
    }
    /** a part of the master score (a clone: Part::clone) inserted into this (excerpt) score */
    insertPart(part, index) {
        if (!part) {
            return;
        }
        this.startEdit(new TranslatableString('undoableAction', 'Add instrument'));
        EditSystemLocks.removeSystemLocksContainingMMRests(this.score());
        this.doInsertPart(part, index);
        this.apply();
    }
    /** "Reset all formatting" of a part in an excerpt: the part is replaced by a new clone of the master part */
    replacePart(partId, newPart) {
        const part = this.partModifiable(partId);
        if (!part || !newPart) {
            return;
        }
        this.startEdit(new TranslatableString('undoableAction', 'Reset instrument formatting'));
        const partIndex = this.score().parts().indexOf(part);
        this.score().cmdRemovePart(part);
        this.doInsertPart(newPart, partIndex);
        this.apply();
    }
    removeParts(partsIds) {
        const partsToRemove = this.parts(partsIds);
        if (!partsToRemove.length) {
            return;
        }
        this.endInteractionWithScore();
        this.startEdit(new TranslatableString('undoableAction', 'Remove instruments'));
        this.doRemoveParts(partsToRemove);
        const parts = [];
        for (const part of this.score().parts()) {
            parts.push({ isExistingPart: true, partId: part.id() });
        }
        this.sortParts(parts);
        this.setBracketsAndBarlines();
        this.apply();
    }
    removeStaves(stavesIds) {
        const stavesToRemove = this.staves(stavesIds);
        if (!stavesToRemove.length) {
            return;
        }
        this.endInteractionWithScore();
        this.startEdit(new TranslatableString('undoableAction', 'Remove staves'));
        EditPart.removeStaves(this.score(), stavesToRemove);
        this.apply();
    }
    moveParts(sourcePartsIds, destinationPartId, mode) {
        const sourceParts = this.parts(sourcePartsIds);
        if (!sourceParts.length) {
            return;
        }
        const destinationPart = this.partModifiable(destinationPartId);
        if (!destinationPart) {
            return;
        }
        this.endInteractionWithScore();
        this.startEdit(new TranslatableString('undoableAction', 'Move instruments'));
        EditPart.moveParts(this.score(), sourceParts, destinationPart, mode === InsertMode.After);
        this.apply();
    }
    moveStaves(sourceStavesIds, destinationStaffId, mode) {
        const destinationStaff = this.staffModifiable(destinationStaffId);
        if (!destinationStaff) {
            return;
        }
        const staves = this.staves(sourceStavesIds);
        if (!staves.length) {
            return;
        }
        for (const staff of staves) {
            if (staff.part() !== destinationStaff.part()) {
                return; // C++: IF_ASSERT_FAILED_X "All staves must have the same part!"
            }
        }
        this.endInteractionWithScore();
        this.startEdit(new TranslatableString('undoableAction', 'Move staves'));
        EditPart.moveStaves(this.score(), staves, destinationStaff, mode === InsertMode.After);
        this.apply();
    }
    // ---------------------------------------------------------------------------------
    //   protected
    // ---------------------------------------------------------------------------------
    startEdit(actionName) {
        this.m_interaction?.undoStack().prepareChanges(actionName);
    }
    apply() {
        if (this.m_interaction) {
            this.m_interaction.undoStack().commitChanges();
            this.m_interaction.notifyAboutNotationChanged();
        }
        // TODO(port): m_partsChanged.notify()
    }
    rollback() {
        this.m_interaction?.undoStack().rollbackChanges();
    }
    doSetScoreOrder(order) {
        EditPart.setScoreOrder(this.score(), order);
        // TODO(port): m_scoreOrderChanged.notify()
    }
    doRemoveParts(parts) {
        EditPart.removeParts(this.score(), parts);
        this.onPartsRemoved(parts);
    }
    onPartsRemoved(_parts) { }
    doAppendStaff(staff, destinationPart, createRests = true) {
        const staffLocalIndex = destinationPart.nstaves();
        const keyList = new KeyList(); // a copy
        for (const [t, ke] of destinationPart.staff(staffLocalIndex - 1).keyList().entries()) {
            keyList.set(t, ke.clone());
        }
        staff.setScore(this.score());
        staff.setPart(destinationPart);
        this.insertStaff(staff, staffLocalIndex, createRests);
        const staffGlobalIndex = staff.idx();
        this.score().adjustKeySigs(staffGlobalIndex, staffGlobalIndex + 1, keyList);
        this.score().updateBracesAndBarlines(destinationPart, staffLocalIndex);
        this.setBracketsAndBarlines();
        destinationPart.instrument().setClefType(staffLocalIndex, staff.defaultClefType());
    }
    doSetStaffConfig(staff, config) {
        const staffType = staff.staffType(new Fraction(0, 1));
        if (!staffType) {
            return;
        }
        this.score().undo(new ChangeStaff(staff, config.visible, config.clefTypeList, config.userDistance, config.cutaway, config.hideSystemBarline, config.mergeMatchingRests, config.reflectTranspositionInLinkedTab));
        this.score().undo(new ChangeStaffType(staff, config.staffType));
    }
    removeMissingParts(newParts) {
        const needRemove = (part) => !newParts.some(pi => pi.partId === part.id());
        const partsToRemove = this.score().parts().filter(needRemove);
        this.doRemoveParts(partsToRemove);
    }
    insertNewParts(parts, keyList = this.score().keyList()) {
        let partIdx = 0;
        for (const pi of parts) {
            if (pi.isExistingPart) {
                ++partIdx;
                continue;
            }
            const instrument = Instrument.fromTemplate(pi.instrumentTemplate);
            const longNames = instrument.longNames();
            const shortNames = instrument.shortNames();
            const part = new Part(this.score());
            part.setSoloist(pi.isSoloist);
            part.setInstrument(instrument);
            const instrumentNumber = this.resolveNewInstrumentNumber(pi.instrumentTemplate, parts);
            const longName = longNames.length ? longNames[0].name() : '';
            const formattedLongName = formatInstrumentTitleOnScore(longName, instrument.trait(), instrumentNumber);
            const shortName = shortNames.length ? shortNames[0].name() : '';
            const formattedShortName = formatInstrumentTitleOnScore(shortName, instrument.trait(), instrumentNumber);
            part.setPartName(formattedLongName);
            part.setLongName(formattedLongName);
            part.setShortName(formattedShortName);
            const excerpt = this.score().excerpt();
            if (excerpt) {
                this.score().undo(new AddPartToExcerpt(excerpt, part, partIdx));
            }
            else {
                this.score().undoInsertPart(part, partIdx);
            }
            this.appendStaves(part, pi.instrumentTemplate, keyList);
            ++partIdx;
        }
    }
    doInsertPart(part, index) {
        const stavesCopy = [...part.staves()];
        part.clearStaves();
        const instrumentsCopy = part.instruments();
        part.setInstruments(new InstrumentList());
        // C++ keeps the score of the copied (master) part; the part belongs to this score here
        part.setScore(this.score());
        const excerpt = this.score().excerpt();
        if (excerpt) {
            this.score().undo(new AddPartToExcerpt(excerpt, part, index));
        }
        else {
            this.score().undoInsertPart(part, index);
        }
        for (let i = 0; i < instrumentsCopy.size(); ++i) {
            const instrument = new Instrument();
            instrument.assign(instrumentsCopy.valueAt(i));
            part.setInstrument(instrument, Fraction.fromTicks(instrumentsCopy.keyAt(i)));
        }
        const startTick = this.score().firstMeasure().tick();
        const endTick = this.score().lastMeasure().endTick();
        for (let staffIndex = 0; staffIndex < stavesCopy.length; ++staffIndex) {
            const staff = stavesCopy[staffIndex];
            const staffCopy = Factory.createStaff(part);
            staffCopy.setId(staff.id());
            staffCopy.setScore(this.score());
            staffCopy.setPart(part);
            staffCopy.initFromStaff(staff);
            this.insertStaff(staffCopy, staffIndex, /* createRests = */ false);
            this.score().undo(new Link(staffCopy, staff));
            Excerpt.cloneStaff2(staff, staffCopy, startTick, endTick);
        }
        this.score().remapBracketsAndBarlines();
    }
    appendStaves(part, templ, keyList) {
        for (let staffIndex = 0; staffIndex < templ.staffCount; ++staffIndex) {
            const staff = Factory.createStaff(part);
            let staffType = templ.staffTypePreset;
            if (!staffType) {
                staffType = StaffType.preset(StaffTypes.STANDARD);
            }
            this.initStaff(staff, templ, staffType, staffIndex);
            this.insertStaff(staff, staffIndex);
        }
        if (!part.nstaves()) {
            return;
        }
        const firstStaffIndex = part.staff(0).idx();
        const endStaffIndex = firstStaffIndex + part.nstaves();
        this.score().adjustKeySigs(firstStaffIndex, endStaffIndex, keyList);
    }
    insertStaff(staff, destinationStaffIndex, createRest = true) {
        this.score().undoInsertStaff(staff, destinationStaffIndex, createRest);
    }
    initStaff(staff, templ, staffType, cleffIndex) {
        let staffTypePreset = staffType ? staffType : templ.staffTypePreset;
        if (!staffTypePreset) {
            staffTypePreset = StaffType.getDefaultPreset(templ.staffGroup);
        }
        const stt = staff.setStaffType(new Fraction(0, 1), staffTypePreset);
        if (cleffIndex >= MAX_STAVES) {
            stt.setSmall(false);
        }
        else {
            stt.setSmall(templ.smallStaff[cleffIndex]);
            stt.setLines(templ.staffLines[cleffIndex]);
            staff.setBracketType(0, templ.bracket[cleffIndex]);
            staff.setBracketSpan(0, templ.bracketSpan[cleffIndex]);
            staff.setBarLineSpan(templ.barlineSpan[cleffIndex]);
        }
        staff.setDefaultClefType(templ.clefType(cleffIndex));
    }
    updateSoloist(parts) {
        for (const pi of parts) {
            const part = this.partModifiable(pi.partId);
            if (pi.isExistingPart && part && pi.isSoloist !== part.soloist()) {
                this.score().undo(new SetSoloist(part, pi.isSoloist));
            }
        }
    }
    sortParts(parts) {
        const staffMapping = [];
        let partIndex = 0;
        for (const pi of parts) {
            const currentPart = pi.isExistingPart ? this.partModifiable(pi.partId) : this.score().parts()[partIndex];
            for (const staff of currentPart.staves()) {
                const actualStaffIndex = this.score().staves().indexOf(staff);
                staffMapping.push(actualStaffIndex);
            }
            ++partIndex;
        }
        this.score().undo(new SortStaves(this.score(), staffMapping));
    }
    resolveNewInstrumentNumber(instrument, allNewInstruments) {
        let count = 0;
        for (const part of this.score().parts()) {
            const partInstrument = part.instrument();
            if (partInstrument.id() === instrument.id) {
                ++count;
            }
        }
        if (count > 0) {
            return count + 1;
        }
        for (const partInstrument of allNewInstruments) {
            const templ = partInstrument.instrumentTemplate;
            if (templ && templ.id === instrument.id) {
                ++count;
            }
        }
        return count > 1 ? 1 : 0;
    }
    setBracketsAndBarlines() {
        this.score().setBracketsAndBarlines();
    }
    endInteractionWithScore() {
        if (!this.m_interaction) {
            return;
        }
        this.m_interaction.clearSelection();
        this.m_interaction.noteInput().endNoteInput(/*resetState=*/ true);
    }
}
