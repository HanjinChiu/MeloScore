/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/soundflag.h/.cpp
 *
 * A sound flag holds playback data of a staff text (sound presets, playing technique); it is never printed.
 * TODO(port): the icon in the notation view (the engraving library has no icon font: iconsFontFamily() is empty, so
 * shouldHide() is always true like in C++ without an icon font), undoChangeSoundFlag (ChangeSoundFlag), playback.
 */
import { Color } from '../../framework/draw/types/color.js';
import { Font, FontType } from '../../framework/draw/types/font.js';
import { ElementType } from '../types/types.js';
import { EngravingItem } from './engravingitem.js';
import { Pid } from './property.js';
/** C++ UI_ICONS_DEFAULT_FONT_SIZE */
const UI_ICONS_DEFAULT_FONT_SIZE = 12;
export class SoundFlag extends EngravingItem {
    m_soundPresets = [];
    m_playingTechnique = '';
    m_iconFont;
    m_iconFontValid = false;
    m_play = true;
    m_applyToAllStaves = true;
    constructor(parent) {
        super(ElementType.SOUND_FLAG, parent);
        // C++ configuration()->iconsFontFamily(): not available in the engraving library
        const fontFamily = '';
        this.m_iconFontValid = fontFamily.length > 0;
        this.m_iconFont = new Font(fontFamily, FontType.Icon);
        this.m_iconFont.setPointSizeF(UI_ICONS_DEFAULT_FONT_SIZE);
        //! draw on top of all elements
        this.setZ(0x7fffffff);
    }
    onCloned(original) {
        super.onCloned(original);
        this.m_soundPresets = [...original.m_soundPresets];
        this.m_iconFont = original.m_iconFont.clone();
    }
    isEditable() { return false; }
    setSelected(f) {
        const parent = this.parentItem();
        if (parent) {
            parent.setSelected(f);
        }
        super.setSelected(f);
    }
    getProperty(id) {
        switch (id) {
            case Pid.PLAY:
                return this.m_play;
            case Pid.VISIBLE:
            case Pid.AUTOPLACE:
            case Pid.SMALL:
                return undefined;
            case Pid.APPLY_TO_ALL_STAVES:
                return this.m_applyToAllStaves;
            default:
                return super.getProperty(id);
        }
    }
    setProperty(id, value) {
        switch (id) {
            case Pid.PLAY:
                this.m_play = value;
                return true;
            case Pid.VISIBLE:
            case Pid.AUTOPLACE:
            case Pid.SMALL:
                return false;
            case Pid.APPLY_TO_ALL_STAVES:
                this.m_applyToAllStaves = value;
                return true;
            default:
                return super.setProperty(id, value);
        }
    }
    propertyDefault(id) {
        switch (id) {
            case Pid.PLAY:
                return true;
            case Pid.VISIBLE:
            case Pid.AUTOPLACE:
            case Pid.SMALL:
                return undefined;
            case Pid.APPLY_TO_ALL_STAVES:
                return true;
            default:
                return super.propertyDefault(id);
        }
    }
    canBeExcludedFromOtherParts() { return false; }
    soundPresets() { return this.m_soundPresets; }
    setSoundPresets(soundPresets) { this.m_soundPresets = [...soundPresets]; }
    playingTechnique() { return this.m_playingTechnique; }
    setPlayingTechnique(technique) { this.m_playingTechnique = technique; }
    play() { return this.m_play; }
    setPlay(play) { this.m_play = play; }
    applyToAllStaves() { return this.m_applyToAllStaves; }
    setApplyToAllStaves(apply) { this.m_applyToAllStaves = apply; }
    clear() {
        if (!this.m_soundPresets.length && !this.m_playingTechnique) {
            return;
        }
        this.m_soundPresets = [];
        this.m_playingTechnique = '';
        this.triggerLayout();
    }
    shouldHide() {
        if (!this.m_iconFontValid) {
            return true;
        }
        const score = this.score();
        if (score) {
            if (!score.showSoundFlags()) {
                return true;
            }
            if (score.printing()) {
                return true;
            }
        }
        if (this.m_soundPresets.length || this.m_playingTechnique) {
            return false;
        }
        if (this.selected()) {
            return false;
        }
        const parent = this.parentItem();
        if (parent && parent.selected() && this.score().selection().isSingle()) {
            return false;
        }
        return true;
    }
    iconCode() { return 0xEF4E; }
    iconFont() {
        const font = this.m_iconFont.clone();
        font.setPointSizeF(UI_ICONS_DEFAULT_FONT_SIZE * this.magS());
        return font;
    }
    iconBackgroundColor() {
        let color = this.curColor();
        if (!this.selected()) {
            color = Color.fromString('#CFD5DD');
            color.setAlpha(128);
        }
        return color;
    }
}
