/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/notationscene/qml/MuseScore/NotationScene/styledialog/chordsymbolspagemodel.h/.cpp
 */
import { Sid } from '../../engraving/style/styledef.js';
import { AbstractStyleDialogModel } from './abstractstyledialogmodel.js';
import { qtrc } from '../../framework/global/translation.js';
import { Notification } from '../../notation/internal/notationundostack.js';
import { ChordStylePreset, DisplayCapoChordType, NoteSpellingType } from '../../engraving/types/types.js';
import { HDuration, Voicing } from '../../engraving/dom/realizedharmony.js';
import { registerChordListFile } from '../../engraving/dom/chordlist.js';
export class ChordSymbolsPageModel extends AbstractStyleDialogModel {
    m_changePreset = new Notification();
    constructor(style) {
        super(style, [
            Sid.chordStyle,
            Sid.chordsXmlFile,
            Sid.chordDescriptionFile,
            Sid.chordExtensionMag,
            Sid.chordExtensionAdjust,
            Sid.chordModifierMag,
            Sid.chordModifierAdjust,
            Sid.verticallyStackModifiers,
            Sid.chordBassNoteStagger,
            Sid.chordBassNoteScale,
            Sid.polychordDividerThickness,
            Sid.polychordDividerSpacing,
            Sid.harmonyParenUseSmuflSym,
            Sid.verticallyAlignChordSymbols,
            Sid.chordSymPosition,
            Sid.chordAlignmentToFretboard,
            Sid.chordAlignmentExcludeModifiers,
            Sid.chordSymbolSpelling,
            Sid.automaticCapitalization,
            Sid.lowerCaseMinorChords,
            Sid.lowerCaseBassNotes,
            Sid.allCapsNoteNames,
            Sid.harmonyFretDist,
            Sid.minHarmonyDistance,
            Sid.harmonyHarmonyDistance,
            Sid.harmonyVoiceLiteral,
            Sid.harmonyVoicing,
            Sid.harmonyDuration,
            Sid.displayCapoChords,
            Sid.capoPosition,
        ]);
    }
    chordStylePreset() { return this.styleItem(Sid.chordStyle); }
    chordDescriptionFile() { return this.styleItem(Sid.chordDescriptionFile); }
    extensionMag() { return this.styleItem(Sid.chordExtensionMag); }
    extensionAdjust() { return this.styleItem(Sid.chordExtensionAdjust); }
    modifierMag() { return this.styleItem(Sid.chordModifierMag); }
    modifierAdjust() { return this.styleItem(Sid.chordModifierAdjust); }
    verticallyStackModifiers() { return this.styleItem(Sid.verticallyStackModifiers); }
    chordBassNoteStagger() { return this.styleItem(Sid.chordBassNoteStagger); }
    chordBassNoteScale() { return this.styleItem(Sid.chordBassNoteScale); }
    polychordDividerThickness() { return this.styleItem(Sid.polychordDividerThickness); }
    polychordDividerSpacing() { return this.styleItem(Sid.polychordDividerSpacing); }
    verticallyAlignChordSymbols() { return this.styleItem(Sid.verticallyAlignChordSymbols); }
    chordAlignmentToNotehead() { return this.styleItem(Sid.chordSymPosition); }
    chordAlignmentToFretboard() { return this.styleItem(Sid.chordAlignmentToFretboard); }
    chordAlignmentExcludeModifiers() { return this.styleItem(Sid.chordAlignmentExcludeModifiers); }
    chordSymbolSpelling() { return this.styleItem(Sid.chordSymbolSpelling); }
    automaticCapitalization() { return this.styleItem(Sid.automaticCapitalization); }
    lowerCaseMinorChords() { return this.styleItem(Sid.lowerCaseMinorChords); }
    lowerCaseBassNotes() { return this.styleItem(Sid.lowerCaseBassNotes); }
    allCapsNoteNames() { return this.styleItem(Sid.allCapsNoteNames); }
    harmonyFretDist() { return this.styleItem(Sid.harmonyFretDist); }
    minHarmonyDist() { return this.styleItem(Sid.minHarmonyDistance); }
    harmonyHarmonyDist() { return this.styleItem(Sid.harmonyHarmonyDistance); }
    harmonyVoiceLiteral() { return this.styleItem(Sid.harmonyVoiceLiteral); }
    harmonyVoicing() { return this.styleItem(Sid.harmonyVoicing); }
    harmonyDuration() { return this.styleItem(Sid.harmonyDuration); }
    displayCapoChords() { return this.styleItem(Sid.displayCapoChords); }
    capoPosition() { return this.styleItem(Sid.capoPosition); }
    useSmuflSymbols() { return this.styleItem(Sid.harmonyParenUseSmuflSym); }
    possiblePresetOptions() {
        return [
            { text: qtrc('notation/editstyle/chordsymbols', 'Standard'), value: ChordStylePreset.STANDARD },
            { text: qtrc('notation/editstyle/chordsymbols', 'Jazz'), value: ChordStylePreset.JAZZ },
            { text: qtrc('notation/editstyle/chordsymbols', 'Legacy MuseScore'), value: ChordStylePreset.LEGACY },
            { text: qtrc('notation/editstyle/chordsymbols', 'Load custom XML…'), value: ChordStylePreset.CUSTOM },
        ];
    }
    isCustomXml() {
        return this.chordStylePreset().value() === ChordStylePreset.CUSTOM;
    }
    isLegacyXml() {
        return this.chordStylePreset().value() === ChordStylePreset.LEGACY;
    }
    /** the signal changePreset */
    changePreset() { return this.m_changePreset; }
    setChordStyle(selection) {
        switch (selection) {
            case ChordStylePreset.STANDARD:
                this.chordDescriptionFile().modifyValue('chords_std.xml');
                break;
            case ChordStylePreset.JAZZ:
                this.chordDescriptionFile().modifyValue('chords_jazz.xml');
                break;
            case ChordStylePreset.LEGACY:
                this.chordBassNoteStagger().modifyValue(false);
                this.chordDescriptionFile().modifyValue('chords_legacy.xml');
                break;
            case ChordStylePreset.CUSTOM:
                // Handled on file open
                break;
        }
        this.m_changePreset.notify();
    }
    /**
     * C++ asks for a chord description file with the file dialog; here the UI chooses the file and passes its name and
     * content, which is registered for the chord list (registerChordListFile).
     */
    selectChordDescriptionFile(path, content) {
        if (!path) {
            return;
        }
        registerChordListFile(path, content);
        this.chordDescriptionFile().modifyValue(path);
    }
    possibleChordSymbolSpellings() {
        return [
            { text: qtrc('notation/editstyle/chordsymbols', 'Standard'), value: NoteSpellingType.STANDARD },
            { text: qtrc('notation/editstyle/chordsymbols', 'German'), value: NoteSpellingType.GERMAN },
            { text: qtrc('notation/editstyle/chordsymbols', 'Full German'), value: NoteSpellingType.GERMAN_PURE },
            { text: qtrc('notation/editstyle/chordsymbols', 'Solfeggio'), value: NoteSpellingType.SOLFEGGIO },
            { text: qtrc('notation/editstyle/chordsymbols', 'French'), value: NoteSpellingType.FRENCH },
        ];
    }
    possibleHarmonyVoiceLiteralOptions() {
        return [
            { text: qtrc('notation/editstyle/chordsymbols', 'Jazz'), value: 0 },
            { text: qtrc('notation/editstyle/chordsymbols', 'Literal'), value: 1 },
        ];
    }
    possibleHarmonyVoicingOptions() {
        return [
            { text: qtrc('notation/editstyle/chordsymbols', 'Automatic'), value: Voicing.AUTO },
            { text: qtrc('notation/editstyle/chordsymbols', 'Root only'), value: Voicing.ROOT_ONLY },
            { text: qtrc('notation/editstyle/chordsymbols', 'Close'), value: Voicing.CLOSE },
            { text: qtrc('notation/editstyle/chordsymbols', 'Drop two'), value: Voicing.DROP_2 },
            { text: qtrc('notation/editstyle/chordsymbols', 'Six note'), value: Voicing.SIX_NOTE },
            { text: qtrc('notation/editstyle/chordsymbols', 'Four note'), value: Voicing.FOUR_NOTE },
            { text: qtrc('notation/editstyle/chordsymbols', 'Three note'), value: Voicing.THREE_NOTE },
        ];
    }
    possibleHarmonyDurationOptions() {
        return [
            { text: qtrc('notation/editstyle/chordsymbols', 'Until next chord symbol'), value: HDuration.UNTIL_NEXT_CHORD_SYMBOL },
            { text: qtrc('notation/editstyle/chordsymbols', 'Until end of measure'), value: HDuration.STOP_AT_MEASURE_END },
            { text: qtrc('notation/editstyle/chordsymbols', 'Chord/rest duration'), value: HDuration.SEGMENT_DURATION },
        ];
    }
    possibleCapoDisplayOptions() {
        return [
            { text: qtrc('notation/editstyle/chordsymbols', 'Don’t show chord symbols transposed by capo'), value: DisplayCapoChordType.CONCERT },
            { text: qtrc('notation/editstyle/chordsymbols', 'Show chord symbols & transposed symbols'), value: DisplayCapoChordType.BOTH },
            { text: qtrc('notation/editstyle/chordsymbols', 'Show transposed symbols only'), value: DisplayCapoChordType.TRANSPOSED },
        ];
    }
}
