/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/systemlock.h/.cpp and EditSystemLocks::updateSystemLocksOnCreateMMRests
 *
 * (the lock indicators of the editor: indicatoricon.ts)
 */
export class SystemLock {
    m_startMB;
    m_endMB;
    constructor(m_startMB, m_endMB) {
        this.m_startMB = m_startMB;
        this.m_endMB = m_endMB;
    }
    startMB() { return this.m_startMB; }
    endMB() { return this.m_endMB; }
    contains(mb) {
        return this.m_startMB.isBeforeOrEqual(mb) && mb.isBeforeOrEqual(this.m_endMB);
    }
}
export class SystemLocks {
    // sorted by start measure (C++ std::map ordered by MeasureBase::isBefore)
    m_systemLocks = [];
    add(lock) {
        this.removeLockStartingAt(lock.startMB());
        let i = 0;
        while (i < this.m_systemLocks.length && this.m_systemLocks[i].startMB().isBefore(lock.startMB())) {
            ++i;
        }
        this.m_systemLocks.splice(i, 0, lock);
    }
    remove(lock) {
        this.removeLockStartingAt(lock.startMB());
    }
    removeLockStartingAt(mb) {
        this.m_systemLocks = this.m_systemLocks.filter(l => l.startMB() !== mb);
    }
    clear() { this.m_systemLocks = []; }
    lockStartingAt(mb) {
        return this.m_systemLocks.find(l => l.startMB() === mb) ?? null;
    }
    lockContaining(mb) {
        // the last lock starting before or at mb
        let lock = null;
        for (const l of this.m_systemLocks) {
            if (mb.isBefore(l.startMB())) {
                break;
            }
            lock = l;
        }
        if (!lock && this.m_systemLocks.length) {
            lock = this.m_systemLocks[0];
        }
        return lock && lock.contains(mb) ? lock : null;
    }
    locksContainedInRange(start, end) {
        const result = [];
        for (const lock of this.m_systemLocks) {
            if (start.isBeforeOrEqual(lock.startMB()) && lock.endMB().isBeforeOrEqual(end)) {
                result.push(lock);
            }
            if (lock.startMB().isAfter(end)) {
                break;
            }
        }
        return result;
    }
    allLocks() { return [...this.m_systemLocks]; }
    /** EditSystemLocks::updateSystemLocksOnCreateMMRests (without undo) */
    updateSystemLocksOnCreateMMRests(first, last) {
        // NOTE: this must be done during layout as the mmRests get created.
        for (const lock of this.locksContainedInRange(first, last)) {
            // These locks are inside the range of the mmRest so remove them
            this.remove(lock);
        }
        const lockOnFirst = this.lockContaining(first);
        const lockOnLast = this.lockContaining(last);
        if (lockOnFirst) {
            let startMB = lockOnFirst.startMB();
            let endMB = lockOnFirst.endMB();
            if (startMB.isBefore(first)) {
                if (endMB.isBeforeOrEqual(last)) {
                    endMB = first.mmRest();
                }
                else {
                    return;
                }
            }
            else {
                startMB = first.mmRest();
            }
            if (startMB !== lockOnFirst.startMB() || endMB !== lockOnFirst.endMB()) {
                this.remove(lockOnFirst);
                this.add(new SystemLock(startMB, endMB));
            }
        }
        if (!lockOnLast || lockOnLast === lockOnFirst) {
            return;
        }
        const endMB = lockOnLast.endMB();
        this.remove(lockOnLast);
        const startMB = last.nextMM();
        if (startMB) {
            this.add(new SystemLock(startMB, endMB));
        }
    }
}
