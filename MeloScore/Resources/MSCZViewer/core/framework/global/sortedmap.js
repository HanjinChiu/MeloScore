/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * A minimal replacement for std::map<number, T> / std::multimap<number, T>
 * with the iterator-free operations the engraving code uses.
 */
export class SortedMap {
    m_multi;
    m_keys = [];
    m_values = [];
    constructor(m_multi = false) {
        this.m_multi = m_multi;
    }
    size() { return this.m_keys.length; }
    empty() { return this.m_keys.length === 0; }
    clear() { this.m_keys = []; this.m_values = []; }
    keys() { return this.m_keys; }
    values() { return this.m_values; }
    *entries() {
        for (let i = 0; i < this.m_keys.length; ++i) {
            yield [this.m_keys[i], this.m_values[i]];
        }
    }
    [Symbol.iterator]() { return this.entries(); }
    keyAt(i) { return this.m_keys[i]; }
    valueAt(i) { return this.m_values[i]; }
    setValueAt(i, v) { this.m_values[i] = v; }
    /** index of the first key >= k */
    lowerBound(k) {
        let lo = 0;
        let hi = this.m_keys.length;
        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (this.m_keys[mid] < k) {
                lo = mid + 1;
            }
            else {
                hi = mid;
            }
        }
        return lo;
    }
    /** index of the first key > k */
    upperBound(k) {
        let lo = 0;
        let hi = this.m_keys.length;
        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (this.m_keys[mid] <= k) {
                lo = mid + 1;
            }
            else {
                hi = mid;
            }
        }
        return lo;
    }
    find(k) {
        const i = this.lowerBound(k);
        return i < this.m_keys.length && this.m_keys[i] === k ? i : -1;
    }
    has(k) { return this.find(k) >= 0; }
    get(k) {
        const i = this.find(k);
        return i >= 0 ? this.m_values[i] : undefined;
    }
    /** map[k] = v (for multi maps: insert after equal keys) */
    set(k, v) {
        if (this.m_multi) {
            this.insert(k, v);
            return;
        }
        const i = this.lowerBound(k);
        if (i < this.m_keys.length && this.m_keys[i] === k) {
            this.m_values[i] = v;
        }
        else {
            this.m_keys.splice(i, 0, k);
            this.m_values.splice(i, 0, v);
        }
    }
    /** std::map::insert: does not overwrite (multi map: always inserts) */
    insert(k, v) {
        if (this.m_multi) {
            const i = this.upperBound(k);
            this.m_keys.splice(i, 0, k);
            this.m_values.splice(i, 0, v);
            return;
        }
        if (!this.has(k)) {
            this.set(k, v);
        }
    }
    eraseAt(i) {
        this.m_keys.splice(i, 1);
        this.m_values.splice(i, 1);
    }
    erase(k) {
        for (let i = this.find(k); i >= 0; i = this.find(k)) {
            this.eraseAt(i);
            if (!this.m_multi) {
                break;
            }
        }
    }
    /** erase indices [first, last) */
    eraseRange(first, last) {
        this.m_keys.splice(first, last - first);
        this.m_values.splice(first, last - first);
    }
    firstKey() { return this.m_keys[0]; }
    lastKey() { return this.m_keys[this.m_keys.length - 1]; }
}
