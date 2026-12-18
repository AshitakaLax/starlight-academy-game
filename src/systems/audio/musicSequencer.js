import { chordToneMidi, parseChord, parseMelodyBar } from "./musicTheory.js";
import { FLOURISH, MUSIC_TRACKS, SCENE_MUSIC } from "./musicCatalog.js";
import { INSTRUMENTS } from "./instrumentCatalog.js";

const LOWEST_MIDI = 28;
const HIGHEST_MIDI = 100;

function fail(track, message) {
  throw new TypeError("Music track " + (track?.id ?? "(unnamed)") + ": " + message);
}

/** Chords are voiced from the octave below when their root is G or above, so the harp stays in one register. */
function voicedMidi(chord, tone, octave) {
  const root = tone === "bass" ? chord.bass : chord.root;
  return chordToneMidi(chord, tone, root >= 7 ? octave - 1 : octave);
}

function requireInstrument(track, instruments, id) {
  if (!Object.hasOwn(instruments, id)) fail(track, "unknown instrument " + id + ".");
  return id;
}

function noteEvent(track, beat, length, midi, instrument, velocity) {
  if (!Number.isInteger(midi) || midi < LOWEST_MIDI || midi > HIGHEST_MIDI) {
    fail(track, "a note is outside the playable range (MIDI " + midi + ").");
  }
  return Object.freeze({ beat, length, midi, instrument, velocity });
}

/**
 * Turns a piece from the music catalog into bars of timed note events, checking it as it goes:
 * every melody bar fills its meter, every chord and note parses, and every instrument exists.
 * Events are in beats from the start of their bar, sorted by start.
 */
export function compileTrack(track, { instruments = INSTRUMENTS } = {}) {
  if (!track || typeof track !== "object") throw new TypeError("compileTrack expects a music track.");
  const { bpm, beatsPerBar } = track;
  if (!Number.isFinite(bpm) || bpm < 40 || bpm > 220) fail(track, "bpm must be between 40 and 220.");
  if (!Number.isInteger(beatsPerBar) || beatsPerBar < 2 || beatsPerBar > 12) fail(track, "beatsPerBar must be a whole number from 2 to 12.");
  if (!Array.isArray(track.form) || track.form.length === 0) fail(track, "form must list at least one section.");
  requireInstrument(track, instruments, track.melodyInstrument);
  requireInstrument(track, instruments, track.accompaniment?.instrument);
  if (track.pad) requireInstrument(track, instruments, track.pad.instrument);
  for (const step of track.accompaniment.pattern) {
    if (!(step.beat >= 0 && step.beat < beatsPerBar)) fail(track, "an accompaniment note starts outside the bar.");
  }

  const bars = [];
  for (const [formIndex, entry] of track.form.entries()) {
    const section = track.sections?.[entry.section];
    if (!section) fail(track, "form entry " + (formIndex + 1) + " names a missing section " + entry.section + ".");
    if (section.chords.length !== section.melody.length) fail(track, "section " + entry.section + " has a different number of chords and melody bars.");
    const melodyInstrument = requireInstrument(track, instruments, entry.melodyInstrument ?? track.melodyInstrument);
    for (const [barIndex, symbol] of section.chords.entries()) {
      let chord;
      let melody;
      try {
        chord = parseChord(symbol);
        melody = parseMelodyBar(section.melody[barIndex]);
      } catch (error) {
        fail(track, "section " + entry.section + ", bar " + (barIndex + 1) + ": " + error.message);
      }
      if (Math.abs(melody.beats - beatsPerBar) > 1e-9) {
        fail(track, "section " + entry.section + ", bar " + (barIndex + 1) + " holds " + melody.beats + " beats, not " + beatsPerBar + ".");
      }
      const events = [];
      for (const melodyNote of melody.notes) {
        const accent = melodyNote.beat === 0 ? 1 : 0.88;
        events.push(noteEvent(track, melodyNote.beat, melodyNote.length, melodyNote.midi, melodyInstrument,
          track.melodyVelocity * accent));
      }
      for (const step of track.accompaniment.pattern) {
        events.push(noteEvent(track, step.beat, step.length, voicedMidi(chord, step.tone, step.octave),
          track.accompaniment.instrument, step.velocity));
      }
      if (track.pad) {
        for (const tone of [0, 1, 2]) {
          events.push(noteEvent(track, 0, beatsPerBar, voicedMidi(chord, tone, track.pad.octave),
            track.pad.instrument, track.pad.velocity));
        }
      }
      const lastBar = barIndex === section.chords.length - 1;
      if (entry.flourish === true && lastBar) {
        requireInstrument(track, instruments, FLOURISH.instrument);
        const start = beatsPerBar - 1;
        for (let index = 0; index < FLOURISH.toneCount; index += 1) {
          const progress = index / Math.max(1, FLOURISH.toneCount - 1);
          events.push(noteEvent(track, start + index / FLOURISH.toneCount, FLOURISH.length,
            chordToneMidi(chord, index, chord.root >= 7 ? FLOURISH.octave - 1 : FLOURISH.octave), FLOURISH.instrument,
            FLOURISH.startVelocity + (FLOURISH.endVelocity - FLOURISH.startVelocity) * progress));
        }
      }
      events.sort((left, right) => left.beat - right.beat);
      bars.push(Object.freeze({ section: entry.section, chord: chord.symbol, events: Object.freeze(events) }));
    }
  }

  const secondsPerBeat = 60 / bpm;
  return Object.freeze({
    id: track.id,
    title: track.title,
    beatsPerBar,
    secondsPerBeat,
    barSeconds: beatsPerBar * secondsPerBeat,
    durationSeconds: bars.length * beatsPerBar * secondsPerBeat,
    bars: Object.freeze(bars)
  });
}

let compiledCatalog = null;

/** Every piece in the music catalog, compiled once and checked the first time music is needed. */
export function getCompiledTracks() {
  compiledCatalog ??= Object.freeze(Object.fromEntries(
    Object.entries(MUSIC_TRACKS).map(([id, track]) => [id, compileTrack(track)])
  ));
  return compiledCatalog;
}

/** The compiled piece a scene plays; an unknown scene plays the academy's theme. */
export function getSceneTrack(sceneId) {
  const tracks = getCompiledTracks();
  return tracks[SCENE_MUSIC[sceneId]] ?? tracks[SCENE_MUSIC.academy];
}
