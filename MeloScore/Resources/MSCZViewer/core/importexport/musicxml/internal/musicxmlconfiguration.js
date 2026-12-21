/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/musicxml/internal/musicxmlconfiguration.h/.cpp
 * (and IMusicXmlConfiguration::MusicXmlExportBreaksType of imusicxmlconfiguration.h)
 *
 * The C++ settings (export/musicXml/..., import/musicXml/...) are plain values objects here with MuseScore's defaults.
 * The export gets its configuration as a parameter; the import uses the global musicXmlImportConfiguration() (C++ the
 * IMusicXmlConfiguration resolved by the import code).
 */
/** IMusicXmlConfiguration::MusicXmlExportBreaksType */
export var MusicXmlExportBreaksType;
(function (MusicXmlExportBreaksType) {
    MusicXmlExportBreaksType[MusicXmlExportBreaksType["All"] = 0] = "All";
    MusicXmlExportBreaksType[MusicXmlExportBreaksType["Manual"] = 1] = "Manual";
    MusicXmlExportBreaksType[MusicXmlExportBreaksType["No"] = 2] = "No";
})(MusicXmlExportBreaksType || (MusicXmlExportBreaksType = {}));
/** MusicXmlConfiguration::init(): the default values */
export function defaultMusicXmlExportSettings() {
    return {
        exportLayout: true,
        exportBreaksType: MusicXmlExportBreaksType.All,
        exportMu3Compat: false,
        exportInvisibleElements: false,
    };
}
export class MusicXmlConfiguration {
    m_settings;
    constructor(settings = {}) {
        this.m_settings = { ...defaultMusicXmlExportSettings(), ...settings };
    }
    settings() { return { ...this.m_settings }; }
    exportLayout() { return this.m_settings.exportLayout; }
    setExportLayout(value) { this.m_settings.exportLayout = value; }
    exportMu3Compat() { return this.m_settings.exportMu3Compat; }
    setExportMu3Compat(value) { this.m_settings.exportMu3Compat = value; }
    exportBreaksType() { return this.m_settings.exportBreaksType; }
    setExportBreaksType(breaksType) { this.m_settings.exportBreaksType = breaksType; }
    exportInvisibleElements() { return this.m_settings.exportInvisibleElements; }
    setExportInvisibleElements(value) { this.m_settings.exportInvisibleElements = value; }
}
/** MusicXmlConfiguration::init(): the default values of the import settings */
export function defaultMusicXmlImportSettings() {
    return {
        importBreaks: true,
        importLayout: true,
        needUseDefaultFont: false,
        inferTextType: false,
    };
}
/** the import part of MusicXmlConfiguration */
export class MusicXmlImportConfiguration {
    m_settings;
    constructor(settings = {}) {
        this.m_settings = { ...defaultMusicXmlImportSettings(), ...settings };
    }
    settings() { return { ...this.m_settings }; }
    setSettings(settings) { this.m_settings = { ...this.m_settings, ...settings }; }
    importBreaks() { return this.m_settings.importBreaks; }
    setImportBreaks(value) { this.m_settings.importBreaks = value; }
    importLayout() { return this.m_settings.importLayout; }
    setImportLayout(value) { this.m_settings.importLayout = value; }
    needUseDefaultFont() { return this.m_settings.needUseDefaultFont; }
    setNeedUseDefaultFont(value) { this.m_settings.needUseDefaultFont = value; }
    inferTextType() { return this.m_settings.inferTextType; }
    setInferTextType(value) { this.m_settings.inferTextType = value; }
}
const s_importConfiguration = new MusicXmlImportConfiguration();
/** the configuration the MusicXML import uses (C++ the IMusicXmlConfiguration from the IoC container) */
export function musicXmlImportConfiguration() {
    return s_importConfiguration;
}
