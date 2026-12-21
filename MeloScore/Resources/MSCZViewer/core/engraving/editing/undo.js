/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/undo.h/.cpp
 *
 * The undo system requires calling startCmd() when starting a GUI command and calling endCmd() when ending the
 * command. All changes to a score in response to a GUI command must be undoable/redoable by executing a sequence of
 * low-level undo operations. This sequence is built by the code handling the command, by calling one or more
 * Score.undo(cmd) between startCmd() and endCmd().
 *
 * There are no destructors: cleanup() is kept (it only releases references here, the garbage collector deletes).
 */
import { Fraction } from '../types/fraction.js';
import { nidx } from '../types/types.js';
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
export var CommandType;
(function (CommandType) {
    CommandType[CommandType["Unknown"] = -1] = "Unknown";
    // Parts
    CommandType[CommandType["InsertPart"] = 0] = "InsertPart";
    CommandType[CommandType["RemovePart"] = 1] = "RemovePart";
    CommandType[CommandType["AddPartToExcerpt"] = 2] = "AddPartToExcerpt";
    CommandType[CommandType["SetSoloist"] = 3] = "SetSoloist";
    CommandType[CommandType["ChangePart"] = 4] = "ChangePart";
    // Staves
    CommandType[CommandType["InsertStaff"] = 5] = "InsertStaff";
    CommandType[CommandType["RemoveStaff"] = 6] = "RemoveStaff";
    CommandType[CommandType["AddSystemObjectStaff"] = 7] = "AddSystemObjectStaff";
    CommandType[CommandType["RemoveSystemObjectStaff"] = 8] = "RemoveSystemObjectStaff";
    CommandType[CommandType["SortStaves"] = 9] = "SortStaves";
    CommandType[CommandType["ChangeStaff"] = 10] = "ChangeStaff";
    CommandType[CommandType["ChangeStaffType"] = 11] = "ChangeStaffType";
    // MStaves
    CommandType[CommandType["InsertMStaff"] = 12] = "InsertMStaff";
    CommandType[CommandType["RemoveMStaff"] = 13] = "RemoveMStaff";
    CommandType[CommandType["InsertStaves"] = 14] = "InsertStaves";
    CommandType[CommandType["RemoveStaves"] = 15] = "RemoveStaves";
    CommandType[CommandType["ChangeMStaffProperties"] = 16] = "ChangeMStaffProperties";
    CommandType[CommandType["ChangeMStaffHideIfEmpty"] = 17] = "ChangeMStaffHideIfEmpty";
    // Instruments
    CommandType[CommandType["ChangeInstrumentShort"] = 18] = "ChangeInstrumentShort";
    CommandType[CommandType["ChangeInstrumentLong"] = 19] = "ChangeInstrumentLong";
    CommandType[CommandType["ChangeInstrument"] = 20] = "ChangeInstrument";
    CommandType[CommandType["ChangeDrumset"] = 21] = "ChangeDrumset";
    // Measures
    CommandType[CommandType["RemoveMeasures"] = 22] = "RemoveMeasures";
    CommandType[CommandType["InsertMeasures"] = 23] = "InsertMeasures";
    CommandType[CommandType["ChangeMeasureLen"] = 24] = "ChangeMeasureLen";
    CommandType[CommandType["ChangeMMRest"] = 25] = "ChangeMMRest";
    CommandType[CommandType["ChangeMeasureRepeatCount"] = 26] = "ChangeMeasureRepeatCount";
    // Elements
    CommandType[CommandType["AddElement"] = 27] = "AddElement";
    CommandType[CommandType["RemoveElement"] = 28] = "RemoveElement";
    CommandType[CommandType["Unlink"] = 29] = "Unlink";
    CommandType[CommandType["Link"] = 30] = "Link";
    CommandType[CommandType["ChangeElement"] = 31] = "ChangeElement";
    CommandType[CommandType["ChangeParent"] = 32] = "ChangeParent";
    // Notes
    CommandType[CommandType["ChangePitch"] = 33] = "ChangePitch";
    CommandType[CommandType["ChangeFretting"] = 34] = "ChangeFretting";
    CommandType[CommandType["ChangeVelocity"] = 35] = "ChangeVelocity";
    // ChordRest
    CommandType[CommandType["ChangeChordStaffMove"] = 36] = "ChangeChordStaffMove";
    CommandType[CommandType["SwapCR"] = 37] = "SwapCR";
    CommandType[CommandType["AddNoteParenthesesInfo"] = 38] = "AddNoteParenthesesInfo";
    CommandType[CommandType["RemoveNoteParenthesesInfo"] = 39] = "RemoveNoteParenthesesInfo";
    CommandType[CommandType["RemoveSingleNoteParentheses"] = 40] = "RemoveSingleNoteParentheses";
    // Brackets
    CommandType[CommandType["RemoveBracket"] = 41] = "RemoveBracket";
    CommandType[CommandType["AddBracket"] = 42] = "AddBracket";
    // Fret
    CommandType[CommandType["FretDataChange"] = 43] = "FretDataChange";
    CommandType[CommandType["FretDot"] = 44] = "FretDot";
    CommandType[CommandType["FretMarker"] = 45] = "FretMarker";
    CommandType[CommandType["FretBarre"] = 46] = "FretBarre";
    CommandType[CommandType["FretClear"] = 47] = "FretClear";
    CommandType[CommandType["AddFretDiagramToFretBox"] = 48] = "AddFretDiagramToFretBox";
    CommandType[CommandType["RemoveFretDiagramFromFretBox"] = 49] = "RemoveFretDiagramFromFretBox";
    // Harmony
    CommandType[CommandType["TransposeHarmony"] = 50] = "TransposeHarmony";
    // KeySig
    CommandType[CommandType["ChangeKeySig"] = 51] = "ChangeKeySig";
    // Clef
    CommandType[CommandType["ChangeClefType"] = 52] = "ChangeClefType";
    // Tremolo
    CommandType[CommandType["MoveTremolo"] = 53] = "MoveTremolo";
    // Spanners
    CommandType[CommandType["ChangeSpannerElements"] = 54] = "ChangeSpannerElements";
    CommandType[CommandType["InsertTimeUnmanagedSpanner"] = 55] = "InsertTimeUnmanagedSpanner";
    CommandType[CommandType["ChangeStartEndSpanner"] = 56] = "ChangeStartEndSpanner";
    // Ties
    CommandType[CommandType["ChangeTieEndPointActive"] = 57] = "ChangeTieEndPointActive";
    // Style
    CommandType[CommandType["ChangeStyle"] = 58] = "ChangeStyle";
    CommandType[CommandType["ChangeStyleValues"] = 59] = "ChangeStyleValues";
    // Property
    CommandType[CommandType["ChangeProperty"] = 60] = "ChangeProperty";
    // Voices
    CommandType[CommandType["ExchangeVoice"] = 61] = "ExchangeVoice";
    CommandType[CommandType["CloneVoice"] = 62] = "CloneVoice";
    // Excerpts
    CommandType[CommandType["AddExcerpt"] = 63] = "AddExcerpt";
    CommandType[CommandType["RemoveExcerpt"] = 64] = "RemoveExcerpt";
    CommandType[CommandType["SwapExcerpt"] = 65] = "SwapExcerpt";
    CommandType[CommandType["ChangeExcerptTitle"] = 66] = "ChangeExcerptTitle";
    // Meta info
    CommandType[CommandType["ChangeMetaInfo"] = 67] = "ChangeMetaInfo";
    // Text
    CommandType[CommandType["TextEdit"] = 68] = "TextEdit";
    // Other
    CommandType[CommandType["InsertTime"] = 69] = "InsertTime";
    CommandType[CommandType["ChangeScoreOrder"] = 70] = "ChangeScoreOrder";
})(CommandType || (CommandType = {}));
const COMMAND_TYPE_INVERSION = new Map([
    [CommandType.AddElement, CommandType.RemoveElement],
    [CommandType.RemoveElement, CommandType.AddElement],
    [CommandType.AddBracket, CommandType.RemoveBracket],
    [CommandType.RemoveBracket, CommandType.AddBracket],
    [CommandType.AddExcerpt, CommandType.RemoveExcerpt],
    [CommandType.RemoveExcerpt, CommandType.AddExcerpt],
    [CommandType.AddSystemObjectStaff, CommandType.RemoveSystemObjectStaff],
    [CommandType.RemoveSystemObjectStaff, CommandType.AddSystemObjectStaff],
    [CommandType.InsertMeasures, CommandType.RemoveMeasures],
    [CommandType.RemoveMeasures, CommandType.InsertMeasures],
    [CommandType.InsertStaff, CommandType.RemoveStaff],
    [CommandType.RemoveStaff, CommandType.InsertStaff],
    [CommandType.InsertPart, CommandType.RemovePart],
    [CommandType.RemovePart, CommandType.InsertPart],
    [CommandType.Link, CommandType.Unlink],
    [CommandType.Unlink, CommandType.Link],
    [CommandType.AddNoteParenthesesInfo, CommandType.RemoveNoteParenthesesInfo],
    [CommandType.RemoveNoteParenthesesInfo, CommandType.AddNoteParenthesesInfo],
]);
export function compoundObjects(object) {
    const objects = [];
    if (object.isChord()) {
        const chord = object;
        for (const note of chord.notes()) {
            for (const compoundNote of note.compoundNotes()) {
                objects.push(compoundNote);
            }
        }
    }
    else if (object.isNote()) {
        const note = object;
        for (const compoundNote of note.compoundNotes()) {
            objects.push(compoundNote);
        }
    }
    else if (object.isFretDiagram()) {
        const harmony = object.harmony();
        if (harmony) {
            objects.push(harmony);
        }
    }
    objects.push(object);
    return objects;
}
/** C++ updateStaffTextCache() */
export function updateStaffTextCache(text, score) {
    if (text.isCapo()) {
        score.updateCapo();
    }
    // TODO(port): else if (text->swing()) score->updateSwing() (playback)
}
export var UndoCommandFilter;
(function (UndoCommandFilter) {
    UndoCommandFilter[UndoCommandFilter["TextEdit"] = 0] = "TextEdit";
    UndoCommandFilter[UndoCommandFilter["AddElement"] = 1] = "AddElement";
    UndoCommandFilter[UndoCommandFilter["AddElementLinked"] = 2] = "AddElementLinked";
    UndoCommandFilter[UndoCommandFilter["Link"] = 3] = "Link";
    UndoCommandFilter[UndoCommandFilter["RemoveElement"] = 4] = "RemoveElement";
    UndoCommandFilter[UndoCommandFilter["RemoveElementLinked"] = 5] = "RemoveElementLinked";
    UndoCommandFilter[UndoCommandFilter["ChangePropertyLinked"] = 6] = "ChangePropertyLinked";
})(UndoCommandFilter || (UndoCommandFilter = {}));
export class UndoCommand {
    static Filter = UndoCommandFilter;
    m_childCommands = [];
    undo(ed) {
        for (let i = this.m_childCommands.length - 1; i >= 0; --i) {
            this.m_childCommands[i].undo(ed);
        }
        this.flip(ed);
    }
    redo(ed) {
        for (const c of this.m_childCommands) {
            c.redo(ed);
        }
        this.flip(ed);
    }
    appendChild(cmd) { this.m_childCommands.push(cmd); }
    removeChild() { return this.m_childCommands.pop(); }
    childCount() { return this.m_childCommands.length; }
    unwind() {
        while (this.m_childCommands.length) {
            const c = this.m_childCommands.pop();
            c.undo(null);
        }
    }
    commands() { return this.m_childCommands; }
    objectItems() { return []; }
    cleanup(undo) {
        for (const c of this.m_childCommands) {
            c.cleanup(undo);
        }
    }
    name() { return 'UndoCommand'; }
    type() { return CommandType.Unknown; }
    isFiltered(_f, _target) { return false; }
    hasFilteredChildren(f, target) {
        return this.m_childCommands.some(cmd => cmd.isFiltered(f, target));
    }
    hasUnfilteredChildren(filters, target) {
        return this.m_childCommands.some(cmd => !filters.some(f => cmd.isFiltered(f, target)));
    }
    filterChildren(f, target) {
        this.m_childCommands = this.m_childCommands.filter(cmd => !cmd.isFiltered(f, target));
    }
    flip(_ed) { }
    /**
     * Append children of other into this UndoCommand. Ownership over child commands of other is transferred to
     * this UndoCommand.
     */
    appendChildren(other) {
        this.m_childCommands.push(...other.m_childCommands);
        other.m_childCommands = [];
    }
}
// ---------------------------------------------------------
//   UndoMacro
//    A root element for undo macro which is stored
//    directly in UndoStack
// ---------------------------------------------------------
export class SelectionInfo {
    elements = [];
    tickStart = new Fraction(0, 1);
    tickEnd = new Fraction(0, 1);
    staffStart = nidx;
    staffEnd = nidx;
    isValid() { return this.elements.length > 0 || this.staffStart !== nidx; }
    clone() {
        const c = new SelectionInfo();
        c.elements = [...this.elements];
        c.tickStart = this.tickStart;
        c.tickEnd = this.tickEnd;
        c.staffStart = this.staffStart;
        c.staffEnd = this.staffEnd;
        return c;
    }
}
export class UndoMacro extends UndoCommand {
    static SelectionInfo = SelectionInfo;
    m_undoInputState;
    m_redoInputState;
    m_undoSelectionInfo = new SelectionInfo();
    m_redoSelectionInfo = new SelectionInfo();
    m_actionName;
    m_score;
    constructor(s, actionName) {
        super();
        this.m_undoInputState = s.inputState().clone();
        this.m_redoInputState = s.inputState().clone();
        this.m_actionName = actionName;
        this.m_score = s;
        UndoMacro.fillSelectionInfo(this.m_undoSelectionInfo, s.selection());
    }
    static canRecordSelectedElement(e) {
        if (e.generated()) {
            return false;
        }
        return e.isNote() || (e.isChordRest() && !e.isChord())
            || (e.isTextBase() && !e.isInstrumentName() && !e.isHammerOnPullOffText())
            || e.isFretDiagram() || e.isSoundFlag();
    }
    static fillSelectionInfo(info, sel) {
        info.staffStart = info.staffEnd = nidx;
        info.elements = [];
        if (sel.isList()) {
            for (const e of sel.elements()) {
                if (UndoMacro.canRecordSelectedElement(e)) {
                    info.elements.push(e);
                }
                else {
                    // don't remember selection we are unable to restore
                    info.elements = [];
                    return;
                }
            }
        }
        else if (sel.isRange()) {
            info.staffStart = sel.staffStart();
            info.staffEnd = sel.staffEnd();
            info.tickStart = sel.tickStart();
            info.tickEnd = sel.tickEnd();
        }
    }
    static applySelectionInfo(info, sel) {
        if (info.elements.length) {
            for (const e of info.elements) {
                sel.add(e);
            }
        }
        else if (info.staffStart !== nidx) {
            sel.setRangeTicks(info.tickStart, info.tickEnd, info.staffStart, info.staffEnd);
        }
    }
    undo(ed) {
        this.m_redoInputState = this.m_score.inputState().clone();
        UndoMacro.fillSelectionInfo(this.m_redoSelectionInfo, this.m_score.selection());
        this.m_score.deselectAll();
        // Undo for child commands.
        super.undo(ed);
        this.m_score.setInputState(this.m_undoInputState);
        if (this.m_undoSelectionInfo.isValid()) {
            this.m_score.deselectAll();
            UndoMacro.applySelectionInfo(this.m_undoSelectionInfo, this.m_score.selection());
        }
    }
    redo(ed) {
        this.m_undoInputState = this.m_score.inputState().clone();
        UndoMacro.fillSelectionInfo(this.m_undoSelectionInfo, this.m_score.selection());
        this.m_score.deselectAll();
        // Redo for child commands.
        super.redo(ed);
        this.m_score.setInputState(this.m_redoInputState);
        if (this.m_redoSelectionInfo.isValid()) {
            this.m_score.deselectAll();
            UndoMacro.applySelectionInfo(this.m_redoSelectionInfo, this.m_score.selection());
        }
    }
    empty() { return this.childCount() === 0; }
    append(other) {
        this.appendChildren(other);
        if (this.m_score === other.m_score) {
            this.m_redoInputState = other.m_redoInputState;
            this.m_redoSelectionInfo = other.m_redoSelectionInfo;
        }
    }
    undoInputState() { return this.m_undoInputState; }
    redoInputState() { return this.m_redoInputState; }
    undoSelectionInfo() { return this.m_undoSelectionInfo; }
    redoSelectionInfo() { return this.m_redoSelectionInfo; }
    excludeElementFromSelectionInfo(element) {
        if (this.m_undoSelectionInfo.isValid()) {
            this.m_undoSelectionInfo.elements = this.m_undoSelectionInfo.elements.filter(e => e !== element);
        }
        if (this.m_redoSelectionInfo.isValid()) {
            this.m_redoSelectionInfo.elements = this.m_redoSelectionInfo.elements.filter(e => e !== element);
        }
    }
    changesInfo(undo = false) {
        const result = {
            changedObjectTypes: new Set(),
            changedObjects: new Map(),
            changedStyleIdSet: new Set(),
            changedPropertyIdSet: new Set(),
            isTextEditing: false,
        };
        for (const command of this.commands()) {
            let type = command.type();
            if (type === CommandType.ChangeProperty) {
                result.changedPropertyIdSet.add(command.getId());
            }
            else if (type === CommandType.ChangeStyleValues || type === CommandType.ChangeStyle) {
                for (const sid of command.changedIds()) {
                    result.changedStyleIdSet.add(sid);
                }
            }
            else if (type === CommandType.TextEdit) {
                // TextEditUndoCommand (textedit.ts)
                result.isTextEditing ||= command.cursor().editing();
            }
            if (undo) {
                type = COMMAND_TYPE_INVERSION.get(type) ?? type;
            }
            for (const object of command.objectItems()) {
                if (!object) {
                    continue;
                }
                result.changedObjectTypes.add(object.type());
                let s = result.changedObjects.get(object);
                if (!s) {
                    s = new Set();
                    result.changedObjects.set(object, s);
                }
                s.add(type);
            }
        }
        return result;
    }
    actionName() { return this.m_actionName; }
    name() { return 'UndoMacro'; }
}
// ---------------------------------------------------------
//   UndoStack
// ---------------------------------------------------------
export class UndoStack {
    m_activeCommand = null;
    m_macroList = [];
    m_stateList = [];
    m_nextState = 0;
    m_cleanState = 0;
    m_currentIndex = 0;
    m_isLocked = false;
    constructor() {
        this.m_stateList.push(this.m_cleanState);
        this.m_nextState = 1;
    }
    isLocked() { return this.m_isLocked; }
    setLocked(locked) { this.m_isLocked = locked; }
    hasActiveCommand() { return this.m_activeCommand !== null; }
    beginMacro(score, actionName = new TranslatableString()) {
        if (this.m_isLocked) {
            return;
        }
        if (this.m_activeCommand) {
            // C++: LOGW("already active")
            return;
        }
        this.m_activeCommand = new UndoMacro(score, actionName);
    }
    endMacro(rollback) {
        if (this.m_isLocked) {
            return;
        }
        if (!this.m_activeCommand) {
            // C++: LOGW("not active")
            return;
        }
        if (!rollback) {
            // remove redo stack
            while (this.m_macroList.length > this.m_currentIndex) {
                const cmd = this.m_macroList.pop();
                this.m_stateList.pop();
                cmd.cleanup(false); // delete elements for which UndoCommand() holds ownership
            }
            this.m_macroList.push(this.m_activeCommand);
            this.m_stateList.push(this.m_nextState++);
            ++this.m_currentIndex;
        }
        this.m_activeCommand = null;
    }
    pushAndPerform(cmd, ed) {
        if (!this.m_activeCommand) {
            // this can happen for layout() outside of a command (load)
            cmd.redo(ed);
            return;
        }
        this.m_activeCommand.appendChild(cmd);
        cmd.redo(ed);
    }
    pushWithoutPerforming(cmd) {
        if (!this.m_activeCommand) {
            return;
        }
        this.m_activeCommand.appendChild(cmd);
    }
    pop() {
        if (!this.m_activeCommand) {
            return;
        }
        const cmd = this.m_activeCommand.removeChild();
        cmd?.undo(null);
    }
    canUndo() { return this.m_currentIndex > 0; }
    canRedo() { return this.m_currentIndex < this.m_macroList.length; }
    isClean() { return this.m_cleanState === this.m_stateList[this.m_currentIndex]; }
    /** C++ sets the clean state through the project (EngravingProject::setSaved -> MasterScore::setSaved) */
    setClean() { this.m_cleanState = this.m_stateList[this.m_currentIndex]; }
    /**
     * No state is clean until the next setClean(): C++ keeps this in the project (NotationProject::markAsUnsaved,
     * m_hasNonUndoStackChanges), e.g. for a new score or a restored autosave.
     */
    setUnclean() { this.m_cleanState = -1; }
    size() { return this.m_macroList.length; }
    currentIndex() { return this.m_currentIndex; }
    activeCommand() { return this.m_activeCommand; }
    last() { return this.m_currentIndex > 0 ? this.m_macroList[this.m_currentIndex - 1] : null; }
    prev() { return this.m_currentIndex > 1 ? this.m_macroList[this.m_currentIndex - 2] : null; }
    next() { return this.canRedo() ? this.m_macroList[this.m_currentIndex] : null; }
    /** Returns the command that led to the state with the given `idx`. */
    lastAtIndex(idx) {
        return idx > 0 && idx - 1 < this.m_macroList.length ? this.m_macroList[idx - 1] : null;
    }
    undo(ed) {
        // Are we currently editing text?
        if (ed && ed.element && ed.element.isTextBase()) {
            const ted = ed.getData(ed.element); // TextEditData (textedit.ts)
            if (ted && ted.startUndoIdx !== undefined && ted.startUndoIdx === this.m_currentIndex) {
                // No edits to undo, so do nothing
                return;
            }
        }
        if (this.m_currentIndex) {
            --this.m_currentIndex;
            this.m_macroList[this.m_currentIndex].undo(ed);
        }
    }
    redo(ed) {
        if (this.canRedo()) {
            this.m_macroList[this.m_currentIndex++].redo(ed);
        }
    }
    reopen() {
        if (this.m_isLocked) {
            return;
        }
        --this.m_currentIndex;
        this.m_activeCommand = this.m_macroList.splice(this.m_currentIndex, 1)[0];
        this.m_stateList.splice(this.m_currentIndex, 1);
    }
    mergeCommands(startIdx) {
        if (startIdx >= this.m_macroList.length) {
            return;
        }
        const startMacro = this.m_macroList[startIdx];
        for (let idx = startIdx + 1; idx < this.m_currentIndex; ++idx) {
            startMacro.append(this.m_macroList[idx]);
        }
        this.remove(startIdx + 1); // TODO: remove from startIdx to curIdx only
    }
    cleanRedoStack() { this.remove(this.m_currentIndex); }
    remove(idx) {
        // remove redo stack
        while (this.m_macroList.length > this.m_currentIndex) {
            const cmd = this.m_macroList.pop();
            this.m_stateList.pop();
            cmd.cleanup(false); // delete elements for which UndoCommand() holds ownership
        }
        while (this.m_macroList.length > idx) {
            const cmd = this.m_macroList.pop();
            this.m_stateList.pop();
            cmd.cleanup(true);
        }
        this.m_currentIndex = idx;
    }
}
