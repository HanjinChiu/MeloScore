/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Replacement of Qt's QMimeData and QClipboard (QApplication::clipboard()) used by the notation's copy and paste:
 * an in-memory clipboard of the application. The web UI synchronizes it with the system clipboard (copy/paste
 * events); in node it is the only clipboard.
 */
/** the formats and their data (text) like QMimeData; "text/plain" is the plain text */
export class MimeData {
    m_data = new Map();
    /** QMimeData::imageData(): here the encoded image (PNG, JPEG, ...: the browser's clipboard file) */
    m_image = null;
    static TEXT_FORMAT = 'text/plain';
    formats() { return [...this.m_data.keys()]; }
    hasFormat(format) { return this.m_data.has(format); }
    data(format) { return this.m_data.get(format) ?? ''; }
    setData(format, data) { this.m_data.set(format, data); }
    removeFormat(format) { this.m_data.delete(format); }
    hasText() { return this.m_data.has(MimeData.TEXT_FORMAT); }
    text() { return this.data(MimeData.TEXT_FORMAT); }
    setText(text) { this.setData(MimeData.TEXT_FORMAT, text); }
    hasImage() { return this.m_image !== null; }
    imageData() { return this.m_image; }
    setImageData(image) { this.m_image = image; }
    clone() {
        const m = new MimeData();
        for (const [f, d] of this.m_data) {
            m.m_data.set(f, d);
        }
        m.m_image = this.m_image;
        return m;
    }
}
/** QClipboard (the application's clipboard) */
export class Clipboard {
    m_mimeData = new MimeData();
    m_listeners = new Set();
    mimeData() { return this.m_mimeData; }
    setMimeData(data) {
        this.m_mimeData = data;
        for (const l of this.m_listeners) {
            l();
        }
    }
    text() { return this.m_mimeData.text(); }
    setText(text) {
        const m = new MimeData();
        m.setText(text);
        this.setMimeData(m);
    }
    clear() { this.setMimeData(new MimeData()); }
    /** QClipboard::dataChanged */
    onDataChanged(l) {
        this.m_listeners.add(l);
        return () => this.m_listeners.delete(l);
    }
}
let s_clipboard = null;
/** C++ QApplication::clipboard() */
export function clipboard() {
    s_clipboard ??= new Clipboard();
    return s_clipboard;
}
