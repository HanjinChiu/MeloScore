/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/engraving/dom/stafftype.h/.cpp and stafftypelist.h/.cpp
 *
 * TabDurationSymbol is in tabdurationsymbol.ts.
 */
import { SortedMap } from '../../framework/global/sortedmap.js';
import { TConv } from '../types/typesconv.js';
import { Color } from '../../framework/draw/types/color.js';
import { Font, FontType } from '../../framework/draw/types/font.js';
import { FontMetrics } from '../../framework/draw/fontmetrics.js';
import { Spatium } from '../types/dimension.js';
import { DurationType, FontStyle, INVALID_FRET_INDEX, NoteHeadScheme, StaffGroup, TextStyleType } from '../types/types.js';
import { Sid } from '../style/styledef.js';
import { DefaultStyle } from '../style/defaultstyle.js';
import { textStyle, TextStylePropertyType } from '../style/textstyle.js';
import { XmlReader } from '../rw/xmlreader.js';
export const NUM_OF_DIGITFRETS = 100; // the max fret number which can be rendered with numbers
export const NUM_OF_LETTERFRETS = 17; // the max fret number which can be rendered with letters
export const NUM_OF_BASSSTRING_SLASHES = 5; // the max number of slashes supported for French bass strings notation
// the max number of bass strings frettable with letter notation (French)
const NUM_OF_BASSSTRINGS_WITH_LETTER = 4;
// the max number of bass strings frettable with number notation (Italian)
const NUM_OF_BASSSTRINGS_WITH_NUMBER = 2;
export const STAFFTYPE_TAB_BASSSLASH_YOFFSET = 0.33; // the vertical offset of the bass string slashes (sp)
// all values in sp
export const GRID_BEAM_DEF_WIDTH = 0.25;
export const GRID_STEM_DEF_HEIGHT = 1.75;
export const GRID_STEM_DEF_WIDTH = 0.125;
const TAB_DEFAULT_DUR_YOFFS = -1.0;
export class TablatureFretFont {
    family = ''; // the family of the physical font to use
    displayName = ''; // the name to display to the user
    defSize = 9.0; // the default size of the font
    defYOffset = 0.0; // the default Y displacement
    xChar = 'X'; // the char to use for 'x'
    slashChar = []; // the char used to draw one or more '/' symbols
    displayDigit = []; // the string to draw for digit frets
    displayLetter = []; // the char to use for letter frets
    constructor() {
        // Set up defaults
        for (let i = 0; i < NUM_OF_DIGITFRETS; i++) {
            this.displayDigit.push(String(i));
        }
        for (let i = 0; i < NUM_OF_LETTERFRETS; i++) {
            this.displayLetter.push(String.fromCharCode(97 + i));
        }
        for (let i = 0; i < NUM_OF_BASSSTRING_SLASHES; i++) {
            this.slashChar.push('/'.repeat(i));
        }
    }
    clone() {
        const f = new TablatureFretFont();
        Object.assign(f, this);
        f.slashChar = [...this.slashChar];
        f.displayDigit = [...this.displayDigit];
        f.displayLetter = [...this.displayLetter];
        return f;
    }
    read(e, mscVersion) {
        this.defSize = 9.0;
        this.defYOffset = 0.0;
        while (e.readNextStartElement()) {
            const tag = e.name();
            const val = e.intAttribute('value');
            if (tag === 'family') {
                this.family = e.readText();
            }
            else if (tag === 'displayName') {
                this.displayName = e.readText();
            }
            else if (tag === 'defaultSize' || (tag === 'defaultPitch' && mscVersion < 460)) {
                this.defSize = e.readDouble();
            }
            else if (tag === 'defaultYOffset') {
                this.defYOffset = e.readDouble();
            }
            else if (tag === 'mark') {
                const sval = e.attribute('value');
                let num = e.intAttribute('number', 1);
                const txt = e.readText();
                if (sval.length < 1) {
                    return false;
                }
                if (sval === 'x') {
                    this.xChar = txt.charAt(0);
                }
                else if (sval === 'slash') {
                    // limit within legal range
                    if (num < 1) {
                        num = 1;
                    }
                    if (num > NUM_OF_BASSSTRING_SLASHES) {
                        num = NUM_OF_BASSSTRING_SLASHES;
                    }
                    this.slashChar[num - 1] = txt;
                }
            }
            else if (tag === 'fret') {
                const bLetter = e.intAttribute('letter') !== 0;
                const txt = e.readText();
                if (bLetter) {
                    if (val >= 0 && val < NUM_OF_LETTERFRETS) {
                        this.displayLetter[val] = txt.charAt(0);
                    }
                }
                else {
                    if (val >= 0 && val < NUM_OF_DIGITFRETS) {
                        this.displayDigit[val] = txt;
                    }
                }
            }
            else {
                e.unknown();
                return false;
            }
        }
        return true;
    }
}
export var TabVal;
(function (TabVal) {
    TabVal[TabVal["VAL_LONGA"] = 0] = "VAL_LONGA";
    TabVal[TabVal["VAL_BREVIS"] = 1] = "VAL_BREVIS";
    TabVal[TabVal["VAL_SEMIBREVIS"] = 2] = "VAL_SEMIBREVIS";
    TabVal[TabVal["VAL_MINIMA"] = 3] = "VAL_MINIMA";
    TabVal[TabVal["VAL_SEMIMINIMA"] = 4] = "VAL_SEMIMINIMA";
    TabVal[TabVal["VAL_FUSA"] = 5] = "VAL_FUSA";
    TabVal[TabVal["VAL_SEMIFUSA"] = 6] = "VAL_SEMIFUSA";
    TabVal[TabVal["VAL_32"] = 7] = "VAL_32";
    TabVal[TabVal["VAL_64"] = 8] = "VAL_64";
    TabVal[TabVal["VAL_128"] = 9] = "VAL_128";
    TabVal[TabVal["VAL_256"] = 10] = "VAL_256";
    TabVal[TabVal["VAL_512"] = 11] = "VAL_512";
    TabVal[TabVal["VAL_1024"] = 12] = "VAL_1024";
    TabVal[TabVal["NUM_OF"] = 13] = "NUM_OF";
})(TabVal || (TabVal = {}));
const TAB_VAL_NAMES = {
    longa: TabVal.VAL_LONGA, brevis: TabVal.VAL_BREVIS, semibrevis: TabVal.VAL_SEMIBREVIS, minima: TabVal.VAL_MINIMA,
    semiminima: TabVal.VAL_SEMIMINIMA, fusa: TabVal.VAL_FUSA, semifusa: TabVal.VAL_SEMIFUSA, 32: TabVal.VAL_32,
    64: TabVal.VAL_64, 128: TabVal.VAL_128, 256: TabVal.VAL_256, 512: TabVal.VAL_512, 1024: TabVal.VAL_1024,
};
const ZERO_BEAM_VALUES = {
    longa: DurationType.V_LONG, brevis: DurationType.V_BREVE, semibrevis: DurationType.V_WHOLE, minima: DurationType.V_HALF,
    semiminima: DurationType.V_QUARTER, fusa: DurationType.V_EIGHTH, semifusa: DurationType.V_16TH, 32: DurationType.V_32ND,
    64: DurationType.V_64TH, 128: DurationType.V_128TH, 256: DurationType.V_256TH, 512: DurationType.V_512TH,
    1024: DurationType.V_1024TH,
};
export class TablatureDurationFont {
    family = ''; // the family of the physical font to use
    displayName = ''; // the name to display to the user
    defSize = 0.0; // the default size of the font
    defYOffset = 0.0; // the default Y displacement
    gridBeamWidth = GRID_BEAM_DEF_WIDTH; // the width of the 'grid'-style beam (in sp)
    gridStemHeight = GRID_STEM_DEF_HEIGHT; // the height of the 'grid'-style stem (in sp)
    gridStemWidth = GRID_STEM_DEF_WIDTH; // the width of the 'grid'-style stem (in sp)
    // the note value with no beaming in 'grid'-style beaming
    zeroBeamLevel = DurationType.V_QUARTER;
    displayDot = ''; // the char to use to draw a dot
    displayValue = new Array(TabVal.NUM_OF).fill(''); // the char to use to draw a duration value
    read(e, mscVersion) {
        while (e.readNextStartElement()) {
            const tag = e.name();
            if (tag === 'family') {
                this.family = e.readText();
            }
            else if (tag === 'displayName') {
                this.displayName = e.readText();
            }
            else if (tag === 'defaultSize' || (tag === 'defaultPitch' && mscVersion < 460)) {
                this.defSize = e.readDouble();
            }
            else if (tag === 'defaultYOffset') {
                this.defYOffset = e.readDouble();
            }
            else if (tag === 'beamWidth') {
                this.gridBeamWidth = e.readDouble();
            }
            else if (tag === 'stemHeight') {
                this.gridStemHeight = e.readDouble();
            }
            else if (tag === 'stemWidth') {
                this.gridStemWidth = e.readDouble();
            }
            else if (tag === 'zeroBeamValue') {
                const val = e.readText();
                if (val in ZERO_BEAM_VALUES) {
                    this.zeroBeamLevel = ZERO_BEAM_VALUES[val];
                }
                else {
                    e.unknown();
                }
            }
            else if (tag === 'duration') {
                const val = e.attribute('value');
                const chr = e.readText().charAt(0);
                if (val in TAB_VAL_NAMES) {
                    this.displayValue[TAB_VAL_NAMES[val]] = chr;
                }
                else if (val === 'dot') {
                    this.displayDot = chr;
                }
                else {
                    e.unknown();
                }
            }
            else {
                e.unknown();
                return false;
            }
        }
        return true;
    }
}
export var TablatureMinimStyle;
(function (TablatureMinimStyle) {
    TablatureMinimStyle[TablatureMinimStyle["NONE"] = 0] = "NONE";
    TablatureMinimStyle[TablatureMinimStyle["SHORTER"] = 1] = "SHORTER";
    TablatureMinimStyle[TablatureMinimStyle["SLASHED"] = 2] = "SLASHED";
})(TablatureMinimStyle || (TablatureMinimStyle = {}));
export var TablatureSymbolRepeat;
(function (TablatureSymbolRepeat) {
    TablatureSymbolRepeat[TablatureSymbolRepeat["NEVER"] = 0] = "NEVER";
    TablatureSymbolRepeat[TablatureSymbolRepeat["SYSTEM"] = 1] = "SYSTEM";
    TablatureSymbolRepeat[TablatureSymbolRepeat["MEASURE"] = 2] = "MEASURE";
    TablatureSymbolRepeat[TablatureSymbolRepeat["ALWAYS"] = 3] = "ALWAYS";
})(TablatureSymbolRepeat || (TablatureSymbolRepeat = {}));
export var ShowTiedFret;
(function (ShowTiedFret) {
    ShowTiedFret[ShowTiedFret["TIE_AND_FRET"] = 0] = "TIE_AND_FRET";
    ShowTiedFret[ShowTiedFret["TIE"] = 1] = "TIE";
    ShowTiedFret[ShowTiedFret["NONE"] = 2] = "NONE";
})(ShowTiedFret || (ShowTiedFret = {}));
export var ParenthesizeTiedFret;
(function (ParenthesizeTiedFret) {
    ParenthesizeTiedFret[ParenthesizeTiedFret["START_OF_SYSTEM"] = 0] = "START_OF_SYSTEM";
    ParenthesizeTiedFret[ParenthesizeTiedFret["START_OF_MEASURE"] = 1] = "START_OF_MEASURE";
    ParenthesizeTiedFret[ParenthesizeTiedFret["NEVER"] = 2] = "NEVER";
})(ParenthesizeTiedFret || (ParenthesizeTiedFret = {}));
export var StaffTypes;
(function (StaffTypes) {
    StaffTypes[StaffTypes["STANDARD"] = 0] = "STANDARD";
    StaffTypes[StaffTypes["PERC_1LINE"] = 1] = "PERC_1LINE";
    StaffTypes[StaffTypes["PERC_2LINE"] = 2] = "PERC_2LINE";
    StaffTypes[StaffTypes["PERC_3LINE"] = 3] = "PERC_3LINE";
    StaffTypes[StaffTypes["PERC_5LINE"] = 4] = "PERC_5LINE";
    StaffTypes[StaffTypes["TAB_6SIMPLE"] = 5] = "TAB_6SIMPLE";
    StaffTypes[StaffTypes["TAB_6COMMON"] = 6] = "TAB_6COMMON";
    StaffTypes[StaffTypes["TAB_6FULL"] = 7] = "TAB_6FULL";
    StaffTypes[StaffTypes["TAB_4SIMPLE"] = 8] = "TAB_4SIMPLE";
    StaffTypes[StaffTypes["TAB_4COMMON"] = 9] = "TAB_4COMMON";
    StaffTypes[StaffTypes["TAB_4FULL"] = 10] = "TAB_4FULL";
    StaffTypes[StaffTypes["TAB_5SIMPLE"] = 11] = "TAB_5SIMPLE";
    StaffTypes[StaffTypes["TAB_5COMMON"] = 12] = "TAB_5COMMON";
    StaffTypes[StaffTypes["TAB_5FULL"] = 13] = "TAB_5FULL";
    StaffTypes[StaffTypes["TAB_UKULELE"] = 14] = "TAB_UKULELE";
    StaffTypes[StaffTypes["TAB_BALALAJKA"] = 15] = "TAB_BALALAJKA";
    StaffTypes[StaffTypes["TAB_DULCIMER"] = 16] = "TAB_DULCIMER";
    StaffTypes[StaffTypes["TAB_ITALIAN"] = 17] = "TAB_ITALIAN";
    StaffTypes[StaffTypes["TAB_FRENCH"] = 18] = "TAB_FRENCH";
    StaffTypes[StaffTypes["TAB_7COMMON"] = 19] = "TAB_7COMMON";
    StaffTypes[StaffTypes["TAB_8COMMON"] = 20] = "TAB_8COMMON";
    StaffTypes[StaffTypes["TAB_9COMMON"] = 21] = "TAB_9COMMON";
    StaffTypes[StaffTypes["TAB_10COMMON"] = 22] = "TAB_10COMMON";
    StaffTypes[StaffTypes["TAB_7SIMPLE"] = 23] = "TAB_7SIMPLE";
    StaffTypes[StaffTypes["TAB_8SIMPLE"] = 24] = "TAB_8SIMPLE";
    StaffTypes[StaffTypes["TAB_9SIMPLE"] = 25] = "TAB_9SIMPLE";
    StaffTypes[StaffTypes["TAB_10SIMPLE"] = 26] = "TAB_10SIMPLE";
    StaffTypes[StaffTypes["STAFF_TYPES"] = 27] = "STAFF_TYPES";
    // ** predefined default staff types **
    StaffTypes[StaffTypes["PERC_DEFAULT"] = 4] = "PERC_DEFAULT";
    StaffTypes[StaffTypes["TAB_DEFAULT"] = 6] = "TAB_DEFAULT";
})(StaffTypes || (StaffTypes = {}));
export class StaffType {
    m_style = null;
    m_group = StaffGroup.STANDARD;
    m_xmlName = ''; // the name used to reference this preset in instruments.xml
    m_name = ''; // user visible name
    m_userMag = 1.0; // allowed 0.1 - 10.0
    m_yoffset = new Spatium(0);
    m_small = false;
    m_invisible = false;
    m_color = Color.BLACK;
    m_lines = 5;
    m_stepOffset = 0;
    m_lineDistance = new Spatium(1);
    m_showBarlines = true;
    m_showLedgerLines = true;
    m_stemless = false; // do not show stems
    m_genClef = true; // create clef at beginning of system
    m_genTimesig = true; // whether time signature is shown or not
    m_genKeysig = true; // create key signature at beginning of system
    m_noteHeadScheme = NoteHeadScheme.HEAD_NORMAL;
    // tablature
    m_durationFont = new Font(); // font used to draw dur. symbols; cached for efficiency
    m_durationFontIdx = 0; // the index of current dur. font in dur. font array
    m_durationFontSize = 15.0; // the size (in points) for the duration symbol font
    m_durationFontUserY = 0.0; // the vertical offset (spatium units) for the duration symb. font
    m_durationYOffset = 0.0; // the vertical offset to draw duration symbols with respect to the string lines
    m_durationGridYOffset = 0.0; // the vertical offset to draw the bottom of duration grid with respect to the string lines
    m_durationBoxH = 0.0;
    m_durationBoxY = 0.0; // the height and the y rect.coord. (relative to staff top line) of a box bounding all duration symbols
    m_fretFont = new Font(); // font used to draw fret marks; cached for efficiency
    m_fretFontInfo = new TablatureFretFont();
    m_fretPresetIdx = 0; // the index of current fret font in fret font array
    m_fretFontSize = 10.0; // the size (in points) for the fret marks font
    m_fretFontUserY = 0.0; // additional vert. offset of fret marks with respect to the string line (spatium unit)
    m_fretYOffset = 0.0; // the vertical offset to draw fret marks with respect to the string lines
    m_fretBoxH = 0.0;
    m_fretBoxY = 0.0; // the height and the y rect.coord. (relative to staff line) of a box bounding all fret characters
    m_deadFretYOffset = 0.0;
    m_deadFretBoxH = 0.0;
    m_deadFretBoxY = 0.0;
    m_genDurations = false;
    m_linesThrough = false;
    m_minimStyle = TablatureMinimStyle.NONE;
    m_symRepeat = TablatureSymbolRepeat.NEVER;
    m_onLines = true;
    m_showRests = false;
    m_stemsDown = true;
    m_stemsThrough = true;
    m_upsideDown = false;
    m_showTabFingering = false;
    m_useNumbers = true;
    m_showBackTied = true;
    m_fretUseTextStyle = false;
    m_fretTextStyle = TextStyleType.TAB_FRET_NUMBER;
    static s_presets = null;
    static s_fretFonts = [];
    static s_durationFonts = [];
    constructor() {
        // set reasonable defaults for type-specific members
        if (StaffType.s_durationFonts.length) {
            this.setDurationFontName(StaffType.s_durationFonts[0].displayName);
            this.setFretPresetIdx(0);
        }
    }
    static make(group, xml, name, lines, stpOff, lineDist, genClef, showBarLines, stemless, genTimeSig, genKeySig, showLedgerLines, invisible) {
        const st = new StaffType();
        st.m_group = group;
        st.m_xmlName = xml;
        st.m_name = name;
        st.m_lines = lines;
        st.m_stepOffset = stpOff;
        st.m_lineDistance = new Spatium(lineDist);
        st.m_genClef = genClef;
        st.m_showBarlines = showBarLines;
        st.m_stemless = stemless;
        st.m_genTimesig = genTimeSig;
        st.m_genKeysig = genKeySig;
        st.m_showLedgerLines = showLedgerLines;
        st.m_invisible = invisible;
        return st;
    }
    /** C++ tablature constructor of StaffType */
    static makeTab(xml, name, lines, stpOff, lineDist, genClef, showBarLines, stemless, genTimesig, durFontName, durFontSize, durFontUserY, genDur, fretFontUseTextStyle, fretFontName, fretFontSize, fretFontUserY, symRepeat, linesThrough, minimStyle, onLines, showRests, stemsDown, stemThrough, upsideDown, showTabFingering, useNumbers, showBackTied) {
        const st = new StaffType();
        st.m_group = StaffGroup.TAB;
        st.m_xmlName = xml;
        st.m_name = name;
        st.setLines(lines);
        st.setStepOffset(stpOff);
        st.setLineDistance(new Spatium(lineDist));
        st.setGenClef(genClef);
        st.setShowBarlines(showBarLines);
        st.setStemless(stemless);
        st.setGenTimesig(genTimesig);
        st.setGenKeysig(false);
        st.setDurationFontName(durFontName);
        st.setDurationFontSize(durFontSize);
        st.setDurationFontUserY(durFontUserY);
        st.setGenDurations(genDur);
        st.setFretUseTextStyle(fretFontUseTextStyle);
        if (fretFontUseTextStyle) {
            st.setFretTextStyle(TextStyleType.TAB_FRET_NUMBER);
        }
        else {
            st.setFretPreset(fretFontName);
            st.setFretFontSize(fretFontSize);
            st.setFretFontUserY(fretFontUserY);
        }
        st.setSymbolRepeat(symRepeat);
        st.setLinesThrough(linesThrough);
        st.setMinimStyle(minimStyle);
        st.setOnLines(onLines);
        st.setShowRests(showRests);
        st.setStemsDown(stemsDown);
        st.setStemsThrough(stemThrough);
        st.setUpsideDown(upsideDown);
        st.setShowTabFingering(showTabFingering);
        st.setUseNumbers(useNumbers);
        st.setShowBackTied(showBackTied);
        return st;
    }
    /** C++ operator== */
    equals(st) {
        let equal = true;
        equal &&= (this.m_group === st.m_group);
        equal &&= (this.m_xmlName === st.m_xmlName);
        equal &&= (this.m_name === st.m_name);
        equal &&= (this.m_userMag === st.m_userMag);
        equal &&= this.m_yoffset.equals(st.m_yoffset);
        equal &&= (this.m_small === st.m_small);
        equal &&= (this.m_invisible === st.m_invisible);
        equal &&= this.m_color.equals(st.m_color);
        equal &&= (this.m_lines === st.m_lines);
        equal &&= (this.m_stepOffset === st.m_stepOffset);
        equal &&= this.m_lineDistance.equals(st.m_lineDistance);
        equal &&= (this.m_showBarlines === st.m_showBarlines);
        equal &&= (this.m_showLedgerLines === st.m_showLedgerLines);
        equal &&= (this.m_stemless === st.m_stemless);
        equal &&= (this.m_genClef === st.m_genClef);
        equal &&= (this.m_genTimesig === st.m_genTimesig);
        equal &&= (this.m_genKeysig === st.m_genKeysig);
        equal &&= (this.m_noteHeadScheme === st.m_noteHeadScheme);
        equal &&= (this.m_durationFontSize === st.m_durationFontSize);
        equal &&= (this.m_durationFontUserY === st.m_durationFontUserY);
        equal &&= (this.m_fretFontSize === st.m_fretFontSize);
        equal &&= (this.m_fretFontUserY === st.m_fretFontUserY);
        equal &&= (this.m_genDurations === st.m_genDurations);
        equal &&= (this.m_linesThrough === st.m_linesThrough);
        equal &&= (this.m_minimStyle === st.m_minimStyle);
        equal &&= (this.m_symRepeat === st.m_symRepeat);
        equal &&= (this.m_onLines === st.m_onLines);
        equal &&= (this.m_showRests === st.m_showRests);
        equal &&= (this.m_stemsDown === st.m_stemsDown);
        equal &&= (this.m_stemsThrough === st.m_stemsThrough);
        equal &&= (this.m_upsideDown === st.m_upsideDown);
        equal &&= (this.m_showTabFingering === st.m_showTabFingering);
        equal &&= (this.m_useNumbers === st.m_useNumbers);
        equal &&= (this.m_showBackTied === st.m_showBackTied);
        equal &&= (this.m_durationBoxH === st.m_durationBoxH);
        equal &&= (this.m_durationBoxY === st.m_durationBoxY);
        equal &&= this.m_durationFont.equals(st.m_durationFont);
        equal &&= (this.m_durationFontIdx === st.m_durationFontIdx);
        equal &&= (this.m_durationYOffset === st.m_durationYOffset);
        equal &&= (this.m_durationGridYOffset === st.m_durationGridYOffset);
        equal &&= (this.m_fretBoxH === st.m_fretBoxH);
        equal &&= (this.m_deadFretBoxH === st.m_deadFretBoxH);
        equal &&= (this.m_fretBoxY === st.m_fretBoxY);
        equal &&= (this.m_deadFretBoxY === st.m_deadFretBoxY);
        equal &&= this.m_fretFont.equals(st.m_fretFont);
        equal &&= (this.m_fretFontInfo.family === st.m_fretFontInfo.family);
        equal &&= (this.m_fretYOffset === st.m_fretYOffset);
        equal &&= (this.m_fretUseTextStyle === st.m_fretUseTextStyle);
        equal &&= (this.m_fretTextStyle === st.m_fretTextStyle);
        equal &&= (this.m_fretPresetIdx === st.m_fretPresetIdx);
        return equal;
    }
    translatedGroupName() {
        return TConv.translatedUserNameStaffGroup(this.m_group);
    }
    clone() {
        const st = Object.create(StaffType.prototype);
        Object.assign(st, this);
        st.m_durationFont = this.m_durationFont.clone();
        st.m_fretFont = this.m_fretFont.clone();
        st.m_fretFontInfo = this.m_fretFontInfo.clone();
        return st;
    }
    setStyle(style) { this.m_style = style; }
    /** C++ StaffType::style() */
    style() { return this.m_style ?? DefaultStyle.defaultStyle(); }
    group() { return this.m_group; }
    setGroup(g) { this.m_group = g; }
    name() { return this.m_name; }
    xmlName() { return this.m_xmlName; }
    setName(v) { this.m_name = v; }
    setXmlName(v) { this.m_xmlName = v; }
    setLines(val) { this.m_lines = val; }
    lines() { return this.m_lines; }
    middleLine() { return this.m_lines - 1 - this.m_stepOffset; }
    bottomLine() { return (this.m_lines - 1) * 2; }
    setStepOffset(v) { this.m_stepOffset = v; }
    stepOffset() { return this.m_stepOffset; }
    setLineDistance(v) { this.m_lineDistance = v; }
    lineDistance() { return this.m_lineDistance; }
    setGenClef(v) { this.m_genClef = v; }
    genClef() { return this.m_genClef; }
    setShowBarlines(v) { this.m_showBarlines = v; }
    showBarlines() { return this.m_showBarlines; }
    userMag() { return this.m_userMag; }
    isSmall() { return this.m_small; }
    invisible() { return this.m_invisible; }
    color() { return this.m_color; }
    setUserMag(v) { this.m_userMag = v; }
    setSmall(v) { this.m_small = v; }
    setInvisible(v) { this.m_invisible = v; }
    setColor(v) { this.m_color = v; }
    yoffset() { return this.m_yoffset; }
    setYoffset(v) { this.m_yoffset = v; }
    setStemless(v) { this.m_stemless = v; }
    stemless() { return this.m_stemless; }
    genTimesig() { return this.m_genTimesig; }
    setGenTimesig(v) { this.m_genTimesig = v; }
    setGenKeysig(v) { this.m_genKeysig = v; }
    genKeysig() { return this.m_genKeysig; }
    setShowLedgerLines(v) { this.m_showLedgerLines = v; }
    showLedgerLines() { return this.m_showLedgerLines; }
    setNoteHeadScheme(s) { this.m_noteHeadScheme = s; }
    noteHeadScheme() { return this.m_noteHeadScheme; }
    spatium() {
        const style = this.style();
        return style.spatium() * (this.isSmall() ? style.styleD(Sid.smallStaffMag) : 1.0) * this.userMag();
    }
    // tablature
    durationFont() { return this.m_durationFont; }
    durationFontName() { return StaffType.s_durationFonts[this.m_durationFontIdx]?.displayName ?? ''; }
    durationFontSize() { return this.m_durationFontSize; }
    durationFontUserY() { return this.m_durationFontUserY; }
    setDurationFontUserY(v) { this.m_durationFontUserY = v; }
    fretFont() { return this.m_fretFont; }
    fretFontName() { return this.m_fretFontInfo.displayName; }
    fretFontSize() { return this.m_fretFontSize; }
    fretFontUserY() { return this.m_fretFontUserY; }
    setFretFontUserY(v) { this.m_fretFontUserY = v; }
    fretPresetIdx() { return this.m_fretPresetIdx; }
    deadFretBoxH() { return this.m_deadFretBoxH; }
    fretBoxH() { return this.m_fretBoxH; }
    deadFretFontYOffset() { return this.m_deadFretYOffset + this.m_fretFontUserY * this.defaultSpatium(); }
    durationGridYOffset() { return this.m_durationGridYOffset; }
    zeroBeamLevel() { return StaffType.s_durationFonts[this.m_durationFontIdx].zeroBeamLevel; }
    gridBeamWidth() { return StaffType.s_durationFonts[this.m_durationFontIdx].gridBeamWidth; }
    gridStemHeight() { return StaffType.s_durationFonts[this.m_durationFontIdx].gridStemHeight; }
    gridStemWidth() { return StaffType.s_durationFonts[this.m_durationFontIdx].gridStemWidth; }
    genDurations() { return this.m_genDurations; }
    setGenDurations(v) { this.m_genDurations = v; }
    linesThrough() { return this.m_linesThrough; }
    setLinesThrough(v) { this.m_linesThrough = v; }
    minimStyle() { return this.m_minimStyle; }
    setMinimStyle(v) { this.m_minimStyle = v; }
    symRepeat() { return this.m_symRepeat; }
    setSymbolRepeat(v) { this.m_symRepeat = v; }
    onLines() { return this.m_onLines; }
    showRests() { return this.m_showRests; }
    setShowRests(v) { this.m_showRests = v; }
    stemsDown() { return this.m_stemsDown; }
    setStemsDown(v) { this.m_stemsDown = v; }
    stemThrough() { return this.m_stemsThrough; }
    setStemsThrough(v) { this.m_stemsThrough = v; }
    upsideDown() { return this.m_upsideDown; }
    setUpsideDown(v) { this.m_upsideDown = v; }
    showTabFingering() { return this.m_showTabFingering; }
    setShowTabFingering(v) { this.m_showTabFingering = v; }
    useNumbers() { return this.m_useNumbers; }
    showBackTied() { return this.m_showBackTied; }
    setShowBackTied(v) { this.m_showBackTied = v; }
    fretUseTextStyle() { return this.m_fretUseTextStyle; }
    setFretUseTextStyle(v) { this.m_fretUseTextStyle = v; }
    fretTextStyle() { return this.m_fretTextStyle; }
    styleChanged() {
        if (!this.m_fretUseTextStyle) {
            return;
        }
        this.setFretTextStyle(this.m_fretTextStyle);
    }
    setOnLines(val) {
        this.m_onLines = val;
        this.setDurationMetrics();
        this.setFretMetrics();
    }
    setUseNumbers(val) {
        this.m_useNumbers = val;
        this.setFretMetrics();
    }
    setFretTextStyle(val) {
        this.m_fretTextStyle = val;
        this.m_fretFontInfo = new TablatureFretFont();
        this.m_fretFont = new Font();
        const ts = textStyle(this.m_fretTextStyle);
        for (const property of ts) {
            switch (property.type) {
                case TextStylePropertyType.FontFace:
                    {
                        const fontName = this.style().styleSt(property.sid);
                        this.m_fretFontInfo.family = fontName;
                        this.m_fretFont.setFamily(fontName, FontType.Tablature);
                    }
                    break;
                case TextStylePropertyType.FontSize:
                    {
                        const fontSize = this.style().styleD(property.sid);
                        this.setFretFontSize(fontSize);
                    }
                    break;
                case TextStylePropertyType.Offset:
                    {
                        const offset = this.style().styleV(property.sid);
                        this.setFretFontUserY(offset.y());
                    }
                    break;
                case TextStylePropertyType.FontStyle:
                    {
                        const fStyle = this.style().styleV(property.sid);
                        this.m_fretFont.setBold(!!(fStyle & FontStyle.Bold));
                        this.m_fretFont.setItalic(!!(fStyle & FontStyle.Italic));
                        this.m_fretFont.setUnderline(!!(fStyle & FontStyle.Underline));
                        this.m_fretFont.setStrike(!!(fStyle & FontStyle.Strike));
                    }
                    break;
                default:
                    continue;
            }
        }
        this.setFretMetrics();
    }
    setFretPresetIdx(idx) {
        // Clear all previous formatting
        this.m_fretFont = new Font();
        if (idx >= StaffType.s_fretFonts.length) {
            this.m_fretPresetIdx = 0;
            this.m_fretFontInfo = StaffType.s_fretFonts[0].clone();
        }
        else {
            this.m_fretPresetIdx = idx;
            this.m_fretFontInfo = StaffType.s_fretFonts[idx].clone();
        }
        this.m_fretFont.setFamily(this.m_fretFontInfo.family, FontType.Tablature);
        this.setFretFontSize(this.m_fretFontInfo.defSize);
        this.setFretFontUserY(this.m_fretFontInfo.defYOffset);
        this.setFretMetrics();
    }
    setFretPreset(name) {
        let locName = name;
        // convert old names for two built-in fonts which have changed of name
        if (name === 'MuseScore Tab Late Renaiss') {
            locName = 'MuseScore Phalèse';
        }
        let idx = 0;
        for (idx = 0; idx < StaffType.s_fretFonts.length; idx++) {
            if (StaffType.s_fretFonts[idx].displayName === locName) {
                break;
            }
        }
        this.setFretPresetIdx(idx);
    }
    /** checks whether the internally computed metrics are is still valid and re-computes them, if not */
    setDurationMetrics() {
        if (!StaffType.s_durationFonts.length) {
            return;
        }
        // FontMetrics returns results unreliably rounded to integral pixels;
        // use a scaled up font and then scale computed values down
        const font = this.durationFont().clone();
        font.setPointSizeF(this.m_durationFontSize);
        const fm = new FontMetrics(font);
        const txt = StaffType.s_durationFonts[this.m_durationFontIdx].displayValue.join('');
        const bb = fm.tightBoundingRect(txt);
        // raise symbols by a default margin and, if marks are above lines, by half the line distance
        // (converted from spatium units to raster units)
        this.m_durationGridYOffset = (TAB_DEFAULT_DUR_YOFFS - (this.m_onLines ? 0.0 : this.lineDistance().val() * 0.5)) * this.defaultSpatium();
        // this is the bottomest point of any duration sign
        this.m_durationYOffset = this.m_durationGridYOffset;
        // move symbols so that the lowest margin 'sits' on the base line:
        // move down by the whole part above (negative) the base line
        // ( -bb.y() ) then up by the whole height ( -bb.height() )
        this.m_durationYOffset -= (bb.height() + bb.y()) / 100.0;
        this.m_durationBoxH = bb.height() / 100.0;
        this.m_durationBoxY = this.m_durationGridYOffset - bb.height() / 100.0;
    }
    setFretMetrics() {
        if (!StaffType.s_fretFonts.length) {
            return;
        }
        const fm = new FontMetrics(this.fretFont());
        let bb;
        // compute vertical displacement
        if (this.m_useNumbers) {
            // compute total height of used characters
            let txt = '';
            for (let idx = 0; idx < 10; idx++) { // use only first 10 digits
                txt += this.m_fretFontInfo.displayDigit[idx];
            }
            bb = fm.tightBoundingRect(txt);
            // for numbers: centre on '0': move down by the whole part above (negative)
            // the base line ( -bb.y() ) then up by half the whole height ( -bb.height()/2 )
            const bx = fm.tightBoundingRect(this.m_fretFontInfo.displayDigit[0]);
            this.m_fretYOffset = -(bx.y() + bx.height() / 2.0);
        }
        else {
            // compute total height of used characters
            const txt = this.m_fretFontInfo.displayLetter.slice(0, NUM_OF_LETTERFRETS).join('');
            bb = fm.tightBoundingRect(txt);
            // for letters: centre on the 'a' ascender, by moving down half of the part above the base line in bx
            const bx = fm.tightBoundingRect(this.m_fretFontInfo.displayLetter[0]);
            this.m_fretYOffset = -bx.y() / 2.0;
        }
        // Calculate position for dead fret marks - these must be centred separately based on their glyph
        const deadBb = fm.tightBoundingRect(this.m_fretFontInfo.xChar);
        const lineThickness = this.style().styleS(Sid.staffLineWidth).val() * this.defaultSpatium() * 0.5;
        this.m_deadFretYOffset = -deadBb.y() / 2.0 + lineThickness;
        // if on string, we are done; if between strings, raise by half line distance
        if (!this.m_onLines) {
            const lineAdj = this.lineDistance().val() * this.defaultSpatium() * 0.5;
            this.m_fretYOffset -= lineAdj;
            this.m_deadFretYOffset -= lineAdj;
        }
        // from _fretYOffset, compute _fretBoxH and _fretBoxY
        this.m_fretBoxH = bb.height();
        this.m_fretBoxY = bb.y() + this.m_fretYOffset;
        this.m_deadFretBoxH = deadBb.height();
        this.m_deadFretBoxY = deadBb.y() + this.m_deadFretYOffset;
    }
    setDurationFontName(name) {
        let idx;
        for (idx = 0; idx < StaffType.s_durationFonts.length; idx++) {
            if (StaffType.s_durationFonts[idx].displayName === name) {
                break;
            }
        }
        if (idx >= StaffType.s_durationFonts.length) {
            idx = 0; // if name not found, use first font
        }
        if (!StaffType.s_durationFonts.length) {
            return;
        }
        this.m_durationFont.setFamily(StaffType.s_durationFonts[idx].family, FontType.Tablature);
        this.m_durationFontIdx = idx;
        this.setDurationMetrics();
    }
    defaultSpatium() {
        return DefaultStyle.baseStyle().styleD(Sid.spatium);
    }
    durationBoxH() {
        if (!this.m_genDurations && !this.m_stemless) {
            return 0.0;
        }
        return this.m_durationBoxH;
    }
    durationBoxY() {
        if (!this.m_genDurations && !this.m_stemless) {
            return 0.0;
        }
        return this.m_durationBoxY + this.m_durationFontUserY * this.defaultSpatium();
    }
    durationFontYOffset() {
        return this.m_durationYOffset + this.m_durationFontUserY * this.defaultSpatium();
    }
    fretBoxY() {
        return this.m_fretBoxY + this.m_fretFontUserY * this.defaultSpatium();
    }
    deadFretBoxY() {
        return this.m_deadFretBoxY + this.m_fretFontUserY * this.defaultSpatium();
    }
    fretMaskH() {
        return this.m_lineDistance.val() * this.defaultSpatium();
    }
    fretMaskY() {
        return (this.m_onLines ? -0.5 : -1.0) * this.m_lineDistance.val() * this.defaultSpatium();
    }
    fretFontYOffset() {
        return this.m_fretYOffset + this.m_fretFontUserY * this.defaultSpatium();
    }
    setDurationFontSize(val) {
        this.m_durationFontSize = val;
        this.m_durationFont.setPointSizeF(val);
        this.setDurationMetrics();
    }
    setFretFontSize(val) {
        this.m_fretFontSize = val;
        this.m_fretFont.setPointSizeF(val);
        this.setFretMetrics();
    }
    /** construct the text string for a given fret */
    fretString(fret, string, deadNote) {
        const unknownFret = '?';
        if (fret === INVALID_FRET_INDEX) {
            return unknownFret;
        }
        if (deadNote) {
            return this.m_fretFontInfo.xChar;
        }
        else {
            const { prefix: text, hasFret } = this.tabBassStringPrefix(string);
            if (!hasFret) { // if the notation does not allow to fret this string,
                return text; // return the prefix only
            }
            // otherwise, add to prefix the relevant digit/letter string
            return text
                + (this.m_useNumbers
                    ? (fret >= NUM_OF_DIGITFRETS ? unknownFret : this.m_fretFontInfo.displayDigit[fret])
                    : (fret >= NUM_OF_LETTERFRETS ? unknownFret : this.m_fretFontInfo.displayLetter[fret]));
        }
    }
    /** construct the text string for a given duration */
    durationString(type, dots) {
        const font = StaffType.s_durationFonts[this.m_durationFontIdx];
        let s = font.displayValue[type] ?? '';
        for (let count = 0; count < dots; count++) {
            s += font.displayDot;
        }
        return s;
    }
    /**
     * returns the prefix identifying a bass string in TAB's (possibly empty) and whether the notation allows
     * to express a fret number (C++ out-param hasFret)
     */
    tabBassStringPrefix(strg) {
        const bassStrgIdx = (strg >= this.m_lines ? strg - this.m_lines + 1 : 0);
        if (this.m_useNumbers) {
            // if above the max bass string which can be fretted with number notation
            // return a number with the string index
            if (bassStrgIdx > NUM_OF_BASSSTRINGS_WITH_NUMBER) {
                return { prefix: this.m_fretFontInfo.displayDigit[strg + 1], hasFret: false };
            }
            // if a frettable bass string, return an empty string
            return { prefix: '', hasFret: true };
        }
        else {
            // bass string notation
            // if above the max bass string which can be fretted with letter notation
            // return a number with the bass string index itself
            if (bassStrgIdx > NUM_OF_BASSSTRINGS_WITH_LETTER) {
                return { prefix: this.m_fretFontInfo.displayDigit[bassStrgIdx - 1], hasFret: false };
            }
            // if a frettable bass string, return a character with the relevant num. of slashes;
            // note that the number of slashes is bassStrgIdx-1 (1st bass has no slash)
            // and slashChar[] is 0-based (slashChar[0] => 1 slash, ...), whence the -2
            const prefix = bassStrgIdx > 1 ? this.m_fretFontInfo.slashChar[bassStrgIdx - 2] : '';
            return { prefix, hasFret: true };
        }
    }
    /**
     * in TAB's, returns the number of ledgerlines needed by bass lines in some TAB styles.
     * Returns 0 if staff is not a TAB, if a TAB but style does not use ledger lines
     * or ledger lines do not apply to the given string.
     */
    numOfTabLedgerLines(string) {
        if (this.m_group !== StaffGroup.TAB || !this.m_useNumbers) {
            return 0;
        }
        const numOfLedgers = string < 0 ? -string : string - this.m_lines + 1;
        return numOfLedgers >= 1 && numOfLedgers <= NUM_OF_BASSSTRINGS_WITH_NUMBER ? numOfLedgers : 0;
    }
    /** returns the string ordinal in visual order (top to down) from a string ordinal in physical order */
    physStringToVisual(strg) {
        if (strg < 0) { // if above top string, return top string
            strg = 0;
        }
        // if TAB upside down, flip around top line
        return this.m_upsideDown ? this.m_lines - 1 - strg : strg;
    }
    visualStringToPhys(line) {
        // if TAB upside down, reverse string number
        line = (this.m_upsideDown ? this.m_lines - 1 - line : line);
        if (line < 0) { // if above top string, reduce to top string
            line = 0;
        }
        return line;
    }
    /**
     * returns the string Y offset (sp, relative to the staff top line) from a string ordinal in physical order:
     * manages upsideDown and extra bass strings.
     */
    physStringToYOffset(strg) {
        let yOffset = strg; // the y offset of the visual string, as a multiple of line distance
        if (yOffset < 0) { // if above top physical string, limit to top string
            yOffset = 0;
        }
        if (yOffset >= this.m_lines) { // if physical string 'below' tab lines,
            yOffset = this.m_lines; // reduce to first string 'below' tab body
            if (!this.m_useNumbers) { // with letters, add some space for the slashes ascender
                yOffset = this.m_onLines ? this.m_lines : this.m_lines + STAFFTYPE_TAB_BASSSLASH_YOFFSET;
            }
        }
        // if TAB upside down, flip around top line
        yOffset = this.m_upsideDown ? (this.m_lines - 1) - yOffset : yOffset;
        return yOffset * this.m_lineDistance.val();
    }
    /** C++ StaffType::readTabConfigFile() with the content of fonts/fonts_tablature.xml */
    static readTabConfig(xml) {
        StaffType.s_durationFonts = [];
        StaffType.s_fretFonts = [];
        StaffType.s_presets = null;
        const e = new XmlReader(xml);
        while (e.readNextStartElement()) {
            if (e.name() === 'museScore') {
                const version = e.attribute('version');
                const sl = version.split('.');
                const mscVersion = sl.length === 2 ? parseInt(sl[0], 10) * 100 + parseInt(sl[1], 10) : 0;
                while (e.readNextStartElement()) {
                    const tag = e.name();
                    if (tag === 'fretFont') {
                        const ff = new TablatureFretFont();
                        if (ff.read(e, mscVersion)) {
                            StaffType.s_fretFonts.push(ff);
                        }
                        else {
                            continue;
                        }
                    }
                    else if (tag === 'durationFont') {
                        const df = new TablatureDurationFont();
                        if (df.read(e, mscVersion)) {
                            StaffType.s_durationFonts.push(df);
                        }
                        else {
                            continue;
                        }
                    }
                    else {
                        e.unknown();
                    }
                }
                return true;
            }
        }
        return false;
    }
    isTabStaff() { return this.m_group === StaffGroup.TAB; }
    isDrumStaff() { return this.m_group === StaffGroup.PERCUSSION; }
    isSimpleTabStaff() { return this.isTabStaff() && !this.m_genDurations && this.m_stemless; }
    isCommonTabStaff() { return this.isTabStaff() && !this.isSimpleTabStaff(); }
    isHiddenElementOnTab(commonTabStyle, simpleTabStyle) {
        if (!this.m_style) {
            return false;
        }
        return (this.isCommonTabStaff() && !this.m_style.styleB(commonTabStyle))
            || (this.isSimpleTabStaff() && !this.m_style.styleB(simpleTabStyle));
    }
    // presets
    /** the display names of the tablature fonts (durations or frets) */
    static tabFontNames(bDuration) {
        return bDuration ? StaffType.s_durationFonts.map(f => f.displayName) : StaffType.s_fretFonts.map(f => f.displayName);
    }
    /** C++ tabFontData(): the default size and y offset of a tablature font; null if idx is not valid */
    static tabFontData(bDuration, idx) {
        if (bDuration) {
            if (idx >= 0 && idx < StaffType.s_durationFonts.length) {
                const f = StaffType.s_durationFonts[idx];
                return { size: f.defSize, yOffset: f.defYOffset };
            }
        }
        else {
            const f = idx >= 0 && idx < StaffType.s_fretFonts.length ? StaffType.s_fretFonts[idx] : new TablatureFretFont();
            return { size: f.defSize, yOffset: f.defYOffset };
        }
        return null;
    }
    static presets() {
        if (!StaffType.s_presets) {
            const P = StaffGroup.PERCUSSION;
            const S = StaffGroup.STANDARD;
            const M = TablatureMinimStyle;
            const R = TablatureSymbolRepeat;
            // keep in sync with enum class StaffTypes
            StaffType.s_presets = [
                //            group, xml-name,  human-readable-name, lin stpOff dist clef  bars  stmless time key   ledger invis
                StaffType.make(S, 'stdNormal', 'Standard', 5, 0, 1, true, true, false, true, true, true, false),
                StaffType.make(P, 'perc1Line', 'Perc. 1 line', 1, 0, 1, true, true, false, true, false, true, false),
                StaffType.make(P, 'perc2Line', 'Perc. 2 lines', 2, 0, 1, true, true, false, true, false, true, false),
                StaffType.make(P, 'perc3Line', 'Perc. 3 lines', 3, 0, 1, true, true, false, true, false, true, false),
                StaffType.make(P, 'perc5Line', 'Perc. 5 lines', 5, 0, 1, true, true, false, true, false, true, false),
                //                 xml-name, human-readable-name, lin stpOff dist clef bars stemless time, duration font, size off genDur textStyle fret font, size off, duration symbol repeat, thru, minim style, onLin rests stmDn stmThr upsDn sTFing nums bkTied
                StaffType.makeTab('tab6StrSimple', 'Tab. 6-str. simple', 6, 0, 1.5, true, true, true, false, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.NONE, true, false, true, false, false, false, true, false),
                StaffType.makeTab('tab6StrCommon', 'Tab. 6-str. common', 6, 0, 1.5, true, true, false, true, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.SHORTER, true, true, true, false, false, true, true, true),
                StaffType.makeTab('tab6StrFull', 'Tab. 6-str. full', 6, 0, 1.5, true, true, false, true, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.SLASHED, true, true, true, true, false, true, true, true),
                StaffType.makeTab('tab4StrSimple', 'Tab. 4-str. simple', 4, 0, 1.5, true, true, true, false, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.NONE, true, false, true, false, false, false, true, false),
                StaffType.makeTab('tab4StrCommon', 'Tab. 4-str. common', 4, 0, 1.5, true, true, false, true, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.SHORTER, true, true, true, false, false, true, true, true),
                StaffType.makeTab('tab4StrFull', 'Tab. 4-str. full', 4, 0, 1.5, true, true, false, true, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.SLASHED, true, true, true, true, false, true, true, true),
                StaffType.makeTab('tab5StrSimple', 'Tab. 5-str. simple', 5, 0, 1.5, true, true, true, false, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.NONE, true, false, true, false, false, false, true, false),
                StaffType.makeTab('tab5StrCommon', 'Tab. 5-str. common', 5, 0, 1.5, true, true, false, true, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.SHORTER, true, true, true, false, false, true, true, true),
                StaffType.makeTab('tab5StrFull', 'Tab. 5-str. full', 5, 0, 1.5, true, true, false, true, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.SLASHED, true, true, true, true, false, true, true, true),
                StaffType.makeTab('tabUkulele', 'Tab. ukulele', 4, 0, 1.5, true, true, false, true, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.SHORTER, true, true, true, false, false, true, true, true),
                StaffType.makeTab('tabBalajka', 'Tab. balalaika', 3, 0, 1.5, true, true, false, true, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.SHORTER, true, true, true, false, false, true, true, true),
                StaffType.makeTab('tabDulcimer', 'Tab. dulcimer', 3, 0, 1.5, true, true, false, true, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.SHORTER, true, true, true, false, true, true, true, true),
                StaffType.makeTab('tab6StrItalian', 'Tab. 6-str. Italian', 6, 0, 1.5, false, true, true, true, 'MuseScore Tab Italian', 15, 0, true, false, 'MuseScore Tab Renaiss', 10, 0, R.NEVER, true, M.NONE, true, true, false, false, true, false, true, false),
                StaffType.makeTab('tab6StrFrench', 'Tab. 6-str. French', 6, 0, 1.5, false, true, true, true, 'MuseScore Tab French', 15, 0, true, false, 'MuseScore Tab Renaiss', 10, 0, R.NEVER, true, M.NONE, false, false, false, false, false, false, false, false),
                StaffType.makeTab('tab7StrCommon', 'Tab. 7-str. common', 7, 0, 1.5, true, true, false, true, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.SHORTER, true, true, true, false, false, true, true, true),
                StaffType.makeTab('tab8StrCommon', 'Tab. 8-str. common', 8, 0, 1.5, true, true, false, true, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.SHORTER, true, true, true, false, false, true, true, true),
                StaffType.makeTab('tab9StrCommon', 'Tab. 9-str. common', 9, 0, 1.5, true, true, false, true, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.SHORTER, true, true, true, false, false, true, true, true),
                StaffType.makeTab('tab10StrCommon', 'Tab. 10-str. common', 10, 0, 1.5, true, true, false, true, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.SHORTER, true, true, true, false, false, true, true, true),
                StaffType.makeTab('tab7StrSimple', 'Tab. 7-str. simple', 7, 0, 1.5, true, true, true, false, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.NONE, true, false, true, false, false, false, true, false),
                StaffType.makeTab('tab8StrSimple', 'Tab. 8-str. simple', 8, 0, 1.5, true, true, true, false, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.NONE, true, false, true, false, false, false, true, false),
                StaffType.makeTab('tab9StrSimple', 'Tab. 9-str. simple', 9, 0, 1.5, true, true, true, false, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.NONE, true, false, true, false, false, false, true, false),
                StaffType.makeTab('tab10StrSimple', 'Tab. 10-str. simple', 10, 0, 1.5, true, true, true, false, 'MuseScore Tab Modern', 15, 0, false, true, 'MuseScore Tab Sans', 9, 0, R.NEVER, false, M.NONE, true, false, true, false, false, false, true, false),
            ];
        }
        return StaffType.s_presets;
    }
    static preset(idx) {
        const p = StaffType.presets();
        return p[idx] ?? p[0];
    }
    static presetFromXmlName(xmlName) {
        return StaffType.presets().find(p => p.xmlName() === xmlName) ?? null;
    }
    static getDefaultPreset(grp) {
        const defaultPreset = [StaffTypes.STANDARD, StaffTypes.PERC_5LINE, StaffTypes.TAB_6COMMON];
        return StaffType.presets()[defaultPreset[grp]];
    }
}
export class StaffTypeList {
    m_firstStaffType = new StaffType();
    m_staffTypeChanges = new SortedMap();
    uniqueStaffType() { return this.m_staffTypeChanges.empty(); }
    staffTypeChanges() { return this.m_staffTypeChanges; }
    isStaffTypeStartFrom(tick) { return this.m_staffTypeChanges.has(tick.ticks()); }
    /** the start and end tick of the staff type at tick (end -1: to the end of the score) */
    staffTypeRange(tick) {
        if (tick.negative()) {
            return [-1, -1];
        }
        const i = this.m_staffTypeChanges.upperBound(tick.ticks());
        const end = i === this.m_staffTypeChanges.size() ? -1 : this.m_staffTypeChanges.keyAt(i);
        const start = i === 0 ? 0 : this.m_staffTypeChanges.keyAt(i - 1);
        return [start, end];
    }
    staffType(tick) {
        if (tick.negative()) {
            return new StaffType();
        }
        if (this.m_staffTypeChanges.empty()) {
            return this.m_firstStaffType;
        }
        const i = this.m_staffTypeChanges.upperBound(tick.ticks());
        if (i === 0) {
            return this.m_firstStaffType;
        }
        return this.m_staffTypeChanges.valueAt(i - 1);
    }
    setStaffType(tick, st) {
        const nst = st.clone();
        if (tick.isZero()) {
            this.m_firstStaffType = nst;
            return nst;
        }
        this.m_staffTypeChanges.set(tick.ticks(), nst);
        return nst;
    }
    removeStaffType(tick) {
        if (!this.m_staffTypeChanges.has(tick.ticks())) {
            return false;
        }
        this.m_staffTypeChanges.erase(tick.ticks());
        return true;
    }
    all() { return [this.m_firstStaffType, ...this.m_staffTypeChanges.values()]; }
}
