/**
 * The academy's music: original pieces in a fairy-tale style, played by the synthesized instruments
 * in instrumentCatalog.js. Each piece is written as data, bar by bar.
 *
 * - `sections` hold eight-bar phrases: one chord symbol and one melody line per bar. A melody note is
 *   written "A5:1", a note name and its length in beats; "r" is a rest.
 * - `accompaniment.pattern` plays chord tones in every bar: tone 0 is the root, 1 the third, 2 the
 *   fifth, and "bass" the root or a slash chord's bass. Chords are voiced so the root falls between
 *   G and F# of the octave given, which keeps the accompaniment under the melody.
 * - `pad` holds the bar's chord softly underneath, when a piece has one.
 * - `form` lists the sections in playing order and loops. An entry can change the melody's
 *   instrument, or end its section with a harp glissando (`flourish`) into what follows.
 */

const WALTZ_HARP = Object.freeze([
  Object.freeze({ beat: 0, tone: "bass", octave: 3, length: 1.4, velocity: 0.46 }),
  Object.freeze({ beat: 1, tone: 1, octave: 4, length: 0.9, velocity: 0.3 }),
  Object.freeze({ beat: 1, tone: 2, octave: 4, length: 0.9, velocity: 0.26 }),
  Object.freeze({ beat: 2, tone: 1, octave: 4, length: 0.9, velocity: 0.25 }),
  Object.freeze({ beat: 2, tone: 2, octave: 4, length: 0.9, velocity: 0.22 })
]);

const BALLET_PIZZICATO = Object.freeze([
  Object.freeze({ beat: 0, tone: "bass", octave: 3, length: 0.7, velocity: 0.48 }),
  Object.freeze({ beat: 1, tone: 1, octave: 4, length: 0.35, velocity: 0.3 }),
  Object.freeze({ beat: 1, tone: 2, octave: 4, length: 0.35, velocity: 0.26 }),
  Object.freeze({ beat: 2, tone: 1, octave: 4, length: 0.35, velocity: 0.26 }),
  Object.freeze({ beat: 2, tone: 2, octave: 4, length: 0.35, velocity: 0.23 })
]);

/** A rocking six-eight arpeggio: root, fifth, octave, tenth, octave, fifth. */
const LULLABY_HARP = Object.freeze([
  Object.freeze({ beat: 0, tone: "bass", octave: 3, length: 3, velocity: 0.44 }),
  Object.freeze({ beat: 1, tone: 2, octave: 3, length: 2, velocity: 0.28 }),
  Object.freeze({ beat: 2, tone: 0, octave: 4, length: 2, velocity: 0.32 }),
  Object.freeze({ beat: 3, tone: 1, octave: 4, length: 2, velocity: 0.34 }),
  Object.freeze({ beat: 4, tone: 0, octave: 4, length: 1.5, velocity: 0.28 }),
  Object.freeze({ beat: 5, tone: 2, octave: 3, length: 1.5, velocity: 0.26 })
]);

/** Flowing eighth notes for a piece in four. */
const STORYBOOK_HARP = Object.freeze([
  Object.freeze({ beat: 0, tone: "bass", octave: 3, length: 3, velocity: 0.44 }),
  Object.freeze({ beat: 0.5, tone: 2, octave: 3, length: 1.5, velocity: 0.26 }),
  Object.freeze({ beat: 1, tone: 0, octave: 4, length: 1.5, velocity: 0.3 }),
  Object.freeze({ beat: 1.5, tone: 1, octave: 4, length: 1.5, velocity: 0.32 }),
  Object.freeze({ beat: 2, tone: 2, octave: 4, length: 1.5, velocity: 0.3 }),
  Object.freeze({ beat: 2.5, tone: 1, octave: 4, length: 1.5, velocity: 0.28 }),
  Object.freeze({ beat: 3, tone: 0, octave: 4, length: 1.5, velocity: 0.27 }),
  Object.freeze({ beat: 3.5, tone: 2, octave: 3, length: 1.5, velocity: 0.25 })
]);

/** A galop's oom-pah in four: bass on one, its fifth on three, and a chord on each offbeat. */
const GALOP_HARP = Object.freeze([
  Object.freeze({ beat: 0, tone: "bass", octave: 3, length: 0.9, velocity: 0.5 }),
  Object.freeze({ beat: 1, tone: 1, octave: 4, length: 0.45, velocity: 0.3 }),
  Object.freeze({ beat: 1, tone: 2, octave: 4, length: 0.45, velocity: 0.27 }),
  Object.freeze({ beat: 2, tone: 2, octave: 3, length: 0.9, velocity: 0.42 }),
  Object.freeze({ beat: 3, tone: 1, octave: 4, length: 0.45, velocity: 0.3 }),
  Object.freeze({ beat: 3, tone: 2, octave: 4, length: 0.45, velocity: 0.27 })
]);

function freezeSection(chords, melody) {
  return Object.freeze({ chords: Object.freeze(chords), melody: Object.freeze(melody) });
}

function freezeTrack(track) {
  return Object.freeze({
    ...track,
    accompaniment: Object.freeze({ ...track.accompaniment }),
    pad: track.pad ? Object.freeze({ ...track.pad }) : null,
    sections: Object.freeze(track.sections),
    form: Object.freeze(track.form.map((entry) => Object.freeze({ ...entry })))
  });
}

export const MUSIC_TRACKS = Object.freeze({
  "starlight-waltz": freezeTrack({
    id: "starlight-waltz",
    title: "Starlight Waltz",
    description: "The academy's theme: a music-box waltz over a harp, with a fairy flute on the repeat.",
    bpm: 132,
    beatsPerBar: 3,
    melodyInstrument: "musicBox",
    melodyVelocity: 0.85,
    accompaniment: { instrument: "harp", pattern: WALTZ_HARP },
    pad: { instrument: "strings", octave: 4, velocity: 0.55 },
    sections: {
      A: freezeSection(
        ["F", "Dm", "Bb", "C", "F", "Bb", "C7", "F"],
        ["C5:1 F5:1 A5:1", "D6:2 C6:1", "Bb5:2 A5:1", "G5:3",
          "C5:1 F5:1 A5:1", "F6:2 D6:1", "C6:1 Bb5:1 G5:1", "F5:3"]
      ),
      B: freezeSection(
        ["Dm", "Am", "Bb", "F", "Gm", "C", "Bbmaj7", "C7"],
        ["A5:2 F5:1", "C6:2 A5:1", "D6:1 C6:1 Bb5:1", "A5:3",
          "G5:1 Bb5:1 D6:1", "E6:2 C6:1", "D6:1 C6:1 A5:1", "G5:2 E5:1"]
      )
    },
    form: [
      { section: "A" },
      { section: "A", melodyInstrument: "flute" },
      { section: "B", flourish: true },
      { section: "A", flourish: true }
    ]
  }),
  "moonbeam-lullaby": freezeTrack({
    id: "moonbeam-lullaby",
    title: "Moonbeam Lullaby",
    description: "For the companions: a gentle music-box lullaby in six-eight over a rocking harp.",
    bpm: 156,
    beatsPerBar: 6,
    melodyInstrument: "musicBox",
    melodyVelocity: 0.8,
    accompaniment: { instrument: "harp", pattern: LULLABY_HARP },
    pad: { instrument: "strings", octave: 4, velocity: 0.45 },
    sections: {
      A: freezeSection(
        ["G", "C", "Am", "D", "G", "Em", "D7", "G"],
        ["D5:2 G5:1 B5:3", "C6:2 B5:1 G5:3", "A5:2 B5:1 C6:3", "A5:3 F#5:3",
          "D5:2 G5:1 B5:3", "E6:2 D6:1 B5:3", "C6:2 A5:1 F#5:3", "G5:6"]
      ),
      B: freezeSection(
        ["C", "G", "Am", "D", "Em", "Bm", "C", "D7"],
        ["E6:2 D6:1 C6:3", "D6:2 B5:1 G5:3", "C6:2 B5:1 A5:3", "F#5:3 A5:3",
          "G5:2 B5:1 E6:3", "D6:2 B5:1 F#5:3", "E5:2 G5:1 C6:3", "A5:2 F#5:1 D5:3"]
      )
    },
    form: [
      { section: "A" },
      { section: "B", melodyInstrument: "flute" },
      { section: "A", flourish: true }
    ]
  }),
  "ballroom-gown-waltz": freezeTrack({
    id: "ballroom-gown-waltz",
    title: "Ballroom Gown Waltz",
    description: "For the wardrobe: an elegant ballroom waltz, the flute leading and the music box answering.",
    bpm: 116,
    beatsPerBar: 3,
    melodyInstrument: "flute",
    melodyVelocity: 0.85,
    accompaniment: { instrument: "harp", pattern: WALTZ_HARP },
    pad: { instrument: "strings", octave: 4, velocity: 0.6 },
    sections: {
      A: freezeSection(
        ["D", "A7", "Bm", "F#m", "G", "D", "A7", "D"],
        ["F#5:1 A5:1 D6:1", "E6:1 C#6:1 A5:1", "B5:2 D6:1", "C#6:2 A5:1",
          "G5:1 B5:1 D6:1", "F#6:2 D6:1", "E6:1 C#6:1 G5:1", "F#5:3"]
      ),
      B: freezeSection(
        ["G", "D/F#", "Em", "A", "Bm", "G", "E7", "A7"],
        ["D6:2 B5:1", "A5:2 F#5:1", "G5:1 B5:1 E6:1", "C#6:3",
          "D6:1 F#6:1 D6:1", "B5:2 G5:1", "D6:1 B5:1 G#5:1", "A5:2 E5:1"]
      )
    },
    form: [
      { section: "A" },
      { section: "B", melodyInstrument: "musicBox", flourish: true },
      { section: "A", flourish: true }
    ]
  }),
  "royal-map": freezeTrack({
    id: "royal-map",
    title: "The Royal Map",
    description: "For the Quest Board: a storybook adventure in four, with a magical lifted fourth over the harp.",
    bpm: 92,
    beatsPerBar: 4,
    melodyInstrument: "flute",
    melodyVelocity: 0.82,
    accompaniment: { instrument: "harp", pattern: STORYBOOK_HARP },
    pad: { instrument: "strings", octave: 4, velocity: 0.55 },
    sections: {
      A: freezeSection(
        ["C", "D/C", "F", "G", "C", "F", "G7", "C"],
        ["E5:1 G5:1 C6:2", "F#5:1 A5:1 D6:2", "C6:1.5 A5:0.5 F5:2", "D6:2 B5:1 G5:1",
          "E5:1 G5:1 C6:1 E6:1", "F6:2 C6:1 A5:1", "B5:1 D6:1 G6:1 F6:1", "E6:4"]
      ),
      B: freezeSection(
        ["Am", "F", "C", "G", "Am", "Em", "F", "G"],
        ["A5:2 C6:1 E6:1", "F6:2 E6:1 C6:1", "G5:1 C6:1 E6:2", "D6:3 B5:1",
          "C6:1 E6:1 A6:2", "G6:2 E6:1 B5:1", "A5:1 C6:1 F6:1 A6:1", "G6:2 D6:1 B5:1"]
      )
    },
    form: [
      { section: "A" },
      { section: "B", melodyInstrument: "musicBox" },
      { section: "A", melodyInstrument: "musicBox", flourish: true }
    ]
  }),
  "ribbon-ballet": freezeTrack({
    id: "ribbon-ballet",
    title: "Ribbon Ballet",
    description: "For the gymnastics studio: a light ballet waltz with plucked strings, which steps back during a routine.",
    bpm: 138,
    beatsPerBar: 3,
    melodyInstrument: "musicBox",
    melodyVelocity: 0.85,
    accompaniment: { instrument: "harp", pattern: BALLET_PIZZICATO },
    pad: null,
    sections: {
      A: freezeSection(
        ["A", "E", "F#m", "E", "D", "A", "E7", "A"],
        ["E5:1 A5:1 C#6:1", "B5:2 G#5:1", "A5:1 C#6:1 F#6:1", "E6:3",
          "F#6:1 D6:1 A5:1", "E6:2 C#6:1", "D6:1 B5:1 G#5:1", "A5:3"]
      ),
      B: freezeSection(
        ["D", "C#m", "Bm", "E", "F#m", "D", "Bm7", "E7"],
        ["A5:1 D6:1 F#6:1", "E6:2 C#6:1", "D6:1 B5:1 F#5:1", "G#5:2 B5:1",
          "C#6:1 F#6:1 A6:1", "F#6:2 D6:1", "A5:1 B5:1 D6:1", "G#5:2 B5:1"]
      )
    },
    form: [
      { section: "A" },
      { section: "B", melodyInstrument: "flute" },
      { section: "A", flourish: true }
    ]
  }),
  "comet-galop": freezeTrack({
    id: "comet-galop",
    title: "Comet Galop",
    description: "For Starlight Tumble: a bouncy galop for music box and flute, quick as a cartwheel.",
    bpm: 152,
    beatsPerBar: 4,
    melodyInstrument: "musicBox",
    melodyVelocity: 0.8,
    accompaniment: { instrument: "harp", pattern: GALOP_HARP },
    pad: null,
    sections: {
      A: freezeSection(
        ["D", "A", "Bm", "G", "D", "Em", "A7", "D"],
        ["A5:0.5 D6:0.5 F#6:0.5 D6:0.5 A5:1 F#5:1", "E6:0.5 C#6:0.5 A5:0.5 C#6:0.5 E6:2",
          "D6:0.5 F#6:0.5 B6:0.5 F#6:0.5 D6:1 B5:1", "G6:1.5 F#6:0.5 E6:2",
          "A5:0.5 D6:0.5 F#6:0.5 A6:0.5 F#6:1 D6:1", "G6:0.5 F#6:0.5 E6:0.5 B5:0.5 E6:2",
          "C#6:0.5 E6:0.5 A6:0.5 G6:0.5 F#6:1 E6:1", "D6:2 r:1 A5:1"]
      ),
      B: freezeSection(
        ["G", "D/F#", "Em", "A", "G", "D", "Em", "A7"],
        ["B5:1 D6:0.5 G6:0.5 B6:1 G6:1", "A6:1.5 F#6:0.5 D6:2",
          "G6:0.5 F#6:0.5 E6:0.5 D6:0.5 E6:1 B5:1", "C#6:1 E6:1 A6:2",
          "B6:1 A6:0.5 G6:0.5 F#6:1 G6:1", "A6:1 F#6:0.5 D6:0.5 A5:2",
          "B5:0.5 E6:0.5 G6:0.5 B6:0.5 A6:1 G6:1", "F#6:1 E6:1 C#6:1 A5:1"]
      )
    },
    form: [
      { section: "A" },
      { section: "B", melodyInstrument: "flute" },
      { section: "A", melodyInstrument: "flute", flourish: true }
    ]
  })
});

/** Which piece each academy scene plays. */
export const SCENE_MUSIC = Object.freeze({
  academy: "starlight-waltz",
  pets: "moonbeam-lullaby",
  wardrobe: "ballroom-gown-waltz",
  quests: "royal-map",
  gymnastics: "ribbon-ballet",
  arcade: "comet-galop"
});

/** The harp glissando that ends a section marked `flourish`: chord tones climbing over its last beat. */
export const FLOURISH = Object.freeze({
  instrument: "harp",
  octave: 4,
  toneCount: 8,
  length: 1.2,
  startVelocity: 0.22,
  endVelocity: 0.42
});
