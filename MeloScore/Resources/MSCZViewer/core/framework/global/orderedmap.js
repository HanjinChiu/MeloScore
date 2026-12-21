/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * A replacement for std::map<K, V> / std::multimap<K, V> with any key type and a comparison function: iteration is
 * in key order (like the C++ containers), unlike a JS Map. For number keys see SortedMap.
 */
export function compareStrings(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
}
export function compareNumbers(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
}
export function compareFractions(a, b) {
    return a.compare(b);
}
/** std::pair<int, int> (lexicographic) */
export function comparePairs(a, b) {
    return a[0] !== b[0] ? compareNumbers(a[0], b[0]) : compareNumbers(a[1], b[1]);
}
export class OrderedMap {
    m_cmp;
    m_multi;
    m_keys = [];
    m_values = [];
    constructor(m_cmp, m_multi = false) {
        this.m_cmp = m_cmp;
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
            if (this.m_cmp(this.m_keys[mid], k) < 0) {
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
            if (this.m_cmp(this.m_keys[mid], k) <= 0) {
                lo = mid + 1;
            }
            else {
                hi = mid;
            }
        }
        return lo;
    }
    /** index of (the first entry with) the key, -1 if none */
    find(k) {
        const i = this.lowerBound(k);
        return i < this.m_keys.length && this.m_cmp(this.m_keys[i], k) === 0 ? i : -1;
    }
    has(k) { return this.find(k) >= 0; }
    /** std::map::count */
    count(k) { return this.upperBound(k) - this.lowerBound(k); }
    get(k) {
        const i = this.find(k);
        return i >= 0 ? this.m_values[i] : undefined;
    }
    /** the values of all entries with the key (muse::values(multimap, key)) */
    valuesOf(k) {
        return this.m_values.slice(this.lowerBound(k), this.upperBound(k));
    }
    /** map[k] = v (multi maps: insert after the equal keys) */
    set(k, v) {
        if (this.m_multi) {
            this.insert(k, v);
            return;
        }
        const i = this.lowerBound(k);
        if (i < this.m_keys.length && this.m_cmp(this.m_keys[i], k) === 0) {
            this.m_values[i] = v;
        }
        else {
            this.m_keys.splice(i, 0, k);
            this.m_values.splice(i, 0, v);
        }
    }
    /** std::map::insert: does not overwrite, returns true if inserted (multi maps: always inserts after equal keys) */
    insert(k, v) {
        if (this.m_multi) {
            const i = this.upperBound(k);
            this.m_keys.splice(i, 0, k);
            this.m_values.splice(i, 0, v);
            return true;
        }
        const i = this.lowerBound(k);
        if (i < this.m_keys.length && this.m_cmp(this.m_keys[i], k) === 0) {
            return false;
        }
        this.m_keys.splice(i, 0, k);
        this.m_values.splice(i, 0, v);
        return true;
    }
    eraseAt(i) {
        this.m_keys.splice(i, 1);
        this.m_values.splice(i, 1);
    }
    /** erases all entries with the key, returns their number */
    erase(k) {
        const first = this.lowerBound(k);
        const last = this.upperBound(k);
        this.eraseRange(first, last);
        return last - first;
    }
    /** erase indices [first, last) */
    eraseRange(first, last) {
        this.m_keys.splice(first, last - first);
        this.m_values.splice(first, last - first);
    }
    firstKey() { return this.m_keys[0]; }
    lastKey() { return this.m_keys[this.m_keys.length - 1]; }
}
/** std::map<String, V> */
export class StringMap extends OrderedMap {
    constructor(multi = false) { super(compareStrings, multi); }
}
/** std::map<int, V> (std::multimap<int, V> with multi = true) */
export class IntMap extends OrderedMap {
    constructor(multi = false) { super(compareNumbers, multi); }
}
/** std::map<Fraction, V> (keys compared by value) */
export class FractionMap extends OrderedMap {
    constructor(multi = false) { super(compareFractions, multi); }
}
/** std::set<T>: the values in order */
export class OrderedSet {
    m_map;
    constructor(cmp) { this.m_map = new OrderedMap(cmp); }
    size() { return this.m_map.size(); }
    empty() { return this.m_map.empty(); }
    clear() { this.m_map.clear(); }
    has(v) { return this.m_map.has(v); }
    /** returns true if inserted */
    insert(v) { return this.m_map.insert(v, true); }
    erase(v) { return this.m_map.erase(v) > 0; }
    values() { return this.m_map.keys(); }
    [Symbol.iterator]() { return this.m_map.keys()[Symbol.iterator](); }
}
