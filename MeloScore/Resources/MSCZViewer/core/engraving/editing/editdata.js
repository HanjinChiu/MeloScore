/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/editing/editdata.h/.cpp (no view: C++ EditData::view() is used by the fingering text tab
 * only)
 */
import { PointF } from '../../framework/draw/types/geometry.js';
import { nidx } from '../types/types.js';
export var Grip;
(function (Grip) {
    Grip[Grip["NO_GRIP"] = -1] = "NO_GRIP";
    Grip[Grip["START"] = 0] = "START";
    Grip[Grip["END"] = 1] = "END";
    Grip[Grip["LEFT"] = 0] = "LEFT";
    Grip[Grip["RIGHT"] = 1] = "RIGHT";
    Grip[Grip["MIDDLE"] = 2] = "MIDDLE";
    Grip[Grip["APERTURE"] = 3] = "APERTURE";
    Grip[Grip["BEZIER1"] = 2] = "BEZIER1";
    Grip[Grip["SHOULDER"] = 3] = "SHOULDER";
    Grip[Grip["BEZIER2"] = 4] = "BEZIER2";
    Grip[Grip["DRAG"] = 5] = "DRAG";
    Grip[Grip["GRIPS"] = 6] = "GRIPS";
})(Grip || (Grip = {}));
export var KeyboardModifier;
(function (KeyboardModifier) {
    KeyboardModifier[KeyboardModifier["NoModifier"] = 0] = "NoModifier";
    KeyboardModifier[KeyboardModifier["ShiftModifier"] = 33554432] = "ShiftModifier";
    KeyboardModifier[KeyboardModifier["ControlModifier"] = 67108864] = "ControlModifier";
    KeyboardModifier[KeyboardModifier["AltModifier"] = 134217728] = "AltModifier";
    KeyboardModifier[KeyboardModifier["MetaModifier"] = 268435456] = "MetaModifier";
    KeyboardModifier[KeyboardModifier["KeypadModifier"] = 536870912] = "KeypadModifier";
    KeyboardModifier[KeyboardModifier["GroupSwitchModifier"] = 1073741824] = "GroupSwitchModifier";
})(KeyboardModifier || (KeyboardModifier = {}));
const isMacPlatform = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
/** C++ TextEditingControlModifier: Alt on macOS (Q_OS_MAC), else Control */
export const TextEditingControlModifier = isMacPlatform ? KeyboardModifier.AltModifier : KeyboardModifier.ControlModifier;
/** the Qt key codes used by the editing code (C++ KeyboardKey) */
export var KeyboardKey;
(function (KeyboardKey) {
    KeyboardKey[KeyboardKey["Key_Escape"] = 16777216] = "Key_Escape";
    KeyboardKey[KeyboardKey["Key_Tab"] = 16777217] = "Key_Tab";
    KeyboardKey[KeyboardKey["Key_Backtab"] = 16777218] = "Key_Backtab";
    KeyboardKey[KeyboardKey["Key_Backspace"] = 16777219] = "Key_Backspace";
    KeyboardKey[KeyboardKey["Key_Return"] = 16777220] = "Key_Return";
    KeyboardKey[KeyboardKey["Key_Enter"] = 16777221] = "Key_Enter";
    KeyboardKey[KeyboardKey["Key_Insert"] = 16777222] = "Key_Insert";
    KeyboardKey[KeyboardKey["Key_Delete"] = 16777223] = "Key_Delete";
    KeyboardKey[KeyboardKey["Key_Home"] = 16777232] = "Key_Home";
    KeyboardKey[KeyboardKey["Key_End"] = 16777233] = "Key_End";
    KeyboardKey[KeyboardKey["Key_Left"] = 16777234] = "Key_Left";
    KeyboardKey[KeyboardKey["Key_Up"] = 16777235] = "Key_Up";
    KeyboardKey[KeyboardKey["Key_Right"] = 16777236] = "Key_Right";
    KeyboardKey[KeyboardKey["Key_Down"] = 16777237] = "Key_Down";
    KeyboardKey[KeyboardKey["Key_PageUp"] = 16777238] = "Key_PageUp";
    KeyboardKey[KeyboardKey["Key_PageDown"] = 16777239] = "Key_PageDown";
    KeyboardKey[KeyboardKey["Key_Shift"] = 16777248] = "Key_Shift";
    KeyboardKey[KeyboardKey["Key_Control"] = 16777249] = "Key_Control";
    KeyboardKey[KeyboardKey["Key_Meta"] = 16777250] = "Key_Meta";
    KeyboardKey[KeyboardKey["Key_Alt"] = 16777251] = "Key_Alt";
    KeyboardKey[KeyboardKey["Key_F2"] = 16777265] = "Key_F2";
    KeyboardKey[KeyboardKey["Key_Space"] = 32] = "Key_Space";
    KeyboardKey[KeyboardKey["Key_QuoteDbl"] = 34] = "Key_QuoteDbl";
    KeyboardKey[KeyboardKey["Key_NumberSign"] = 35] = "Key_NumberSign";
    KeyboardKey[KeyboardKey["Key_Apostrophe"] = 39] = "Key_Apostrophe";
    KeyboardKey[KeyboardKey["Key_Minus"] = 45] = "Key_Minus";
    KeyboardKey[KeyboardKey["Key_0"] = 48] = "Key_0";
    KeyboardKey[KeyboardKey["Key_1"] = 49] = "Key_1";
    KeyboardKey[KeyboardKey["Key_2"] = 50] = "Key_2";
    KeyboardKey[KeyboardKey["Key_3"] = 51] = "Key_3";
    KeyboardKey[KeyboardKey["Key_4"] = 52] = "Key_4";
    KeyboardKey[KeyboardKey["Key_5"] = 53] = "Key_5";
    KeyboardKey[KeyboardKey["Key_6"] = 54] = "Key_6";
    KeyboardKey[KeyboardKey["Key_7"] = 55] = "Key_7";
    KeyboardKey[KeyboardKey["Key_8"] = 56] = "Key_8";
    KeyboardKey[KeyboardKey["Key_9"] = 57] = "Key_9";
    KeyboardKey[KeyboardKey["Key_Colon"] = 58] = "Key_Colon";
    KeyboardKey[KeyboardKey["Key_Semicolon"] = 59] = "Key_Semicolon";
    KeyboardKey[KeyboardKey["Key_A"] = 65] = "Key_A";
    KeyboardKey[KeyboardKey["Key_B"] = 66] = "Key_B";
    KeyboardKey[KeyboardKey["Key_C"] = 67] = "Key_C";
    KeyboardKey[KeyboardKey["Key_D"] = 68] = "Key_D";
    KeyboardKey[KeyboardKey["Key_E"] = 69] = "Key_E";
    KeyboardKey[KeyboardKey["Key_F"] = 70] = "Key_F";
    KeyboardKey[KeyboardKey["Key_G"] = 71] = "Key_G";
    KeyboardKey[KeyboardKey["Key_H"] = 72] = "Key_H";
    KeyboardKey[KeyboardKey["Key_I"] = 73] = "Key_I";
    KeyboardKey[KeyboardKey["Key_J"] = 74] = "Key_J";
    KeyboardKey[KeyboardKey["Key_K"] = 75] = "Key_K";
    KeyboardKey[KeyboardKey["Key_L"] = 76] = "Key_L";
    KeyboardKey[KeyboardKey["Key_M"] = 77] = "Key_M";
    KeyboardKey[KeyboardKey["Key_N"] = 78] = "Key_N";
    KeyboardKey[KeyboardKey["Key_O"] = 79] = "Key_O";
    KeyboardKey[KeyboardKey["Key_P"] = 80] = "Key_P";
    KeyboardKey[KeyboardKey["Key_Q"] = 81] = "Key_Q";
    KeyboardKey[KeyboardKey["Key_R"] = 82] = "Key_R";
    KeyboardKey[KeyboardKey["Key_S"] = 83] = "Key_S";
    KeyboardKey[KeyboardKey["Key_T"] = 84] = "Key_T";
    KeyboardKey[KeyboardKey["Key_U"] = 85] = "Key_U";
    KeyboardKey[KeyboardKey["Key_V"] = 86] = "Key_V";
    KeyboardKey[KeyboardKey["Key_W"] = 87] = "Key_W";
    KeyboardKey[KeyboardKey["Key_X"] = 88] = "Key_X";
    KeyboardKey[KeyboardKey["Key_Y"] = 89] = "Key_Y";
    KeyboardKey[KeyboardKey["Key_Z"] = 90] = "Key_Z";
    KeyboardKey[KeyboardKey["Key_Underscore"] = 95] = "Key_Underscore";
    KeyboardKey[KeyboardKey["Key_AsciiTilde"] = 126] = "Key_AsciiTilde";
    KeyboardKey[KeyboardKey["Key_periodcentered"] = 183] = "Key_periodcentered";
})(KeyboardKey || (KeyboardKey = {}));
export var MouseButton;
(function (MouseButton) {
    MouseButton[MouseButton["NoButton"] = 0] = "NoButton";
    MouseButton[MouseButton["LeftButton"] = 1] = "LeftButton";
    MouseButton[MouseButton["RightButton"] = 2] = "RightButton";
    MouseButton[MouseButton["MiddleButton"] = 4] = "MiddleButton";
})(MouseButton || (MouseButton = {}));
export class EditData {
    isEditMode = false; // refers to the legacy concept of "edit mode"
    grip = [];
    grips = 0; // number of grips
    curGrip = Grip.NO_GRIP;
    pos = new PointF();
    startMove = new PointF();
    normalizedStartMove = new PointF(); // Introduced for transition of drag logic. Don't use in new code.
    lastPos = new PointF();
    delta = new PointF(); // This property is deprecated, use evtDelta or moveDelta instead. In normal drag equals to moveDelta, in edit drag - to evtDelta
    evtDelta = new PointF(); // Mouse offset for the last mouse move event
    moveDelta = new PointF(); // Mouse offset from the start of mouse move
    hRaster = false;
    vRaster = false;
    isHairpinDragCreatedFromDynamic = false;
    key = 0;
    /** KeyboardModifier flags */
    modifiers = 0;
    s = '';
    preeditString = '';
    /** MouseButton flags */
    buttons = MouseButton.NoButton;
    /** C++ m_view (EditData(MuseScoreView*)): the view callbacks while dropping */
    view = null;
    // drop data:
    dragOffset = new PointF();
    element = null;
    dropElement = null;
    track = nidx;
    m_data = [];
    /** C++ *this = EditData(m_view) */
    clear() {
        Object.assign(this, new EditData());
    }
    /** C++ copy constructor (the element data are shared like the shared_ptrs) */
    clone() {
        const ed = new EditData();
        Object.assign(ed, this);
        ed.grip = this.grip.map(r => r.clone());
        ed.m_data = [...this.m_data];
        return ed;
    }
    getData(e) {
        for (const ed of this.m_data) {
            if (ed.e === e) {
                return ed;
            }
        }
        return null;
    }
    addData(ed) {
        if (ed) {
            this.m_data.push(ed);
        }
    }
    control(textEditing = false) {
        if (textEditing) {
            return (this.modifiers & TextEditingControlModifier) !== 0;
        }
        return (this.modifiers & KeyboardModifier.ControlModifier) !== 0;
    }
    shift() { return (this.modifiers & KeyboardModifier.ShiftModifier) !== 0; }
    isStartEndGrip() { return this.curGrip === Grip.START || this.curGrip === Grip.END; }
    hasCurrentGrip() { return this.curGrip !== Grip.NO_GRIP; }
}
