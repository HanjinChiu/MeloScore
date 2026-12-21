/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/rendering/score/verticalgapdata.h/.cpp
 */
import { RealIsNull } from '../../../framework/global/realfn.js';
import { Sid } from '../../style/styledef.js';
import { SpacerType } from '../../dom/spacer.js';
//---------------------------------------------------------
//   VerticalGapData
//    helper class for spreading staves over a page
//---------------------------------------------------------
export class VerticalGapData {
    style;
    system;
    staff;
    sysStaff;
    m_fixedHeight;
    m_fixedSpacer = false;
    m_factor = 1.0;
    m_normalisedSpacing = 0.0;
    m_maxActualSpacing = 0.0;
    m_addedNormalisedSpace = 0.0;
    m_fillSpacing = 0.0;
    m_lastStep = 0.0;
    constructor(style, first, system, staff, sysStaff, nextSpacer, y) {
        this.style = style;
        this.system = system;
        this.staff = staff;
        this.sysStaff = sysStaff;
        this.m_fixedHeight = first;
        if (this.m_fixedHeight) {
            this.m_normalisedSpacing = style.styleMM(Sid.staffUpperBorder);
            this.m_maxActualSpacing = this.m_normalisedSpacing;
        }
        else {
            this.m_normalisedSpacing = system.y() + (sysStaff ? sysStaff.bbox().y() : 0.0) - y;
            this.m_maxActualSpacing = style.styleMM(Sid.maxStaffSpread);
            const spacer = staff ? system.upSpacer(staff.idx(), nextSpacer) : null;
            if (spacer) {
                this.m_fixedSpacer = spacer.spacerType() === SpacerType.FIXED;
                this.m_normalisedSpacing = Math.max(this.m_normalisedSpacing, spacer.absoluteGap());
                if (this.m_fixedSpacer) {
                    this.m_maxActualSpacing = this.m_normalisedSpacing;
                }
            }
        }
    }
    updateFactor(factor) {
        if (this.m_fixedHeight) {
            return;
        }
        const f = Math.max(factor, this.m_factor);
        this.m_normalisedSpacing *= this.m_factor / f;
        this.m_factor = f;
    }
    addSpaceBetweenSections() {
        this.updateFactor(this.style.styleD(Sid.spreadSystem));
        if (!(this.m_fixedHeight || this.m_fixedSpacer)) {
            this.m_maxActualSpacing = this.style.styleMM(Sid.maxSystemSpread) / this.m_factor;
        }
    }
    addSpaceAroundVBox(above) {
        this.m_fixedHeight = true;
        this.m_factor = 1.0;
        this.m_normalisedSpacing = above ? this.style.styleMM(Sid.frameSystemDistance) : this.style.styleMM(Sid.systemFrameDistance);
        this.m_maxActualSpacing = this.m_normalisedSpacing / this.m_factor;
    }
    addSpaceAroundNormalBracket() {
        this.updateFactor(this.style.styleD(Sid.spreadSquareBracket));
    }
    addSpaceAroundCurlyBracket() {
        this.updateFactor(this.style.styleD(Sid.spreadCurlyBracket));
    }
    insideCurlyBracket() {
        this.m_maxActualSpacing = this.style.styleMM(Sid.maxAkkoladeDistance) / this.m_factor;
    }
    factor() { return this.m_factor; }
    spacing() { return this.m_normalisedSpacing + this.m_addedNormalisedSpace; }
    actualAddedSpace() { return this.m_addedNormalisedSpace * this.factor(); }
    addSpacing(step) {
        if (this.m_fixedHeight || this.m_fixedSpacer) {
            return 0.0;
        }
        if (this.m_normalisedSpacing >= this.m_maxActualSpacing) {
            this.m_normalisedSpacing = this.m_maxActualSpacing;
            step = 0.0;
        }
        else {
            const newSpacing = this.m_normalisedSpacing + this.m_addedNormalisedSpace + step;
            if (newSpacing >= this.m_maxActualSpacing) {
                step = this.m_maxActualSpacing - this.m_normalisedSpacing - this.m_addedNormalisedSpace;
            }
        }
        this.m_addedNormalisedSpace += step;
        this.m_lastStep = step;
        return step;
    }
    isFixedHeight() {
        return this.m_fixedHeight || RealIsNull(this.m_normalisedSpacing - this.m_maxActualSpacing);
    }
    undoLastAddSpacing() {
        this.m_addedNormalisedSpace -= this.m_lastStep;
        this.m_lastStep = 0.0;
    }
    addFillSpacing(step, maxFill) {
        if (this.m_fixedSpacer) {
            return 0.0;
        }
        const actStep = ((step + this.m_fillSpacing / this.m_factor) > maxFill) ? (maxFill - this.m_fillSpacing / this.m_factor) : step;
        const res = this.addSpacing(actStep);
        this.m_fillSpacing += res * this.m_factor;
        return res;
    }
    setNormalisedSpacing(newNormalisedSpacing) {
        this.m_normalisedSpacing = newNormalisedSpacing;
    }
}
//---------------------------------------------------------
//   VerticalGapDataList
//    helper class for spreading staves over a page
//---------------------------------------------------------
export class VerticalGapDataList extends Array {
    sumStretchFactor() {
        let sum = 0.0;
        for (const vsd of this) {
            if (!vsd.isFixedHeight()) {
                sum += vsd.factor();
            }
        }
        return sum;
    }
    smallest(limit = -1.0) {
        let vdp = null;
        for (const vgd of this) {
            if (vgd.isFixedHeight()) {
                continue;
            }
            if (Math.ceil(limit) === Math.ceil(vgd.spacing())) {
                continue;
            }
            if (!vdp || (vgd.spacing() < vdp.spacing())) {
                vdp = vgd;
            }
        }
        return vdp ? vdp.spacing() : 0.0;
    }
}
