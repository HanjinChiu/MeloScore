/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notation/internal/notationelements.h/.cpp: the elements of the score matching the filter options of
 * "Select similar" and the select dialogs, and the "Find / Go to" search.
 */
import { ElementPattern, NotePattern } from '../../engraving/dom/select.js';
import { Score } from '../../engraving/dom/score.js';
import { nidx } from '../../engraving/types/types.js';
import { SegmentType } from '../../engraving/dom/segment.js';
import { FilterNotesOptions } from '../notationtypes.js';
import { SearchCommandsParser, SearchDataType } from './searchcommandsparser.js';
/** C++ -1 (int) of the filter options -> muse::nidx of the patterns */
function toIdx(v) {
    return v < 0 ? nidx : v;
}
export class NotationElements {
    m_score;
    constructor(m_score) {
        this.m_score = m_score;
    }
    msScore() { return this.m_score; }
    elements(elementsOptions = null) {
        if (!elementsOptions) {
            return this.allScoreElements();
        }
        // todo: add check for range search
        if (elementsOptions instanceof FilterNotesOptions) {
            return this.filterNotes(elementsOptions);
        }
        return this.filterElements(elementsOptions);
    }
    search(searchText) {
        const searchData = SearchCommandsParser.parse(searchText);
        switch (searchData.type) {
            case SearchDataType.Invalid:
                return [];
            case SearchDataType.RehearsalMark: {
                const rehearsalMark = this.rehearsalMark(searchData.rehearsalMark);
                if (rehearsalMark) {
                    return [rehearsalMark];
                }
                break;
            }
            case SearchDataType.Measure: {
                const measureIndex = searchData.measureIndex - 1;
                const measure = this.measure(measureIndex);
                if (measure) {
                    return [measure];
                }
                break;
            }
            case SearchDataType.MeasureRange: {
                const [startMeasureIndex, endMeasureIndex] = searchData.measureRange;
                const startMeasure = this.measure(startMeasureIndex - 1);
                const endMeasure = this.measure(endMeasureIndex - 1);
                const result = [];
                if (startMeasure) {
                    result.push(startMeasure);
                }
                if (endMeasure && endMeasure !== startMeasure) {
                    result.push(endMeasure);
                }
                return result;
            }
            case SearchDataType.Page: {
                const pageIndex = searchData.pageIndex - 1;
                const page = this.page(pageIndex);
                if (page) {
                    return [page];
                }
                break;
            }
        }
        return [];
    }
    rehearsalMark(name) {
        const qname = name.toLowerCase();
        for (let segment = this.score().firstSegment(SegmentType.ChordRest); segment; segment = segment.next1(SegmentType.ChordRest)) {
            for (const element of segment.annotations()) {
                if (!element.isRehearsalMark()) {
                    continue;
                }
                const rehearsalMark = element;
                const rehearsalMarkName = rehearsalMark.plainText().toLowerCase();
                if (rehearsalMarkName.startsWith(qname)) {
                    return rehearsalMark;
                }
            }
        }
        return null;
    }
    measure(measureIndex) {
        return this.score().crMeasure(measureIndex);
    }
    pages() {
        return this.score().pages();
    }
    page(pageIndex) {
        if (pageIndex < 0 || pageIndex >= this.score().pages().length) {
            return null;
        }
        return this.score().pages()[pageIndex];
    }
    allScoreElements() {
        const result = [];
        for (const page of this.score().pages()) {
            for (const element of page.elements()) {
                result.push(element);
            }
        }
        return result;
    }
    filterElements(elementsOptions) {
        const pattern = this.constructElementPattern(elementsOptions);
        this.score().scanElements(item => Score.collectMatch(pattern, item));
        return [...pattern.el];
    }
    filterNotes(notesOptions) {
        const pattern = this.constructNotePattern(notesOptions);
        this.score().scanElements(item => Score.collectNoteMatch(pattern, item));
        return [...pattern.el];
    }
    score() {
        return this.m_score;
    }
    constructElementPattern(elementOptions) {
        const pattern = new ElementPattern();
        pattern.type = elementOptions.elementType;
        pattern.subtype = elementOptions.subtype;
        pattern.subtypeValid = elementOptions.bySubtype;
        pattern.staffStart = toIdx(elementOptions.staffStart);
        pattern.staffEnd = toIdx(elementOptions.staffEnd);
        pattern.voice = toIdx(elementOptions.voice);
        pattern.system = elementOptions.system;
        pattern.durationTicks = elementOptions.durationTicks;
        pattern.beat = elementOptions.beat;
        pattern.measure = elementOptions.measure;
        return pattern;
    }
    constructNotePattern(notesOptions) {
        const pattern = new NotePattern();
        pattern.pitch = notesOptions.pitch;
        pattern.string = notesOptions.string;
        pattern.tpc = notesOptions.tpc;
        pattern.notehead = notesOptions.notehead;
        pattern.durationType = notesOptions.durationType;
        pattern.durationTicks = notesOptions.durationTicks;
        pattern.noteType = notesOptions.noteType;
        pattern.staffStart = toIdx(notesOptions.staffStart);
        pattern.staffEnd = toIdx(notesOptions.staffEnd);
        pattern.voice = toIdx(notesOptions.voice);
        pattern.system = notesOptions.system;
        pattern.beat = notesOptions.beat;
        pattern.measure = notesOptions.measure;
        return pattern;
    }
}
