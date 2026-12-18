import { midiToFrequency } from "./musicTheory.js";

const SILENT = 0.0001;
const HIGHEST_PARTIAL_HZ = 16000;

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

/** How long a note sounds, in seconds from its start, before its last oscillator stops. */
export function noteDuration(instrument, midi, length) {
  if (instrument.envelope === "pluck") {
    const keyScale = instrument.keyTracking ? clamp(2 ** ((72 - midi) / 30), 0.55, 1.6) : 1;
    let decay = instrument.decay * keyScale;
    if (instrument.damped) decay = Math.min(decay, Math.max(0.05, length) + instrument.release);
    return instrument.attack + decay;
  }
  return Math.max(instrument.attack, length * (instrument.legato ?? 1)) + instrument.release;
}

/**
 * Plays one note of a catalog instrument at `time` on `destination`, and frees its nodes when it
 * ends. Returns the time it ends. Parts a browser lacks, such as filters, are left out.
 */
export function playInstrumentNote(context, destination, instrument, { time, midi, length, velocity = 1, onEnded = null }) {
  const frequency = midiToFrequency(midi);
  const peak = Math.max(SILENT * 2, instrument.gain * velocity);
  const duration = noteDuration(instrument, midi, length);
  const endTime = time + duration;
  const nodes = [];
  const oscillators = [];

  const voice = context.createGain();
  nodes.push(voice);
  if (instrument.filter && typeof context.createBiquadFilter === "function") {
    const settings = instrument.filter;
    const nyquist = (context.sampleRate ?? 44100) / 2 - 200;
    const ceiling = Math.min(settings.maxFrequency ?? HIGHEST_PARTIAL_HZ, nyquist);
    const filter = context.createBiquadFilter();
    filter.type = settings.type;
    filter.Q.value = settings.q;
    const start = Math.min(ceiling, frequency * settings.startRatio);
    const end = Math.min(ceiling, frequency * settings.endRatio);
    filter.frequency.setValueAtTime(start, time);
    if (settings.sweepSeconds > 0 && end !== start) filter.frequency.exponentialRampToValueAtTime(end, time + settings.sweepSeconds);
    voice.connect(filter);
    filter.connect(destination);
    nodes.push(filter);
  } else {
    voice.connect(destination);
  }

  if (instrument.envelope === "pluck") {
    voice.gain.value = 1;
  } else {
    const hold = time + Math.max(instrument.attack, length * (instrument.legato ?? 1));
    voice.gain.setValueAtTime(0, time);
    voice.gain.linearRampToValueAtTime(peak, time + instrument.attack);
    voice.gain.setValueAtTime(peak, hold);
    voice.gain.exponentialRampToValueAtTime(SILENT, endTime);
  }

  let vibrato = null;
  if (instrument.vibrato) {
    const lfo = context.createOscillator();
    const depth = context.createGain();
    lfo.frequency.value = instrument.vibrato.rate;
    depth.gain.setValueAtTime(0, time);
    depth.gain.linearRampToValueAtTime(0, time + instrument.vibrato.delay);
    depth.gain.linearRampToValueAtTime(instrument.vibrato.depthCents, time + instrument.vibrato.delay + 0.25);
    lfo.connect(depth);
    nodes.push(lfo, depth);
    oscillators.push(lfo);
    vibrato = depth;
  }

  const decay = duration - instrument.attack;
  for (const partial of instrument.partials) {
    if (frequency * partial.ratio > HIGHEST_PARTIAL_HZ) continue;
    const oscillator = context.createOscillator();
    const level = context.createGain();
    oscillator.type = partial.wave;
    oscillator.frequency.setValueAtTime(frequency * partial.ratio, time);
    if (partial.detune && oscillator.detune) oscillator.detune.value = partial.detune;
    if (vibrato && oscillator.detune) vibrato.connect(oscillator.detune);
    if (instrument.envelope === "pluck") {
      // A straight rise: an exponential one ends so steeply that every note clicks.
      level.gain.setValueAtTime(0, time);
      level.gain.linearRampToValueAtTime(Math.max(SILENT * 2, peak * partial.gain), time + instrument.attack);
      level.gain.exponentialRampToValueAtTime(SILENT, time + instrument.attack + Math.max(0.01, decay * partial.decay));
    } else {
      level.gain.value = partial.gain;
    }
    oscillator.connect(level);
    level.connect(voice);
    nodes.push(oscillator, level);
    oscillators.push(oscillator);
  }

  let remaining = oscillators.length;
  const release = () => {
    remaining -= 1;
    if (remaining > 0) return;
    for (const node of nodes) {
      try { node.disconnect(); } catch {}
    }
    try { onEnded?.(); } catch {}
  };
  if (remaining === 0) {
    release();
    return endTime;
  }
  for (const oscillator of oscillators) {
    oscillator.onended = release;
    oscillator.start(time);
    oscillator.stop(endTime + 0.03);
  }
  return endTime;
}

/**
 * A room for the instruments: a convolver with a generated stereo tail. The noise is seeded, so
 * the room sounds the same every time, and smoothed more as it decays, so the tail darkens.
 * Returns null where the browser has no convolver.
 */
export function createReverb(context, { seconds, decayPower, preDelaySeconds }) {
  if (typeof context.createConvolver !== "function" || typeof context.createBuffer !== "function") return null;
  const rate = context.sampleRate ?? 44100;
  const length = Math.max(1, Math.floor(rate * seconds));
  const preDelay = Math.floor(rate * preDelaySeconds);
  const buffer = context.createBuffer(2, length, rate);
  let seed = 0x5f3759df;
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    let smoothed = 0;
    for (let index = preDelay; index < length; index += 1) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = seed / 2147483648 - 1;
      const progress = index / length;
      smoothed += (noise - smoothed) * (0.85 - 0.65 * progress);
      data[index] = smoothed * (1 - progress) ** decayPower;
    }
  }
  const convolver = context.createConvolver();
  convolver.buffer = buffer;
  return convolver;
}
