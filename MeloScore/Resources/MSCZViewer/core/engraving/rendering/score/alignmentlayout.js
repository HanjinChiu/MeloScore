/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/rendering/score/alignmentlayout.h/.cpp
 *
 * TODO(port): optical centers of hairpin segments, fret diagrams and harmonies
 */
import { clamp, RealIsEqual } from '../../../framework/global/realfn.js';
import { AlignV, ElementType } from '../../types/types.js';
import { SystemLayout } from './systemlayout.js';
export class AlignmentLayout {
    static alignHopoLetters(hopo, system) {
        if (hopo.segmentsEmpty()) {
            return;
        }
        const itemsToAlign = [];
        for (const seg of hopo.spannerSegments()) {
            if (seg.system() === system) {
                const hopoSegment = seg;
                for (const hopoText of hopoSegment.hopoText()) {
                    itemsToAlign.push(hopoText);
                }
                break;
            }
        }
        if (itemsToAlign.length === 0) {
            return;
        }
        const above = AlignmentLayout.isAbove(itemsToAlign[0]);
        for (const item of itemsToAlign) {
            if (AlignmentLayout.isAbove(item) !== above) {
                return; // Don't try to align items split above/below
            }
        }
        const scr = hopo.startElement();
        if (scr && scr.isChord()) {
            for (const art of scr.articulations()) {
                if (art.isTapping() && art.tappingText() && AlignmentLayout.isAbove(art) === above) {
                    itemsToAlign.push(art);
                }
            }
        }
        AlignmentLayout.alignItemsGroup(itemsToAlign, system);
    }
    static alignItemsGroup(elements, system) {
        if (elements.length === 0) {
            return;
        }
        let outermostY = AlignmentLayout.yOpticalCenter(elements[0]);
        for (const element of elements) {
            const curY = AlignmentLayout.yOpticalCenter(element);
            outermostY = AlignmentLayout.isAbove(element) ? Math.min(outermostY, curY) : Math.max(outermostY, curY);
        }
        for (const element of elements) {
            AlignmentLayout.moveItemToY(element, outermostY, system);
        }
    }
    static alignItemsWithTheirSnappingChain(elements, system) {
        const alignedItems = new Set();
        let outermostY = 0.0;
        let firstItem = true;
        const computeOutermostY = (item) => {
            const curY = AlignmentLayout.yOpticalCenter(item);
            if (firstItem) {
                outermostY = curY;
                firstItem = false;
            }
            else {
                outermostY = item.placeAbove() ? Math.min(outermostY, curY) : Math.max(outermostY, curY);
            }
        };
        const moveElementsToOutermostY = (item) => {
            alignedItems.add(item);
            AlignmentLayout.moveItemToY(item, outermostY, system);
        };
        for (const item of elements) {
            if (alignedItems.has(item)) {
                continue;
            }
            firstItem = true;
            AlignmentLayout.scanConnectedItems(item, system, computeOutermostY);
            AlignmentLayout.scanConnectedItems(item, system, moveElementsToOutermostY);
        }
    }
    static alignStaffCenteredItems(elements, system) {
        const vecOfCurrentY = [];
        const collectCurrentYandComputeEdges = (item) => {
            vecOfCurrentY.push(AlignmentLayout.yOpticalCenter(item));
        };
        let averageY = 0.0;
        const limitAverageYInsideAvailableSpace = (item) => {
            const yCur = AlignmentLayout.yOpticalCenter(item);
            const intendedMove = averageY - yCur;
            const info = item.ldata().staffCenteringInfo();
            const maxAllowedMove = clamp(intendedMove, -info.availableVertSpaceAbove, info.availableVertSpaceBelow);
            if (!RealIsEqual(maxAllowedMove, intendedMove)) {
                averageY += -intendedMove + maxAllowedMove;
            }
        };
        const alignedItems = new Set();
        const moveElementsToAverageY = (item) => {
            alignedItems.add(item);
            AlignmentLayout.moveItemToY(item, averageY, system);
        };
        for (const item of elements) {
            if (alignedItems.has(item)) {
                continue;
            }
            vecOfCurrentY.length = 0;
            AlignmentLayout.scanConnectedItems(item, system, collectCurrentYandComputeEdges);
            averageY = vecOfCurrentY.reduce((a, b) => a + b, 0.0) / vecOfCurrentY.length;
            AlignmentLayout.scanConnectedItems(item, system, limitAverageYInsideAvailableSpace);
            AlignmentLayout.scanConnectedItems(item, system, moveElementsToAverageY);
        }
    }
    static alignItemsForSystem(elements, system) {
        const staffItems = new Map();
        for (const item of elements) {
            if (item.addToSkyline() && !item.excludeVerticalAlign()) {
                let g = staffItems.get(item.staffIdx());
                if (!g) {
                    g = { itemsAbove: [], itemsBelow: [] };
                    staffItems.set(item.staffIdx(), g);
                }
                (item.placeAbove() ? g.itemsAbove : g.itemsBelow).push(item);
            }
        }
        // std::map iterates in key order
        for (const key of [...staffItems.keys()].sort((a, b) => a - b)) {
            AlignmentLayout.alignItemsGroup(staffItems.get(key).itemsAbove, system);
            AlignmentLayout.alignItemsGroup(staffItems.get(key).itemsBelow, system);
        }
    }
    static moveItemToY(item, y, system) {
        const curY = AlignmentLayout.yOpticalCenter(item);
        const yDiff = y - curY;
        item.mutldata().moveY(yDiff);
        SystemLayout.updateSkylineForElement(item, system, yDiff);
    }
    static yOpticalCenter(item) {
        let curY = item.pos().y();
        switch (item.type()) {
            case ElementType.DYNAMIC:
            case ElementType.EXPRESSION: {
                // Please keep `Dynamic::gripsPositions` in sync with this calculation
                curY += item.staffOffsetY();
                const text = item;
                const bboxHeight = item.ldata().bbox().height();
                switch (text.align().vertical) {
                    case AlignV.TOP:
                        curY += 0.5 * bboxHeight;
                        break;
                    case AlignV.VCENTER:
                        break;
                    case AlignV.BOTTOM:
                        curY -= 0.5 * bboxHeight;
                        break;
                    case AlignV.BASELINE:
                        if (item.isDynamic()) {
                            curY -= 0.46 * item.spatium() * item.symbolScale(); // approximated half x-height of dynamic
                        }
                        else {
                            curY -= 0.5 * text.fontMetrics().xHeight();
                        }
                        break;
                }
                break;
            }
            case ElementType.HAIRPIN_SEGMENT: {
                const hairpinSeg = item;
                if (hairpinSeg.hairpin().isLineType()) {
                    let text = hairpinSeg.text();
                    if (!text) {
                        text = hairpinSeg.endText();
                    }
                    if (text) {
                        curY -= 0.5 * text.fontMetrics().xHeight();
                    }
                    else {
                        curY -= 0.5 * item.spatium();
                    }
                }
                break;
            }
            case ElementType.FRET_DIAGRAM:
                curY += item.ldata().gridHeight;
                break;
            case ElementType.HARMONY: {
                const parentItem = item.parentItem();
                if (parentItem && parentItem.isFretDiagram()) {
                    curY += parentItem.pos().y();
                }
                break;
            }
            default:
                break;
        }
        return curY;
    }
    static scanConnectedItems(item, system, func) {
        func(item);
        let snappedBefore = item.ldata().itemSnappedBefore();
        while (snappedBefore && snappedBefore.findAncestor(ElementType.SYSTEM) === system) {
            func(snappedBefore);
            snappedBefore = snappedBefore.ldata().itemSnappedBefore();
        }
        let snappedAfter = item.ldata().itemSnappedAfter();
        while (snappedAfter && snappedAfter.findAncestor(ElementType.SYSTEM) === system) {
            func(snappedAfter);
            snappedAfter = snappedAfter.ldata().itemSnappedAfter();
        }
    }
    static isAbove(item) {
        return item.isArticulationFamily() ? item.ldata().up : item.placeAbove();
    }
}
