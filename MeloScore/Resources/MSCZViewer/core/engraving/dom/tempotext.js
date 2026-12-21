/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/tempotext.h/.cpp
 *
 * TODO(port): accessibility (tempoInfo)
 */
import { Fraction } from '../types/fraction.js';
import { Constants } from '../types/constants.js';
import { DurationType, ElementType, TextStyleType } from '../types/types.js';
import { TDuration } from './durationtype.js';
import { Sid } from '../style/styledef.js';
import { ElementFlag } from './engravingitem.js';
import { Pid } from './property.js';
import { TextBase } from './textbase.js';
export var TempoTextType;
(function (TempoTextType) {
    TempoTextType[TempoTextType["NORMAL"] = 0] = "NORMAL";
    TempoTextType[TempoTextType["A_TEMPO"] = 1] = "A_TEMPO";
    TempoTextType[TempoTextType["TEMPO_PRIMO"] = 2] = "TEMPO_PRIMO";
})(TempoTextType || (TempoTextType = {}));
const MIN_TEMPO = 5.0 / 60;
const MAX_TEMPO = 999.0 / 60;
/** C++ TempoPattern: pattern (regex source on the plain text), factor; the longer patterns are before the shorter ones */
const tp = [
    ['\uECA5\\s*\uECB7\\s*\uECB7', 1.75 / 60.0], // double dotted 1/4
    ['\uECA5\\s*\uECB7', 1.5 / 60.0], // dotted 1/4
    ['\uECA5', 1.0 / 60.0], // 1/4
    ['\uECA3\\s*\uECB7\\s*\uECB7', 1.75 / 30.0], // double dotted 1/2
    ['\uECA3\\s*\uECB7', 1.5 / 30.0], // dotted 1/2
    ['\uECA3', 1.0 / 30.0], // 1/2
    ['\uECA7\\s*\uECB7\\s*\uECB7', 1.75 / 120.0], // double dotted 1/8
    ['\uECA7\\s*\uECB7', 1.5 / 120.0], // dotted 1/8
    ['\uECA7', 1.0 / 120.0], // 1/8
    ['\uECA2\\s*\uECB7', 1.5 / 15.0], // dotted whole
    ['\uECA2', 1.0 / 15.0], // whole
    ['\uECA9\\s*\uECB7', 1.5 / 240.0], // dotted 1/16
    ['\uECA9', 1.0 / 240.0], // 1/16
    ['\uECAB\\s*\uECB7', 1.5 / 480.0], // dotted 1/32
    ['\uECAB', 1.0 / 480.0], // 1/32
    ['\uECA1', 1.0 / 7.5], // longa
    ['\uECA0', 1.0 / 7.5], // double whole
    ['\uECAD', 1.0 / 960.0], // 1/64
    ['\uECAF', 1.0 / 1920.0], // 1/128
    ['\uECB1', 1.0 / 3840.0], // 1/256
    ['\uECB3', 1.0 / 7680.0], // 1/512
    ['\uECB5', 1.0 / 15360.0], // 1/1024
];
/** the durations (type, dots) of the patterns of tp (C++ TempoPattern::d), same order */
const tpDurations = [
    [DurationType.V_QUARTER, 2], [DurationType.V_QUARTER, 1], [DurationType.V_QUARTER, 0],
    [DurationType.V_HALF, 2], [DurationType.V_HALF, 1], [DurationType.V_HALF, 0],
    [DurationType.V_EIGHTH, 2], [DurationType.V_EIGHTH, 1], [DurationType.V_EIGHTH, 0],
    [DurationType.V_WHOLE, 1], [DurationType.V_WHOLE, 0],
    [DurationType.V_16TH, 1], [DurationType.V_16TH, 0],
    [DurationType.V_32ND, 1], [DurationType.V_32ND, 0],
    [DurationType.V_BREVE, 0], [DurationType.V_BREVE, 0],
    [DurationType.V_64TH, 0], [DurationType.V_128TH, 0], [DurationType.V_256TH, 0], [DurationType.V_512TH, 0],
    [DurationType.V_1024TH, 0],
];
/** C++ tpSym: the patterns of tp as SMuFL symbols (same order and durations as tp) */
const tpSym = [
    '<sym>metNoteQuarterUp</sym><sym>space</sym><sym>metAugmentationDot</sym><sym>metAugmentationDot</sym>',
    '<sym>metNoteQuarterUp</sym><sym>space</sym><sym>metAugmentationDot</sym>',
    '<sym>metNoteQuarterUp</sym>',
    '<sym>metNoteHalfUp</sym><sym>space</sym><sym>metAugmentationDot</sym><sym>metAugmentationDot</sym>',
    '<sym>metNoteHalfUp</sym><sym>space</sym><sym>metAugmentationDot</sym>',
    '<sym>metNoteHalfUp</sym>',
    '<sym>metNote8thUp</sym><sym>space</sym><sym>metAugmentationDot</sym><sym>metAugmentationDot</sym>',
    '<sym>metNote8thUp</sym><sym>space</sym><sym>metAugmentationDot</sym>',
    '<sym>metNote8thUp</sym>',
    '<sym>metNoteWhole</sym><sym>space</sym><sym>metAugmentationDot</sym>',
    '<sym>metNoteWhole</sym>',
    '<sym>metNote16thUp</sym><sym>space</sym><sym>metAugmentationDot</sym>',
    '<sym>metNote16thUp</sym>',
    '<sym>metNote32ndUp</sym><sym>space</sym><sym>metAugmentationDot</sym>',
    '<sym>metNote32ndUp</sym>',
    '<sym>metNoteDoubleWholeSquare</sym>',
    '<sym>metNoteDoubleWhole</sym>',
    '<sym>metNote64thUp</sym>',
    '<sym>metNote128thUp</sym>',
    '<sym>metNote256thUp</sym>',
    '<sym>metNote512thUp</sym>',
    '<sym>metNote1024thUp</sym>',
];
/** findTempoDuration's regexps: C++ std::regex on the UTF-8 bytes, where \s is an ASCII space */
const durationRegexps = new Map();
const regexps = new Map();
const regexps2 = new Map();
const tempoStyle = [
    { sid: Sid.tempoSystemFlag, pid: Pid.SYSTEM_FLAG },
    { sid: Sid.tempoPlacement, pid: Pid.PLACEMENT },
    { sid: Sid.tempoMinDistance, pid: Pid.MIN_DISTANCE },
];
export class TempoText extends TextBase {
    static DEFAULT_SYM_SIZE_RATIO = 5.0 / 3.0;
    m_tempoTextType = TempoTextType.NORMAL;
    m_tempo = Constants.DEFAULT_TEMPO; // beats per second
    m_followText = false;
    m_playTempoText = true;
    m_relative = 1.0;
    m_isRelative = false;
    m_alignRightOfRehearsalMark = true;
    constructor(parent) {
        super(ElementType.TEMPO_TEXT, parent, TextStyleType.TEMPO, ElementFlag.SYSTEM | ElementFlag.ON_STAFF);
        this.initElementStyle(tempoStyle);
        this.resetProperty(Pid.MUSIC_SYMBOL_SIZE);
    }
    segment() { return this.explicitParent(); }
    measure() { return this.explicitParent().explicitParent(); }
    /**
     * C++ static findTempoDuration(s, len, dur): find the duration part (note + dot) of a tempo text in s;
     * returns the match position (-1 if not found), the match length and the duration. Like C++ the position is
     * the offset in the UTF-8 encoded string (the length is in UTF-16 units).
     */
    static findTempoDuration(s) {
        for (let i = 0; i < tp.length; ++i) {
            const pattern = tp[i][0];
            let re = durationRegexps.get(pattern);
            if (!re) {
                re = new RegExp(pattern.replaceAll('\\s', '[ \\t\\n\\v\\f\\r]'), 'u');
                durationRegexps.set(pattern, re);
            }
            const match = re.exec(s);
            if (match) {
                const [type, dots] = tpDurations[i];
                const dur = new TDuration(type);
                dur.setDots(dots);
                return { pos: new TextEncoder().encode(s.slice(0, match.index)).length, len: match[0].length, dur };
            }
        }
        return { pos: -1, len: 0, dur: new TDuration() };
    }
    //---------------------------------------------------------
    //   duration2tempoTextString
    //    find the tempoText string representation for duration
    //---------------------------------------------------------
    static duration2tempoTextString(dur) {
        for (let i = 0; i < tpSym.length; ++i) {
            const [type, dots] = tpDurations[i];
            if (dur.type() === type && dur.dots() === dots) {
                return tpSym[i];
            }
        }
        return '';
    }
    tempoTextType() { return this.m_tempoTextType; }
    setTempoTextType(ttt) {
        this.m_tempoTextType = ttt;
        this.score()?.setUpTempoMapLater();
    }
    isNormal() { return this.m_tempoTextType === TempoTextType.NORMAL; }
    isATempo() { return this.m_tempoTextType === TempoTextType.A_TEMPO; }
    isTempoPrimo() { return this.m_tempoTextType === TempoTextType.TEMPO_PRIMO; }
    tempo() { return this.m_tempo; }
    setTempo(v) {
        if (v < MIN_TEMPO) {
            v = MIN_TEMPO;
        }
        else if (v > MAX_TEMPO) {
            v = MAX_TEMPO;
        }
        this.m_tempo = v;
    }
    tempoBpm() { return this.m_tempo * 60.0; }
    isRelative() { return this.m_isRelative; }
    setRelative(v) { this.m_isRelative = true; this.m_relative = v; }
    playTempoText() { return this.m_playTempoText; }
    setPlayTempoText(v) { this.m_playTempoText = v; }
    followText() { return this.m_followText; }
    setFollowText(v) { this.m_followText = v; }
    alignRightOfRehearsalMark() { return this.m_alignRightOfRehearsalMark; }
    positionRelativeToNoteheadRest() { return true; }
    updateScore() {
        this.score().setUpTempoMapLater();
        this.score().masterScore().setPlaylistDirty();
    }
    updateRelative() {
        const tempoBefore = this.score().tempo(this.tick().minus(Fraction.eps()));
        this.setTempo(tempoBefore * this.m_relative);
    }
    undoChangeProperty(id, v, ps = this.propertyFlags(id)) {
        super.undoChangeProperty(id, v, ps);
        if (id === Pid.TEMPO_FOLLOW_TEXT && this.m_followText) {
            this.updateTempo();
        }
    }
    /** C++ TempoText::updateTempo: the tempo from the text (followText) */
    updateTempo() {
        let s = this.plainText();
        s = s.replaceAll(',', '.');
        s = s.replaceAll('<sym>space</sym>', ' ');
        s = s.replaceAll('≒', '=');
        s = s.replaceAll('≈', '=');
        s = s.replaceAll('~', '=');
        s = s.replaceAll('ca.', '');
        s = s.replaceAll('c.', '');
        s = s.replaceAll('approx.', '');
        for (const [pattern, f] of tp) {
            let re = regexps.get(pattern);
            if (!re) {
                re = new RegExp(`${pattern}\\s*=\\s*(\\d+[.]{0,1}\\d*)\\s*`, 'u');
                regexps.set(pattern, re);
            }
            const match = re.exec(s);
            if (match) {
                const nt = parseFloat(match[1]) * f;
                if (nt !== this.m_tempo) {
                    this.undoChangeProperty(Pid.TEMPO, nt, this.propertyFlags(Pid.TEMPO));
                    this.m_relative = 1.0;
                    this.m_isRelative = false;
                    this.updateScore();
                }
                break;
            }
            else {
                for (const [pattern2, f2] of tp) {
                    const key = `${pattern}_${pattern2}`;
                    let re2 = regexps2.get(key);
                    if (!re2) {
                        re2 = new RegExp(`${pattern}\\s*=\\s*${pattern2}\\s*`, 'u');
                        regexps2.set(key, re2);
                    }
                    if (re2.exec(s)) {
                        this.m_relative = f2 / f;
                        this.m_isRelative = true;
                        this.updateRelative();
                        this.updateScore();
                        return;
                    }
                }
            }
        }
    }
    added() { this.updateScore(); }
    removed() { this.updateScore(); }
    commitText() {
        if (this.m_followText) {
            this.updateTempo();
        }
        super.commitText();
    }
    getProperty(propertyId) {
        switch (propertyId) {
            case Pid.PLAY: return this.m_playTempoText;
            case Pid.TEMPO: return this.m_tempo;
            case Pid.TEMPO_FOLLOW_TEXT: return this.m_followText;
            case Pid.TEMPO_ALIGN_RIGHT_OF_REHEARSAL_MARK: return this.m_alignRightOfRehearsalMark;
            default: return super.getProperty(propertyId);
        }
    }
    setProperty(propertyId, v) {
        switch (propertyId) {
            case Pid.PLAY:
                this.setPlayTempoText(v);
                this.score().setUpTempoMapLater();
                break;
            case Pid.TEMPO:
                this.setTempo(v);
                this.score().setUpTempoMapLater();
                break;
            case Pid.TEMPO_FOLLOW_TEXT:
                this.setFollowText(v);
                break;
            case Pid.TEMPO_ALIGN_RIGHT_OF_REHEARSAL_MARK:
                this.m_alignRightOfRehearsalMark = v;
                break;
            default:
                if (!super.setProperty(propertyId, v)) {
                    return false;
                }
                break;
        }
        return true;
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.PLAY: return true;
            case Pid.TEXT_STYLE: return TextStyleType.TEMPO;
            case Pid.TEMPO: return 2.0;
            case Pid.TEMPO_FOLLOW_TEXT: return false;
            case Pid.TEMPO_ALIGN_RIGHT_OF_REHEARSAL_MARK: return true;
            default: return super.propertyDefault(id);
        }
    }
}
