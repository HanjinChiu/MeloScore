/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/instrchange.h/.cpp
 */
import { ElementType, TextStyleType, VOICES } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag } from './engravingitem.js';
import { Instrument } from './instrument.js';
import { ClefInfo } from './clefinfo.js';
import { KeySigEvent } from './key.js';
import { Fraction } from '../types/fraction.js';
import { arg, mtrc } from '../../framework/global/translation.js';
import { Transpose } from '../editing/transpose.js';
import { ChangeInstrument } from '../editing/editinstrumentchange.js';
import { Pid } from './property.js';
import { SegmentType } from './segment.js';
import { TextBase } from './textbase.js';
const instrumentChangeStyle = [
    { sid: Sid.instrumentChangePlacement, pid: Pid.PLACEMENT },
    { sid: Sid.instrumentChangeMinDistance, pid: Pid.MIN_DISTANCE },
];
export class InstrumentChange extends TextBase {
    m_instrument; // Staff holds ownership if part of score
    m_init = false; // Set if the instrument has been set by the user, as there is no other way to tell.
    constructor(parent, instrument) {
        super(ElementType.INSTRUMENT_CHANGE, parent, TextStyleType.INSTRUMENT_CHANGE, ElementFlag.MOVABLE | ElementFlag.ON_STAFF);
        this.initElementStyle(instrumentChangeStyle);
        this.m_instrument = new Instrument();
        if (instrument) {
            this.m_instrument.assign(instrument);
        }
    }
    onCloned(original) {
        super.onCloned(original);
        this.m_instrument = new Instrument();
        this.m_instrument.assign(original.m_instrument);
    }
    instrument() { return this.m_instrument; }
    setInstrument(i) { this.m_instrument.assign(i); }
    /** C++ setInstrument(Instrument*): this instrument change (and the part, ChangeInstrument) use the object itself */
    setInstrumentPtr(i) { this.m_instrument = i; }
    setupInstrument(instrument) {
        if (!this.m_init) {
            return;
        }
        const tickStart = this.segment().tick();
        const part = this.staff().part();
        const oldV = part.instrument(tickStart).transpose().clone();
        const oldKv = this.staff().transpose(tickStart).clone();
        const v = instrument.transpose();
        const concPitch = this.style().styleB(Sid.concertPitch);
        // change the clef for each staff
        for (let i = 0; i < part.nstaves(); i++) {
            const oldClefType = concPitch ? part.instrument(tickStart).clefType(i).concertClef
                : part.instrument(tickStart).clefType(i).transposingClef;
            const newClefType = concPitch ? instrument.clefType(i).concertClef
                : instrument.clefType(i).transposingClef;
            // Introduce cleff change only if the new clef *symbol* is different from the old one
            if (ClefInfo.symId(oldClefType) !== ClefInfo.symId(newClefType)) {
                // If instrument change is at the start of a measure, use the measure as the element, as this will place the instrument change before the barline.
                const element = this.rtick().isZero() ? this.findMeasure() : this;
                this.score().undoChangeClef(part.staff(i), element, newClefType, true);
            }
        }
        // Change key signature if necessary. CAUTION: not necessary in case of octave-transposing!
        if ((v.chromatic - oldV.chromatic) % 12) {
            for (let i = 0; i < part.nstaves(); i++) {
                if (!part.staff(i).keySigEvent(tickStart).isAtonal()) {
                    const ks = new KeySigEvent();
                    // Check, if some key signature is already there, if no, mark new one "for instrument change"
                    const seg = this.segment().prev1(SegmentType.KeySig);
                    const voice = part.staff(i).idx() * VOICES;
                    const e = seg ? seg.element(voice) : null;
                    const ksig = e && e.isKeySig() ? e : null;
                    const forInstChange = !(ksig && ksig.tick().eq(tickStart) && !ksig.generated());
                    ks.setForInstrumentChange(forInstChange);
                    const cKey = part.staff(i).concertKey(tickStart);
                    ks.setConcertKey(cKey);
                    this.score().undoChangeKeySig(part.staff(i), tickStart, ks);
                }
            }
        }
        // change instrument in all linked scores
        for (const se of this.linkList()) {
            const lic = se;
            const newInstrument = new Instrument();
            newInstrument.assign(instrument);
            lic.score().undo(new ChangeInstrument(lic, newInstrument));
        }
        // transpose for current score only
        // this automatically propagates to linked scores
        if (!part.instrument(tickStart).transpose().equals(oldV)) {
            const instruments = part.instruments();
            const i = instruments.upperBound(tickStart.ticks()); // find(), ++i
            let tickEnd;
            if (i === instruments.size()) {
                tickEnd = new Fraction(-1, 1);
            }
            else {
                tickEnd = Fraction.fromTicks(instruments.keyAt(i));
            }
            Transpose.transpositionChanged(this.score(), part, oldKv, tickStart, tickEnd);
        }
        //: The text of an "instrument change" marking. It is an instruction to the player to switch to another instrument.
        const newInstrChangeText = arg(mtrc('engraving', 'To %1'), instrument.trackName());
        this.undoChangeProperty(Pid.TEXT, TextBase.plainToXmlText(newInstrChangeText));
    }
    init() { return this.m_init; }
    setInit(init) { this.m_init = init; }
    segment() { return this.explicitParent(); }
    keySigs(all = false) {
        const keysigs = [];
        const seg = this.segment().prev1(SegmentType.KeySig);
        if (seg) {
            const part = this.part();
            const startVoice = part.staff(0).idx() * VOICES;
            const endVoice = part.staff(part.nstaves() - 1).idx() * VOICES;
            const t = this.tick();
            for (let i = startVoice; i <= endVoice; i += VOICES) {
                const e = seg.element(i);
                const ks = e && e.isKeySig() ? e : null;
                if (ks && (all || ks.forInstrumentChange()) && ks.tick().eq(t)) {
                    keysigs.push(ks);
                }
            }
        }
        return keysigs;
    }
    clefs() {
        const clefs = [];
        const seg = this.segment().prev1(SegmentType.Clef);
        if (seg) {
            const part = this.part();
            const startVoice = part.staff(0).idx() * VOICES;
            const endVoice = part.staff(part.nstaves() - 1).idx() * VOICES;
            const t = this.tick();
            for (let i = startVoice; i <= endVoice; i += VOICES) {
                const e = seg.element(i);
                const clef = e && e.isClef() ? e : null;
                if (clef && clef.forInstrumentChange() && clef.tick().eq(t)) {
                    clefs.push(clef);
                }
            }
        }
        return clefs;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.TEXT_STYLE:
                return TextStyleType.INSTRUMENT_CHANGE;
            default:
                return super.propertyDefault(propertyId);
        }
    }
    positionRelativeToNoteheadRest() { return true; }
    placeMultiple() { return false; }
}
