/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of ConnectorInfo of src/engraving/dom/connector.h/.cpp (the writer part is not ported)
 */
import { Fraction } from '../types/fraction.js';
import { ElementType } from '../types/types.js';
import { INT_MIN, Location } from './location.js';
export const INT_MAX = 2147483647;
function distance(l1, l2) {
    const commonDenominator = 1000;
    const dfrac = l2.frac().minus(l1.frac()).absValue();
    let dpos = Math.trunc(dfrac.numerator() * commonDenominator / dfrac.denominator());
    dpos += 10000 * Math.abs(l2.measure() - l1.measure());
    return 1000 * dpos + 100 * Math.abs(l2.track() - l1.track()) + 10 * Math.abs(l2.note() - l1.note())
        + Math.abs(l2.graceIndex() - l1.graceIndex());
}
/**
 * Stores a general information on various connecting elements (currently only spanners)
 * including their endpoints locations. Base class of helper classes used to read and write
 * such elements.
 */
export class ConnectorInfo {
    m_type = ElementType.INVALID;
    m_currentLoc;
    m_prevLoc = Location.absolute();
    m_nextLoc = Location.absolute();
    m_prev = null;
    m_next = null;
    m_current = null;
    m_currentUpdated = false;
    m_score = null;
    constructor(current, score, track = -1, frac = new Fraction(-1, 1), currentLocation = null) {
        this.m_current = current;
        this.m_score = score;
        if (currentLocation) {
            this.m_currentLoc = currentLocation;
            return;
        }
        this.m_currentLoc = Location.absolute();
        if (track >= 0) {
            this.m_currentLoc.setTrack(track);
        }
        if (frac.ge(new Fraction(0, 1))) {
            this.m_currentLoc.setFrac(frac);
        }
    }
    prev() { return this.m_prev; }
    next() { return this.m_next; }
    type() { return this.m_type; }
    location() { return this.m_currentLoc; }
    hasPrevious() { return this.m_prevLoc.measure() !== INT_MIN; }
    hasNext() { return this.m_nextLoc.measure() !== INT_MIN; }
    isStart() { return !this.hasPrevious() && this.hasNext(); }
    isMiddle() { return this.hasPrevious() && this.hasNext(); }
    isEnd() { return this.hasPrevious() && !this.hasNext(); }
    updateLocation(e, l, clipboardmode) {
        l.fillForElement(e, clipboardmode);
    }
    updateCurrentInfo(clipboardmode) {
        if (!this.currentUpdated() && this.m_current) {
            this.updateLocation(this.m_current, this.m_currentLoc, clipboardmode);
        }
        this.setCurrentUpdated(true);
    }
    currentUpdated() { return this.m_currentUpdated; }
    setCurrentUpdated(v) { this.m_currentUpdated = v; }
    connect(other) {
        if (!other || this === other) {
            return false;
        }
        if (this.m_type !== other.m_type || this.m_score !== other.m_score) {
            return false;
        }
        if (this.hasPrevious() && !this.m_prev && other.hasNext() && !other.m_next) {
            if (this.m_prevLoc.equals(other.m_currentLoc) && this.m_currentLoc.equals(other.m_nextLoc)) {
                this.m_prev = other;
                other.m_next = this;
                return true;
            }
        }
        if (this.hasNext() && !this.m_next && other.hasPrevious() && !other.m_prev) {
            if (this.m_nextLoc.equals(other.m_currentLoc) && this.m_currentLoc.equals(other.m_prevLoc)) {
                this.m_next = other;
                other.m_prev = this;
                return true;
            }
        }
        return false;
    }
    forceConnect(other) {
        if (!other || this === other) {
            return;
        }
        this.m_next = other;
        other.m_prev = this;
    }
    static orderedConnectionDistance(c1, c2) {
        const c1Next = c1.m_nextLoc.clone();
        c1Next.toRelative(c1.m_currentLoc);
        const c2Prev = c2.m_currentLoc.clone(); // inversed order to get equal signs
        c2Prev.toRelative(c2.m_prevLoc);
        if (c1Next.equals(c2Prev)) {
            return distance(c1.m_nextLoc, c2.m_currentLoc);
        }
        return INT_MAX;
    }
    /**
     * Returns distance of connection between this and other connector,
     * negative if other is before this; INT_MAX if they can't be connected.
     */
    connectionDistance(other) {
        if (this.m_type !== other.m_type || this.m_score !== other.m_score) {
            return INT_MAX;
        }
        let distThisOther = INT_MAX;
        let distOtherThis = INT_MAX;
        if (this.hasNext() && !this.m_next && other.hasPrevious() && !other.m_prev) {
            distThisOther = ConnectorInfo.orderedConnectionDistance(this, other);
        }
        if (this.hasPrevious() && !this.m_prev && other.hasNext() && !other.m_next) {
            distOtherThis = ConnectorInfo.orderedConnectionDistance(other, this);
        }
        if (distOtherThis < distThisOther) {
            return -distOtherThis;
        }
        return distThisOther;
    }
    findFirst() {
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        let i = this;
        while (i.m_prev) {
            i = i.m_prev;
            if (i === this) {
                return null; // circular connector
            }
        }
        return i;
    }
    findLast() {
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        let i = this;
        while (i.m_next) {
            i = i.m_next;
            if (i === this) {
                return null; // circular connector
            }
        }
        return i;
    }
    finished() { return this.finishedLeft() && this.finishedRight(); }
    finishedLeft() {
        const i = this.findFirst();
        return !!i && !i.hasPrevious();
    }
    finishedRight() {
        const i = this.findLast();
        return !!i && !i.hasNext();
    }
    start() {
        const i = this.findFirst();
        if (i && i.hasPrevious()) {
            return null;
        }
        return i;
    }
    end() {
        const i = this.findLast();
        if (i && i.hasNext()) {
            return null;
        }
        return i;
    }
}
