/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Replacements for std::multimap, std::map and std::set with C++ like iterators, for code that keeps iterators
 * (e.g. the MIDI import, which stores chord and tuplet iterators in its data).
 *
 * An iterator is a node of the map (C++ `it->first`, `it->second` = node.first, node.second); `++it` is
 * `it = it.next()`, `--it` is `it = it.prev()`, `std::next(it, n)` is `it.next(n)`. `map.end()` is a sentinel node
 * (`it === map.end()` or `it.isEnd()`); iterators stay valid until their element is erased (like the C++ tree
 * containers). Equal keys of a multimap keep their insertion order (insert at the upper bound like C++).
 */
/** numbers and strings by value, other keys by their compare() method */
export function defaultCompare(a, b) {
    if (typeof a === 'number' || typeof a === 'string' || typeof a === 'boolean') {
        return a < b ? -1 : a > b ? 1 : 0;
    }
    return a.compare(b);
}
export class MapNode {
    first;
    second;
    /** @internal */ _next;
    /** @internal */ _prev;
    /** @internal the container (null: erased or the sentinel) */ _tree = null;
    /** @internal */ _isEnd;
    /** @internal */
    constructor(first, second, isEnd = false) {
        this.first = first;
        this.second = second;
        this._next = this;
        this._prev = this;
        this._isEnd = isEnd;
    }
    /** ++it (n times: std::next(it, n)) */
    next(n = 1) {
        let it = this;
        for (let i = 0; i < n; ++i) {
            it = it._next;
        }
        for (let i = 0; i > n; --i) {
            it = it._prev;
        }
        return it;
    }
    /** --it (n times: std::prev(it, n)) */
    prev(n = 1) { return this.next(-n); }
    isEnd() { return this._isEnd; }
}
/** the common part of StdMultimap, StdMap and StdSet: a sorted array of nodes linked in a ring with a sentinel */
export class OrderedTree {
    m_compare;
    m_nodes = [];
    m_end;
    constructor(m_compare = defaultCompare) {
        this.m_compare = m_compare;
        this.m_end = new MapNode(undefined, undefined, true);
    }
    compareKeys(a, b) { return this.m_compare(a, b); }
    size() { return this.m_nodes.length; }
    empty() { return this.m_nodes.length === 0; }
    begin() { return this.m_end._next; }
    end() { return this.m_end; }
    /** the last element (C++ std::prev(end()), *rbegin()); end() if empty */
    last() { return this.m_end._prev; }
    clear() {
        for (const n of this.m_nodes) {
            n._tree = null;
        }
        this.m_nodes = [];
        this.m_end._next = this.m_end;
        this.m_end._prev = this.m_end;
    }
    /** the nodes in order (a snapshot: erasing while iterating is allowed) */
    nodes() { return this.m_nodes.slice(); }
    *keys() {
        for (let it = this.begin(); it !== this.m_end; it = it._next) {
            yield it.first;
        }
    }
    *values() {
        for (let it = this.begin(); it !== this.m_end; it = it._next) {
            yield it.second;
        }
    }
    lowerIndex(k) {
        let lo = 0;
        let hi = this.m_nodes.length;
        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (this.m_compare(this.m_nodes[mid].first, k) < 0) {
                lo = mid + 1;
            }
            else {
                hi = mid;
            }
        }
        return lo;
    }
    upperIndex(k) {
        let lo = 0;
        let hi = this.m_nodes.length;
        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (this.m_compare(this.m_nodes[mid].first, k) <= 0) {
                lo = mid + 1;
            }
            else {
                hi = mid;
            }
        }
        return lo;
    }
    nodeAt(i) {
        return i < this.m_nodes.length ? this.m_nodes[i] : this.m_end;
    }
    indexOfNode(node) {
        if (node._tree !== this) {
            return -1;
        }
        for (let i = this.lowerIndex(node.first); i < this.m_nodes.length; ++i) {
            if (this.m_nodes[i] === node) {
                return i;
            }
        }
        return -1;
    }
    /** inserts a new node at index i of the sorted array */
    insertAt(i, k, v) {
        const node = new MapNode(k, v);
        node._tree = this;
        const next = this.nodeAt(i);
        const prev = next._prev;
        node._prev = prev;
        node._next = next;
        prev._next = node;
        next._prev = node;
        if (i === this.m_nodes.length) {
            this.m_nodes.push(node);
        }
        else {
            this.m_nodes.splice(i, 0, node);
        }
        return node;
    }
    lowerBound(k) { return this.nodeAt(this.lowerIndex(k)); }
    upperBound(k) { return this.nodeAt(this.upperIndex(k)); }
    /** [lower bound, upper bound) */
    equalRange(k) {
        return [this.lowerBound(k), this.upperBound(k)];
    }
    /** the first element with the key or end() */
    find(k) {
        const i = this.lowerIndex(k);
        if (i < this.m_nodes.length && this.m_compare(this.m_nodes[i].first, k) === 0) {
            return this.m_nodes[i];
        }
        return this.m_end;
    }
    count(k) { return this.upperIndex(k) - this.lowerIndex(k); }
    contains(k) { return this.find(k) !== this.m_end; }
    /** erases the element of the iterator; returns the next iterator */
    erase(node) {
        const i = this.indexOfNode(node);
        if (i < 0) {
            throw new Error('OrderedTree.erase: invalid iterator');
        }
        const next = node._next;
        node._prev._next = next;
        next._prev = node._prev;
        node._tree = null;
        this.m_nodes.splice(i, 1);
        return next;
    }
    /** erases [first, last); returns last */
    eraseRange(first, last) {
        let it = first;
        while (it !== last) {
            it = this.erase(it);
        }
        return last;
    }
    /** erases all elements with the key; returns their count */
    eraseKey(k) {
        const lo = this.lowerIndex(k);
        const hi = this.upperIndex(k);
        for (let i = hi - 1; i >= lo; --i) {
            this.erase(this.m_nodes[i]);
        }
        return hi - lo;
    }
    /** true if the iterator is an element of this container */
    owns(node) { return node._tree === this; }
}
/** std::multimap<K, V> */
export class StdMultimap extends OrderedTree {
    [Symbol.iterator]() { return this.iterate(); }
    *iterate() {
        for (let it = this.begin(); it !== this.m_end;) {
            const next = it._next;
            yield it;
            // like a C++ range for loop: the next node was taken after the body if the current one was not erased
            it = it._tree === this ? it._next : next;
        }
    }
    /** inserts after the elements with an equal key; returns the iterator of the new element */
    insert(k, v) {
        return this.insertAt(this.upperIndex(k), k, v);
    }
    /**
     * insert(hint, value): inserts as close as possible to the position just prior to hint (C++11). If the key does
     * not fit there, like insert(k, v).
     */
    insertHint(hint, k, v) {
        const hintOk = (hint === this.m_end || this.m_compare(k, hint.first) <= 0)
            && (hint._prev === this.m_end || this.m_compare(hint._prev.first, k) <= 0);
        if (hintOk) {
            const i = hint === this.m_end ? this.m_nodes.length : this.indexOfNode(hint);
            if (i >= 0) {
                return this.insertAt(i, k, v);
            }
        }
        return this.insert(k, v);
    }
    /** a copy of the multimap; the values are copied with copyValue (default: the same objects) */
    copy(copyValue = v => v) {
        const m = new StdMultimap(this.m_compare);
        for (const n of this.m_nodes) {
            m.insertAt(m.m_nodes.length, n.first, copyValue(n.second));
        }
        return m;
    }
}
/** std::map<K, V> */
export class StdMap extends OrderedTree {
    [Symbol.iterator]() { return this.iterate(); }
    *iterate() {
        for (let it = this.begin(); it !== this.m_end;) {
            const next = it._next;
            yield it;
            it = it._tree === this ? it._next : next;
        }
    }
    /** std::map::insert: does not overwrite; returns [iterator, inserted] */
    insert(k, v) {
        const i = this.lowerIndex(k);
        if (i < this.m_nodes.length && this.m_compare(this.m_nodes[i].first, k) === 0) {
            return [this.m_nodes[i], false];
        }
        return [this.insertAt(i, k, v), true];
    }
    /** the value of the key or undefined (C++ find()->second) */
    get(k) {
        const it = this.find(k);
        return it === this.m_end ? undefined : it.second;
    }
    /** map[k] = v */
    set(k, v) {
        const [it, inserted] = this.insert(k, v);
        if (!inserted) {
            it.second = v;
        }
        return it;
    }
    /** C++ map[k]: the value of the key, inserted with makeDefault() if the key is missing */
    getOrInsert(k, makeDefault) {
        const i = this.lowerIndex(k);
        if (i < this.m_nodes.length && this.m_compare(this.m_nodes[i].first, k) === 0) {
            return this.m_nodes[i].second;
        }
        return this.insertAt(i, k, makeDefault()).second;
    }
    copy(copyValue = v => v) {
        const m = new StdMap(this.m_compare);
        for (const n of this.m_nodes) {
            m.insertAt(m.m_nodes.length, n.first, copyValue(n.second));
        }
        return m;
    }
}
/** std::set<K>: iterates the keys; begin()/find()/... return nodes whose `first` is the key */
export class StdSet extends OrderedTree {
    constructor(compare = defaultCompare, keys = []) {
        super(compare);
        for (const k of keys) {
            this.insert(k);
        }
    }
    [Symbol.iterator]() { return this.keys(); }
    /** returns [iterator, inserted] */
    insert(k) {
        const i = this.lowerIndex(k);
        if (i < this.m_nodes.length && this.m_compare(this.m_nodes[i].first, k) === 0) {
            return [this.m_nodes[i], false];
        }
        return [this.insertAt(i, k, undefined), true];
    }
    copy() {
        const s = new StdSet(this.m_compare);
        for (const n of this.m_nodes) {
            s.insertAt(s.m_nodes.length, n.first, undefined);
        }
        return s;
    }
    /** C++ set1 == set2 */
    equals(o) {
        if (o.size() !== this.size()) {
            return false;
        }
        for (let i = 0; i < this.m_nodes.length; ++i) {
            if (this.m_compare(this.m_nodes[i].first, o.m_nodes[i].first) !== 0) {
                return false;
            }
        }
        return true;
    }
}
