/**
 * Synthesized instruments, built from a few oscillators each, and the sound effects played on them.
 *
 * - `partials` are the oscillators of one note: a frequency `ratio` to the note, a `gain`, a `wave`,
 *   and for a plucked note a `decay` multiplier, since high partials fade first and make the
 *   note sound struck rather than electronic.
 * - A "pluck" envelope strikes and fades over `decay` seconds; `damped` instruments are stopped
 *   once the written note ends. A "swell" envelope rises over `attack`, holds, and fades over `release`.
 * - `keyTracking` makes high notes ring shorter and low notes longer, as on a real music box or harp.
 * - `gain` is the instrument's peak level before velocity and the mixer.
 */

function freezeInstrument(instrument) {
  return Object.freeze({
    ...instrument,
    partials: Object.freeze(instrument.partials.map((partial) => Object.freeze({ wave: "sine", decay: 1, detune: 0, ...partial }))),
    filter: instrument.filter ? Object.freeze({ ...instrument.filter }) : null,
    vibrato: instrument.vibrato ? Object.freeze({ ...instrument.vibrato }) : null
  });
}

export const INSTRUMENTS = Object.freeze({
  musicBox: freezeInstrument({
    envelope: "pluck",
    attack: 0.006,
    decay: 1.9,
    keyTracking: true,
    gain: 0.25,
    partials: [
      { ratio: 1, gain: 1, decay: 1 },
      { ratio: 2, gain: 0.2, decay: 0.55 },
      { ratio: 4.07, gain: 0.1, decay: 0.22 },
      { ratio: 6.98, gain: 0.035, decay: 0.12 }
    ]
  }),
  harp: freezeInstrument({
    envelope: "pluck",
    attack: 0.008,
    decay: 1.7,
    keyTracking: true,
    damped: true,
    release: 0.3,
    gain: 0.17,
    partials: [
      { ratio: 1, gain: 1, wave: "triangle", decay: 1 },
      { ratio: 2, gain: 0.18, decay: 0.45 }
    ],
    filter: { type: "lowpass", startRatio: 9, endRatio: 2.4, sweepSeconds: 0.3, q: 0.6 }
  }),
  flute: freezeInstrument({
    envelope: "swell",
    attack: 0.07,
    release: 0.32,
    gain: 0.105,
    legato: 0.92,
    partials: [
      { ratio: 1, gain: 1 },
      { ratio: 2, gain: 0.12 },
      { ratio: 3, gain: 0.04 }
    ],
    vibrato: { rate: 5.1, depthCents: 13, delay: 0.2 }
  }),
  strings: freezeInstrument({
    envelope: "swell",
    attack: 0.45,
    release: 0.9,
    gain: 0.03,
    legato: 1,
    partials: [
      { ratio: 1, gain: 1, wave: "sawtooth", detune: -7 },
      { ratio: 1, gain: 1, wave: "sawtooth", detune: 7 }
    ],
    filter: { type: "lowpass", startRatio: 3.2, endRatio: 3.2, sweepSeconds: 0, q: 0.4, maxFrequency: 1800 }
  }),
  chime: freezeInstrument({
    envelope: "pluck",
    attack: 0.005,
    decay: 1.3,
    keyTracking: true,
    gain: 0.16,
    partials: [
      { ratio: 1, gain: 1, decay: 1 },
      { ratio: 2, gain: 0.3, decay: 0.55 },
      { ratio: 2.76, gain: 0.25, decay: 0.42 },
      { ratio: 5.4, gain: 0.12, decay: 0.2 }
    ]
  }),
  tick: freezeInstrument({
    envelope: "pluck",
    attack: 0.003,
    decay: 0.12,
    gain: 0.34,
    partials: [
      { ratio: 1, gain: 1, wave: "triangle", decay: 1 },
      { ratio: 2.9, gain: 0.35, decay: 0.45 }
    ]
  })
});

function note(note, at, instrument, velocity) {
  return Object.freeze({ note, at, instrument, velocity });
}

/**
 * Sound effects as short phrases. They use only A, D and E, which belong to every piece's key,
 * so an effect never clashes with the music under it. `at` is seconds after the effect starts.
 */
export const SOUND_EFFECTS = Object.freeze({
  select: Object.freeze([note("E6", 0, "chime", 0.55), note("A6", 0.06, "chime", 0.38)]),
  open: Object.freeze([note("A5", 0, "chime", 0.5), note("E6", 0.08, "chime", 0.45), note("A6", 0.16, "chime", 0.3)]),
  close: Object.freeze([note("E6", 0, "chime", 0.42), note("A5", 0.09, "chime", 0.36)]),
  sparkle: Object.freeze([
    note("D6", 0, "chime", 0.42), note("E6", 0.04, "chime", 0.4), note("A6", 0.08, "chime", 0.37),
    note("D7", 0.12, "chime", 0.33), note("E7", 0.16, "chime", 0.28)
  ]),
  correct: Object.freeze([
    note("D5", 0, "harp", 0.6), note("E5", 0.06, "harp", 0.6), note("A5", 0.12, "harp", 0.62),
    note("D6", 0.18, "harp", 0.6), note("A6", 0.24, "chime", 0.5)
  ]),
  beat: Object.freeze([note("A6", 0, "tick", 0.85)]),
  // Mirror Moves: each pose has its own pitch, from the low tuck to the high star jump.
  "pose-tuck": Object.freeze([note("A4", 0, "harp", 0.55), note("A5", 0.05, "chime", 0.3)]),
  "pose-arabesque": Object.freeze([note("D5", 0, "harp", 0.55), note("D6", 0.05, "chime", 0.3)]),
  "pose-leap": Object.freeze([note("E5", 0, "harp", 0.55), note("E6", 0.05, "chime", 0.3)]),
  "pose-star": Object.freeze([note("A5", 0, "harp", 0.55), note("A6", 0.05, "chime", 0.3)]),
  // Starlight Tumble.
  go: Object.freeze([note("A5", 0, "chime", 0.5), note("E6", 0.07, "chime", 0.45), note("A6", 0.14, "chime", 0.42)]),
  jump: Object.freeze([note("A5", 0, "chime", 0.24), note("E6", 0.05, "chime", 0.2)]),
  spring: Object.freeze([
    note("D5", 0, "harp", 0.45), note("A5", 0.04, "harp", 0.45), note("D6", 0.08, "harp", 0.42),
    note("E6", 0.12, "chime", 0.38), note("A6", 0.16, "chime", 0.34)
  ]),
  stuck: Object.freeze([
    note("D5", 0, "harp", 0.55), note("A5", 0.05, "chime", 0.5), note("D6", 0.1, "chime", 0.48), note("A6", 0.15, "chime", 0.42)
  ]),
  wobble: Object.freeze([note("E5", 0, "harp", 0.42), note("D5", 0.08, "harp", 0.36), note("E5", 0.16, "harp", 0.3)]),
  stumble: Object.freeze([note("A5", 0, "harp", 0.4), note("E5", 0.09, "harp", 0.38), note("D5", 0.18, "harp", 0.36)]),
  bump: Object.freeze([note("D5", 0, "tick", 0.55), note("A4", 0.06, "harp", 0.4)]),
  star: Object.freeze([note("E7", 0, "chime", 0.16)]),
  hoop: Object.freeze([note("A5", 0, "harp", 0.45), note("E6", 0.05, "chime", 0.42), note("A6", 0.1, "chime", 0.4)]),
  finish: Object.freeze([
    note("D5", 0, "harp", 0.6), note("A5", 0.1, "harp", 0.6), note("D6", 0.2, "harp", 0.6),
    note("E6", 0.3, "harp", 0.58), note("A6", 0.38, "chime", 0.5), note("D7", 0.46, "chime", 0.45)
  ])
});

/**
 * How the engine mixes and schedules. The reverb is generated, not loaded: a decaying noise tail
 * that darkens as it fades. Music and effects send part of their signal into it.
 */
export const AUDIO_MIX = Object.freeze({
  musicLevel: 1.4,
  reverbSeconds: 2.8,
  reverbDecayPower: 2.6,
  reverbPreDelaySeconds: 0.015,
  musicReverbSend: 0.42,
  effectsReverbSend: 0.28,
  fadeInSeconds: 0.8,
  fadeOutSeconds: 1.1,
  startDelaySeconds: 0.12,
  duckTimeConstantSeconds: 0.12,
  schedulerIntervalMs: 60,
  lookaheadSeconds: 0.3,
  maxLookaheadSeconds: 2.5
});
