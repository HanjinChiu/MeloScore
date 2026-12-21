/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of MuseScore Studio (https://github.com/musescore/MuseScore)
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * The notation models with a few plain properties, from src/inspector/qml/MuseScore/Inspector/notation:
 * clefs/clefsettingsmodel, keysignatures/keysignaturesettingsmodel, timesignatures/timesignaturesettingsmodel,
 * barlines/barlinesettingsmodel, dynamics/dynamicsettingsmodel, articulations/articulationsettingsmodel,
 * fermatas/fermatasettingsmodel, tempos/temposettingsmodel, tuplets/tupletsettingsmodel,
 * accidentals/accidentalsettingsmodel, spacers/spacersettingsmodel, sectionbreaks/sectionbreaksettingsmodel,
 * rests/restsettingsproxymodel (+ rests/restsettingsmodel, rests/beams/restbeamsettingsmodel),
 * lines/hairpinsettingsmodel (the hairpin's own and the line style properties of textlinesettingsmodel),
 * lines/slurandtiesettingsmodel, lines/chordbracketsettingsmodel, images/imagesettingsmodel.
 * TODO(port): the other notation models (ornaments, lines other than hairpins, frames, fret diagrams, bends, lyrics,
 * string tunings,
 * chord symbols, ...): their sections show the type's title only. Voices and position section (voice assignment).
 */
import { Pid } from '../../engraving/dom/property.js';
import { Sid } from '../../engraving/style/styledef.js';
import { ArpeggioType, ElementType, SlurStyleType } from '../../engraving/types/types.js';
import { qtrc } from '../../framework/global/translation.js';
import { AbstractInspectorModel, formatDoubleFunc, InspectorModelType, roundDouble, } from '../abstractinspectormodel.js';
import { AbstractInspectorProxyModel } from '../abstractinspectorproxymodel.js';
import { BeamModesModel } from './notes/notesettingsproxymodel.js';
const tr = (key, disambiguation = '') => AbstractInspectorModel['tr'](key, disambiguation);
/** a model of plain property items (the common shape of the simple C++ models) */
class SimpleSettingsModel extends AbstractInspectorModel {
    m_type;
    m_filter;
    m_items = {};
    m_converters = {};
    constructor(repository, modelType, title, icon, m_type, items, m_filter) {
        super(repository);
        this.m_type = m_type;
        this.m_filter = m_filter;
        this.setModelType(modelType);
        this.setTitle(title);
        this.setIcon(icon);
        for (const [name, [pid, convert]] of Object.entries(items)) {
            this.m_items[name] = this.buildPropertyItem(pid);
            this.m_converters[name] = convert;
        }
    }
    properties() {
        return this.m_items;
    }
    requestElements() {
        this.m_elementList = this.m_repository.findElementsByType(this.m_type, this.m_filter);
    }
    loadProperties() {
        for (const [name, item] of Object.entries(this.m_items)) {
            this.loadPropertyItem(item, this.m_converters[name]);
        }
        this.updatemeasurementUnits();
        this.updateIsSystemObjectBelowBottomStaff();
    }
    flags() {
        return { measurementUnits: this.m_measurementUnits, isSystemObjectBelowBottomStaff: this.m_isSystemObjectBelowBottomStaff };
    }
}
export class ClefSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_CLEF, tr('Clef'), 'CLEF_BASS', ElementType.CLEF, {
            shouldShowCourtesy: [Pid.SHOW_COURTESY], clefToBarlinePosition: [Pid.CLEF_TO_BARLINE_POS],
        });
    }
}
export class KeySignatureSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_KEYSIGNATURE, tr('Key signature'), 'KEY_SIGNATURE', ElementType.KEYSIG, {
            hasToShowCourtesy: [Pid.SHOW_COURTESY], mode: [Pid.KEYSIG_MODE],
        });
    }
}
export class TimeSignatureSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_TIME_SIGNATURE, tr('Time signature'), 'TIME_SIGNATURE', ElementType.TIMESIG, {
            horizontalScale: [Pid.SCALE, (v) => Array.isArray(v) ? roundDouble(v[0]) : undefined],
            verticalScale: [Pid.SCALE, (v) => Array.isArray(v) ? roundDouble(v[1]) : undefined],
            shouldShowCourtesy: [Pid.SHOW_COURTESY],
        });
        // the scale is one property (a size) shown as two items
        this.m_items.horizontalScale.onModified = (v) => this.onPropertyValueChanged(Pid.SCALE, [Number(v), Number(this.m_items.verticalScale.value() ?? 1)]);
        this.m_items.verticalScale.onModified = (v) => this.onPropertyValueChanged(Pid.SCALE, [Number(this.m_items.horizontalScale.value() ?? 1), Number(v)]);
    }
}
export class BarlineSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_BARLINE, tr('Barline'), 'SECTION_BREAK', ElementType.BAR_LINE, {
            type: [Pid.BARLINE_TYPE, (v) => Number(v)],
            playCount: [Pid.REPEAT_COUNT, (v) => Number(v)],
            isSpanToNextStaff: [Pid.BARLINE_SPAN, (v) => !!v],
            spanFrom: [Pid.BARLINE_SPAN_FROM, (v) => Number(v)],
            spanTo: [Pid.BARLINE_SPAN_TO, (v) => Number(v)],
            hasToShowTips: [Pid.BARLINE_SHOW_TIPS],
        });
        // TODO(port): play count text settings (PlayCountText), span presets, "Set as staff default"
    }
}
export class DynamicsSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_DYNAMIC, tr('Dynamics'), 'DYNAMIC_FORTE', ElementType.DYNAMIC, {
            avoidBarLines: [Pid.AVOID_BARLINES],
            dynamicScale: [Pid.MUSICAL_SYMBOLS_SCALE, (v) => roundDouble(Number(v)) * 100],
            centerOnNotehead: [Pid.CENTER_ON_NOTEHEAD],
            frameType: [Pid.FRAME_TYPE],
            frameBorderColor: [Pid.FRAME_FG_COLOR],
            frameFillColor: [Pid.FRAME_BG_COLOR],
            frameThickness: [Pid.FRAME_WIDTH, formatDoubleFunc],
            frameMargin: [Pid.FRAME_PADDING, formatDoubleFunc],
            frameCornerRadius: [Pid.FRAME_ROUND, formatDoubleFunc],
        });
        // like C++: qtrc("inspector ", "Dynamics") (sic, the context has a trailing space)
        this.setTitle(qtrc('inspector ', 'Dynamics'));
        this.m_items.dynamicScale.onModified = (v) => this.onPropertyValueChanged(Pid.MUSICAL_SYMBOLS_SCALE, Number(v) / 100);
    }
}
export class ArticulationSettingsModel extends SimpleSettingsModel {
    constructor(repository, type = InspectorModelType.TYPE_ARTICULATION) {
        super(repository, type, type === InspectorModelType.TYPE_ARTICULATION ? tr('Articulation') : tr('Tapping'), 'ARTICULATION', ElementType.ARTICULATION, {
            placement: [Pid.ARTICULATION_ANCHOR],
        });
    }
    requestElements() {
        this.m_elementList = this.m_repository.findElementsByType(ElementType.ARTICULATION);
        for (const tapping of this.m_repository.findElementsByType(ElementType.TAPPING)) {
            this.m_elementList.push(tapping);
        }
        for (const halfSlurSeg of this.m_repository.findElementsByType(ElementType.TAPPING_HALF_SLUR_SEGMENT)) {
            const halfSlur = halfSlurSeg.spanner();
            const tapping = halfSlur.parentItem();
            this.m_elementList.push(tapping);
        }
    }
}
/** lines/chordbracketsettingsmodel */
export class ChordBracketSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_CHORD_BRACKET, qtrc('inspector', 'Chord bracket'), '', ElementType.CHORD_BRACKET, {
            bracketRightSide: [Pid.BRACKET_RIGHT_SIDE], hookPos: [Pid.BRACKET_HOOK_POS], hookLen: [Pid.BRACKET_HOOK_LEN, formatDoubleFunc],
        });
    }
    flags() {
        // updateIsBracket
        let isBracket = true;
        for (const item of this.m_elementList) {
            if (item.isArpeggio() && item.arpeggioType() !== ArpeggioType.BRACKET) {
                isBracket = false;
                break;
            }
        }
        return { ...super.flags(), isBracket };
    }
}
/** images/imagesettingsmodel */
export class ImageSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_IMAGE, tr('Image'), 'IMAGE_MOUNTAINS', ElementType.IMAGE, {
            isAspectRatioLocked: [Pid.LOCK_ASPECT_RATIO],
            shouldScaleToFrameSize: [Pid.AUTOSCALE],
            height: [Pid.IMAGE_HEIGHT, formatDoubleFunc],
            width: [Pid.IMAGE_WIDTH, formatDoubleFunc],
            isSizeInSpatiums: [Pid.SIZE_IS_SPATIUM],
            isImageFramed: [Pid.IMAGE_FRAMED],
        });
    }
    loadProperties() {
        super.loadProperties();
        this.updateFrameScalingAvailability();
    }
    updateFrameScalingAvailability() {
        const isAvailable = !!this.m_items.isImageFramed.value();
        this.m_items.shouldScaleToFrameSize.setIsEnabled(isAvailable);
    }
}
export class FermataSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_FERMATA, tr('Fermata'), 'FERMATA', ElementType.FERMATA, {
            placementType: [Pid.PLACEMENT],
        });
    }
}
export class TempoSettingsModel extends SimpleSettingsModel {
    constructor(repository, modelType) {
        const title = modelType === InspectorModelType.TYPE_A_TEMPO ? tr('A tempo')
            : modelType === InspectorModelType.TYPE_TEMPO_PRIMO ? tr('Tempo primo') : tr('Tempo');
        super(repository, modelType, title, 'METRONOME', ElementType.TEMPO_TEXT, {
            followText: [Pid.TEMPO_FOLLOW_TEXT], tempo: [Pid.TEMPO, formatDoubleFunc],
        });
    }
}
export class TupletSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_TUPLET, tr('Tuplet'), 'TUPLET_NUMBER_WITH_BRACKETS', ElementType.TUPLET, {
            directionType: [Pid.DIRECTION], numberType: [Pid.NUMBER_TYPE], bracketType: [Pid.BRACKET_TYPE],
            lineThickness: [Pid.LINE_WIDTH, formatDoubleFunc],
        });
    }
    flags() {
        return {
            ...super.flags(),
            // TupletSettingsModel::possibleNumberTypes / possibleBracketTypes (TupletNumberType, TupletBracketType)
            possibleNumberTypes: [
                { value: 0, text: tr('Number', 'tuplet number type') },
                { value: 1, text: tr('Ratio', 'tuplet number type') },
                { value: 2, text: tr('None', 'tuplet number type') },
            ],
            possibleBracketTypes: [
                { value: 0, text: tr('Auto', 'tuplet bracket type') },
                { value: 1, text: tr('Bracket', 'tuplet bracket type'), icon: 'TUPLET_NUMBER_WITH_BRACKETS' },
                { value: 2, text: tr('None', 'tuplet bracket type'), icon: 'TUPLET_NUMBER_ONLY' },
            ],
        };
    }
}
export class AccidentalSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_ACCIDENTAL, tr('Accidental'), 'ACCIDENTAL_SHARP', ElementType.ACCIDENTAL, {
            bracketType: [Pid.ACCIDENTAL_BRACKET], isSmall: [Pid.SMALL], stackingOrderOffset: [Pid.ACCIDENTAL_STACKING_ORDER_OFFSET],
        });
    }
}
export class SpacerSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_SPACER, tr('Spacer'), 'SPACER', ElementType.SPACER, {
            spacerHeight: [Pid.SPACE, formatDoubleFunc],
        });
    }
}
export class SectionBreakSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_SECTIONBREAK, tr('Section break'), 'SECTION_BREAK', ElementType.LAYOUT_BREAK, {
            shouldStartWithLongInstrNames: [Pid.START_WITH_LONG_NAMES], shouldResetBarNums: [Pid.START_WITH_MEASURE_ONE],
            pauseDuration: [Pid.PAUSE, formatDoubleFunc], firstSystemIndent: [Pid.FIRST_SYSTEM_INDENTATION],
            showCourtesySignatures: [Pid.SHOW_COURTESY],
        });
    }
}
export class RestSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_REST_REST, tr('Rest'), 'REST_8TH', ElementType.REST, {
            alignWithOtherRests: [Pid.ALIGN_WITH_OTHER_RESTS],
        });
    }
}
export class RestBeamSettingsModel extends AbstractInspectorModel {
    m_beamModesModel;
    constructor(repository) {
        super(repository, ElementType.REST);
        this.setModelType(InspectorModelType.TYPE_REST_BEAM);
        this.setTitle(tr('Beam'));
        this.m_beamModesModel = new BeamModesModel(repository);
    }
    properties() {
        return { mode: this.m_beamModesModel.properties().mode };
    }
    updateProperties() {
        super.updateProperties();
        this.m_beamModesModel.updateProperties();
    }
    loadProperties() { }
}
export class RestSettingsProxyModel extends AbstractInspectorProxyModel {
    constructor(repository) {
        super(repository);
        this.setModelType(InspectorModelType.TYPE_REST);
        this.setTitle(tr('Rest'));
        this.setIcon('REST_8TH');
        this.setModels([new RestBeamSettingsModel(repository), new RestSettingsModel(repository)]);
    }
}
export class HairpinSettingsModel extends SimpleSettingsModel {
    constructor(repository) {
        super(repository, InspectorModelType.TYPE_HAIRPIN, tr('Hairpin'), 'HAIRPIN', ElementType.HAIRPIN, {
            isNienteCircleVisible: [Pid.HAIRPIN_CIRCLEDTIP], height: [Pid.HAIRPIN_HEIGHT, formatDoubleFunc],
            continuousHeight: [Pid.HAIRPIN_CONT_HEIGHT, formatDoubleFunc],
            // TextLineSettingsModel's
            allowDiagonal: [Pid.DIAGONAL], lineStyle: [Pid.LINE_STYLE], thickness: [Pid.LINE_WIDTH, formatDoubleFunc],
            dashLineLength: [Pid.DASH_LINE_LEN, formatDoubleFunc], dashGapLength: [Pid.DASH_GAP_LEN, formatDoubleFunc],
            placement: [Pid.PLACEMENT],
        }, (e) => {
            const t = e.hairpinType();
            return t === 0 /* CRESC_HAIRPIN */ || t === 1; /* DIM_HAIRPIN */
        });
    }
}
export class SlurAndTieSettingsModel extends SimpleSettingsModel {
    m_isLaissezVib;
    constructor(repository, modelType) {
        const [type, title] = modelType === InspectorModelType.TYPE_TIE ? [ElementType.TIE, tr('Tie')]
            : modelType === InspectorModelType.TYPE_LAISSEZ_VIB ? [ElementType.LAISSEZ_VIB, tr('Laissez vibrer')]
                : modelType === InspectorModelType.TYPE_PARTIAL_TIE ? [ElementType.PARTIAL_TIE, tr('Tie (partial)')]
                    : modelType === InspectorModelType.TYPE_HAMMER_ON_PULL_OFF ? [ElementType.HAMMER_ON_PULL_OFF, tr('Hammer-on/pull-off')]
                        : [ElementType.SLUR, tr('Slur')];
        super(repository, modelType, title, '', type, {
            lineStyle: [Pid.SLUR_STYLE_TYPE], direction: [Pid.SLUR_DIRECTION], tiePlacement: [Pid.TIE_PLACEMENT],
            minLength: [Pid.MIN_LENGTH],
        });
        this.m_isLaissezVib = modelType === InspectorModelType.TYPE_LAISSEZ_VIB;
    }
    flags() {
        const smuflLv = (e) => e.isLaissezVib() && e.style().styleB(Sid.laissezVibUseSmuflSym);
        return {
            ...super.flags(),
            isLaissezVib: this.m_isLaissezVib,
            isTiePlacementAvailable: this.m_elementList.some(e => e.isTie()),
            isMinLengthAvailable: this.m_elementList.some(e => e.isLaissezVib() && !smuflLv(e)),
            isLineStyleAvailable: !this.m_elementList.some(smuflLv),
            possibleLineStyles: [
                { value: SlurStyleType.Solid, text: tr('Normal', 'slur style'), icon: 'LINE_NORMAL' },
                { value: SlurStyleType.WideDashed, text: tr('Wide dashed', 'slur style'), icon: 'LINE_WIDE_DASHED' },
                { value: SlurStyleType.Dashed, text: tr('Dashed', 'slur style'), icon: 'LINE_DASHED' },
                { value: SlurStyleType.Dotted, text: tr('Dotted', 'slur style'), icon: 'LINE_DOTTED' },
            ],
        };
    }
}
