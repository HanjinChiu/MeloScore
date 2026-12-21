/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/editstyle.h/.cpp
 */
import { propertyValueEquals } from '../types/propertyvalue.js';
import { Sid } from '../style/styledef.js';
import { ChordStylePreset } from '../types/types.js';
import { CommandType, UndoCommand } from './undo.js';
import { EditSystemLocks } from './editsystemlocks.js';
function changeChordStyle(score) {
    const style = score.style();
    score.chordList().unload();
    const emag = style.styleD(Sid.chordExtensionMag);
    const eadjust = style.styleD(Sid.chordExtensionAdjust);
    const mmag = style.styleD(Sid.chordModifierMag);
    const madjust = style.styleD(Sid.chordModifierAdjust);
    const stackedmmag = style.styleD(Sid.chordStackedModifierMag);
    const mstackModifiers = style.styleB(Sid.verticallyStackModifiers);
    const mexcludeModsHAlign = style.styleB(Sid.chordAlignmentExcludeModifiers);
    const msymbolFont = style.styleSt(Sid.musicalTextFont);
    const preset = style.styleV(Sid.chordStyle);
    score.chordList().configureAutoAdjust(emag, eadjust, mmag, madjust, stackedmmag, mstackModifiers, mexcludeModsHAlign, msymbolFont, preset);
    if (score.style().styleB(Sid.chordsXmlFile)) {
        score.chordList().read('chords.xml');
    }
    score.chordList().read(style.styleSt(Sid.chordDescriptionFile) ?? '');
    score.chordList().setCustomChordList(preset === ChordStylePreset.CUSTOM);
}
/**
 * C++ Score::styleChanged() also updates the styled properties of all elements (updateStyle) and the staff types;
 * the port's Score.styleChanged() (also used by the readers) only resets the cached font data.
 * TODO(port): StaffType::styleChanged(), createPaddingTable()
 */
export function scoreStyleChanged(score) {
    score.styleChanged();
    score.scanElements((e) => {
        const v = e.generated();
        e.styleChanged();
        e.setGenerated(v);
    });
    score.setLayoutAll();
}
// ---------------------------------------------------------
//   ChangeStyle
// ---------------------------------------------------------
export class ChangeStyle extends UndoCommand {
    score;
    style;
    overlap;
    constructor(s, st, overlapOnly = false) {
        super();
        this.score = s;
        this.style = st.clone();
        this.overlap = overlapOnly;
    }
    changedIds() {
        const result = new Set();
        for (let sid = 0; sid < Sid.STYLES; ++sid) {
            if (!propertyValueEquals(this.score.style().styleV(sid), this.style.value(sid))) {
                result.add(sid);
            }
        }
        return result;
    }
    type() { return CommandType.ChangeStyle; }
    name() { return 'ChangeStyle'; }
    objectItems() { return [this.score]; }
    undo(ed) {
        this.overlap = false;
        super.undo(ed);
    }
    flip(_ed) {
        const tmp = this.score.style().clone();
        if (this.score.style().styleB(Sid.concertPitch) !== this.style.value(Sid.concertPitch)) {
            this.score.cmdConcertPitchChanged(this.style.value(Sid.concertPitch));
        }
        this.score.setStyle(this.style, this.overlap);
        changeChordStyle(this.score);
        if (tmp.spatium() !== this.style.spatium()) {
            this.score.spatiumChanged(tmp.spatium(), this.style.spatium());
        }
        scoreStyleChanged(this.score);
        this.style = tmp;
    }
}
// ---------------------------------------------------------
//   ChangeStyleValues
// ---------------------------------------------------------
function changeStyleValue(score, idx, oldValue, newValue) {
    score.style().set(idx, newValue);
    switch (idx) {
        case Sid.chordExtensionMag:
        case Sid.chordExtensionAdjust:
        case Sid.chordModifierMag:
        case Sid.chordModifierAdjust:
        case Sid.chordDescriptionFile:
        case Sid.verticallyStackModifiers:
        case Sid.chordAlignmentExcludeModifiers:
        case Sid.musicalTextFont:
            changeChordStyle(score);
            break;
        case Sid.spatium:
            score.spatiumChanged(oldValue, newValue);
            break;
        case Sid.defaultsVersion:
            score.style().setDefaultStyleVersion(newValue);
            break;
        case Sid.createMultiMeasureRests:
            if (oldValue === true && newValue === false) {
                EditSystemLocks.removeSystemLocksContainingMMRests(score);
            }
            break;
        default:
            break;
    }
}
export class ChangeStyleValues extends UndoCommand {
    m_score;
    m_values;
    constructor(s, values) {
        super();
        this.m_score = s;
        this.m_values = new Map(values);
    }
    values() { return this.m_values; }
    changedIds() { return this.m_values.keys(); }
    type() { return CommandType.ChangeStyleValues; }
    name() { return 'ChangeStyleValues'; }
    objectItems() { return this.m_score ? [this.m_score] : []; }
    flip(_ed) {
        if (!this.m_score) {
            return;
        }
        let styleChanged = false;
        const style = this.m_score.style();
        for (const [sid, value] of this.m_values) {
            const oldValue = style.styleV(sid);
            if (propertyValueEquals(oldValue, value)) {
                continue;
            }
            changeStyleValue(this.m_score, sid, oldValue, value);
            this.m_values.set(sid, oldValue);
            styleChanged = true;
        }
        if (styleChanged) {
            scoreStyleChanged(this.m_score);
        }
    }
}
