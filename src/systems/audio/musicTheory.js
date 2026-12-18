const PITCH_CLASSES = Object.freeze({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
const NOTE_PATTERN = /^([A-G])(#|b)?(-?\d)$/;
const CHORD_PATTERN = /^([A-G])(#|b)?(maj7|m7|m|7|sus4|sus2|add9|dim)?(?:\/([A-G])(#|b)?)?$/;
const CHORD_INTERVALS = Object.freeze({
  "": Object.freeze([0, 4, 7]),
  m: Object.freeze([0, 3, 7]),
  "7": Object.freeze([0, 4, 7, 10]),
  maj7: Object.freeze([0, 4, 7, 11]),
  m7: Object.freeze([0, 3, 7, 10]),
  sus4: Object.freeze([0, 5, 7]),
  sus2: Object.freeze([0, 2, 7]),
  add9: Object.freeze([0, 4, 7, 14]),
  dim: Object.freeze([0, 3, 6])
});

function pitchClass(letter, accidental) {
  return (PITCH_CLASSES[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0) + 12) % 12;
}

/** "A4" is MIDI 69 and "C4" is middle C, 60. */
export function noteToMidi(note) {
  const match = NOTE_PATTERN.exec(String(note));
  if (!match) throw new TypeError("Not a note name: " + note + ". Use a letter, an optional # or b, and an octave, as in F#5.");
  const [, letter, accidental, octave] = match;
  return (Number(octave) + 1) * 12 + PITCH_CLASSES[letter] + (accidental === "#" ? 1 : accidental === "b" ? -1 : 0);
}

export function midiToFrequency(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

/**
 * A chord symbol as pitch classes: its root, its tones counted up from the root (so a ninth
 * stays above the root), and the bass, which a slash chord such as "D/F#" names.
 */
export function parseChord(symbol) {
  const match = CHORD_PATTERN.exec(String(symbol));
  if (!match) throw new TypeError("Not a chord symbol: " + symbol + ". Use a root, an optional quality such as m, 7 or maj7, and an optional /bass.");
  const [, letter, accidental, quality = "", bassLetter, bassAccidental] = match;
  const root = pitchClass(letter, accidental);
  return Object.freeze({
    symbol: String(symbol),
    root,
    intervals: CHORD_INTERVALS[quality],
    bass: bassLetter ? pitchClass(bassLetter, bassAccidental) : root
  });
}

/**
 * The MIDI note of a chord tone in an octave. Tone 0 is the root, 1 the third, 2 the fifth and
 * 3 the seventh or ninth where the chord has one; a tone past the chord's last climbs an octave.
 * "bass" is the slash bass, or the root.
 */
export function chordToneMidi(chord, tone, octave) {
  const base = (octave + 1) * 12;
  if (tone === "bass") return base + chord.bass;
  const count = chord.intervals.length;
  const index = Number(tone);
  if (!Number.isInteger(index) || index < 0) throw new TypeError("A chord tone is a whole number from 0, or \"bass\".");
  return base + chord.root + chord.intervals[index % count] + 12 * Math.floor(index / count);
}

/**
 * A melody bar written as "C5:1 F5:1 A5:1", each note with its length in beats; "r" is a rest.
 * Returns the notes with their start beats, and the bar's total length.
 */
export function parseMelodyBar(text) {
  const notes = [];
  let beat = 0;
  for (const token of String(text).trim().split(/\s+/).filter(Boolean)) {
    const [name, lengthText] = token.split(":");
    const length = Number(lengthText);
    if (!Number.isFinite(length) || length <= 0) throw new TypeError("Each melody note needs a length in beats, as in A5:1. Found: " + token);
    if (name !== "r") notes.push(Object.freeze({ beat, length, midi: noteToMidi(name) }));
    beat += length;
  }
  return Object.freeze({ notes: Object.freeze(notes), beats: beat });
}
