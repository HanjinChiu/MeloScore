/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/inspector/qml/MuseScore/Inspector/types/texttypes.h (TEXT_ELEMENT_TYPES)
 */
import { ElementType, TextStyleType } from '../../engraving/types/types.js';
export const TEXT_ELEMENT_TYPES = [
    ElementType.TEXT,
    ElementType.STAFF_TEXT,
    ElementType.SYSTEM_TEXT,
    ElementType.TRIPLET_FEEL,
    ElementType.DYNAMIC,
    ElementType.EXPRESSION,
    ElementType.FIGURED_BASS,
    ElementType.FINGERING,
    ElementType.HARMONY,
    ElementType.INSTRUMENT_CHANGE,
    ElementType.JUMP,
    ElementType.LYRICS,
    ElementType.MARKER,
    ElementType.MEASURE_NUMBER,
    ElementType.REHEARSAL_MARK,
    ElementType.STICKING,
    ElementType.TEMPO_TEXT,
    ElementType.TUPLET,
    ElementType.PLAY_COUNT_TEXT,
    ElementType.PLAYTECH_ANNOTATION,
    ElementType.CAPO,
    ElementType.STRING_TUNINGS,
    ElementType.HARP_DIAGRAM,
    ElementType.SOUND_FLAG,
    ElementType.HAMMER_ON_PULL_OFF_TEXT,
];
/** TextTypes::FrameType */
export var FrameType;
(function (FrameType) {
    FrameType[FrameType["FRAME_TYPE_NONE"] = 0] = "FRAME_TYPE_NONE";
    FrameType[FrameType["FRAME_TYPE_SQUARE"] = 1] = "FRAME_TYPE_SQUARE";
    FrameType[FrameType["FRAME_TYPE_CIRCLE"] = 2] = "FRAME_TYPE_CIRCLE";
})(FrameType || (FrameType = {}));
/** TextTypes::TextType::TEXT_TYPE_STAFF */
export const TEXT_TYPE_STAFF = TextStyleType.STAFF;
