/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/editspanner.h/.cpp
 */
import { SpannerAnchor } from '../dom/spanner.js';
import { CommandType, UndoCommand } from './undo.js';
export class ChangeSpannerElements extends UndoCommand {
    spanner;
    startElement;
    endElement;
    constructor(spanner, startElement, endElement) {
        super();
        this.spanner = spanner;
        this.startElement = startElement;
        this.endElement = endElement;
    }
    type() { return CommandType.ChangeSpannerElements; }
    name() { return 'ChangeSpannerElements'; }
    objectItems() { return [this.spanner]; }
    flip(_ed) {
        const spanner = this.spanner;
        const oldStartElement = spanner.startElement();
        const oldEndElement = spanner.endElement();
        const isPartialSpanner = spanner.isPartialTie() || spanner.isLaissezVib();
        if (spanner.anchor() === SpannerAnchor.NOTE) {
            // be sure new spanner elements are of the right type
            if (!isPartialSpanner && (!this.startElement || !this.startElement.isNote() || !this.endElement
                || !this.endElement.isNote())) {
                return;
            }
            const oldStartNote = oldStartElement;
            const oldEndNote = oldEndElement;
            const newStartNote = this.startElement;
            const newEndNote = this.endElement;
            // update spanner's start and end notes
            if ((newStartNote && newEndNote) || (isPartialSpanner && (newStartNote || newEndNote))) {
                spanner.setNoteSpan(newStartNote, newEndNote);
                if (spanner.isTie()) {
                    const tie = spanner;
                    if (oldStartNote && newStartNote) {
                        oldStartNote.setTieFor(null);
                        newStartNote.setTieFor(tie);
                    }
                    if (oldEndNote && newEndNote) {
                        oldEndNote.setTieBack(null);
                        newEndNote.setTieBack(tie);
                    }
                }
                else {
                    oldStartNote.removeSpannerFor(spanner);
                    oldEndNote.removeSpannerBack(spanner);
                    newStartNote.addSpannerFor(spanner);
                    newEndNote.addSpannerBack(spanner);
                    // TODO(port): glissando -> oldEndNote->chord()->updateEndsNoteAnchoredLine()
                }
            }
        }
        else {
            spanner.setStartElement(this.startElement);
            spanner.setEndElement(this.endElement);
        }
        this.startElement = oldStartElement;
        this.endElement = oldEndElement;
        spanner.triggerLayout();
    }
}
export class ChangeStartEndSpanner extends UndoCommand {
    spanner;
    start;
    end;
    constructor(spanner, start, end) {
        super();
        this.spanner = spanner;
        this.start = start;
        this.end = end;
    }
    type() { return CommandType.ChangeStartEndSpanner; }
    name() { return 'ChangeStartEndSpanner'; }
    objectItems() { return [this.spanner]; }
    flip(_ed) {
        const s = this.spanner.startElement();
        const e = this.spanner.endElement();
        this.spanner.setStartElement(this.start);
        this.spanner.setEndElement(this.end);
        this.start = s;
        this.end = e;
    }
}
