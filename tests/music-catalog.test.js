import test from "node:test";
import assert from "node:assert/strict";
import { chordToneMidi, midiToFrequency, noteToMidi, parseChord, parseMelodyBar } from "../src/systems/audio/musicTheory.js";
import { compileTrack, getCompiledTracks, getSceneTrack } from "../src/systems/audio/musicSequencer.js";
import { FLOURISH, MUSIC_TRACKS, SCENE_MUSIC } from "../src/systems/audio/musicCatalog.js";
import { AUDIO_MIX, INSTRUMENTS, SOUND_EFFECTS } from "../src/systems/audio/instrumentCatalog.js";

test("note names, frequencies and chords follow standard tuning", () => {
  assert.equal(noteToMidi("A4"), 69);
  assert.equal(noteToMidi("C4"), 60);
  assert.equal(noteToMidi("F#5"), 78);
  assert.equal(noteToMidi("Bb3"), 58);
  assert.equal(midiToFrequency(69), 440);
  assert.ok(Math.abs(midiToFrequency(60) - 261.63) < 0.01);
  assert.throws(() => noteToMidi("H2"), /Not a note name/);

  const dMinor = parseChord("Dm");
  assert.deepEqual([0, 1, 2].map((tone) => chordToneMidi(dMinor, tone, 4)), [62, 65, 69]);
  const slash = parseChord("D/F#");
  assert.equal(chordToneMidi(slash, "bass", 3), 54);
  assert.equal(chordToneMidi(parseChord("C7"), 3, 4), 70);
  // A tone past the chord's last climbs an octave, which a glissando uses.
  assert.equal(chordToneMidi(parseChord("C"), 3, 4), 72);
  assert.throws(() => parseChord("Cmaj13"), /Not a chord symbol/);
});

test("a melody bar adds up its notes and rests", () => {
  const bar = parseMelodyBar("C6:1.5 A5:0.5 r:1 F5:1");
  assert.equal(bar.beats, 4);
  assert.deepEqual(bar.notes.map((note) => [note.beat, note.midi]), [[0, 84], [1.5, 81], [3, 77]]);
  assert.throws(() => parseMelodyBar("C5"), /length in beats/);
});

test("every scene has its own piece, and each piece compiles into whole bars", () => {
  const tracks = getCompiledTracks();
  assert.deepEqual(Object.keys(tracks).sort(), Object.keys(MUSIC_TRACKS).sort());
  assert.equal(new Set(Object.values(SCENE_MUSIC)).size, Object.keys(SCENE_MUSIC).length);
  for (const [scene, trackId] of Object.entries(SCENE_MUSIC)) {
    assert.equal(getSceneTrack(scene).id, trackId);
  }
  assert.equal(getSceneTrack("not-a-scene").id, SCENE_MUSIC.academy);
  for (const track of Object.values(tracks)) {
    // A loop long enough not to wear thin, and at least two contrasting sections.
    assert.ok(track.durationSeconds >= 30, track.id + " loops after " + track.durationSeconds + " seconds");
    assert.ok(new Set(track.bars.map((bar) => bar.section)).size >= 2, track.id);
    for (const bar of track.bars) {
      assert.ok(bar.events.length > 0);
      for (const event of bar.events) {
        assert.ok(Object.hasOwn(INSTRUMENTS, event.instrument));
        assert.ok(event.beat >= 0 && event.beat < track.beatsPerBar);
        assert.ok(event.velocity > 0 && event.velocity <= 1);
      }
      assert.deepEqual(bar.events, [...bar.events].sort((left, right) => left.beat - right.beat));
    }
  }
});

test("the melody never dips below the accompaniment, though it may share a note with it", () => {
  for (const track of Object.values(getCompiledTracks())) {
    const melodyInstruments = new Set([MUSIC_TRACKS[track.id].melodyInstrument,
      ...MUSIC_TRACKS[track.id].form.map((entry) => entry.melodyInstrument).filter(Boolean)]);
    for (const bar of track.bars) {
      const accompaniment = bar.events.filter((event) => event.instrument === MUSIC_TRACKS[track.id].accompaniment.instrument
        && event.beat < track.beatsPerBar - 1);
      const melody = bar.events.filter((event) => melodyInstruments.has(event.instrument));
      if (accompaniment.length === 0 || melody.length === 0) continue;
      assert.ok(Math.min(...melody.map((event) => event.midi)) >= Math.max(...accompaniment.map((event) => event.midi)),
        track.id + " " + bar.chord);
    }
  }
});

test("a section marked with a flourish ends in a rising harp glissando", () => {
  const track = getCompiledTracks()["starlight-waltz"];
  const sectionEnd = track.bars[23];
  const glissando = sectionEnd.events.filter((event) => event.beat >= track.beatsPerBar - 1
    && event.instrument === FLOURISH.instrument && event.length === FLOURISH.length);
  assert.equal(glissando.length, FLOURISH.toneCount);
  for (let index = 1; index < glissando.length; index += 1) {
    assert.ok(glissando[index].midi > glissando[index - 1].midi);
  }
});

test("pieces with mistakes are refused with the bar that is wrong", () => {
  const base = MUSIC_TRACKS["starlight-waltz"];
  const withSection = (section) => ({ ...base, sections: { ...base.sections, A: section } });
  assert.throws(() => compileTrack(withSection({ chords: ["F"], melody: ["C5:1 F5:1"] })), /bar 1 holds 2 beats, not 3/);
  assert.throws(() => compileTrack(withSection({ chords: ["F", "C"], melody: ["F5:3"] })), /different number/);
  assert.throws(() => compileTrack(withSection({ chords: ["Fmaj13"], melody: ["F5:3"] })), /Not a chord symbol/);
  assert.throws(() => compileTrack({ ...base, melodyInstrument: "kazoo" }), /unknown instrument kazoo/);
  assert.throws(() => compileTrack({ ...base, form: [{ section: "Z" }] }), /missing section Z/);
  assert.throws(() => compileTrack({ ...base, bpm: 400 }), /bpm/);
});

test("sound effects use only notes that sit in every piece's key", () => {
  const sharedPitchClasses = new Set([2, 4, 9]);
  for (const [id, phrase] of Object.entries(SOUND_EFFECTS)) {
    assert.ok(phrase.length > 0, id);
    for (const note of phrase) {
      assert.ok(Object.hasOwn(INSTRUMENTS, note.instrument), id);
      assert.ok(sharedPitchClasses.has(noteToMidi(note.note) % 12), id + " plays " + note.note);
      assert.ok(note.at >= 0 && note.at < 0.5, id);
    }
  }
  assert.equal(SOUND_EFFECTS.beat[0].at, 0, "the rhythm tick sounds exactly on the beat");
});

test("instruments and the mix are within safe ranges", () => {
  for (const [id, instrument] of Object.entries(INSTRUMENTS)) {
    assert.ok(["pluck", "swell"].includes(instrument.envelope), id);
    assert.ok(instrument.attack >= 0.002, id + " starts gently enough not to click");
    assert.ok(instrument.gain > 0 && instrument.gain <= 0.4, id);
    assert.ok(instrument.partials.length > 0, id);
  }
  assert.ok(AUDIO_MIX.lookaheadSeconds * 1000 > AUDIO_MIX.schedulerIntervalMs * 2,
    "the look-ahead covers more than two scheduler ticks");
  assert.ok(AUDIO_MIX.musicReverbSend < 1 && AUDIO_MIX.effectsReverbSend < 1);
});
