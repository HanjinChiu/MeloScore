/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/project/qml/MuseScore/Project/internal/Export/exportdialogmodel.cpp (the model of the Export dialog,
 * File > Export…): the scores to export (the main score and the parts, also the potential parts), the format and its
 * settings, the unit type. Only the formats the port writes: PDF, PNG, SVG, MIDI, MusicXML, and (not in MuseScore)
 * MuseScore files. exportScores() returns the files instead of asking for a path (the app downloads them).
 * The settings are the ExportConfiguration the app keeps (C++ the modules' configurations); the export info (format,
 * unit type, selected scores) is kept per project like ExportProjectScenario::exportInfo.
 */
import { mtrc } from '../framework/global/translation.js';
import { UnitType } from './inotationwriter.js';
import { makeWithSubtypes, makeWithSuffixes } from './internal/exporttype.js';
const DEFAULT_EXPORT_UNITTYPE = UnitType.PER_PART;
/** ExportDialogModel::MusicXmlLayoutType */
export var MusicXmlLayoutType;
(function (MusicXmlLayoutType) {
    MusicXmlLayoutType[MusicXmlLayoutType["AllLayout"] = 0] = "AllLayout";
    MusicXmlLayoutType[MusicXmlLayoutType["AllBreaks"] = 1] = "AllBreaks";
    MusicXmlLayoutType[MusicXmlLayoutType["ManualBreaks"] = 2] = "ManualBreaks";
    MusicXmlLayoutType[MusicXmlLayoutType["None"] = 3] = "None";
})(MusicXmlLayoutType || (MusicXmlLayoutType = {}));
const s_exportInfos = new WeakMap();
export class ExportDialogModel {
    m_masterNotation;
    m_currentScore;
    m_scenario;
    m_configuration;
    m_onConfigurationChanged;
    m_items = [];
    /** the selected rows in the order of their selection (QItemSelectionModel::selectedIndexes) */
    m_selection = [];
    m_exportTypeList;
    m_selectedExportType;
    m_selectedUnitType = DEFAULT_EXPORT_UNITTYPE;
    /**
     * @param m_currentScore the score of the current notation (its row is selected)
     * @param m_onConfigurationChanged the settings changed (the app saves them)
     */
    constructor(m_masterNotation, m_currentScore, m_scenario, m_configuration, m_onConfigurationChanged = () => { }) {
        this.m_masterNotation = m_masterNotation;
        this.m_currentScore = m_currentScore;
        this.m_scenario = m_scenario;
        this.m_configuration = m_configuration;
        this.m_onConfigurationChanged = m_onConfigurationChanged;
        const musicXmlTypes = [
            makeWithSuffixes(['mxl'], mtrc('project/export', 'Compressed') + ' (*.mxl)', mtrc('project/export', 'Compressed MusicXML files'), 'MusicXmlSettingsPage'),
            makeWithSuffixes(['musicxml'], mtrc('project/export', 'Uncompressed') + ' (*.musicxml)', mtrc('project/export', 'Uncompressed MusicXML files'), 'MusicXmlSettingsPage'),
            makeWithSuffixes(['xml'], mtrc('project/export', 'Uncompressed (outdated)') + ' (*.xml)', mtrc('project/export', 'Uncompressed MusicXML files'), 'MusicXmlSettingsPage'),
        ];
        // not in MuseScore: a score or a part as MuseScore file
        const museScoreTypes = [
            makeWithSuffixes(['mscz'], mtrc('project/export', 'Compressed') + ' (*.mscz)', mtrc('project', 'MuseScore files'), 'MuseScoreSettingsPage'),
            makeWithSuffixes(['mscx'], mtrc('project/export', 'Uncompressed') + ' (*.mscx)', mtrc('project', 'MuseScore files'), 'MuseScoreSettingsPage'),
        ];
        // TODO(port): the audio formats (MP3, WAV, OGG, FLAC, AAC), MP4 video, Braille, MEI, MNX and LRC
        this.m_exportTypeList = [
            makeWithSuffixes(['pdf'], mtrc('project/export', 'PDF file'), mtrc('project/export', 'PDF files'), 'PdfSettingsPage'),
            makeWithSuffixes(['png'], mtrc('project/export', 'PNG images'), mtrc('project/export', 'PNG images'), 'PngSettingsPage'),
            makeWithSuffixes(['svg'], mtrc('project/export', 'SVG images'), mtrc('project/export', 'SVG images'), 'SvgSettingsPage'),
            makeWithSuffixes(['mid', 'midi', 'kar'], mtrc('project/export', 'MIDI file'), mtrc('project/export', 'MIDI files'), 'MidiSettingsPage'),
            makeWithSubtypes(musicXmlTypes, mtrc('project/export', 'MusicXML')),
            makeWithSubtypes(museScoreTypes, mtrc('project', 'MuseScore file')),
        ];
        this.m_selectedExportType = this.m_exportTypeList[0];
    }
    masterScore() {
        return this.m_masterNotation.masterScore();
    }
    init() {
        const info = s_exportInfos.get(this.masterScore());
        if (!info?.id) {
            this.setExportType(this.m_exportTypeList[0]);
        }
        else {
            this.selectExportTypeById(info.id);
        }
        if (info) {
            this.setUnitType(info.unitType);
        }
        const excerpts = [...this.m_masterNotation.excerpts(), ...this.m_masterNotation.potentialExcerpts()];
        this.m_masterNotation.sortExcerpts(excerpts);
        this.m_items = [{ kind: 'main' }, ...excerpts.map(excerpt => ({ kind: 'excerpt', excerpt }))];
        this.m_selection = [];
        this.selectCurrentNotation();
        this.selectSavedNotations(info);
    }
    // ---------------------------------------------------------------------------------
    //   the scores
    // ---------------------------------------------------------------------------------
    rowCount() { return this.m_items.length; }
    items() {
        return this.m_items.map((item, i) => ({
            title: item.kind === 'main' ? '' : item.excerpt.name(),
            isSelected: this.m_selection.includes(i),
            isMain: item.kind === 'main',
        }));
    }
    setSelected(scoreIndex, selected) {
        if (!this.isIndexValid(scoreIndex)) {
            return;
        }
        const i = this.m_selection.indexOf(scoreIndex);
        if (selected && i < 0) {
            this.m_selection.push(scoreIndex);
        }
        else if (!selected && i >= 0) {
            this.m_selection.splice(i, 1);
        }
    }
    setAllSelected(selected) {
        for (let i = 0; i < this.rowCount(); i++) {
            this.setSelected(i, selected);
        }
    }
    selectCurrentNotation() {
        for (let i = 0; i < this.rowCount(); i++) {
            this.setSelected(i, this.itemScore(this.m_items[i]) === this.m_currentScore);
        }
    }
    selectSavedNotations(info) {
        for (const notation of info?.notations ?? []) {
            const index = this.m_items.findIndex(item => item.kind === notation.kind
                && (item.kind === 'main' || (notation.kind === 'excerpt' && item.excerpt === notation.excerpt)));
            if (index >= 0) {
                this.setSelected(index, true);
            }
        }
    }
    itemScore(item) {
        return item.kind === 'main' ? this.masterScore() : item.excerpt.score();
    }
    isIndexValid(index) {
        return index >= 0 && index < this.m_items.length;
    }
    selectionLength() {
        return this.m_selection.length;
    }
    // ---------------------------------------------------------------------------------
    //   the format and the unit type
    // ---------------------------------------------------------------------------------
    exportTypeList() {
        return this.m_exportTypeList;
    }
    selectedExportType() {
        return this.m_selectedExportType;
    }
    isFormatSelected(formatSuffix) {
        return this.m_selectedExportType.suffixes.includes(formatSuffix);
    }
    setExportType(type) {
        if (this.m_selectedExportType === type) {
            return;
        }
        this.m_selectedExportType = type;
        const unitTypes = this.m_scenario.supportedUnitTypes(type);
        if (!unitTypes.length || unitTypes.includes(this.m_selectedUnitType)) {
            return;
        }
        //! NOTE if the writer for the newly selected type doesn't support the currently
        //! selected unit type, select the first supported unit type
        this.setUnitType(unitTypes[0]);
    }
    selectExportTypeById(id) {
        for (const type of this.m_exportTypeList) {
            // First, check if it's a subtype
            const subtype = type.subtypes.find(t => t.id === id);
            if (subtype) {
                this.setExportType(subtype);
                return;
            }
            if (type.id === id) {
                this.setExportType(type);
                return;
            }
        }
        this.setExportType(this.m_exportTypeList[0]);
    }
    /** the top level type of the selected type (the Format dropdown) */
    selectedTopLevelType() {
        return this.m_exportTypeList.find(t => t === this.m_selectedExportType || t.subtypes.includes(this.m_selectedExportType))
            ?? this.m_exportTypeList[0];
    }
    availableUnitTypes() {
        const unitTypeNames = {
            [UnitType.PER_PAGE]: mtrc('project/export', 'Each page to a separate file'),
            [UnitType.PER_PART]: mtrc('project/export', 'Each part to a separate file'),
            [UnitType.MULTI_PART]: mtrc('project/export', 'All parts combined in one file'),
        };
        return this.m_scenario.supportedUnitTypes(this.m_selectedExportType).map(type => ({ text: unitTypeNames[type], value: type }));
    }
    selectedUnitType() {
        return this.m_selectedUnitType;
    }
    setUnitType(unitType) {
        if (this.m_selectedUnitType === unitType) {
            return;
        }
        if (!this.availableUnitTypes().some(t => t.value === unitType)) {
            return;
        }
        this.m_selectedUnitType = unitType;
    }
    // ---------------------------------------------------------------------------------
    //   export
    // ---------------------------------------------------------------------------------
    selectedItems() {
        return this.m_selection.map(i => this.m_items[i]);
    }
    /** the name of the file to save (one file) or of the archive of the files (C++ the save dialog's default path) */
    defaultFileName() {
        return this.m_scenario.defaultFileName(this.selectedItems(), this.m_selectedExportType, this.m_selectedUnitType);
    }
    /** the files of the selected scores (C++ exportScores: asks for the path, then ExportProjectScenario::exportScores) */
    async exportScores(onProgress) {
        const items = this.selectedItems();
        if (!items.length) {
            return [];
        }
        this.updateExportInfo();
        return this.m_scenario.exportScores(items, this.m_selectedExportType, this.m_selectedUnitType, undefined, onProgress);
    }
    /** the dialog was closed: its settings are kept for the next export of the project */
    updateExportInfo() {
        s_exportInfos.set(this.masterScore(), {
            id: this.m_selectedExportType.id,
            unitType: this.m_selectedUnitType,
            notations: this.selectedItems(),
        });
    }
    // ---------------------------------------------------------------------------------
    //   the settings of the formats
    // ---------------------------------------------------------------------------------
    changed() {
        this.m_onConfigurationChanged();
    }
    pdfResolution() { return this.m_configuration.images.exportPdfDpiResolution; }
    setPdfResolution(resolution) {
        if (resolution !== this.pdfResolution()) {
            this.m_configuration.images.exportPdfDpiResolution = resolution;
            this.changed();
        }
    }
    pdfTransparentBackground() { return this.m_configuration.images.exportPdfWithTransparentBackground; }
    setPdfTransparentBackground(transparent) {
        if (transparent !== this.pdfTransparentBackground()) {
            this.m_configuration.images.exportPdfWithTransparentBackground = transparent;
            this.changed();
        }
    }
    pdfGrayscale() { return this.m_configuration.images.exportPdfWithGrayscale; }
    setPdfGrayscale(grayscale) {
        if (grayscale !== this.pdfGrayscale()) {
            this.m_configuration.images.exportPdfWithGrayscale = grayscale;
            this.changed();
        }
    }
    pngResolution() { return this.m_configuration.images.exportPngDpiResolution; }
    setPngResolution(resolution) {
        if (resolution !== this.pngResolution()) {
            this.m_configuration.images.exportPngDpiResolution = resolution;
            this.changed();
        }
    }
    pngTransparentBackground() { return this.m_configuration.images.exportPngWithTransparentBackground; }
    setPngTransparentBackground(transparent) {
        if (transparent !== this.pngTransparentBackground()) {
            this.m_configuration.images.exportPngWithTransparentBackground = transparent;
            this.changed();
        }
    }
    pngGrayscale() { return this.m_configuration.images.exportPngWithGrayscale; }
    setPngGrayscale(grayscale) {
        if (grayscale !== this.pngGrayscale()) {
            this.m_configuration.images.exportPngWithGrayscale = grayscale;
            this.changed();
        }
    }
    svgTransparentBackground() { return this.m_configuration.images.exportSvgWithTransparentBackground; }
    setSvgTransparentBackground(transparent) {
        if (transparent !== this.svgTransparentBackground()) {
            this.m_configuration.images.exportSvgWithTransparentBackground = transparent;
            this.changed();
        }
    }
    svgIllustratorCompat() { return this.m_configuration.images.exportSvgWithIllustratorCompat; }
    setSvgIllustratorCompat(compat) {
        if (compat !== this.svgIllustratorCompat()) {
            this.m_configuration.images.exportSvgWithIllustratorCompat = compat;
            this.changed();
        }
    }
    midiExpandRepeats() { return this.m_configuration.midi.expandRepeats; }
    setMidiExpandRepeats(expandRepeats) {
        if (expandRepeats !== this.midiExpandRepeats()) {
            this.m_configuration.midi.expandRepeats = expandRepeats;
            this.changed();
        }
    }
    midiExportRpns() { return this.m_configuration.midi.exportRPNs; }
    setMidiExportRpns(exportRpns) {
        if (exportRpns !== this.midiExportRpns()) {
            this.m_configuration.midi.exportRPNs = exportRpns;
            this.changed();
        }
    }
    musicXmlLayoutTypes() {
        return [
            //: Specifies to which extent layout customizations should be exported to MusicXML.
            { value: MusicXmlLayoutType.AllLayout, text: mtrc('project/export', 'All layout') },
            //: Specifies to which extent layout customizations should be exported to MusicXML.
            { value: MusicXmlLayoutType.AllBreaks, text: mtrc('project/export', 'System and page breaks') },
            //: Specifies to which extent layout customizations should be exported to MusicXML.
            { value: MusicXmlLayoutType.ManualBreaks, text: mtrc('project/export', 'Manually added system and page breaks only') },
            //: Specifies to which extent layout customizations should be exported to MusicXML.
            { value: MusicXmlLayoutType.None, text: mtrc('project/export', 'No system or page breaks') },
        ];
    }
    musicXmlLayoutType() {
        const c = this.m_configuration.musicXml;
        if (c.exportLayout ?? true) {
            return MusicXmlLayoutType.AllLayout;
        }
        switch (c.exportBreaks ?? 'all') {
            case 'all': return MusicXmlLayoutType.AllBreaks;
            case 'manual': return MusicXmlLayoutType.ManualBreaks;
            case 'no': return MusicXmlLayoutType.None;
        }
        return MusicXmlLayoutType.AllLayout;
    }
    setMusicXmlLayoutType(layoutType) {
        if (layoutType === this.musicXmlLayoutType()) {
            return;
        }
        const c = this.m_configuration.musicXml;
        switch (layoutType) {
            case MusicXmlLayoutType.AllLayout:
                c.exportLayout = true;
                break;
            case MusicXmlLayoutType.AllBreaks:
                c.exportLayout = false;
                c.exportBreaks = 'all';
                break;
            case MusicXmlLayoutType.ManualBreaks:
                c.exportLayout = false;
                c.exportBreaks = 'manual';
                break;
            case MusicXmlLayoutType.None:
                c.exportLayout = false;
                c.exportBreaks = 'no';
                break;
        }
        this.changed();
    }
}
