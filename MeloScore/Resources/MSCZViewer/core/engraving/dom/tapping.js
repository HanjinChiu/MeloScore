/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/tapping.h/.cpp (Tapping, TappingHalfSlur, TappingHalfSlurSegment, TappingText)
 */
import { TranslatableString } from '../../framework/global/types/translatablestring.js';
import { ElementType, TappingHand, TextStyleType } from '../types/types.js';
import { TConv } from '../types/typesconv.js';
import { Sid } from '../style/styledef.js';
import { Articulation } from './articulation.js';
import { ElementFlag } from './engravingitem.js';
import { Slur, SlurSegment } from './slur.js';
import { TextBase } from './textbase.js';
export class Tapping extends Articulation {
    m_hand = TappingHand.INVALID;
    m_tappingText = null;
    m_halfSlurAbove = null;
    m_halfSlurBelow = null;
    constructor(parent) {
        super(parent, ElementType.TAPPING);
    }
    /** C++ copy constructor: only the hand is copied (the text and the half slurs are created by the layout) */
    onCloned(original) {
        super.onCloned(original);
        this.m_tappingText = null;
        this.m_halfSlurAbove = null;
        this.m_halfSlurBelow = null;
    }
    hand() { return this.m_hand; }
    setHand(h) { this.m_hand = h; }
    /** C++ Tapping::text() (hides Articulation::text(): renamed) */
    tappingText() { return this.m_tappingText; }
    setTappingText(text) { this.m_tappingText = text; }
    setSelected(f) {
        if (this.m_tappingText) {
            this.m_tappingText.setSelected(f);
        }
        if (this.m_halfSlurAbove) {
            this.m_halfSlurAbove.setSelected(f);
        }
        if (this.m_halfSlurBelow) {
            this.m_halfSlurBelow.setSelected(f);
        }
        super.setSelected(f);
    }
    halfSlurAbove() { return this.m_halfSlurAbove; }
    setHalfSlurAbove(s) { this.m_halfSlurAbove = s; }
    halfSlurBelow() { return this.m_halfSlurBelow; }
    setHalfSlurBelow(s) { this.m_halfSlurBelow = s; }
    lhShowItems() {
        // C++ DO_ASSERT(m_hand == TappingHand::LEFT)
        const s = this.style();
        const tabStaff = this.staffType().isTabStaff();
        return s.styleV(tabStaff ? Sid.lhTappingShowItemsTab : Sid.lhTappingShowItemsNormalStave);
    }
    styleChanged() {
        if (this.m_tappingText) {
            this.m_tappingText.styleChanged();
        }
        super.styleChanged();
    }
    mag() {
        return this.ldata().mag() * super.mag();
    }
    subtype() {
        return this.m_hand;
    }
    accessibleInfo() {
        return `${this.subtypeUserName().translated()} ${TConv.capitalizedUserNameElementType(ElementType.TAPPING).translated()}`;
    }
    subtypeUserName() {
        return this.m_hand === TappingHand.LEFT ? new TranslatableString('engraving', 'Left-hand')
            : new TranslatableString('engraving', 'Right-hand');
    }
}
export class TappingHalfSlurSegment extends SlurSegment {
    constructor(parent) {
        super(parent, ElementType.TAPPING_HALF_SLUR_SEGMENT);
    }
    tappingHalfSlur() { return this.spanner(); }
}
export class TappingHalfSlur extends Slur {
    m_isHalfSlurAbove = true;
    constructor(parent) {
        super(parent, ElementType.TAPPING_HALF_SLUR);
    }
    isHalfSlurAbove() { return this.m_isHalfSlurAbove; }
    setIsHalfSlurAbove(v) { this.m_isHalfSlurAbove = v; }
    newSlurTieSegment(parent) { return new TappingHalfSlurSegment(parent); }
    tapping() { return this.parent(); }
}
const tapTextStyle = [];
export class TappingText extends TextBase {
    constructor(parent) {
        super(ElementType.TAPPING_TEXT, parent, TextStyleType.HAMMER_ON_PULL_OFF, ElementFlag.MOVABLE | ElementFlag.GENERATED | ElementFlag.ON_STAFF);
        this.initElementStyle(tapTextStyle);
    }
    curColor(opt = {}) {
        const p = this.parentItem();
        if (p) {
            return p.curColor(opt);
        }
        return super.curColor(opt);
    }
    positionRelativeToNoteheadRest() { return true; }
}
