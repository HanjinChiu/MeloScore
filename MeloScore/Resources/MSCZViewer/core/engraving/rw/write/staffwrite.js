/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/rw/write/staffwrite.h/.cpp
 */
import { VOICES } from '../../types/types.js';
import { Sid } from '../../style/styledef.js';
import { TWrite } from './twrite.js';
import { MeasureWrite } from './measurewrite.js';
function writeMeasure(xml, ctx, m, staffIdx, writeSystemElements, forceTimeSig) {
    //
    // special case multi measure rest
    //
    if (m.isMeasure() || staffIdx === 0) {
        if (m.isMeasure()) {
            MeasureWrite.writeMeasure(m, xml, ctx, staffIdx, writeSystemElements, forceTimeSig);
        }
        else {
            TWrite.writeItem(m, xml, ctx);
        }
    }
    if (m.score().style().styleB(Sid.createMultiMeasureRests) && m.isMeasure() && m.mmRest()) {
        MeasureWrite.writeMeasure(m.mmRest(), xml, ctx, staffIdx, writeSystemElements, forceTimeSig);
    }
    ctx.setCurTick(m.endTick());
}
export class StaffWrite {
    static writeStaff(staff, xml, ctx, measureStart, measureEnd, staffStart, staffIdx) {
        xml.startElement(staff, [['id', staffIdx + 1 - staffStart]]);
        ctx.setCurTick(measureStart.tick());
        ctx.setTickDiff(ctx.curTick());
        ctx.setCurTrack(staffIdx * VOICES);
        const writeSystemElements = (staffIdx === staffStart);
        let firstMeasureWritten = false;
        let forceTimeSig = false;
        for (let m = measureStart; m && m !== measureEnd; m = m.next()) {
            // force timesig if first measure and range is set
            if (ctx.shouldWriteRange() && m.isMeasure()) {
                if (!firstMeasureWritten) {
                    forceTimeSig = true;
                    firstMeasureWritten = true;
                }
                else {
                    forceTimeSig = false;
                }
            }
            writeMeasure(xml, ctx, m, staffIdx, writeSystemElements, forceTimeSig);
        }
        xml.endElement();
    }
}
