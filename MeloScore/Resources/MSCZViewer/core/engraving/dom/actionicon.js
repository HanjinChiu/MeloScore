/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/actionicon.h/.cpp: a data-only element for editor palette cells that trigger an
 * action (grace notes, beam modes, frames, ...).
 *
 * MeloScore is a read-only score viewer and does not display the editor palette UI. Action metadata remains in the
 * engraving model for score compatibility, but the viewer does not load or resolve MuseScore's UI icon font.
 */
import { ElementType } from '../types/types.js';
import { EngravingItem } from './engravingitem.js';
import { Pid } from './property.js';
/** C++ mscore.h UI_ICONS_DEFAULT_FONT_SIZE (points) */
export const UI_ICONS_DEFAULT_FONT_SIZE = 12.0;
export var ActionIconType;
(function (ActionIconType) {
    ActionIconType[ActionIconType["UNDEFINED"] = -1] = "UNDEFINED";
    ActionIconType[ActionIconType["ACCIACCATURA"] = 0] = "ACCIACCATURA";
    ActionIconType[ActionIconType["APPOGGIATURA"] = 1] = "APPOGGIATURA";
    ActionIconType[ActionIconType["GRACE4"] = 2] = "GRACE4";
    ActionIconType[ActionIconType["GRACE16"] = 3] = "GRACE16";
    ActionIconType[ActionIconType["GRACE32"] = 4] = "GRACE32";
    ActionIconType[ActionIconType["GRACE8_AFTER"] = 5] = "GRACE8_AFTER";
    ActionIconType[ActionIconType["GRACE16_AFTER"] = 6] = "GRACE16_AFTER";
    ActionIconType[ActionIconType["GRACE32_AFTER"] = 7] = "GRACE32_AFTER";
    ActionIconType[ActionIconType["BEAM_AUTO"] = 8] = "BEAM_AUTO";
    ActionIconType[ActionIconType["BEAM_NONE"] = 9] = "BEAM_NONE";
    ActionIconType[ActionIconType["BEAM_BREAK_LEFT"] = 10] = "BEAM_BREAK_LEFT";
    ActionIconType[ActionIconType["BEAM_BREAK_INNER_8TH"] = 11] = "BEAM_BREAK_INNER_8TH";
    ActionIconType[ActionIconType["BEAM_BREAK_INNER_16TH"] = 12] = "BEAM_BREAK_INNER_16TH";
    ActionIconType[ActionIconType["BEAM_JOIN"] = 13] = "BEAM_JOIN";
    ActionIconType[ActionIconType["BEAM_FEATHERED_DECELERATE"] = 14] = "BEAM_FEATHERED_DECELERATE";
    ActionIconType[ActionIconType["BEAM_FEATHERED_ACCELERATE"] = 15] = "BEAM_FEATHERED_ACCELERATE";
    ActionIconType[ActionIconType["VFRAME"] = 16] = "VFRAME";
    ActionIconType[ActionIconType["HFRAME"] = 17] = "HFRAME";
    ActionIconType[ActionIconType["TFRAME"] = 18] = "TFRAME";
    ActionIconType[ActionIconType["FFRAME"] = 19] = "FFRAME";
    ActionIconType[ActionIconType["STAFF_TYPE_CHANGE"] = 20] = "STAFF_TYPE_CHANGE";
    ActionIconType[ActionIconType["MEASURE"] = 21] = "MEASURE";
    ActionIconType[ActionIconType["PARENTHESES"] = 22] = "PARENTHESES";
    ActionIconType[ActionIconType["BRACKETS"] = 23] = "BRACKETS";
    ActionIconType[ActionIconType["STANDARD_BEND"] = 24] = "STANDARD_BEND";
    ActionIconType[ActionIconType["PRE_BEND"] = 25] = "PRE_BEND";
    ActionIconType[ActionIconType["GRACE_NOTE_BEND"] = 26] = "GRACE_NOTE_BEND";
    ActionIconType[ActionIconType["SLIGHT_BEND"] = 27] = "SLIGHT_BEND";
    ActionIconType[ActionIconType["DIVE"] = 28] = "DIVE";
    ActionIconType[ActionIconType["PRE_DIVE"] = 29] = "PRE_DIVE";
    ActionIconType[ActionIconType["DIP"] = 30] = "DIP";
    ActionIconType[ActionIconType["SCOOP"] = 31] = "SCOOP";
    ActionIconType[ActionIconType["NOTE_ANCHORED_LINE"] = 32] = "NOTE_ANCHORED_LINE";
    ActionIconType[ActionIconType["SYSTEM_LOCK"] = 33] = "SYSTEM_LOCK";
})(ActionIconType || (ActionIconType = {}));
export class ActionIcon extends EngravingItem {
    m_actionType = ActionIconType.UNDEFINED;
    m_actionCode = '';
    m_icon = 0;
    constructor(parent) {
        super(ElementType.ACTION_ICON, parent);
    }
    actionType() { return this.m_actionType; }
    setActionType(val) { this.m_actionType = val; }
    actionCode() { return this.m_actionCode; }
    setAction(actionCode, icon) {
        this.m_actionCode = actionCode;
        this.m_icon = icon;
    }
    /** Optional editor-UI icon code point; MeloScore's viewer does not resolve or render it. */
    icon() { return this.m_icon; }
    subtype() { return this.m_actionType; }
    getProperty(pid) {
        switch (pid) {
            case Pid.ACTION:
                return this.m_actionCode;
            default:
                break;
        }
        return super.getProperty(pid);
    }
    setProperty(pid, v) {
        switch (pid) {
            case Pid.ACTION:
                this.m_actionCode = v;
                // TODO(port): triggerLayout()
                break;
            default:
                return super.setProperty(pid, v);
        }
        return true;
    }
}
