/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/inspector/internal/elementrepositoryservice.h/.cpp: the selected elements and the elements the
 * inspector models work on (e.g. the chords, stems and beams of selected notes, the spanners of line segments).
 */
import { SelState } from '../../engraving/dom/select.js';
import { ElementType, LayoutBreakType } from '../../engraving/types/types.js';
import { TEXT_ELEMENT_TYPES } from '../types/texttypes.js';
const LINE_TYPE_TO_SEGMENT_TYPE = new Map([
    [ElementType.GLISSANDO, ElementType.GLISSANDO_SEGMENT],
    [ElementType.VIBRATO, ElementType.VIBRATO_SEGMENT],
    [ElementType.PEDAL, ElementType.PEDAL_SEGMENT],
    [ElementType.HAIRPIN, ElementType.HAIRPIN_SEGMENT],
    [ElementType.VOLTA, ElementType.VOLTA_SEGMENT],
    [ElementType.LET_RING, ElementType.LET_RING_SEGMENT],
    [ElementType.PALM_MUTE, ElementType.PALM_MUTE_SEGMENT],
    [ElementType.OTTAVA, ElementType.OTTAVA_SEGMENT],
    [ElementType.TEXTLINE, ElementType.TEXTLINE_SEGMENT],
    [ElementType.TEXTLINE_BASE, ElementType.TEXTLINE_SEGMENT],
    [ElementType.NOTELINE, ElementType.NOTELINE_SEGMENT],
    [ElementType.SLUR, ElementType.SLUR_SEGMENT],
    [ElementType.HAMMER_ON_PULL_OFF, ElementType.HAMMER_ON_PULL_OFF_SEGMENT],
    [ElementType.TIE, ElementType.TIE_SEGMENT],
    [ElementType.LAISSEZ_VIB, ElementType.LAISSEZ_VIB_SEGMENT],
    [ElementType.PARTIAL_TIE, ElementType.PARTIAL_TIE_SEGMENT],
    [ElementType.GRADUAL_TEMPO_CHANGE, ElementType.GRADUAL_TEMPO_CHANGE_SEGMENT],
    [ElementType.LYRICSLINE, ElementType.LYRICSLINE_SEGMENT],
    [ElementType.PARTIAL_LYRICSLINE, ElementType.PARTIAL_LYRICSLINE_SEGMENT],
]);
/** a list without duplicates in insertion order (QSet -> QList in C++, whose order is unspecified) */
function unique(list) {
    return [...new Set(list)];
}
export class ElementRepositoryService {
    m_rawElementList = [];
    m_exposedElementList = [];
    m_selectionState = SelState.NONE;
    m_score = null;
    score() {
        return this.m_score;
    }
    setScore(score) {
        this.m_score = score;
    }
    needUpdateElementList(newRawElementList, selectionState) {
        return this.m_selectionState !== selectionState || this.m_rawElementList.length !== newRawElementList.length
            || this.m_rawElementList.some((e, i) => e !== newRawElementList[i]);
    }
    updateElementList(newRawElementList, selectionState) {
        if (!this.needUpdateElementList(newRawElementList, selectionState)) {
            return false;
        }
        this.m_exposedElementList = this.exposeRawElements(newRawElementList);
        this.m_rawElementList = [...newRawElementList];
        this.m_selectionState = selectionState;
        return true;
    }
    isRangeSelection() {
        return this.m_selectionState === SelState.RANGE;
    }
    findElementsByType(elementType, filter) {
        const list = this.findElementsByTypeUnfiltered(elementType);
        return filter ? list.filter(filter) : list;
    }
    findElementsByTypeUnfiltered(elementType) {
        switch (elementType) {
            case ElementType.CHORD: return this.findChords();
            case ElementType.NOTE: return this.findNotes();
            case ElementType.NOTEHEAD: return this.findNoteHeads();
            case ElementType.STEM: return this.findStems();
            case ElementType.HOOK: return this.findHooks();
            case ElementType.BEAM: return this.findBeams();
            case ElementType.STAFF: return this.findStaffs();
            // page and line breaks are of type LAYOUT_BREAK too, but they don't appear in the inspector for now
            case ElementType.LAYOUT_BREAK: return this.findSectionBreaks();
            case ElementType.TEXT: return this.findTexts();
            case ElementType.BRACKET: return this.findBrackets();
            case ElementType.REST: return this.findRests();
            case ElementType.ORNAMENT: return this.findOrnaments();
            case ElementType.LYRICS: return this.findLyrics();
            default:
                if (LINE_TYPE_TO_SEGMENT_TYPE.has(elementType) || elementType === ElementType.WHAMMY_BAR) {
                    return this.findLines(elementType);
                }
                return this.m_exposedElementList.filter(e => e.type() === elementType);
        }
    }
    takeAllElements() {
        return this.m_exposedElementList;
    }
    exposeRawElements(rawElementList) {
        const result = [];
        for (const element of rawElementList) {
            // instrument names can't survive the layout process
            if (element.type() === ElementType.INSTRUMENT_NAME) {
                continue;
            }
            if (element.type() === ElementType.BRACKET) {
                result.push(element.bracketItem());
                continue;
            }
            result.push(element);
        }
        return result;
    }
    findChords() {
        const elements = [];
        for (const element of this.m_exposedElementList) {
            if (element.type() === ElementType.CHORD) {
                elements.push(element);
                continue;
            }
            if (element.type() === ElementType.BEAM) {
                for (const cr of element.elements()) {
                    if (cr.isChord()) {
                        elements.push(cr);
                    }
                }
                continue;
            }
            const chord = element.findAncestor(ElementType.CHORD);
            if (chord) {
                elements.push(chord);
            }
        }
        return unique(elements);
    }
    findNotes() {
        const result = [];
        for (const element of this.m_rawElementList) {
            if (element.isNote()) {
                result.push(element);
                continue;
            }
            const elementBase = element.elementBase();
            if (elementBase.isChord()) {
                result.push(...elementBase.notes());
            }
            else if (elementBase.isBeam()) {
                for (const cr of elementBase.elements()) {
                    if (cr.isChord()) {
                        result.push(...cr.notes());
                    }
                }
            }
        }
        return result;
    }
    findNoteHeads() {
        return this.m_rawElementList.filter(e => e.isNote());
    }
    findStems() {
        const result = [];
        for (const element of this.findChords()) {
            const stem = element.stem();
            if (stem) {
                result.push(stem);
            }
        }
        return result;
    }
    findHooks() {
        const result = [];
        for (const element of this.findChords()) {
            const hook = element.hook();
            if (hook) {
                result.push(hook);
            }
        }
        return result;
    }
    findBeams() {
        const result = [];
        for (const element of this.findChords()) {
            const beam = element.isChord() ? element.beam()
                : element.isBeam() ? element : null;
            if (beam && !result.includes(beam)) {
                result.push(beam);
            }
        }
        return result;
    }
    findLines(lineType) {
        const result = [];
        const segmentType = lineType === ElementType.WHAMMY_BAR ? ElementType.WHAMMY_BAR_SEGMENT : LINE_TYPE_TO_SEGMENT_TYPE.get(lineType);
        for (const element of this.m_exposedElementList) {
            if (element.type() === segmentType || (lineType === ElementType.TEXTLINE_BASE && element.isTextLineBaseSegment())) {
                const line = element.spanner();
                if (line) {
                    result.push(line);
                }
            }
            else if (element.type() === lineType) {
                result.push(element);
            }
        }
        return result;
    }
    findStaffs() {
        const result = [];
        for (const element of this.m_exposedElementList) {
            const staff = element.staff();
            if (staff) {
                result.push(staff);
            }
        }
        return result;
    }
    findSectionBreaks() {
        return this.m_exposedElementList.filter(e => e.type() === ElementType.LAYOUT_BREAK
            && e.layoutBreakType() === LayoutBreakType.SECTION);
    }
    findTextDelegates(element) {
        if (element.isTextLineBaseSegment()) {
            const items = [];
            const tl = element.textLineBase();
            for (const seg of tl.spannerSegments()) {
                const s = seg;
                if (s.text()) {
                    items.push(s.text());
                }
                if (s.endText()) {
                    items.push(s.endText());
                }
            }
            return items;
        }
        // TODO(port): the play count text of a barline (no PlayCountText yet)
        if (TEXT_ELEMENT_TYPES.includes(element.type())) {
            return [element];
        }
        return [];
    }
    findTexts() {
        return this.m_exposedElementList.flatMap(e => this.findTextDelegates(e));
    }
    findBrackets() {
        return this.m_exposedElementList.filter(e => e.isBracketItem());
    }
    findRests() {
        const result = [];
        for (const element of this.m_exposedElementList) {
            if (element.isRest()) {
                result.push(element);
            }
            else if (element.isBeam()) {
                for (const cr of element.elements()) {
                    if (cr.isRest()) {
                        result.push(cr);
                    }
                }
            }
        }
        return result;
    }
    findOrnaments() {
        const result = [];
        for (const element of this.m_exposedElementList) {
            if (element.isOrnament()) {
                result.push(element);
            }
            else if (element.isTrill()) {
                const o = element.ornament();
                if (o) {
                    result.push(o);
                }
            }
            else if (element.isTrillSegment()) {
                const o = element.trill().ornament();
                if (o) {
                    result.push(o);
                }
            }
        }
        return result;
    }
    findLyrics() {
        return this.m_exposedElementList.filter(e => e.isLyrics());
    }
}
