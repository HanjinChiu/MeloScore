/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/glissando.h/.cpp
 *
 * TODO(port): guessInitialNote (1.x/2.0 files)
 */
import { ElementType, FontStyle, GlissandoStyle, GlissandoType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag } from './engravingitem.js';
import { LineSegment, SLine } from './line.js';
import { Pid } from './property.js';
import { SpannerAnchor } from './spanner.js';
import { PITCH_DELTA_OCTAVE, TPC_DELTA_ENHARMONIC, Tpc, tpc2pitch } from './pitchspelling.js';
import { chromaticPitchSteps } from './utils.js';
const glissandoElementStyle = [
    { sid: Sid.glissandoFontFace, pid: Pid.FONT_FACE },
    { sid: Sid.glissandoFontSize, pid: Pid.FONT_SIZE },
    { sid: Sid.glissandoFontStyle, pid: Pid.FONT_STYLE },
    { sid: Sid.glissandoLineWidth, pid: Pid.LINE_WIDTH },
    { sid: Sid.glissandoShowText, pid: Pid.GLISS_SHOW_TEXT },
    { sid: Sid.glissandoText, pid: Pid.GLISS_TEXT },
    { sid: Sid.glissandoStyle, pid: Pid.GLISS_STYLE },
    { sid: Sid.glissandoLineStyle, pid: Pid.LINE_STYLE },
    { sid: Sid.glissandoDashLineLen, pid: Pid.DASH_LINE_LEN },
    { sid: Sid.glissandoDashGapLen, pid: Pid.DASH_GAP_LEN },
    { sid: Sid.glissandoType, pid: Pid.GLISS_TYPE },
];
export class GlissandoSegment extends LineSegment {
    constructor(sp, parent) {
        super(ElementType.GLISSANDO_SEGMENT, sp, parent, ElementFlag.MOVABLE);
    }
    glissando() { return this.spanner(); }
    propertyDelegate(pid) {
        switch (pid) {
            case Pid.GLISS_TYPE:
            case Pid.GLISS_TEXT:
            case Pid.GLISS_SHOW_TEXT:
            case Pid.GLISS_STYLE:
            case Pid.GLISS_SHIFT:
            case Pid.GLISS_EASEIN:
            case Pid.GLISS_EASEOUT:
            case Pid.FONT_FACE:
            case Pid.FONT_SIZE:
            case Pid.FONT_STYLE:
            case Pid.LINE_WIDTH:
                return this.glissando();
            default:
                return super.propertyDelegate(pid);
        }
    }
}
export class Glissando extends SLine {
    static GLISS_PALETTE_WIDTH = 4.0;
    static GLISS_PALETTE_HEIGHT = 4.0;
    m_text = '';
    m_glissandoType = GlissandoType.STRAIGHT;
    m_glissandoStyle = GlissandoStyle.CHROMATIC;
    m_glissandoShift = false;
    m_fontFace = '';
    m_fontSize = 0;
    m_showText = true;
    m_fontStyle = FontStyle.Normal;
    m_easeIn = 0;
    m_easeOut = 0;
    m_isHarpGliss = null;
    constructor(parent) {
        super(ElementType.GLISSANDO, parent, ElementFlag.MOVABLE);
        this.initElementStyle(glissandoElementStyle);
        for (const pid of [Pid.GLISS_SHIFT, Pid.GLISS_EASEIN, Pid.GLISS_EASEOUT, Pid.DIAGONAL, Pid.ANCHOR]) {
            this.resetProperty(pid);
        }
    }
    text() { return this.m_text; }
    setText(v) { this.m_text = v; }
    glissandoType() { return this.m_glissandoType; }
    setGlissandoType(v) { this.m_glissandoType = v; }
    glissandoStyle() { return this.m_glissandoStyle; }
    /**
     * C++ Glissando::pitchSteps: the pitch offsets (from the start note) of the notes played by the glissando;
     * returns false if the glissando is not played note by note
     */
    static pitchSteps(spanner, pitchOffsets) {
        if (!spanner.endElement().isNote()) {
            return false;
        }
        const glissando = spanner;
        if (!glissando.playSpanner()) {
            return false;
        }
        const glissandoStyle = glissando.glissandoStyle();
        if (glissandoStyle === GlissandoStyle.PORTAMENTO) {
            return false;
        }
        // only consider glissando connected to NOTE.
        const noteStart = spanner.startElement();
        const noteEnd = spanner.endElement();
        const pitchStart = noteStart.ppitch();
        const pitchEnd = noteEnd.ppitch();
        if (pitchEnd === pitchStart) {
            return false;
        }
        const direction = pitchEnd > pitchStart ? 1 : -1;
        pitchOffsets.length = 0;
        if (glissandoStyle === GlissandoStyle.DIATONIC) {
            // Obey harp pedal diagrams if on a harp staff
            if (glissando.isHarpGliss() ?? false) {
                const hd = spanner.part().currentHarpDiagram(spanner.tick());
                const playableTpcs = hd ? hd.playableTpcs() : new Set([14, 16, 18, 13, 15, 17, 19]);
                const playablePitches = [];
                for (const t of [...playableTpcs].sort((a, b) => a - b)) {
                    playablePitches.push(tpc2pitch(t) % PITCH_DELTA_OCTAVE);
                }
                // Push starting note, then check for enharmonic on the next string.  If there is an enharmonic, 0 will be pushed back twice
                pitchOffsets.push(0);
                let en = noteStart.tpc() + TPC_DELTA_ENHARMONIC * -direction;
                // Harp pedalling will only have 1 flat or sharp
                if (en >= Tpc.TPC_F_B && en <= Tpc.TPC_B_S && playableTpcs.has(en)) {
                    pitchOffsets.push(0);
                }
                for (let p = pitchStart + direction; p !== pitchEnd; p += direction) {
                    // Count times pitch occurs in harp pedalling - this accounts for enharmonics
                    const pitchOccurrences = playablePitches.filter(pp => pp === p % PITCH_DELTA_OCTAVE).length;
                    for (let k = 0; k < pitchOccurrences; ++k) {
                        pitchOffsets.push(p - pitchStart);
                    }
                }
                // Check for enharmonic at end, in correct direction
                en = noteEnd.tpc() + TPC_DELTA_ENHARMONIC * direction;
                if (en >= Tpc.TPC_F_B && en <= Tpc.TPC_B_S && playableTpcs.has(en)) {
                    pitchOffsets.push(pitchEnd - pitchStart);
                }
                return pitchOffsets.length > 0;
            }
            // Regular diatonic mode
            const lineStart = noteStart.line();
            // scale obeying accidentals
            for (let line = lineStart, pitch = pitchStart; (direction === 1) ? (pitch < pitchEnd) : (pitch > pitchEnd); line -= direction) {
                const halfSteps = chromaticPitchSteps(noteStart, noteEnd, lineStart - line);
                pitch = pitchStart + halfSteps;
                if ((direction === 1) ? (pitch < pitchEnd) : (pitch > pitchEnd)) {
                    pitchOffsets.push(halfSteps);
                }
            }
            return pitchOffsets.length > 0;
        }
        if (glissandoStyle === GlissandoStyle.CHROMATIC) {
            for (let pitch = pitchStart; pitch !== pitchEnd; pitch += direction) {
                pitchOffsets.push(pitch - pitchStart);
            }
            return true;
        }
        const whiteNotes = [true, false, true, false, true, true, false, true, false, true, false, true];
        const Cnote = 60; // pitch of middle C
        const notePick = glissandoStyle === GlissandoStyle.WHITE_KEYS;
        for (let pitch = pitchStart; pitch !== pitchEnd; pitch += direction) {
            const idx = ((pitch - Cnote) + 1200) % 12;
            if (whiteNotes[idx] === notePick) {
                pitchOffsets.push(pitch - pitchStart);
            }
        }
        return true;
    }
    setGlissandoStyle(v) { this.m_glissandoStyle = v; }
    glissandoShift() { return this.m_glissandoShift; }
    setGlissandoShift(v) { this.m_glissandoShift = v; }
    fontFace() { return this.m_fontFace; }
    setFontFace(v) { this.m_fontFace = v; }
    fontSize() { return this.m_fontSize; }
    setFontSize(v) { this.m_fontSize = v; }
    showText() { return this.m_showText; }
    setShowText(v) { this.m_showText = v; }
    fontStyle() { return this.m_fontStyle; }
    setFontStyle(v) { this.m_fontStyle = v; }
    easeIn() { return this.m_easeIn; }
    setEaseIn(v) { this.m_easeIn = v; }
    easeOut() { return this.m_easeOut; }
    setEaseOut(v) { this.m_easeOut = v; }
    isHarpGliss() { return this.m_isHarpGliss; }
    setIsHarpGliss(v) { this.m_isHarpGliss = v; }
    createLineSegment(parent) {
        const seg = new GlissandoSegment(this, parent);
        seg.setTrack(this.track());
        seg.setColor(this.color());
        return seg;
    }
    allowTimeAnchor() { return false; }
    getPropertyStyle(id) {
        if (id === Pid.GLISS_STYLE) {
            return this.isHarpGliss() ? Sid.glissandoStyleHarp : Sid.glissandoStyle;
        }
        return super.getPropertyStyle(id);
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.GLISS_TYPE:
                return this.glissandoType();
            case Pid.GLISS_TEXT:
                return this.text();
            case Pid.GLISS_SHOW_TEXT:
                return this.showText();
            case Pid.GLISS_STYLE:
                return this.glissandoStyle();
            case Pid.GLISS_SHIFT:
                return this.glissandoShift();
            case Pid.GLISS_EASEIN:
                return this.easeIn();
            case Pid.GLISS_EASEOUT:
                return this.easeOut();
            case Pid.FONT_FACE:
                return this.m_fontFace;
            case Pid.FONT_SIZE:
                return this.m_fontSize;
            case Pid.FONT_STYLE:
                return this.m_fontStyle;
            default:
                break;
        }
        return super.getProperty(propertyId);
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.GLISS_TYPE:
                this.setGlissandoType(v);
                break;
            case Pid.GLISS_TEXT:
                this.setText(v);
                break;
            case Pid.GLISS_SHOW_TEXT:
                this.setShowText(!!v);
                break;
            case Pid.GLISS_STYLE: {
                // Make sure harp glisses can only be diatonic and chromatic
                let glissStyle = v;
                if (this.isHarpGliss() && (glissStyle !== GlissandoStyle.DIATONIC && glissStyle !== GlissandoStyle.CHROMATIC)) {
                    glissStyle = GlissandoStyle.DIATONIC;
                }
                this.setGlissandoStyle(glissStyle);
                break;
            }
            case Pid.GLISS_SHIFT:
                this.setGlissandoShift(!!v);
                break;
            case Pid.GLISS_EASEIN:
                this.setEaseIn(v);
                break;
            case Pid.GLISS_EASEOUT:
                this.setEaseOut(v);
                break;
            case Pid.FONT_FACE:
                this.setFontFace(v);
                break;
            case Pid.FONT_SIZE:
                this.setFontSize(v);
                break;
            case Pid.FONT_STYLE:
                this.setFontStyle(v);
                break;
            default:
                return super.setProperty(propertyId, v);
        }
        return true;
    }
    propertyDefault(propertyId) {
        switch (propertyId) {
            case Pid.GLISS_TYPE:
                return this.style().styleV(Sid.glissandoType);
            case Pid.GLISS_SHOW_TEXT:
                return true;
            case Pid.GLISS_STYLE:
                return this.style().styleV(this.getPropertyStyle(propertyId));
            case Pid.GLISS_SHIFT:
                return false;
            case Pid.GLISS_EASEIN:
            case Pid.GLISS_EASEOUT:
                return 0;
            case Pid.GLISS_TEXT:
                return this.style().styleV(Sid.glissandoText);
            case Pid.DIAGONAL:
                return true;
            case Pid.ANCHOR:
                return SpannerAnchor.NOTE;
            default:
                break;
        }
        return super.propertyDefault(propertyId);
    }
}
