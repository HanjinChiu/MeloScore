/*
 * SPDX-License-Identifier: GPL-3.0-only
 * MSCZ Viewer — port of src/engraving/dom/factory.h/.cpp
 * Copyright (C) 2021-2026 MuseScore Limited and others
 *
 * Only the element types that are ported so far can be created; createItem() returns null for others.
 * C++ uses score()->dummy() sub-elements as temporary parents; here the score itself is used.
 */
import { ElementType } from '../types/types.js';
import { TConv } from '../types/typesconv.js';
import { itemFactories } from './engravingitem.js';
import { Accidental } from './accidental.js';
import { ActionIcon } from './actionicon.js';
import { BagpipeEmbellishment } from './bagpembell.js';
import { PlayTechAnnotation } from './playtechannotation.js';
import { Arpeggio } from './arpeggio.js';
import { Articulation } from './articulation.js';
import { BarLine } from './barline.js';
import { Beam } from './beam.js';
import { HBox, TBox, VBox, FBox } from './box.js';
import { Fraction } from '../types/fraction.js';
import { Bracket } from './bracket.js';
import { BracketItem } from './bracketitem.js';
import { Chord } from './chord.js';
import { Clef } from './clef.js';
import { Hook } from './hook.js';
import { InstrumentName } from './instrumentname.js';
import { KeySig } from './keysig.js';
import { LayoutBreak } from './layoutbreak.js';
import { LedgerLine } from './ledgerline.js';
import { Lyrics } from './lyrics.js';
import { Measure } from './measure.js';
import { MeasureNumber } from './measurenumber.js';
import { Note } from './note.js';
import { NoteDot } from './notedot.js';
import { Rest } from './rest.js';
import { scoreDummy } from '../compat/dummyelement.js';
import { Slur, SlurSegment } from './slur.js';
import { Spacer } from './spacer.js';
import { StaffLines } from './stafflines.js';
import { Staff } from './staff.js';
import { Stem } from './stem.js';
import { StemSlash } from './stemslash.js';
import { Symbol } from './symbol.js';
import { NoteHead } from './notehead.js';
import { Text } from './text.js';
import { System } from './system.js';
import { Tie, TieSegment } from './tie.js';
import { TimeSig } from './timesig.js';
import { Tuplet } from './tuplet.js';
import { StaffText, SystemText } from './stafftextbase.js';
import { TempoText } from './tempotext.js';
import { RehearsalMark } from './rehearsalmark.js';
import { Expression } from './expression.js';
import { Dynamic } from './dynamic.js';
import { Fermata } from './fermata.js';
import { Breath } from './breath.js';
import { MMRest } from './mmrest.js';
import { Hairpin, HairpinSegment } from './hairpin.js';
import { TextLine, TextLineSegment } from './textline.js';
import { Volta, VoltaSegment } from './volta.js';
import { Ottava, OttavaSegment } from './ottava.js';
import { Pedal, PedalSegment } from './pedal.js';
import { LyricsLine } from './lyricsline.js';
import { LetRing, LetRingSegment } from './letring.js';
import { PalmMute, PalmMuteSegment } from './palmmute.js';
import { Marker } from './marker.js';
import { Jump } from './jump.js';
import { Parenthesis } from './parenthesis.js';
import { Harmony } from './harmony.js';
import { FretDiagram } from './fret.js';
import { Ornament, ornamentFactories } from './ornament.js';
import { Trill, TrillSegment } from './trill.js';
import { TremoloSingleChord } from './tremolosinglechord.js';
import { TremoloTwoChord } from './tremolotwochord.js';
import { StaffTypeChange } from './stafftypechange.js';
import { LaissezVib, LaissezVibSegment } from './laissezvib.js';
import { PartialTie, PartialTieSegment } from './partialtie.js';
import { MeasureRepeat } from './measurerepeat.js';
import { GuitarBend } from './guitarbend.js';
import { WhammyBar, WhammyBarSegment } from './whammybar.js';
import { Vibrato, VibratoSegment } from './vibrato.js';
import { Glissando, GlissandoSegment } from './glissando.js';
import { GradualTempoChange, GradualTempoChangeSegment } from './gradualtempochange.js';
import { HammerOnPullOff, HammerOnPullOffSegment } from './hammeronpulloff.js';
import { Fingering } from './fingering.js';
import { ChordLine } from './chordline.js';
import { Ambitus } from './ambitus.js';
import { InstrumentChange } from './instrchange.js';
import { Sticking } from './sticking.js';
import { Capo } from './capo.js';
import { StringTunings } from './stringtunings.js';
import { HarpPedalDiagram } from './harppedaldiagram.js';
import { FiguredBass } from './figuredbass.js';
import { Image } from './image.js';
import { ChordBracket } from './chordbracket.js';
import { Tapping } from './tapping.js';
import { SoundFlag } from './soundflag.js';
import { SystemDivider } from './systemdivider.js';
import { Bend } from './bend.js';
import { HarmonicMark } from './harmonicmark.js';
import { Rasgueado } from './rasgueado.js';
import { PickScrape } from './pickscrape.js';
import { DeadSlapped } from './deadslapped.js';
import { TripletFeel } from './tripletfeel.js';
const asItem = (p) => (p && p.isEngravingItem() ? p : null);
const ofType = (p, t) => (p && p.type() === t ? p : null);
export class Factory {
    static createItem(type, parent) {
        const dummy = () => scoreDummy(parent.score());
        const segmentOrDummy = () => ofType(parent, ElementType.SEGMENT) ?? dummy().segment();
        const chordOrDummy = () => ofType(parent, ElementType.CHORD) ?? dummy().chord();
        const measureOrDummy = () => ofType(parent, ElementType.MEASURE) ?? dummy().measure();
        const itemOrDummy = () => asItem(parent) ?? dummy();
        switch (type) {
            case ElementType.CLEF: return new Clef(segmentOrDummy());
            case ElementType.KEYSIG: return new KeySig(segmentOrDummy());
            case ElementType.TIMESIG: return new TimeSig(segmentOrDummy());
            case ElementType.BAR_LINE: return new BarLine(segmentOrDummy());
            case ElementType.ARPEGGIO: return new Arpeggio(chordOrDummy());
            case ElementType.CHORDLINE: return new ChordLine(chordOrDummy());
            case ElementType.AMBITUS: return new Ambitus(segmentOrDummy());
            case ElementType.INSTRUMENT_CHANGE: return new InstrumentChange(segmentOrDummy());
            case ElementType.FINGERING: return new Fingering(parent && parent.isNote() ? parent : dummy().note());
            case ElementType.STAFFTYPE_CHANGE: return new StaffTypeChange(parent);
            case ElementType.LAISSEZ_VIB: return new LaissezVib(parent);
            case ElementType.MEASURE_REPEAT: return new MeasureRepeat(parent);
            case ElementType.PARTIAL_TIE: return new PartialTie(parent);
            case ElementType.GUITAR_BEND: return new GuitarBend(parent && parent.isNote() ? parent : dummy().note());
            case ElementType.PARTIAL_TIE_SEGMENT: return new PartialTieSegment(null);
            case ElementType.LAISSEZ_VIB_SEGMENT: return new LaissezVibSegment(null);
            case ElementType.TREMOLO_SINGLECHORD: return new TremoloSingleChord(chordOrDummy());
            case ElementType.TREMOLO_TWOCHORD: return new TremoloTwoChord(chordOrDummy());
            case ElementType.BRACKET: return new Bracket(itemOrDummy());
            case ElementType.ARTICULATION: return new Articulation(parent && parent.isChordRest() ? parent : dummy().chord());
            case ElementType.ACCIDENTAL: return new Accidental(itemOrDummy());
            case ElementType.TEXT: return new Text(itemOrDummy());
            case ElementType.MEASURE_NUMBER: return new MeasureNumber(measureOrDummy());
            case ElementType.INSTRUMENT_NAME: return new InstrumentName(dummy().system());
            case ElementType.SLUR_SEGMENT: return new SlurSegment(dummy().system());
            case ElementType.TIE_SEGMENT: return new TieSegment(dummy().system());
            case ElementType.STEM_SLASH: return new StemSlash(chordOrDummy());
            case ElementType.LEDGER_LINE: return new LedgerLine(itemOrDummy());
            case ElementType.STAFF_LINES: return new StaffLines(itemOrDummy());
            case ElementType.SYMBOL: return new Symbol(itemOrDummy());
            case ElementType.NOTEHEAD: return new NoteHead(itemOrDummy());
            case ElementType.MEASURE: return new Measure(dummy().system());
            case ElementType.TUPLET: return new Tuplet(measureOrDummy());
            case ElementType.SLUR: return new Slur(itemOrDummy());
            case ElementType.HAMMER_ON_PULL_OFF: return new HammerOnPullOff(itemOrDummy());
            case ElementType.HAMMER_ON_PULL_OFF_SEGMENT: return new HammerOnPullOffSegment(dummy().system());
            case ElementType.TIE: return new Tie(itemOrDummy());
            case ElementType.SPACER: return new Spacer(measureOrDummy());
            case ElementType.PARENTHESIS: return new Parenthesis(itemOrDummy());
            case ElementType.ORNAMENT: return new Ornament(chordOrDummy());
            case ElementType.TRILL: return new Trill(itemOrDummy());
            case ElementType.TRILL_SEGMENT: return new TrillSegment(null, dummy().system());
            case ElementType.HARMONY: return new Harmony(segmentOrDummy());
            case ElementType.FRET_DIAGRAM: return new FretDiagram(segmentOrDummy());
            case ElementType.MARKER: return new Marker(measureOrDummy());
            case ElementType.JUMP: return new Jump(measureOrDummy());
            case ElementType.LAYOUT_BREAK: return new LayoutBreak(parent && parent.isMeasureBase() ? parent : dummy().measure());
            case ElementType.LYRICS: return new Lyrics(parent && parent.isChordRest() ? parent : dummy().chord());
            case ElementType.HBOX: return new HBox(dummy().system());
            case ElementType.VBOX: return new VBox(dummy().system());
            case ElementType.TBOX: return new TBox(dummy().system());
            case ElementType.FBOX: return new FBox(dummy().system());
            case ElementType.NOTE: return new Note(chordOrDummy());
            case ElementType.NOTEDOT: return new NoteDot(parent && (parent.isNote() || parent.isRest()) ? parent : dummy().note());
            case ElementType.CHORD: return new Chord(segmentOrDummy());
            case ElementType.REST: return new Rest(segmentOrDummy());
            case ElementType.MMREST: return new MMRest(segmentOrDummy());
            case ElementType.HAIRPIN: return new Hairpin(itemOrDummy());
            case ElementType.HAIRPIN_SEGMENT: return new HairpinSegment(null, dummy().system());
            case ElementType.TEXTLINE: return new TextLine(itemOrDummy());
            case ElementType.TEXTLINE_SEGMENT: return new TextLineSegment(null, dummy().system());
            case ElementType.VOLTA: return new Volta(itemOrDummy());
            case ElementType.VOLTA_SEGMENT: return new VoltaSegment(null, dummy().system());
            case ElementType.OTTAVA: return new Ottava(itemOrDummy());
            case ElementType.OTTAVA_SEGMENT: return new OttavaSegment(null, dummy().system());
            case ElementType.LET_RING: return new LetRing(itemOrDummy());
            case ElementType.LET_RING_SEGMENT: return new LetRingSegment(null, dummy().system());
            case ElementType.WHAMMY_BAR: return new WhammyBar(itemOrDummy());
            case ElementType.RASGUEADO: return new Rasgueado(itemOrDummy());
            case ElementType.HARMONIC_MARK: return new HarmonicMark(itemOrDummy());
            case ElementType.PICK_SCRAPE: return new PickScrape(itemOrDummy());
            case ElementType.DEAD_SLAPPED: return new DeadSlapped(ofType(parent, ElementType.REST));
            case ElementType.TRIPLET_FEEL: return new TripletFeel(segmentOrDummy());
            case ElementType.VIBRATO: return new Vibrato(itemOrDummy());
            case ElementType.GLISSANDO: return new Glissando(itemOrDummy());
            case ElementType.GRADUAL_TEMPO_CHANGE: return new GradualTempoChange(itemOrDummy());
            case ElementType.GRADUAL_TEMPO_CHANGE_SEGMENT: return new GradualTempoChangeSegment(null, dummy().system());
            case ElementType.GLISSANDO_SEGMENT: return new GlissandoSegment(null, dummy().system());
            case ElementType.VIBRATO_SEGMENT: return new VibratoSegment(null, dummy().system());
            case ElementType.WHAMMY_BAR_SEGMENT: return new WhammyBarSegment(null, dummy().system());
            case ElementType.PALM_MUTE: return new PalmMute(itemOrDummy());
            case ElementType.PALM_MUTE_SEGMENT: return new PalmMuteSegment(null, dummy().system());
            case ElementType.PEDAL: return new Pedal(itemOrDummy());
            case ElementType.PEDAL_SEGMENT: return new PedalSegment(null, dummy().system());
            case ElementType.LYRICSLINE: return new LyricsLine(itemOrDummy());
            case ElementType.BEAM: return new Beam(dummy().system());
            case ElementType.HOOK: return new Hook(chordOrDummy());
            case ElementType.STEM: return new Stem(chordOrDummy());
            case ElementType.BRACKET_ITEM: return new BracketItem(itemOrDummy());
            case ElementType.STAFF_TEXT: return new StaffText(segmentOrDummy());
            case ElementType.SYSTEM_TEXT: return new SystemText(segmentOrDummy());
            case ElementType.TEMPO_TEXT: return new TempoText(segmentOrDummy());
            case ElementType.REHEARSAL_MARK: return new RehearsalMark(segmentOrDummy());
            case ElementType.EXPRESSION: return new Expression(segmentOrDummy());
            case ElementType.DYNAMIC: return new Dynamic(segmentOrDummy());
            case ElementType.FERMATA: return new Fermata(itemOrDummy());
            case ElementType.BREATH: return new Breath(segmentOrDummy());
            case ElementType.ACTION_ICON: return new ActionIcon(itemOrDummy());
            case ElementType.BAGPIPE_EMBELLISHMENT: return new BagpipeEmbellishment(itemOrDummy());
            case ElementType.PLAYTECH_ANNOTATION: return new PlayTechAnnotation(segmentOrDummy());
            case ElementType.STICKING: return new Sticking(segmentOrDummy());
            case ElementType.CAPO: return new Capo(segmentOrDummy());
            case ElementType.STRING_TUNINGS: return new StringTunings(segmentOrDummy());
            case ElementType.HARP_DIAGRAM: return new HarpPedalDiagram(segmentOrDummy());
            case ElementType.FIGURED_BASS: return new FiguredBass(segmentOrDummy());
            case ElementType.IMAGE: return new Image(itemOrDummy());
            case ElementType.CHORD_BRACKET: return new ChordBracket(chordOrDummy());
            case ElementType.SOUND_FLAG: return new SoundFlag(itemOrDummy());
            case ElementType.BEND: return new Bend(parent && parent.isNote() ? parent : dummy().note());
            case ElementType.SYSTEM_DIVIDER: return new SystemDivider(parent && parent.isSystem() ? parent : dummy().system());
            case ElementType.TAPPING: return new Tapping(parent && parent.isChordRest() ? parent : dummy().chord());
            default:
                // TODO(port): element type not ported yet
                return null;
        }
    }
    static createSystem(parent) {
        const s = new System(parent);
        s.setScore(parent.score());
        return s;
    }
    static createBracket(parent) {
        const b = new Bracket(parent);
        b.setScore(parent.score());
        return b;
    }
    static createBeam(parent) {
        const b = new Beam(parent);
        b.setScore(parent.score());
        return b;
    }
    static createStemSlash(parent) {
        const s = new StemSlash(parent);
        s.setScore(parent.score());
        return s;
    }
    static createTripletFeel(parent, type) {
        return new TripletFeel(parent, type);
    }
    static createTitleVBox(parent) {
        const b = new VBox(parent);
        b.setSizeIsSpatiumDependent(false);
        b.setTick(new Fraction(0, 1));
        return b;
    }
    static createStaff(part) {
        const s = new Staff(part);
        s.setScore(part.score());
        return s;
    }
    static createItemByName(name, parent) {
        const type = TConv.fromXmlElementType(name, ElementType.INVALID);
        if (type === ElementType.INVALID) {
            return null;
        }
        return Factory.createItem(type, parent);
    }
}
ornamentFactories.createChord = (parent) => new Chord(parent);
itemFactories.createItem = (type, parent) => Factory.createItem(type, parent);
