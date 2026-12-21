/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/framework/draw/types/pixmap.h (muse::draw::Pixmap).
 *
 * Deviation: a Pixmap keeps the encoded image data (PNG, JPEG, GIF, BMP, WebP or an SVG document) and its size in
 * pixels; it is decoded by the paint provider (see imagecache.ts) when drawn. Pixmaps with the same data share one
 * decoded image (key).
 */
import { SizeF } from './geometry.js';
let s_nextKey = 1;
export class Pixmap {
    m_data;
    m_mimeType;
    m_width;
    m_height;
    m_key;
    constructor(m_data = new Uint8Array(0), m_mimeType = '', m_width = 0, m_height = 0, key) {
        this.m_data = m_data;
        this.m_mimeType = m_mimeType;
        this.m_width = m_width;
        this.m_height = m_height;
        this.m_key = key ?? `pm${s_nextKey++}`;
    }
    isNull() { return this.m_width <= 0 || this.m_height <= 0 || this.m_data.length === 0; }
    width() { return this.m_width; }
    height() { return this.m_height; }
    size() { return new SizeF(this.m_width, this.m_height); }
    /** the encoded image data */
    data() { return this.m_data; }
    /** e.g. "image/png", "image/svg+xml" */
    mimeType() { return this.m_mimeType; }
    /** identifies the image data (for the decoded image caches) */
    key() { return this.m_key; }
}
