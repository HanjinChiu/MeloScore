// SPDX-License-Identifier: GPL-3.0-only
/**
 * C++ notation/internal/notationconfiguration.cpp: the preferences of the note input section, with C++'s defaults.
 * The application sets them from its settings.
 */
import { NoteEntryMethod } from '../../engraving/dom/input.js';
export class NotationConfiguration {
    // null: the default; not initialized with the enum because of the import cycles of the DOM modules
    static s_defaultNoteInputMethod = null;
    static s_addAccidentalDotsArticulationsToNextNoteEntered = true;
    static s_useNoteInputCursorInInputByDuration = false;
    static defaultNoteInputMethod() {
        return NotationConfiguration.s_defaultNoteInputMethod ?? NoteEntryMethod.BY_NOTE_NAME;
    }
    static setDefaultNoteInputMethod(method) {
        NotationConfiguration.s_defaultNoteInputMethod = method;
    }
    static addAccidentalDotsArticulationsToNextNoteEntered() {
        return NotationConfiguration.s_addAccidentalDotsArticulationsToNextNoteEntered;
    }
    static setAddAccidentalDotsArticulationsToNextNoteEntered(value) {
        NotationConfiguration.s_addAccidentalDotsArticulationsToNextNoteEntered = value;
    }
    static useNoteInputCursorInInputByDuration() {
        return NotationConfiguration.s_useNoteInputCursorInInputByDuration;
    }
    static setUseNoteInputCursorInInputByDuration(use) {
        NotationConfiguration.s_useNoteInputCursorInInputByDuration = use;
    }
}
