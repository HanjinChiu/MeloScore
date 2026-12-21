/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/project/internal/exporttype.cpp (ExportType, ExportTypeList): an export format of the Export dialog,
 * with its file suffixes or its subtypes (e.g. MusicXML: compressed / uncompressed) and its settings page.
 */
export function makeWithSuffixes(suffixes, name, filterName, settingsPage = '') {
    return { id: suffixes[0] ?? '', suffixes, name, filterName, settingsPage, subtypes: [] };
}
export function makeWithSubtypes(subtypes, name) {
    return { id: subtypes[0]?.id ?? '', suffixes: [], name, filterName: '', settingsPage: '', subtypes };
}
export function hasSubtypes(type) {
    return type.subtypes.length > 0;
}
/** the file dialog filter, e.g. "PDF files (*.pdf)" */
export function exportTypeFilter(type) {
    return `${type.filterName} (${type.suffixes.map(s => `*.${s}`).join(' ')})`;
}
