/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Port of src/inspector/qml/MuseScore/Inspector/notation/notes/notesettingsproxymodel.h/.cpp and the note's sub
 * models (notes/noteheads/noteheadsettingsmodel, notes/chords/chordsettingsmodel, notes/stems/stemsettingsmodel,
 * notes/hooks/hooksettingsmodel, notes/beams/beamsettingsmodel, beams/beammodesmodel).
 */
import { Pid } from '../../../engraving/dom/property.js';
import { Sid } from '../../../engraving/style/styledef.js';
import { DurationType, ElementType, NoteHeadGroup, NoteHeadScheme } from '../../../engraving/types/types.js';
import { TConv } from '../../../engraving/types/typesconv.js';
import { NOTEHEAD_SCHEMES } from '../../../engraving/types/typesconvdata.js';
import { TranslatableString } from '../../../framework/global/types/translatablestring.js';
import { AbstractInspectorModel, formatDoubleFunc, InspectorModelType, } from '../../abstractinspectormodel.js';
import { AbstractInspectorProxyModel } from '../../abstractinspectorproxymodel.js';
const tr = (key, disambiguation = '') => AbstractInspectorModel['tr'](key, disambiguation);
// ---------------------------------------------------------------------------------------------------------------------
//   NoteheadSettingsModel
// ---------------------------------------------------------------------------------------------------------------------
export class NoteheadSettingsModel extends AbstractInspectorModel {
    m_isHeadHidden;
    m_isHeadSmall;
    m_hasHeadParentheses;
    m_headDirection;
    m_headGroup;
    m_headType;
    m_headSystem;
    m_dotPosition;
    m_offset;
    m_isTrillCueNote = false;
    constructor(repository) {
        super(repository);
        this.setTitle(tr('Head'));
        this.setModelType(InspectorModelType.TYPE_NOTEHEAD);
        this.createProperties();
    }
    createProperties() {
        this.m_isHeadHidden = this.buildPropertyItem(Pid.VISIBLE, (pid, hidden) => this.onPropertyValueChanged(pid, !hidden));
        this.m_isHeadSmall = this.buildPropertyItem(Pid.SMALL);
        // Score::cmdAddParenthesesToNotes / cmdRemoveParenthesesFromNotes on the selection
        this.m_hasHeadParentheses = this.buildPropertyItem(Pid.HAS_PARENTHESES, (pid, hasParens) => this.m_elementList.map(item => ({
            item, pid, value: hasParens, command: hasParens ? 'addParentheses' : 'removeParentheses',
        })));
        this.m_headDirection = this.buildPropertyItem(Pid.MIRROR_HEAD);
        this.m_headGroup = this.buildPropertyItem(Pid.HEAD_GROUP);
        this.m_headType = this.buildPropertyItem(Pid.HEAD_TYPE);
        this.m_headSystem = this.buildPropertyItem(Pid.HEAD_SCHEME);
        this.m_dotPosition = this.buildPropertyItem(Pid.DOT_POSITION);
        this.m_offset = this.buildPointFPropertyItem(Pid.OFFSET);
    }
    properties() {
        return {
            isHeadHidden: this.m_isHeadHidden, isHeadSmall: this.m_isHeadSmall, hasHeadParentheses: this.m_hasHeadParentheses,
            headDirection: this.m_headDirection, headGroup: this.m_headGroup, headType: this.m_headType,
            headSystem: this.m_headSystem, dotPosition: this.m_dotPosition, offset: this.m_offset,
        };
    }
    flags() {
        return {
            isTrillCueNote: this.m_isTrillCueNote, measurementUnits: this.m_measurementUnits,
            possibleHeadSystemTypes: this.possibleHeadSystemTypes(), noteheadGroups: this.noteheadGroups(),
        };
    }
    /** NoteheadSettingsModel::possibleHeadSystemTypes */
    possibleHeadSystemTypes() {
        // TConv::translatedUserName(NoteHeadScheme)
        return NOTEHEAD_SCHEMES.filter(i => i.type < NoteHeadScheme.HEAD_SCHEMES)
            .map(i => ({ value: i.type, text: TranslatableString.from(i.tCapitalizedUserName).translated() }));
    }
    /** NoteheadGroupsModel: the notehead groups shown in the selector (all before HEAD_DO_WALKER) */
    noteheadGroups() {
        const result = [];
        for (let g = 0; g < NoteHeadGroup.HEAD_DO_WALKER; ++g) {
            result.push({ value: g, text: TConv.userNameNoteHeadGroup(g).translated() });
        }
        return result;
    }
    requestElements() {
        this.m_elementList = this.m_repository.findElementsByType(ElementType.NOTEHEAD);
    }
    loadProperties() {
        this.loadPropertyItem(this.m_isHeadHidden, (v) => !v);
        this.loadPropertyItem(this.m_isHeadSmall);
        this.loadPropertyItem(this.m_hasHeadParentheses);
        this.loadPropertyItem(this.m_headDirection);
        this.loadPropertyItem(this.m_headGroup);
        this.loadPropertyItem(this.m_headType);
        this.loadPropertyItem(this.m_headSystem);
        this.loadPropertyItem(this.m_dotPosition);
        this.loadPropertyItem(this.m_offset);
        this.m_isTrillCueNote = this.m_elementList.some(e => e.isNote() && e.isTrillCueNote());
        this.updatemeasurementUnits();
    }
}
// ---------------------------------------------------------------------------------------------------------------------
//   ChordSettingsModel
// ---------------------------------------------------------------------------------------------------------------------
export class ChordSettingsModel extends AbstractInspectorModel {
    m_isStemless;
    m_combineVoice;
    m_showStemSlash;
    m_showStemSlashVisible = false;
    m_showStemSlashEnabled = false;
    constructor(repository) {
        super(repository);
        this.setModelType(InspectorModelType.TYPE_CHORD);
        this.setTitle(tr('Chord'));
        this.m_isStemless = this.buildPropertyItem(Pid.NO_STEM);
        this.m_combineVoice = this.buildPropertyItem(Pid.COMBINE_VOICE);
        this.m_showStemSlash = this.buildPropertyItem(Pid.SHOW_STEM_SLASH);
    }
    properties() {
        return { isStemless: this.m_isStemless, combineVoice: this.m_combineVoice, showStemSlash: this.m_showStemSlash };
    }
    flags() {
        return { showStemSlashVisible: this.m_showStemSlashVisible, showStemSlashEnabled: this.m_showStemSlashEnabled };
    }
    requestElements() {
        this.m_elementList = this.m_repository.findElementsByType(ElementType.CHORD);
    }
    loadProperties() {
        this.loadPropertyItem(this.m_isStemless);
        this.loadPropertyItem(this.m_showStemSlash);
        this.loadPropertyItem(this.m_combineVoice);
        const chords = this.m_elementList.map(e => e.elementBase()).filter(e => e.isChord());
        this.m_showStemSlashVisible = chords.some(c => c.isGrace());
        this.m_showStemSlashEnabled = chords.some(c => !c.noStem());
    }
}
// ---------------------------------------------------------------------------------------------------------------------
//   StemSettingsModel
// ---------------------------------------------------------------------------------------------------------------------
export class StemSettingsModel extends AbstractInspectorModel {
    m_thickness;
    m_length;
    m_stemDirection;
    m_offset;
    constructor(repository) {
        super(repository);
        this.setModelType(InspectorModelType.TYPE_STEM);
        this.setTitle(tr('Stem'));
        this.m_thickness = this.buildPropertyItem(Pid.LINE_WIDTH);
        this.m_length = this.buildPropertyItem(Pid.USER_LEN);
        this.m_stemDirection = this.buildPropertyItem(Pid.STEM_DIRECTION, (_pid, v) => this.onStemDirectionChanged(v));
        this.m_offset = this.buildPointFPropertyItem(Pid.OFFSET);
    }
    properties() {
        return { thickness: this.m_thickness, length: this.m_length, stemDirection: this.m_stemDirection, offset: this.m_offset };
    }
    flags() {
        return { useStraightNoteFlags: this.useStraightNoteFlags(), measurementUnits: this.m_measurementUnits };
    }
    /** a style value: the style changes TODO(port) (updateStyleValue needs the undo stack) */
    useStraightNoteFlags() {
        return this.m_repository.score()?.style().styleB(Sid.useStraightNoteFlags) ?? false;
    }
    requestElements() {
        this.m_elementList = this.m_repository.findElementsByType(ElementType.STEM);
    }
    loadProperties() {
        this.loadPropertyItem(this.m_thickness, formatDoubleFunc);
        this.loadPropertyItem(this.m_length, formatDoubleFunc);
        this.loadPropertyItem(this.m_stemDirection);
        this.loadPropertyItem(this.m_offset);
        this.updatemeasurementUnits();
    }
    /** the direction is set on the beam if the chord is beamed */
    onStemDirectionChanged(newDirection) {
        const changes = [];
        for (const element of this.m_elementList) {
            const stem = element;
            const beam = stem.chord()?.beam();
            const root = beam ?? element;
            changes.push({ item: root, pid: Pid.STEM_DIRECTION, value: Number(newDirection), flags: root.propertyFlags(Pid.STEM_DIRECTION) });
        }
        return changes;
    }
}
// ---------------------------------------------------------------------------------------------------------------------
//   HookSettingsModel
// ---------------------------------------------------------------------------------------------------------------------
export class HookSettingsModel extends AbstractInspectorModel {
    m_offset;
    constructor(repository) {
        super(repository, ElementType.HOOK);
        this.setModelType(InspectorModelType.TYPE_HOOK);
        // internally called "Hook", but "Flag" in SMuFL, so here externally too
        this.setTitle(tr('Flag'));
        this.m_offset = this.buildPointFPropertyItem(Pid.OFFSET);
    }
    properties() {
        return { offset: this.m_offset };
    }
    flags() {
        return { measurementUnits: this.m_measurementUnits };
    }
    loadProperties() {
        this.loadPropertyItem(this.m_offset);
        this.updatemeasurementUnits();
    }
}
// ---------------------------------------------------------------------------------------------------------------------
//   BeamModesModel, BeamSettingsModel
// ---------------------------------------------------------------------------------------------------------------------
/** BeamTypes::FeatheringMode */
export var FeatheringMode;
(function (FeatheringMode) {
    FeatheringMode[FeatheringMode["FEATHERING_NONE"] = 0] = "FEATHERING_NONE";
    FeatheringMode[FeatheringMode["FEATHERED_DECELERATE"] = 1] = "FEATHERED_DECELERATE";
    FeatheringMode[FeatheringMode["FEATHERED_ACCELERATE"] = 2] = "FEATHERED_ACCELERATE";
})(FeatheringMode || (FeatheringMode = {}));
export class BeamModesModel extends AbstractInspectorModel {
    m_mode;
    m_isFeatheringAvailable;
    constructor(repository) {
        super(repository);
        this.setTitle(tr('Beam types'));
        this.m_mode = this.buildPropertyItem(Pid.BEAM_MODE);
        // a read-only property
        this.m_isFeatheringAvailable = this.buildPropertyItem(Pid.DURATION_TYPE_WITH_DOTS, () => []);
    }
    properties() {
        return { mode: this.m_mode, isFeatheringAvailable: this.m_isFeatheringAvailable };
    }
    requestElements() {
        this.m_elementList = [...this.m_repository.findElementsByType(ElementType.CHORD), ...this.m_repository.findElementsByType(ElementType.REST)];
    }
    loadProperties() {
        this.loadPropertyItem(this.m_mode);
        // DURATION_TYPE_WITH_DOTS: feathering only for durations shorter than an eighth
        this.m_isFeatheringAvailable.setIsEnabled(this.m_elementList.length > 0);
        let value;
        let undefinedValue = false;
        for (const e of this.m_elementList) {
            const d = e.getProperty(Pid.DURATION_TYPE_WITH_DOTS);
            const v = !!d && d.type > DurationType.V_EIGHTH && d.type !== DurationType.V_INVALID
                && d.type !== DurationType.V_MEASURE && d.type !== DurationType.V_ZERO;
            if (value === undefined) {
                value = v;
            }
            else if (value !== v) {
                undefinedValue = true;
            }
        }
        this.m_isFeatheringAvailable.updateCurrentValue(undefinedValue ? undefined : value ?? false);
    }
}
export class BeamSettingsModel extends AbstractInspectorModel {
    m_beamModesModel;
    m_featheringHeightLeft;
    m_featheringHeightRight;
    m_isBeamHidden;
    m_beamHeightLeft;
    m_beamHeightRight;
    m_forceHorizontal;
    m_customPositioned;
    m_stemDirection;
    m_crossStaffMove;
    m_featheringMode = FeatheringMode.FEATHERING_NONE;
    m_isCrossStaffMoveAvailable = false;
    constructor(repository) {
        super(repository);
        this.setModelType(InspectorModelType.TYPE_BEAM);
        this.setTitle(tr('Beam'));
        this.m_beamModesModel = new BeamModesModel(repository);
        this.createProperties();
    }
    createProperties() {
        this.m_featheringHeightLeft = this.buildPropertyItem(Pid.GROW_LEFT);
        this.m_featheringHeightRight = this.buildPropertyItem(Pid.GROW_RIGHT);
        this.m_isBeamHidden = this.buildPropertyItem(Pid.VISIBLE, (pid, hidden) => this.onPropertyValueChanged(pid, !hidden));
        // TODO(port): setBeamHeightLeft/Right (BEAM_POS pair with the height lock)
        this.m_beamHeightLeft = this.buildPropertyItem(Pid.BEAM_POS, () => []);
        this.m_beamHeightRight = this.buildPropertyItem(Pid.BEAM_POS, () => []);
        this.m_forceHorizontal = this.buildPropertyItem(Pid.BEAM_NO_SLOPE);
        this.m_customPositioned = this.buildPropertyItem(Pid.USER_MODIFIED);
        this.m_stemDirection = this.buildPropertyItem(Pid.STEM_DIRECTION);
        this.m_crossStaffMove = this.buildPropertyItem(Pid.BEAM_CROSS_STAFF_MOVE);
    }
    beamModesModel() {
        return this.m_beamModesModel;
    }
    properties() {
        return {
            featheringHeightLeft: this.m_featheringHeightLeft, featheringHeightRight: this.m_featheringHeightRight,
            isBeamHidden: this.m_isBeamHidden, beamHeightLeft: this.m_beamHeightLeft, beamHeightRight: this.m_beamHeightRight,
            forceHorizontal: this.m_forceHorizontal, customPositioned: this.m_customPositioned,
            stemDirection: this.m_stemDirection, crossStaffMove: this.m_crossStaffMove,
            // BeamModesModel's items (QML: model.beamModesModel.mode)
            mode: this.m_beamModesModel.properties().mode,
            isFeatheringAvailable: this.m_beamModesModel.properties().isFeatheringAvailable,
        };
    }
    flags() {
        return {
            featheringMode: this.m_featheringMode,
            isFeatheringHeightChangingAllowed: this.m_featheringMode !== FeatheringMode.FEATHERING_NONE,
            isCrossStaffMoveAvailable: this.m_isCrossStaffMoveAvailable,
            isBeamModesEmpty: this.m_beamModesModel.isEmpty(),
        };
    }
    requestElements() {
        this.m_elementList = this.m_repository.findElementsByType(ElementType.BEAM);
    }
    updateProperties() {
        super.updateProperties();
        this.m_beamModesModel.updateProperties();
    }
    loadProperties() {
        this.loadPropertyItem(this.m_isBeamHidden, (v) => !v);
        this.loadPropertyItem(this.m_featheringHeightLeft, formatDoubleFunc);
        this.loadPropertyItem(this.m_featheringHeightRight, formatDoubleFunc);
        this.loadPropertyItem(this.m_beamHeightLeft, (v) => Array.isArray(v) ? Math.round(v[0] * 100) / 100 : undefined);
        this.loadPropertyItem(this.m_beamHeightRight, (v) => Array.isArray(v) ? Math.round(v[1] * 100) / 100 : undefined);
        this.loadPropertyItem(this.m_forceHorizontal);
        this.loadPropertyItem(this.m_customPositioned);
        const left = this.m_featheringHeightLeft.value();
        const right = this.m_featheringHeightRight.value();
        if (left !== undefined && right !== undefined) {
            this.m_featheringMode = left !== right
                ? (Number(left) > Number(right) ? FeatheringMode.FEATHERED_DECELERATE : FeatheringMode.FEATHERED_ACCELERATE)
                : FeatheringMode.FEATHERING_NONE;
        }
        this.loadPropertyItem(this.m_stemDirection);
        this.loadPropertyItem(this.m_crossStaffMove);
        this.m_isCrossStaffMoveAvailable = this.m_elementList.some(e => e.cross?.() ?? false);
    }
}
// ---------------------------------------------------------------------------------------------------------------------
//   NoteSettingsProxyModel
// ---------------------------------------------------------------------------------------------------------------------
const NOTE_PART_TYPES = new Map([
    [ElementType.NOTEHEAD, InspectorModelType.TYPE_NOTEHEAD],
    [ElementType.CHORD, InspectorModelType.TYPE_CHORD],
    [ElementType.STEM, InspectorModelType.TYPE_STEM],
    [ElementType.BEAM, InspectorModelType.TYPE_BEAM],
    [ElementType.HOOK, InspectorModelType.TYPE_HOOK],
]);
export class NoteSettingsProxyModel extends AbstractInspectorProxyModel {
    constructor(repository) {
        super(repository);
        this.setModelType(InspectorModelType.TYPE_NOTE);
        this.setTitle(tr('Note'));
        this.setIcon('MUSIC_NOTES');
        this.setModels([
            new NoteheadSettingsModel(repository), new ChordSettingsModel(repository), new StemSettingsModel(repository),
            new BeamSettingsModel(repository), new HookSettingsModel(repository),
        ]);
    }
    /** NoteSettingsProxyModel's elementsUpdated callback: updateProperties and onElementsUpdated */
    updateProperties() {
        super.updateProperties();
        // don't update the default sub model if the selection is a range (see issue #30581)
        if (this.m_repository.isRangeSelection()) {
            return;
        }
        let defaultModelType = InspectorModelType.TYPE_NOTEHEAD;
        for (const element of this.m_repository.score()?.selection().elements() ?? []) {
            defaultModelType = NOTE_PART_TYPES.get(element.type()) ?? defaultModelType;
        }
        this.setDefaultSubModelType(defaultModelType);
    }
}
