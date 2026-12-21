/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of CompatUtils::doCompatibilityConversions() and the conversions it calls (src/engraving/rw/compat/compatutils.cpp).
 * Separate from compatutils.ts because these need the Factory (compatutils.ts is imported by dom/chordlist.ts).
 * Only the master score is handled (no excerpts); linked elements are not handled.
 * TODO(port): convertTextLineToNoteAnchoredLine (NoteLine); the replaced text lines render like the old ones
 */
import { PointF } from '../../../framework/draw/types/geometry.js';
import { Fraction } from '../../types/fraction.js';
import { Spatium } from '../../types/dimension.js';
import { SymId } from '../../types/symid.js';
import { CapoParams, DynamicType, ElementType, Key, PlayingTechniqueType, TextStyleType } from '../../types/types.js';
import { Sid } from '../../style/styledef.js';
import { textStyle, TEXT_STYLE_SIZE } from '../../style/textstyle.js';
import { Factory } from '../../dom/factory.js';
import { Pid } from '../../dom/propertydata.js';
import { PropertyFlags } from '../../dom/property.js';
import { Dynamic } from '../../dom/dynamic.js';
import { KeySigEvent } from '../../dom/key.js';
import { FrameType } from '../../dom/textbase.js';
import { Transpose } from '../../editing/transpose.js';
import { PlayTechAnnotation } from '../../dom/playtechannotation.js';
const ORNAMENT_IDS = new Set([
    SymId.ornamentTurn,
    SymId.ornamentTurnInverted,
    SymId.ornamentTurnSlash,
    SymId.ornamentTrill,
    SymId.brassMuteClosed,
    SymId.ornamentMordent,
    SymId.ornamentShortTrill,
    SymId.ornamentTremblement,
    SymId.ornamentPrallMordent,
    SymId.ornamentLinePrall,
    SymId.ornamentUpPrall,
    SymId.ornamentUpMordent,
    SymId.ornamentPrecompMordentUpperPrefix,
    SymId.ornamentDownMordent,
    SymId.ornamentPrallUp,
    SymId.ornamentPrallDown,
    SymId.ornamentPrecompSlide,
    SymId.ornamentShake3,
    SymId.ornamentShakeMuffat1,
    SymId.ornamentTremblementCouperin,
    SymId.ornamentPinceCouperin,
]);
/** dom/articulation.cpp ARTICULATION_ABOVE_SPLIT_GROUPS / ARTICULATION_BELOW_SPLIT_GROUP */
const ARTICULATION_SPLIT_GROUPS = new Map([
    [SymId.articAccentStaccatoAbove, [SymId.articStaccatoAbove, SymId.articAccentAbove]],
    [SymId.articTenutoAccentAbove, [SymId.articTenutoAbove, SymId.articAccentAbove]],
    [SymId.articTenutoStaccatoAbove, [SymId.articTenutoAbove, SymId.articStaccatoAbove]],
    [SymId.articMarcatoStaccatoAbove, [SymId.articStaccatoAbove, SymId.articMarcatoAbove]],
    [SymId.articMarcatoTenutoAbove, [SymId.articTenutoAbove, SymId.articMarcatoAbove]],
    [SymId.articAccentStaccatoBelow, [SymId.articStaccatoBelow, SymId.articAccentBelow]],
    [SymId.articTenutoAccentBelow, [SymId.articTenutoBelow, SymId.articAccentBelow]],
    [SymId.articTenutoStaccatoBelow, [SymId.articTenutoBelow, SymId.articStaccatoBelow]],
    [SymId.articMarcatoStaccatoBelow, [SymId.articStaccatoBelow, SymId.articMarcatoBelow]],
    [SymId.articMarcatoTenutoBelow, [SymId.articTenutoBelow, SymId.articMarcatoBelow]],
]);
/** dom/articulation.cpp splitArticulations() for a single symbol; sorted like the C++ std::set<SymId> */
export function splitArticulation(id) {
    const group = ARTICULATION_SPLIT_GROUPS.get(id);
    return group ? [...new Set(group)].sort((a, b) => a - b) : [id];
}
function chordsOf(score, func) {
    for (let meas = score.firstMeasure(); meas; meas = meas.nextMeasure()) {
        for (let seg = meas.first(); seg; seg = seg.next()) {
            if (!seg.isChordRestType()) {
                continue;
            }
            for (const item of seg.elist()) {
                if (item && item.isChord()) {
                    func(item);
                }
            }
        }
    }
}
function annotationsOf(score, func) {
    for (let meas = score.firstMeasure(); meas; meas = meas.nextMeasure()) {
        for (let seg = meas.first(); seg; seg = seg.next()) {
            for (const item of [...seg.annotations()]) {
                if (item) {
                    func(item, seg);
                }
            }
        }
    }
}
export class CompatConversions {
    static doCompatibilityConversions(masterScore) {
        if (!masterScore) {
            return;
        }
        if (masterScore.mscVersion() < 400) {
            CompatConversions.replaceStaffTextWithPlayTechniqueAnnotation(masterScore);
        }
        if (masterScore.mscVersion() < 410) {
            CompatConversions.reconstructTypeOfCustomDynamics(masterScore);
            CompatConversions.replaceOldWithNewExpressions(masterScore);
            CompatConversions.replaceOldWithNewOrnaments(masterScore);
            CompatConversions.resetRestVerticalOffset(masterScore);
            CompatConversions.splitArticulations(masterScore);
            CompatConversions.resetArticulationOffsets(masterScore);
            CompatConversions.resetStemLengthsForTwoNoteTrems(masterScore);
            CompatConversions.replaceStaffTextWithCapo(masterScore);
        }
        if (masterScore.mscVersion() < 420) {
            CompatConversions.addMissingInitKeyForTransposingInstrument(masterScore);
            // resetFramesExclusionFromParts: only relevant for parts
        }
        if (masterScore.mscVersion() < 440) {
            CompatConversions.mapHeaderFooterStyles(masterScore);
        }
        if (masterScore.mscVersion() < 450) {
            CompatConversions.convertLaissezVibArticToTie(masterScore);
        }
    }
    static replaceStaffTextWithPlayTechniqueAnnotation(score) {
        //! NOTE: Before MU4, they were available in the Staff Text Properties dialog (Change Channel page)
        const textToPlayTechniqueType = new Map([
            ['natural', PlayingTechniqueType.Natural],
            ['normal', PlayingTechniqueType.Natural],
            ['open', PlayingTechniqueType.Open],
            ['mute', PlayingTechniqueType.Mute],
            ['distortion', PlayingTechniqueType.Distortion],
            ['overdriven', PlayingTechniqueType.Overdrive],
            ['harmonics', PlayingTechniqueType.Harmonics],
            ['jazz', PlayingTechniqueType.JazzTone],
            ['arco', PlayingTechniqueType.Natural],
            ['pizzicato', PlayingTechniqueType.Pizzicato],
            ['tremolo', PlayingTechniqueType.Tremolo],
        ]);
        // C++ std::map keyed by pointer (no defined order); here in the order of the score
        const oldPlayTechniquesAndNewTypes = new Map();
        annotationsOf(score, (annotation) => {
            if (!annotation.isStaffTextBase()) {
                return;
            }
            const text = annotation;
            let type = textToPlayTechniqueType.get(text.plainText().toLowerCase()) ?? PlayingTechniqueType.Undefined;
            if (type === PlayingTechniqueType.Undefined) {
                const channelName = text.channelName(0).toLowerCase();
                if (channelName) {
                    type = textToPlayTechniqueType.get(channelName) ?? PlayingTechniqueType.Undefined;
                }
            }
            if (type === PlayingTechniqueType.Undefined) {
                return;
            }
            if (!oldPlayTechniquesAndNewTypes.has(text)) {
                oldPlayTechniquesAndNewTypes.set(text, type);
            }
            const links = text.links();
            if (!links || !links.length) {
                return;
            }
            for (const linked of links) {
                if (linked !== text && !oldPlayTechniquesAndNewTypes.has(linked)) {
                    oldPlayTechniquesAndNewTypes.set(linked, type);
                }
            }
        });
        for (const [oldPlayTech, type] of oldPlayTechniquesAndNewTypes) {
            const parentSegment = oldPlayTech.segment();
            const newPlayTech = new PlayTechAnnotation(parentSegment, type, oldPlayTech.textStyleType());
            newPlayTech.setXmlText(oldPlayTech.xmlText());
            newPlayTech.setTrack(oldPlayTech.track());
            CompatConversions.takeOverLinks(oldPlayTech, newPlayTech);
            parentSegment.add(newPlayTech);
            parentSegment.removeAnnotation(oldPlayTech);
        }
    }
    static replaceStaffTextWithCapo(score) {
        const oldCapoSet = new Set();
        annotationsOf(score, (annotation) => {
            if (!annotation.isStaffTextBase()) {
                return;
            }
            const text = annotation;
            if (text.capo() > 0) {
                oldCapoSet.add(text);
            }
            else {
                return;
            }
            const links = text.links();
            if (!links || !links.length) {
                return;
            }
            for (const linked of links) {
                if (linked !== text && linked && linked.isStaffTextBase()) {
                    oldCapoSet.add(linked);
                }
            }
        });
        for (const oldCapo of oldCapoSet) {
            const parentSegment = oldCapo.segment();
            const newCapo = Factory.createItem(ElementType.CAPO, parentSegment);
            const capoFretPosition = oldCapo.capo() - 1;
            const params = new CapoParams();
            params.active = capoFretPosition > 0;
            params.fretPosition = capoFretPosition;
            newCapo.setTrack(oldCapo.track());
            newCapo.setParams(params);
            newCapo.setProperty(Pid.PLACEMENT, oldCapo.placement());
            CompatConversions.takeOverLinks(oldCapo, newCapo);
            parentSegment.add(newCapo);
            parentSegment.removeAnnotation(oldCapo);
        }
    }
    /** C++: newItem->setLinks(old->links()); links->push_back(newItem); delete old (removes it from the links) */
    static takeOverLinks(oldItem, newItem) {
        const links = oldItem.links();
        newItem.setLinks(links);
        if (links) {
            links.push(newItem);
            const i = links.indexOf(oldItem);
            if (i >= 0) {
                links.splice(i, 1);
            }
            oldItem.setLinks(null);
        }
    }
    static replaceOldWithNewOrnaments(score) {
        const oldOrnaments = []; // ornaments used to be articulations
        chordsOf(score, (chord) => {
            for (const articulation of chord.articulations()) {
                if (articulation.isOrnament()) {
                    continue;
                }
                if (ORNAMENT_IDS.has(articulation.symId())) {
                    oldOrnaments.push(articulation);
                }
            }
        });
        for (const oldOrnament of oldOrnaments) {
            const parentChord = oldOrnament.parentItem();
            const newOrnament = Factory.createItem(ElementType.ORNAMENT, parentChord);
            newOrnament.setParent(parentChord);
            newOrnament.setTrack(oldOrnament.track());
            newOrnament.setSymId(oldOrnament.symId());
            newOrnament.setPos(oldOrnament.pos());
            newOrnament.setOrnamentStyle(oldOrnament.ornamentStyle());
            newOrnament.setDirection(oldOrnament.direction());
            newOrnament.setAutoplace(oldOrnament.autoplace());
            newOrnament.setPlayArticulation(oldOrnament.playArticulation());
            parentChord.add(newOrnament);
            parentChord.remove(oldOrnament);
        }
    }
    static replaceOldWithNewExpressions(score) {
        const oldExpressions = []; // Expressions used to be staff text
        annotationsOf(score, (item, seg) => {
            if (item.isStaffText() && item.textStyleType() === TextStyleType.EXPRESSION) {
                oldExpressions.push([item, seg]);
            }
        });
        for (const [oldExpression, parentSegment] of oldExpressions) {
            const newExpression = Factory.createItem(ElementType.EXPRESSION, parentSegment);
            newExpression.setParent(parentSegment);
            newExpression.setTrack(oldExpression.track());
            newExpression.setXmlText(oldExpression.xmlText());
            CompatConversions.mapPropertiesFromOldExpressions(newExpression, oldExpression);
            parentSegment.add(newExpression);
            parentSegment.removeAnnotation(oldExpression);
        }
    }
    /** C++ Expression::mapPropertiesFromOldExpressions */
    static mapPropertiesFromOldExpressions(e, staffText) {
        if (staffText.minDistance().val() !== e.propertyDefault(Pid.MIN_DISTANCE).val()) {
            e.setMinDistance(staffText.minDistance());
            e.setPropertyFlags(Pid.MIN_DISTANCE, PropertyFlags.UNSTYLED);
        }
        if (staffText.placement() !== e.propertyDefault(Pid.PLACEMENT)) {
            e.setPlacement(staffText.placement());
            e.setPropertyFlags(Pid.PLACEMENT, PropertyFlags.UNSTYLED);
        }
        if (!staffText.offset().equals(e.propertyDefault(Pid.OFFSET))) {
            e.setOffset(staffText.offset());
            e.setSnapToDynamics(false);
            e.setPropertyFlags(Pid.OFFSET, PropertyFlags.UNSTYLED);
            e.setPropertyFlags(Pid.SNAP_TO_DYNAMICS, PropertyFlags.UNSTYLED);
        }
        if (staffText.frameType() !== FrameType.NO_FRAME) {
            e.setFrameType(staffText.frameType());
            e.setFrameWidth(staffText.frameWidth());
            e.setFrameColor(staffText.frameColor());
            e.setBgColor(staffText.bgColor());
            e.setFrameRound(staffText.frameRound());
        }
    }
    static reconstructTypeOfCustomDynamics(score) {
        // Before version 4.1, Dynamics containing custom text were saved as type "other"
        // We check the string to see if we can reconstruct their true type.
        annotationsOf(score, (item) => {
            if (item.isDynamic() && item.dynamicType() === DynamicType.OTHER) {
                const dynamic = item;
                dynamic.setDynamicType(CompatConversions.reconstructDynamicTypeFromString(dynamic));
            }
        });
    }
    static s_sortedDynList = null;
    static reconstructDynamicTypeFromString(dynamic) {
        if (!CompatConversions.s_sortedDynList) {
            // copy of dynList sorted by string length (C++ std::sort is not stable, but the order of equal lengths
            // only matters for strings that contain each other, which have different lengths)
            CompatConversions.s_sortedDynList = Dynamic.dynamicList().map((d, i) => ({ type: i, text: d.text }))
                .sort((a, b) => [...b.text].length - [...a.text].length);
        }
        for (const dyn of CompatConversions.s_sortedDynList) {
            if (dyn.text.length === 0) {
                return DynamicType.OTHER;
            }
            if (dynamic.xmlText().includes(dyn.text)) {
                return dyn.type;
            }
        }
        return DynamicType.OTHER;
    }
    static splitArticulations(masterScore) {
        const toRemove = [];
        chordsOf(masterScore, (chord) => {
            for (const a of chord.articulations()) {
                if (splitArticulation(a.symId()).length <= 1) {
                    continue;
                }
                toRemove.push(a);
            }
        });
        // separate into individual articulations
        for (const combinedArtic of toRemove) {
            const components = splitArticulation(combinedArtic.symId());
            const parentChord = combinedArtic.parentItem();
            for (const id of components) {
                if (parentChord.articulations().some(a => a.symId() === id)) { // Chord::hasArticulation
                    continue;
                }
                const newArtic = Factory.createItem(ElementType.ARTICULATION, parentChord);
                newArtic.setSymId(id);
                newArtic.setParent(parentChord);
                newArtic.setTrack(combinedArtic.track());
                newArtic.setPos(combinedArtic.pos());
                newArtic.setDirection(combinedArtic.direction());
                newArtic.setAnchor(combinedArtic.anchor());
                newArtic.setColor(combinedArtic.color());
                newArtic.setPlayArticulation(combinedArtic.playArticulation());
                newArtic.setVisible(combinedArtic.visible());
                newArtic.setOrnamentStyle(combinedArtic.ornamentStyle());
                parentChord.add(newArtic);
            }
        }
        // finally, remove the combined articulations
        for (const combinedArtic of toRemove) {
            const parentChord = combinedArtic.parentItem();
            parentChord.remove(combinedArtic);
        }
    }
    static resetRestVerticalOffset(masterScore) {
        for (let measure = masterScore.firstMeasure(); measure; measure = measure.nextMeasure()) {
            for (let segment = measure.first(); segment; segment = segment.next()) {
                if (!segment.isChordRestType()) {
                    continue;
                }
                for (const item of segment.elist()) {
                    if (!item || !item.isRest()) {
                        continue;
                    }
                    const rest = item;
                    if (rest.offset().y() !== 0) {
                        rest.setProperty(Pid.OFFSET, new PointF(rest.offset().x(), 0.0));
                    }
                }
            }
        }
    }
    static resetArticulationOffsets(masterScore) {
        chordsOf(masterScore, (chord) => {
            for (const artic of chord.articulations()) {
                artic.setProperty(Pid.OFFSET, new PointF());
            }
        });
    }
    static resetStemLengthsForTwoNoteTrems(masterScore) {
        chordsOf(masterScore, (chord) => {
            const trem = chord.tremoloTwoChord();
            const stem = chord.stem();
            if (stem && trem) {
                if (stem.userLength().val() !== 0) {
                    stem.setUserLength(new Spatium(0));
                }
            }
        });
    }
    static addMissingInitKeyForTransposingInstrument(score) {
        for (const part of score.parts()) {
            const instrument = part.instrument();
            const v = instrument.transpose();
            if (v.chromatic % 12) {
                for (const staff of part.staves()) {
                    const keys = staff.keyList();
                    if (!keys.has(0)) {
                        const kse = new KeySigEvent();
                        const key = Key.C;
                        let cKey = key;
                        if (!score.style().styleB(Sid.concertPitch)) {
                            cKey = Transpose.transposeKey(key, v);
                        }
                        kse.setConcertKey(cKey);
                        kse.setKey(key);
                        // C++ score->undoChangeKeySig(): the key sig at tick 0 is generated by the layout
                        staff.setKey(new Fraction(0, 1), kse);
                    }
                }
            }
        }
    }
    static mapHeaderFooterStyles(score) {
        // Copyright and page numbers used header/footer styling before 4.4 - after 4.4 these have their own styles. To ensure nothing
        // changes visually when loading a pre-4.4 score for the first time, we must search the header/footer strings for copyright/page
        // number macros and set the "defaults" for copyright/page number styles based on where the macros were inserted...
        const doMap = (type, headerFooterStringSids) => {
            const headerFooterTextStyle = textStyle(type);
            const copyrightTextStyle = textStyle(TextStyleType.COPYRIGHT);
            const pageNumberTextStyle = textStyle(TextStyleType.PAGE_NUMBER);
            //! NOTE: Keep in sync with Page::replaceTextMacros
            const copyrightSearch = /\$[cC]/;
            const pageNumberSearch = /\$[pPnN]/;
            let haveMappedCopyright = false;
            let haveMappedPageNumber = false;
            for (const sid of headerFooterStringSids) {
                const s = score.style().styleSt(sid);
                if (!haveMappedCopyright && copyrightSearch.test(s)) {
                    for (let i = 0; i < TEXT_STYLE_SIZE; ++i) {
                        const pv = score.style().styleV(headerFooterTextStyle[i].sid);
                        score.style().set(copyrightTextStyle[i].sid, pv);
                    }
                    haveMappedCopyright = true;
                }
                if (!haveMappedPageNumber && pageNumberSearch.test(s)) {
                    for (let i = 0; i < TEXT_STYLE_SIZE; ++i) {
                        const pv = score.style().styleV(headerFooterTextStyle[i].sid);
                        score.style().set(pageNumberTextStyle[i].sid, pv);
                    }
                    haveMappedPageNumber = true;
                }
            }
        };
        doMap(TextStyleType.HEADER, [Sid.oddHeaderL, Sid.oddHeaderC, Sid.oddHeaderR,
            Sid.evenHeaderL, Sid.evenHeaderC, Sid.evenHeaderR]);
        doMap(TextStyleType.FOOTER, [Sid.oddFooterL, Sid.oddFooterC, Sid.oddFooterR,
            Sid.evenFooterL, Sid.evenFooterC, Sid.evenFooterR]);
    }
    static convertLaissezVibArticToTie(masterScore) {
        const oldArtics = [];
        chordsOf(masterScore, (chord) => {
            for (const a of chord.articulations()) {
                if (a.isLaissezVib()) {
                    oldArtics.push(a);
                }
            }
        });
        for (const oldArtic of oldArtics) {
            const parentChord = oldArtic.parentItem();
            const parentNote = oldArtic.up() ? parentChord.upNote() : parentChord.downNote();
            parentChord.remove(oldArtic);
            const lv = Factory.createItem(ElementType.LAISSEZ_VIB, parentNote);
            lv.setParent(parentNote);
            parentNote.add(lv);
        }
    }
}
