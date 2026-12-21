/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/gtp/gpscore.h
 */
export class GPScore {
    _title = '';
    _subTitle = '';
    _artist = '';
    _album = '';
    _poet = '';
    _composer = '';
    _multiVoice = false;
    setTitle(title) { this._title = title; }
    title() { return this._title; }
    setSubTitle(subTitle) { this._subTitle = subTitle; }
    subTitle() { return this._subTitle; }
    setArtist(artist) { this._artist = artist; }
    artist() { return this._artist; }
    setAlbum(album) { this._album = album; }
    album() { return this._album; }
    setPoet(poet) { this._poet = poet; }
    poet() { return this._poet; }
    setComposer(composer) { this._composer = composer; }
    composer() { return this._composer; }
    setMultiVoice(multiVoice) { this._multiVoice = multiVoice; }
    multiVoice() { return this._multiVoice; }
}
