/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/importexport/guitarpro/internal/continiouselementsbuilder.h/.cpp
 */
import { Factory } from '../../../engraving/dom/factory.js';
import { HairpinType } from '../../../engraving/dom/hairpin.js';
import { OttavaType } from '../../../engraving/dom/ottava.js';
import { scoreDummy } from '../../../engraving/compat/dummyelement.js';
import { ElementType, TrillType, VibratoType } from '../../../engraving/types/types.js';
export var ContiniousElementsBuilderImportType;
(function (ContiniousElementsBuilderImportType) {
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["NONE"] = 0] = "NONE";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["LET_RING"] = 1] = "LET_RING";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["PALM_MUTE"] = 2] = "PALM_MUTE";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["WHAMMY_BAR"] = 3] = "WHAMMY_BAR";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["RASGUEADO"] = 4] = "RASGUEADO";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["PICK_SCRAPE"] = 5] = "PICK_SCRAPE";
    /// harmonics
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["HARMONIC_ARTIFICIAL"] = 6] = "HARMONIC_ARTIFICIAL";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["HARMONIC_PINCH"] = 7] = "HARMONIC_PINCH";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["HARMONIC_TAP"] = 8] = "HARMONIC_TAP";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["HARMONIC_SEMI"] = 9] = "HARMONIC_SEMI";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["HARMONIC_FEEDBACK"] = 10] = "HARMONIC_FEEDBACK";
    /// ottavas
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["OTTAVA_MA15"] = 11] = "OTTAVA_MA15";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["OTTAVA_VA8"] = 12] = "OTTAVA_VA8";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["OTTAVA_VB8"] = 13] = "OTTAVA_VB8";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["OTTAVA_MB15"] = 14] = "OTTAVA_MB15";
    /// trill
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["TRILL"] = 15] = "TRILL";
    /// hammer on / pull off
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["HAMMER_ON_PULL_OFF"] = 16] = "HAMMER_ON_PULL_OFF";
    /// hairpin
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["HAIRPIN_CRESCENDO"] = 17] = "HAIRPIN_CRESCENDO";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["HAIRPIN_DIMINUENDO"] = 18] = "HAIRPIN_DIMINUENDO";
    /// vibrato
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["VIBRATO_LEFT_HAND_SLIGHT"] = 19] = "VIBRATO_LEFT_HAND_SLIGHT";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["VIBRATO_LEFT_HAND_WIDE"] = 20] = "VIBRATO_LEFT_HAND_WIDE";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["VIBRATO_W_TREM_BAR_SLIGHT"] = 21] = "VIBRATO_W_TREM_BAR_SLIGHT";
    ContiniousElementsBuilderImportType[ContiniousElementsBuilderImportType["VIBRATO_W_TREM_BAR_WIDE"] = 22] = "VIBRATO_W_TREM_BAR_WIDE";
})(ContiniousElementsBuilderImportType || (ContiniousElementsBuilderImportType = {}));
export var ContiniousElementsBuilderVibratoSubType;
(function (ContiniousElementsBuilderVibratoSubType) {
    ContiniousElementsBuilderVibratoSubType[ContiniousElementsBuilderVibratoSubType["LEFT_HAND_SLIGHT"] = 0] = "LEFT_HAND_SLIGHT";
    ContiniousElementsBuilderVibratoSubType[ContiniousElementsBuilderVibratoSubType["LEFT_HAND_WIDE"] = 1] = "LEFT_HAND_WIDE";
    ContiniousElementsBuilderVibratoSubType[ContiniousElementsBuilderVibratoSubType["W_TREM_BAR_SLIGHT"] = 2] = "W_TREM_BAR_SLIGHT";
    ContiniousElementsBuilderVibratoSubType[ContiniousElementsBuilderVibratoSubType["W_TREM_BAR_WIDE"] = 3] = "W_TREM_BAR_WIDE";
})(ContiniousElementsBuilderVibratoSubType || (ContiniousElementsBuilderVibratoSubType = {}));
export var ContiniousElementsBuilderHarmonicMarkSubType;
(function (ContiniousElementsBuilderHarmonicMarkSubType) {
    ContiniousElementsBuilderHarmonicMarkSubType[ContiniousElementsBuilderHarmonicMarkSubType["ARTIFICIAL"] = 0] = "ARTIFICIAL";
    ContiniousElementsBuilderHarmonicMarkSubType[ContiniousElementsBuilderHarmonicMarkSubType["PINCH"] = 1] = "PINCH";
    ContiniousElementsBuilderHarmonicMarkSubType[ContiniousElementsBuilderHarmonicMarkSubType["TAP"] = 2] = "TAP";
    ContiniousElementsBuilderHarmonicMarkSubType[ContiniousElementsBuilderHarmonicMarkSubType["SEMI"] = 3] = "SEMI";
    ContiniousElementsBuilderHarmonicMarkSubType[ContiniousElementsBuilderHarmonicMarkSubType["FEEDBACK"] = 4] = "FEEDBACK";
})(ContiniousElementsBuilderHarmonicMarkSubType || (ContiniousElementsBuilderHarmonicMarkSubType = {}));
var ContiniousElementState;
(function (ContiniousElementState) {
    ContiniousElementState[ContiniousElementState["UNDEFINED"] = -1] = "UNDEFINED";
    ContiniousElementState[ContiniousElementState["CHORD_NO_ELEMENT"] = 0] = "CHORD_NO_ELEMENT";
    ContiniousElementState[ContiniousElementState["CONTINUE_CURRENT_LINE"] = 1] = "CONTINUE_CURRENT_LINE";
    ContiniousElementState[ContiniousElementState["REST_BREAK"] = 2] = "REST_BREAK";
    ContiniousElementState[ContiniousElementState["REST_CONTINUE"] = 3] = "REST_CONTINUE";
    ContiniousElementState[ContiniousElementState["CREATE_NEW_ITEM"] = 4] = "CREATE_NEW_ITEM";
    ContiniousElementState[ContiniousElementState["ELEMENT_ON_REST"] = 5] = "ELEMENT_ON_REST";
})(ContiniousElementState || (ContiniousElementState = {}));
const ImportType = ContiniousElementsBuilderImportType;
function muTypeFromImportType(importType) {
    switch (importType) {
        case ImportType.LET_RING:
            return ElementType.LET_RING;
        case ImportType.PALM_MUTE:
            return ElementType.PALM_MUTE;
        case ImportType.WHAMMY_BAR:
            return ElementType.WHAMMY_BAR;
        case ImportType.RASGUEADO:
            return ElementType.RASGUEADO;
        case ImportType.PICK_SCRAPE:
            return ElementType.PICK_SCRAPE;
        case ImportType.HARMONIC_ARTIFICIAL:
        case ImportType.HARMONIC_PINCH:
        case ImportType.HARMONIC_TAP:
        case ImportType.HARMONIC_SEMI:
        case ImportType.HARMONIC_FEEDBACK:
            return ElementType.HARMONIC_MARK;
        case ImportType.OTTAVA_MA15:
        case ImportType.OTTAVA_VA8:
        case ImportType.OTTAVA_VB8:
        case ImportType.OTTAVA_MB15:
            return ElementType.OTTAVA;
        case ImportType.TRILL:
            return ElementType.TRILL;
        case ImportType.HAMMER_ON_PULL_OFF:
            return ElementType.HAMMER_ON_PULL_OFF;
        case ImportType.HAIRPIN_CRESCENDO:
        case ImportType.HAIRPIN_DIMINUENDO:
            return ElementType.HAIRPIN;
        case ImportType.VIBRATO_LEFT_HAND_SLIGHT:
        case ImportType.VIBRATO_LEFT_HAND_WIDE:
        case ImportType.VIBRATO_W_TREM_BAR_SLIGHT:
        case ImportType.VIBRATO_W_TREM_BAR_WIDE:
            return ElementType.VIBRATO;
        case ImportType.NONE:
            return ElementType.INVALID;
    }
    return ElementType.INVALID;
}
function harmonicText(type) {
    switch (type) {
        case ImportType.HARMONIC_ARTIFICIAL: return 'AH';
        case ImportType.HARMONIC_PINCH: return 'PH';
        case ImportType.HARMONIC_TAP: return 'TH';
        case ImportType.HARMONIC_SEMI: return 'SH';
        case ImportType.HARMONIC_FEEDBACK: return 'Fdbk';
        default:
            break;
    }
    console.error('wrong harmonic type');
    return '';
}
function vibratoTypeFromImportType(type) {
    switch (type) {
        case ImportType.VIBRATO_LEFT_HAND_SLIGHT: return VibratoType.GUITAR_VIBRATO;
        case ImportType.VIBRATO_LEFT_HAND_WIDE: return VibratoType.GUITAR_VIBRATO_WIDE;
        case ImportType.VIBRATO_W_TREM_BAR_SLIGHT: return VibratoType.VIBRATO_SAWTOOTH;
        case ImportType.VIBRATO_W_TREM_BAR_WIDE: return VibratoType.VIBRATO_SAWTOOTH_WIDE;
        default:
            break;
    }
    console.error('wrong vibrato type');
    return VibratoType.GUITAR_VIBRATO;
}
function ottavaType(type) {
    switch (type) {
        case ImportType.OTTAVA_VA8: return [true, OttavaType.OTTAVA_8VA];
        case ImportType.OTTAVA_VB8: return [true, OttavaType.OTTAVA_8VB];
        case ImportType.OTTAVA_MA15: return [true, OttavaType.OTTAVA_15MA];
        case ImportType.OTTAVA_MB15: return [true, OttavaType.OTTAVA_15MB];
        default:
            return [false, OttavaType.OTTAVA_8VA];
    }
}
/// whenever the continious line elements should end on rest or rest should be included in it
function shouldSplitByRests(muType) {
    switch (muType) {
        case ElementType.PICK_SCRAPE:
        case ElementType.TRILL:
        case ElementType.HARMONIC_MARK:
        case ElementType.VIBRATO:
        case ElementType.HAMMER_ON_PULL_OFF:
            return true;
        default:
            return false;
    }
}
function getOrCreate(map, key, create) {
    let v = map.get(key);
    if (v === undefined) {
        v = create();
        map.set(key, v);
    }
    return v;
}
function searchEndChord(startChord) {
    let nextCr = null;
    if (startChord.isGrace()) {
        //! this case when start note is a grace note so end note can be next note in grace notes
        //! or parent note of grace notes
        const parentGrace = startChord.parent();
        const graces = parentGrace.graceNotes();
        const i = graces.indexOf(startChord);
        if (i < 0) {
            nextCr = null;
        }
        else if (i + 1 === graces.length) {
            nextCr = parentGrace;
        }
        else {
            nextCr = graces[i + 1];
        }
    }
    else {
        nextCr = startChord.segment().next1().nextChordRest(startChord.track());
        if (!nextCr) {
            return null;
        }
        if (nextCr.isChord() && nextCr.graceNotes().length) {
            nextCr = nextCr.graceNotes()[0];
        }
    }
    return (nextCr && nextCr.isChord()) ? nextCr : null;
}
export class ContiniousElementsBuilder {
    static ImportType = ContiniousElementsBuilderImportType;
    static VibratoSubType = ContiniousElementsBuilderVibratoSubType;
    static HarmonicMarkSubType = ContiniousElementsBuilderHarmonicMarkSubType;
    m_elementsByType = new Map();
    m_lastImportTypes = new Map();
    m_spannersWithoutEndElement = new Map();
    m_elementsToAddToScore = new Map();
    m_orderedAddedElements = [];
    m_score;
    constructor(score) {
        this.m_score = score;
    }
    elementToAdd(track, type) {
        const byType = getOrCreate(this.m_elementsToAddToScore, track, () => new Map());
        return getOrCreate(byType, type, () => ({ elements: [], endedOnRest: false }));
    }
    /**
     * Making the current element of continious type (octave, let ring, trill etc.. inherited from SLine) longer or starting a new one
     *
     * @param cr ChordRest to which element will be added
     * @param muType type from MU
     * @param importType type of imported element
     * @param elemExists indicates if element exists in imported file on current beat
     * @param subType is used when elements of same MU type with different subtypes can overlap each other (ex, vibrato)
     */
    buildContiniousElement(cr, muType, importType, elemExists, subType = 0) {
        const setStartCR = (elem, cr) => {
            elem.setTick(cr.tick());
            elem.setStartElement(cr);
        };
        const setEndCR = (elem, cr) => {
            elem.setTick2(cr.endTick());
            elem.setEndElement(cr);
        };
        const splitByRests = shouldSplitByRests(muType);
        const track = cr.track();
        const elements = getOrCreate(this.m_elementsByType, importType, () => []);
        while (elements.length < track + 1) {
            elements.push(null);
        }
        const lastTypes = getOrCreate(getOrCreate(this.m_lastImportTypes, muType, () => new Map()), track, () => new Map());
        let lastTypeForTrack = lastTypes.get(subType) ?? ImportType.NONE;
        const setLastTypeForTrack = (t) => {
            lastTypeForTrack = t;
            lastTypes.set(subType, t);
        };
        const state = this.calculateState(cr.isRest(), elemExists, splitByRests, lastTypeForTrack !== importType);
        /// handling the continious element according to its state
        switch (state) {
            case ContiniousElementState.CHORD_NO_ELEMENT:
                setLastTypeForTrack(ImportType.NONE);
                elements[track] = null;
                break;
            case ContiniousElementState.REST_BREAK:
                setLastTypeForTrack(ImportType.NONE);
                elements[track] = null;
                break;
            case ContiniousElementState.REST_CONTINUE:
            case ContiniousElementState.ELEMENT_ON_REST: // currently it's mistake: we cannot indicate Rest with any of continious elements in guitar pro
                if (lastTypeForTrack !== ImportType.NONE) {
                    this.elementToAdd(track, lastTypeForTrack).endedOnRest = true;
                }
                break;
            case ContiniousElementState.CONTINUE_CURRENT_LINE:
                {
                    let elem = elements[track];
                    const lastCR = elem.endCR();
                    if (lastCR === cr) {
                        break;
                    }
                    if (elem.tick2().lt(cr.tick())) {
                        if (lastTypeForTrack !== ImportType.NONE) {
                            const lastTypeElementsToAdd = this.elementToAdd(track, lastTypeForTrack);
                            /// removing info about the Rest and updating last element's ticks
                            if (lastTypeElementsToAdd.endedOnRest) {
                                lastTypeElementsToAdd.endedOnRest = false;
                                const prevElem = lastTypeElementsToAdd.elements[lastTypeElementsToAdd.elements.length - 1];
                                if (!prevElem) {
                                    console.error('error while importing');
                                    return;
                                }
                                elem = prevElem;
                                elements[track] = elem;
                                setEndCR(elem, cr);
                            }
                            else {
                                // Simile mark case
                                setEndCR(elem, cr);
                            }
                        }
                    }
                    else {
                        setEndCR(elem, cr);
                    }
                    break;
                }
            case ContiniousElementState.CREATE_NEW_ITEM:
                {
                    const engItem = Factory.createItem(muType, scoreDummy(this.m_score));
                    if (!engItem || !engItem.isSpanner()) {
                        return;
                    }
                    const newElem = engItem;
                    elements[track] = newElem;
                    setStartCR(newElem, cr);
                    setEndCR(newElem, cr);
                    newElem.setTrack(track);
                    newElem.setTrack2(track);
                    this.elementToAdd(track, importType).elements.push(newElem);
                    this.m_orderedAddedElements.push(newElem);
                    setLastTypeForTrack(importType);
                    break;
                }
            default:
                break;
        }
        if (!cr.isChord()) {
            return;
        }
        this.setupAddedElement(cr.track(), importType);
    }
    notifyUncompletedMeasure() {
        for (const trackMaps of this.m_elementsToAddToScore.values()) {
            for (const typeMaps of trackMaps.values()) {
                typeMaps.endedOnRest = true;
            }
        }
    }
    addElementsToScore() {
        for (const trackMaps of this.m_spannersWithoutEndElement.values()) {
            for (const typeMaps of trackMaps.values()) {
                for (const elem of typeMaps) {
                    elem.setEndElement(searchEndChord(elem.endChord()));
                }
            }
        }
        for (const elem of this.m_orderedAddedElements) {
            this.m_score.addElement(elem);
        }
    }
    /// indicating the type of behaviour for continious element
    calculateState(isRest, elemExists, splitByRests, importTypeChanged) {
        let state = ContiniousElementState.UNDEFINED;
        if (isRest && splitByRests) {
            state = ContiniousElementState.REST_BREAK;
        }
        else {
            if (!elemExists) {
                if (!isRest) {
                    state = ContiniousElementState.CHORD_NO_ELEMENT;
                }
                else {
                    state = ContiniousElementState.REST_CONTINUE;
                }
            }
            else {
                // element exists on current beat
                if (isRest) {
                    state = ContiniousElementState.ELEMENT_ON_REST;
                }
                else if (importTypeChanged) {
                    state = ContiniousElementState.CREATE_NEW_ITEM;
                }
                else {
                    state = ContiniousElementState.CONTINUE_CURRENT_LINE;
                }
            }
        }
        return state;
    }
    setupAddedElement(trackIdx, importType) {
        const muType = muTypeFromImportType(importType);
        const lineElem = this.m_elementsByType.get(importType)?.[trackIdx] ?? null;
        if (!lineElem) {
            return;
        }
        switch (muType) {
            case ElementType.TRILL:
                {
                    if (lineElem.isTrill()) {
                        lineElem.setTrillType(TrillType.TRILL_LINE);
                    }
                    break;
                }
            case ElementType.HAIRPIN:
                {
                    if (lineElem.isHairpin()) {
                        lineElem.setHairpinType(importType === ImportType.HAIRPIN_CRESCENDO ? HairpinType.CRESC_HAIRPIN : HairpinType.DIM_HAIRPIN);
                    }
                    break;
                }
            case ElementType.HARMONIC_MARK:
                {
                    if (lineElem.isTextLineBase()) {
                        const text = harmonicText(importType);
                        lineElem.setBeginText(text);
                        lineElem.setContinueText(text);
                    }
                    break;
                }
            case ElementType.OTTAVA:
                {
                    const [foundOttava, muOttavaType] = ottavaType(importType);
                    if (!foundOttava) {
                        return;
                    }
                    if (lineElem.isOttava()) {
                        lineElem.setOttavaType(muOttavaType);
                    }
                    break;
                }
            case ElementType.VIBRATO:
                if (lineElem.isVibrato()) {
                    lineElem.setVibratoType(vibratoTypeFromImportType(importType));
                }
                break;
            case ElementType.HAMMER_ON_PULL_OFF:
                getOrCreate(getOrCreate(this.m_spannersWithoutEndElement, trackIdx, () => new Map()), importType, () => new Set()).add(lineElem);
                break;
            default:
                break;
        }
    }
}
