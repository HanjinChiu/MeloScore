/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/selectionfilter.h/.cpp
 *
 * TODO(port): the voices and notes in chord filter types (and the UI of the selection filter); the element types
 * filter is ported (paste uses it).
 */
import { ElementType } from '../types/types.js';
const NUM_ELEMENTS_SELECTION_FILTER_TYPES = 20;
export var ElementsSelectionFilterTypes;
(function (ElementsSelectionFilterTypes) {
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["NONE"] = 0] = "NONE";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["DYNAMIC"] = 1] = "DYNAMIC";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["HAIRPIN"] = 2] = "HAIRPIN";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["FINGERING"] = 4] = "FINGERING";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["LYRICS"] = 8] = "LYRICS";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["CHORD_SYMBOL"] = 16] = "CHORD_SYMBOL";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["OTHER_TEXT"] = 32] = "OTHER_TEXT";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["ARTICULATION"] = 64] = "ARTICULATION";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["ORNAMENT"] = 128] = "ORNAMENT";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["SLUR"] = 256] = "SLUR";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["TIE"] = 512] = "TIE";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["FIGURED_BASS"] = 1024] = "FIGURED_BASS";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["OTTAVA"] = 2048] = "OTTAVA";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["PEDAL_LINE"] = 4096] = "PEDAL_LINE";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["OTHER_LINE"] = 8192] = "OTHER_LINE";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["ARPEGGIO"] = 16384] = "ARPEGGIO";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["GLISSANDO"] = 32768] = "GLISSANDO";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["FRET_DIAGRAM"] = 65536] = "FRET_DIAGRAM";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["BREATH"] = 131072] = "BREATH";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["TREMOLO"] = 262144] = "TREMOLO";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["GRACE_NOTE"] = 524288] = "GRACE_NOTE";
    ElementsSelectionFilterTypes[ElementsSelectionFilterTypes["ALL"] = 1048575] = "ALL";
})(ElementsSelectionFilterTypes || (ElementsSelectionFilterTypes = {}));
function isFilteredImpl(currentFilter, params) {
    if (params.otherFilter === params.noneMask || params.otherFilter === params.allMask) {
        return currentFilter === params.otherFilter;
    }
    return (currentFilter & params.otherFilter) !== 0;
}
export class SelectionFilter {
    m_includeSingleNotes = true;
    m_filteredElementsTypes = ElementsSelectionFilterTypes.ALL;
    /** C++ isFiltered(ElementsSelectionFilterTypes) (voices and notes in chord: TODO(port)) */
    isFiltered(type) {
        return isFilteredImpl(this.m_filteredElementsTypes, { otherFilter: type, noneMask: ElementsSelectionFilterTypes.NONE, allMask: ElementsSelectionFilterTypes.ALL });
    }
    setFiltered(type, filtered) {
        let otherFilter = type;
        if (otherFilter === ElementsSelectionFilterTypes.NONE) {
            otherFilter = ElementsSelectionFilterTypes.ALL;
            filtered = !filtered;
        }
        this.m_filteredElementsTypes = filtered ? (this.m_filteredElementsTypes | otherFilter) : (this.m_filteredElementsTypes & ~otherFilter);
    }
    includeSingleNotes() { return this.m_includeSingleNotes; }
    setIncludeSingleNotes(include) { this.m_includeSingleNotes = include; }
    /** the element types are filtered (= selectable) by default */
    canSelect(e) {
        switch (e.type()) {
            case ElementType.DYNAMIC:
                return this.isFiltered(ElementsSelectionFilterTypes.DYNAMIC);
            case ElementType.HAIRPIN:
            case ElementType.HAIRPIN_SEGMENT:
                return this.isFiltered(ElementsSelectionFilterTypes.HAIRPIN);
            case ElementType.ARTICULATION:
            case ElementType.TAPPING:
            case ElementType.VIBRATO:
            case ElementType.VIBRATO_SEGMENT:
            case ElementType.FERMATA:
                return this.isFiltered(ElementsSelectionFilterTypes.ARTICULATION);
            case ElementType.ORNAMENT:
            case ElementType.TRILL:
            case ElementType.TRILL_SEGMENT:
                return this.isFiltered(ElementsSelectionFilterTypes.ORNAMENT);
            case ElementType.LYRICS:
            case ElementType.LYRICSLINE:
            case ElementType.LYRICSLINE_SEGMENT:
            case ElementType.PARTIAL_LYRICSLINE:
            case ElementType.PARTIAL_LYRICSLINE_SEGMENT:
                return this.isFiltered(ElementsSelectionFilterTypes.LYRICS);
            case ElementType.FINGERING:
                return this.isFiltered(ElementsSelectionFilterTypes.FINGERING);
            case ElementType.HARMONY:
                return this.isFiltered(ElementsSelectionFilterTypes.CHORD_SYMBOL);
            case ElementType.SLUR:
            case ElementType.SLUR_SEGMENT:
            case ElementType.HAMMER_ON_PULL_OFF:
            case ElementType.HAMMER_ON_PULL_OFF_SEGMENT:
                return this.isFiltered(ElementsSelectionFilterTypes.SLUR);
            case ElementType.TIE:
            case ElementType.TIE_SEGMENT:
                return this.isFiltered(ElementsSelectionFilterTypes.TIE);
            case ElementType.FIGURED_BASS:
                return this.isFiltered(ElementsSelectionFilterTypes.FIGURED_BASS);
            case ElementType.OTTAVA:
            case ElementType.OTTAVA_SEGMENT:
                return this.isFiltered(ElementsSelectionFilterTypes.OTTAVA);
            case ElementType.PEDAL:
            case ElementType.PEDAL_SEGMENT:
                return this.isFiltered(ElementsSelectionFilterTypes.PEDAL_LINE);
            case ElementType.ARPEGGIO:
            case ElementType.CHORD_BRACKET:
                return this.isFiltered(ElementsSelectionFilterTypes.ARPEGGIO);
            case ElementType.GLISSANDO:
            case ElementType.GLISSANDO_SEGMENT:
                return this.isFiltered(ElementsSelectionFilterTypes.GLISSANDO);
            case ElementType.FRET_DIAGRAM:
                return this.isFiltered(ElementsSelectionFilterTypes.FRET_DIAGRAM);
            case ElementType.BREATH:
                return this.isFiltered(ElementsSelectionFilterTypes.BREATH);
            case ElementType.TREMOLO_SINGLECHORD:
            case ElementType.TREMOLO_TWOCHORD:
                return this.isFiltered(ElementsSelectionFilterTypes.TREMOLO);
            default: break;
        }
        // Special cases...
        if (e.isTextBase()) {
            return this.isFiltered(ElementsSelectionFilterTypes.OTHER_TEXT);
        }
        if (e.isSLine() || e.isSLineSegment()) { // NoteLine, Volta
            return this.isFiltered(ElementsSelectionFilterTypes.OTHER_LINE);
        }
        if (e.isChord() && e.isGrace()) {
            return this.isFiltered(ElementsSelectionFilterTypes.GRACE_NOTE);
        }
        return true;
    }
    canSelectNoteIdx(_noteIdx, totalNotesInChord, selectionContainsMultiNoteChords) {
        if (totalNotesInChord === 1) {
            //! NOTE: Always include single notes when the selection consists solely of single notes...
            return this.m_includeSingleNotes || !selectionContainsMultiNoteChords;
        }
        return true;
    }
    canSelectTuplet(tuplet, selectionRangeStart, selectionRangeEnd, selectionContainsMultiNoteChords) {
        // Tuplets are selectable if all of their contained elements are selectable...
        for (const element of tuplet.elements()) {
            if (element.tick().lt(selectionRangeStart) || element.tick().ge(selectionRangeEnd)) {
                return false;
            }
            if (element.isChord()) {
                const notes = element.notes();
                for (let noteIdx = 0; noteIdx < notes.length; ++noteIdx) {
                    if (!this.canSelectNoteIdx(noteIdx, notes.length, selectionContainsMultiNoteChords)) {
                        return false;
                    }
                }
            }
            else if (element.isRest()) {
                if (!this.canSelect(element)) {
                    return false;
                }
            }
            else if (element.isTuplet()) {
                if (!this.canSelectTuplet(element, selectionRangeStart, selectionRangeEnd, selectionContainsMultiNoteChords)) {
                    return false;
                }
            }
        }
        return true;
    }
    canSelectVoice(_track) {
        return true;
    }
}
