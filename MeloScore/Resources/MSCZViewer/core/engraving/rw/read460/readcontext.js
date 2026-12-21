/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/rw/read460/readcontext.h/.cpp (paste mode, links and audio settings are not ported)
 */
import { Fraction } from '../../types/fraction.js';
import { Interval } from '../../dom/interval.js';
import { Location } from '../../dom/location.js';
import { INT_MAX } from '../../dom/connector.js';
import { linkedObjectsMainElement } from '../../dom/linkedobjects.js';
import { TextStyleType } from '../../types/types.js';
/** C++ rw/compat/compattypes.h */
export var StaffHideMode;
(function (StaffHideMode) {
    StaffHideMode[StaffHideMode["AUTO"] = 0] = "AUTO";
    StaffHideMode[StaffHideMode["ALWAYS"] = 1] = "ALWAYS";
    StaffHideMode[StaffHideMode["NEVER"] = 2] = "NEVER";
    StaffHideMode[StaffHideMode["INSTRUMENT"] = 3] = "INSTRUMENT";
})(StaffHideMode || (StaffHideMode = {}));
/** C++ rw/linksindexer.h */
export class LinksIndexer {
    clone() {
        const l = new LinksIndexer();
        l.m_lastLocalIndex = this.m_lastLocalIndex;
        l.m_lastLinkedElementLoc = this.m_lastLinkedElementLoc.clone();
        return l;
    }
    m_lastLocalIndex = -1;
    m_lastLinkedElementLoc = Location.absolute();
    assignLocalIndex(mainElementLocation) {
        if (this.m_lastLinkedElementLoc.equals(mainElementLocation)) {
            return ++this.m_lastLocalIndex;
        }
        this.m_lastLocalIndex = 0;
        this.m_lastLinkedElementLoc = mainElementLocation.clone();
        return 0;
    }
}
export class ReadContext {
    m_score;
    m_pasteMode = false; // modifies read behaviour on paste operation
    m_forcePageMode = false;
    m_connectors = [];
    m_pendingConnectors = []; // connectors that are pending to be updated and added to _connectors. That will happen when checkConnectors() is called.
    m_tick = new Fraction(0, 1);
    m_tickOffset = new Fraction(0, 1);
    m_intTick = 0;
    m_trackOffset = 0;
    m_track = 0;
    m_curMeasure = null;
    m_lastMeasure = null;
    m_curMeasureIdx = 0;
    m_transpose = new Interval();
    m_tracks = new Map();
    m_timeSigForNextMeasure = new Fraction(0, 1);
    // read400/read410 compat: staff hide modes (rw/compat/compattypes.h StaffHideModes)
    m_staffHideModes = new Map();
    staffHideModes() { return this.m_staffHideModes; }
    // read410 compat: elements linked with <linked>/<linkedMain> (one list per staff)
    m_staffLinkedElements = new Map();
    m_linksIndexer = new LinksIndexer();
    // read206 (read400 ReadContext): elements referenced by id
    m_beams = new Map();
    m_tuplets = new Map();
    m_spannerValues = [];
    m_spanner = [];
    m_userTextStyles = [];
    m_staffBarLineSpanValues = new Map();
    m_barLineSpanValues = new Map();
    constructor(score) {
        this.m_score = score;
    }
    addBeam(s) { this.m_beams.set(s.id(), s); }
    findBeam(id) { return this.m_beams.get(id) ?? null; }
    addTuplet(s) { this.m_tuplets.set(s.id(), s); }
    findTuplet(id) { return this.m_tuplets.get(id) ?? null; }
    tuplets() { return this.m_tuplets; }
    checkTuplets() {
        for (const tuplet of this.m_tuplets.values()) {
            if (tuplet.elements().length) {
                // sort tuplet elements. Needed for nested tuplets #22537
                tuplet.sortElements();
                tuplet.sanitizeTuplet();
            }
            // else: empty tuplet (input file corrupted?), C++ deletes it
        }
    }
    addSpannerToScore(s) { this.m_score.addSpanner(s); }
    addSpanner(id, s) { this.m_spanner.push([id, s]); }
    removeSpanner(s) {
        const i = this.m_spanner.findIndex(p => p[1] === s);
        if (i >= 0) {
            this.m_spanner.splice(i, 1);
        }
    }
    findSpanner(id) {
        for (const [i, s] of this.m_spanner) {
            if (i === id) {
                return s;
            }
        }
        return null;
    }
    spannerId(s) {
        for (const [i, sp] of this.m_spanner) {
            if (sp === s) {
                return i;
            }
        }
        return -1;
    }
    addSpannerValues(sv) { this.m_spannerValues.push(sv); }
    spannerValues(id) { return this.m_spannerValues.find(v => v.spannerId === id) ?? null; }
    addUserTextStyle(name) {
        const USER = [TextStyleType.USER1, TextStyleType.USER2, TextStyleType.USER3, TextStyleType.USER4, TextStyleType.USER5,
            TextStyleType.USER6, TextStyleType.USER7, TextStyleType.USER8, TextStyleType.USER9, TextStyleType.USER10,
            TextStyleType.USER11, TextStyleType.USER12];
        const id = this.m_userTextStyles.length < USER.length ? USER[this.m_userTextStyles.length] : TextStyleType.TEXT_TYPES;
        if (id !== TextStyleType.TEXT_TYPES) {
            this.m_userTextStyles.push({ name, ss: id });
        }
        return id;
    }
    lookupUserTextStyle(name) {
        return this.m_userTextStyles.find(i => i.name === name)?.ss ?? TextStyleType.TEXT_TYPES;
    }
    clearUserTextStyles() { this.m_userTextStyles = []; }
    getStaffBarLineSpan(staffIdx) { return this.m_staffBarLineSpanValues.get(staffIdx) ?? 0; }
    setStaffBarLineSpan(staffIdx, barLineSpan) {
        if (!this.m_staffBarLineSpanValues.has(staffIdx)) {
            this.m_staffBarLineSpanValues.set(staffIdx, barLineSpan);
        }
    }
    getBarLineSpan(barLine) { return this.m_barLineSpanValues.get(barLine) ?? null; }
    setBarLineSpan(barLine, barLineSpan) {
        if (!this.m_barLineSpanValues.has(barLine)) {
            this.m_barLineSpanValues.set(barLine, barLineSpan);
        }
    }
    /** read410 ReadContext::readLinks(): the links of the master score, passed to the excerpts (ReadInOutData::links) */
    readLinks() {
        return {
            linksIndexer: this.m_linksIndexer.clone(),
            staffLinkedElements: new Map([...this.m_staffLinkedElements].map(([k, v]) => [k, [...v]])),
        };
    }
    initLinks(l) {
        this.m_linksIndexer = l.linksIndexer.clone();
        this.m_staffLinkedElements = new Map([...l.staffLinkedElements].map(([k, v]) => [k, [...v]]));
    }
    /** read410 ReadContext::addLink */
    addLink(staff, link, location) {
        let staffIndex = staff.idx();
        const isMasterScore = staff.score().isMaster();
        if (!isMasterScore) {
            staffIndex *= -1;
        }
        let staffLinks = this.m_staffLinkedElements.get(staffIndex);
        if (!staffLinks) {
            staffLinks = [];
            this.m_staffLinkedElements.set(staffIndex, staffLinks);
        }
        if (!isMasterScore) {
            if (staffLinks.length
                && linkedObjectsMainElement(link).score() !== linkedObjectsMainElement(staffLinks[0][0]).score()) {
                staffLinks.length = 0;
            }
        }
        this.m_linksIndexer.assignLocalIndex(location);
        staffLinks.push([link, location]);
    }
    /** read410 ReadContext::getLink */
    getLink(isMasterScore, location, localIndexDiff) {
        let staffIndex = location.staff();
        if (!isMasterScore) {
            staffIndex *= -1;
        }
        const localIndex = this.m_linksIndexer.assignLocalIndex(location) + localIndexDiff;
        let staffLinks = this.m_staffLinkedElements.get(staffIndex);
        if (!staffLinks) {
            staffLinks = [];
            this.m_staffLinkedElements.set(staffIndex, staffLinks);
        }
        if (staffLinks.length && staffLinks[staffLinks.length - 1][1].equals(location)) {
            // This element potentially affects local index for "main"
            // elements that may go afterwards at the same tick, so
            // append it to staffLinks as well.
            staffLinks.push(staffLinks[staffLinks.length - 1]); // nothing should reference exactly this local index, so it shouldn't matter what to append
        }
        for (let i = 0; i < staffLinks.length; ++i) {
            if (staffLinks[i][1].equals(location)) {
                if (localIndex === 0) {
                    return staffLinks[i][0];
                }
                i += localIndex;
                if (i < 0 || i >= staffLinks.length) { // C++ size_t wraps around for negative values
                    return null;
                }
                if (staffLinks[i][1].equals(location)) {
                    return staffLinks[i][0];
                }
                return null;
            }
        }
        return null;
    }
    score() { return this.m_score; }
    setScore(score) { this.m_score = score; }
    style() { return this.m_score.style(); }
    pasteMode() { return this.m_pasteMode; }
    setPasteMode(v) { this.m_pasteMode = v; }
    forcePageMode() { return this.m_forcePageMode; }
    setForcePageMode(v) { this.m_forcePageMode = v; }
    shouldSkipProperty() { return false; }
    mscoreVersion() { return this.m_score.masterScore().mscoreVersion(); }
    mscVersion() { return this.m_score.mscVersion(); }
    fileDivision(t) { return t === undefined ? 480 : this.m_score.fileDivision(t); }
    spatium() { return this.m_score.style().spatium(); }
    staff(n) { return this.m_score.staff(n); }
    isSameScore(obj) { return obj.score() === this.m_score; }
    tick() { return this.m_tick.plus(this.m_tickOffset); }
    rtick() { return this.m_curMeasure ? this.m_tick.minus(this.m_curMeasure.tick()) : this.m_tick; }
    tickOffset() { return this.m_tickOffset; }
    setTick(f) {
        this.m_tick = f.reduced();
        this.m_intTick = this.m_tick.ticks();
    }
    incTick(f) {
        this.m_tick = this.m_tick.plus(f).reduced();
        this.m_intTick += f.ticks();
    }
    setTickOffset(val) { this.m_tickOffset = val; }
    track() { return this.m_track + this.m_trackOffset; }
    setTrackOffset(val) { this.m_trackOffset = val; }
    trackOffset() { return this.m_trackOffset; }
    setTrack(val) { this.m_track = val; }
    setCurrentMeasure(m) { this.m_curMeasure = m; }
    currentMeasure() { return this.m_curMeasure; }
    setLastMeasure(m) { this.m_lastMeasure = m; }
    lastMeasure() { return this.m_lastMeasure; }
    setCurrentMeasureIndex(idx) { this.m_curMeasureIdx = idx; }
    currentMeasureIndex() { return this.m_curMeasureIdx; }
    transpose() { return this.m_transpose; }
    setTransposeChromatic(v) { this.m_transpose.chromatic = v; }
    setTransposeDiatonic(v) { this.m_transpose.diatonic = v; }
    tracks() { return this.m_tracks; }
    timeSigForNextMeasure() { return this.m_timeSigForNextMeasure; }
    setTimeSigForNextMeasure(timeSig) { this.m_timeSigForNextMeasure = timeSig; }
    location(forceAbsFrac = false) {
        const l = Location.absolute();
        this.fillLocation(l, forceAbsFrac);
        return l;
    }
    fillLocation(l, forceAbsFrac = false) {
        const defaults = Location.absolute();
        const absFrac = this.pasteMode() || forceAbsFrac;
        if (l.track() === defaults.track()) {
            l.setTrack(this.track());
        }
        if (l.frac().eq(defaults.frac())) {
            l.setFrac(absFrac ? this.tick() : this.rtick());
        }
        if (l.measure() === defaults.measure()) {
            l.setMeasure(absFrac ? 0 : this.currentMeasureIndex());
        }
    }
    /** sets a new reading point, taking into account its type (absolute or relative) */
    setLocation(l) {
        if (l.isRelative()) {
            const newLoc = l.clone();
            newLoc.toAbsolute(this.location());
            const intTicks = l.frac().ticks();
            if (this.m_tick.eq(Fraction.fromTicks(this.m_intTick + intTicks))) {
                this.m_intTick += intTicks;
                this.setTrack(newLoc.track() - this.m_trackOffset);
                return;
            }
            this.setLocation(newLoc); // recursion
            return;
        }
        this.setTrack(l.track() - this.m_trackOffset);
        this.setTick(l.frac().minus(this.m_tickOffset));
        if (!this.pasteMode()) {
            this.incTick(this.currentMeasure().tick());
        }
    }
    /** add connector info to be checked after calling checkConnectors() */
    addConnectorInfoLater(c) { this.m_pendingConnectors.push(c); }
    checkConnectors() {
        for (const c of this.m_pendingConnectors) {
            this.addConnectorInfo(c);
        }
        this.m_pendingConnectors = [];
    }
    addConnectorInfo(c1) {
        this.m_connectors.push(c1);
        c1.update();
        for (const c2 of this.m_connectors) {
            if (c2.connect(c1)) {
                if (c2.finished()) {
                    c2.addToScore(this.pasteMode());
                    this.removeConnector(c2);
                }
                break;
            }
        }
    }
    /** Removes the whole ConnectorInfo chain from the connectors list. */
    removeConnector(c) {
        let cc = c;
        while (cc.prev()) {
            cc = cc.prev();
        }
        while (cc) {
            const next = cc.next();
            const i = this.m_connectors.indexOf(cc);
            if (i >= 0) {
                this.m_connectors.splice(i, 1);
            }
            cc = next;
        }
    }
    reconnectBrokenConnectors() {
        if (this.m_connectors.length === 0) {
            return;
        }
        const brokenPairs = [];
        for (let i = 1; i < this.m_connectors.length; ++i) {
            for (let j = 0; j < i; ++j) {
                const c1 = this.m_connectors[i];
                const c2 = this.m_connectors[j];
                const d = c1.connectionDistance(c2);
                if (d >= 0) {
                    brokenPairs.push([d, [c1, c2]]);
                }
                else {
                    brokenPairs.push([-d, [c2, c1]]);
                }
            }
        }
        // std::sort is not stable; use a stable sort here (order of equal pairs is unspecified in C++)
        brokenPairs.sort((p1, p2) => p1[0] - p2[0]);
        const processed = new Set();
        for (const [dist, pair] of brokenPairs) {
            if (dist === INT_MAX) {
                continue;
            }
            if (processed.has(pair[0]) || processed.has(pair[1])) {
                continue;
            }
            pair[0].forceConnect(pair[1]);
            processed.add(pair[0]);
            processed.add(pair[1]);
        }
        const reconnected = new Set();
        for (const c of this.m_connectors) {
            if (c.finished()) {
                reconnected.add(c.start());
            }
        }
        for (const cptr of reconnected) {
            cptr.addToScore(this.pasteMode());
            this.removeConnector(cptr);
        }
    }
    clearOrphanedConnectors() {
        this.m_connectors = [];
        this.m_pendingConnectors = [];
    }
}
