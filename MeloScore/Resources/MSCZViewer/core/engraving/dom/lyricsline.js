/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/lyricsline.h/.cpp
 *
 * TODO(port): PartialLyricsLine
 */
import { ElementType, track2staff } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag, LayoutData } from './engravingitem.js';
import { Pid } from './property.js';
import { SpannerAnchor } from './spanner.js';
import { LineSegment, SLine } from './line.js';
const lyricsLineElementStyle = [
    { sid: Sid.lyricsDashLineThickness, pid: Pid.LINE_WIDTH },
];
export class LyricsLine extends SLine {
    m_nextLyrics = null;
    constructor(parent, type = ElementType.LYRICSLINE, f = ElementFlag.NOTHING) {
        super(type, parent, f);
        this.setDiagonal(false);
        this.initElementStyle(lyricsLineElementStyle);
        this.setAnchor(SpannerAnchor.SEGMENT);
        this.m_nextLyrics = null;
        this.setGenerated(true); // no need to save it, as it can be re-generated
    }
    createLineSegment(parent) {
        const seg = new LyricsLineSegment(this, parent);
        seg.setTrack(this.track());
        seg.setColor(this.color());
        return seg;
    }
    lyrics() {
        const p = this.explicitParent();
        return p ? p : null;
    }
    /** same as Spanner::removeUnmanaged(), but in addition, remove from hosting Lyrics */
    removeUnmanaged() {
        super.removeUnmanaged();
        if (this.lyrics()) {
            this.lyrics().remove(this);
        }
    }
    nextLyrics() { return this.m_nextLyrics; }
    setNextLyrics(l) { this.m_nextLyrics = l; }
    isEndMelisma() { return !!this.lyrics() && this.lyrics().ticks().isNotZero(); }
    isDash() { return !this.isEndMelisma(); }
    propertyDefault(id) {
        if (id === Pid.LINE_WIDTH) {
            return this.styleValue(Pid.LINE_WIDTH, this.getPropertyStyle(Pid.LINE_WIDTH));
        }
        return super.propertyDefault(id);
    }
    getPropertyStyle(propertyId) {
        if (propertyId === Pid.LINE_WIDTH) {
            return this.isEndMelisma() ? Sid.lyricsLineThickness : Sid.lyricsDashLineThickness;
        }
        return super.getPropertyStyle(propertyId);
    }
    doComputeEndElement() {
        if (!this.isEndMelisma()) {
            super.doComputeEndElement();
            return;
        }
        this.setEndElement(this.score().findChordRestEndingBeforeTickInTrack(this.tick2(), this.track()));
        if (!this.endElement()) {
            this.setEndElement(this.score().findChordRestEndingBeforeTickInStaff(this.tick2(), track2staff(this.track())));
        }
    }
}
export class LyricsLineSegmentLayoutData extends LayoutData {
    m_dashes = [];
    dashes() { return this.m_dashes; }
    clearDashes() { this.m_dashes = []; }
    addDash(dash) { this.m_dashes.push(dash.clone()); }
}
export class LyricsLineSegment extends LineSegment {
    constructor(sp, parent, type = ElementType.LYRICSLINE_SEGMENT, f = ElementFlag.ON_STAFF) {
        super(type, sp, parent, f);
        this.setGenerated(true);
    }
    createLayoutData() { return new LyricsLineSegmentLayoutData(this); }
    ldata() { return super.ldata(); }
    mutldata() { return super.ldata(); }
    lyricsLine() { return this.spanner(); }
    lyrics() { return this.lyricsLine().lyrics(); }
    baseLineShift() {
        if (this.lyricsLine().isEndMelisma()) {
            return -0.5 * this.absoluteFromSpatium(this.lineWidth());
        }
        return -this.style().styleD(Sid.lyricsDashYposRatio) * this.lyrics().fontMetrics().xHeight();
    }
    verse() { return this.lyrics().verse(); }
    lyricsPlaceAbove() { return this.lyrics().placeAbove(); }
    lyricsAddToSkyline() { return this.lyrics().addToSkyline(); }
    lineSpacing() { return this.lyrics().lineSpacing(); }
    color() { return this.lyrics().color(); }
    allowTimeAnchor() { return false; }
    getProperty(propertyId) {
        const delegate = this.propertyDelegate(propertyId);
        return delegate ? delegate.getProperty(propertyId) : super.getProperty(propertyId);
    }
    setProperty(propertyId, val) {
        const delegate = this.propertyDelegate(propertyId);
        return delegate ? delegate.setProperty(propertyId, val) : super.setProperty(propertyId, val);
    }
    propertyDefault(propertyId) {
        const delegate = this.propertyDelegate(propertyId);
        return delegate ? delegate.propertyDefault(propertyId) : super.propertyDefault(propertyId);
    }
    propertyDelegate(propertyId) {
        if (propertyId === Pid.GENERATED) {
            return this.hasSpanner() ? this.spanner() : null;
        }
        return super.propertyDelegate(propertyId);
    }
}
