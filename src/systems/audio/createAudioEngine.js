import { AUDIO_MIX, INSTRUMENTS, SOUND_EFFECTS } from "./instrumentCatalog.js";
import { noteToMidi } from "./musicTheory.js";
import { getSceneTrack } from "./musicSequencer.js";
import { createReverb, playInstrumentNote } from "./synthVoices.js";

const DEFAULT_SETTINGS = Object.freeze({ masterVolume: 70, musicVolume: 24, sfxVolume: 55, muted: false });
const SILENT = 0.0001;

function normalizeSettings(settings = {}) {
  return Object.freeze({
    masterVolume: clampVolume(settings.masterVolume, DEFAULT_SETTINGS.masterVolume),
    musicVolume: clampVolume(settings.musicVolume, DEFAULT_SETTINGS.musicVolume),
    sfxVolume: clampVolume(settings.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    muted: settings.muted === true
  });
}
function clampVolume(value, fallback) {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : fallback;
}

/**
 * Local synthesized audio. AudioContext is constructed only after unlock() is
 * called from a user gesture. Failure is non-fatal and never blocks gameplay.
 *
 * Music is scheduled a little ahead of the audio clock, a bar at a time, from the pieces in
 * musicCatalog.js. A change of scene fades the old piece out under the new one.
 */
export function createAudioEngine({
  AudioContextCtor = globalThis.AudioContext ?? globalThis.webkitAudioContext,
  onStatus = () => {},
  setIntervalFn = (callback, delay) => globalThis.setInterval(callback, delay),
  clearIntervalFn = (handle) => globalThis.clearInterval(handle)
} = {}) {
  if (typeof onStatus !== "function") throw new TypeError("onStatus must be a function.");
  let context = null;
  let masterBus = null;
  let musicBus = null;
  let sfxBus = null;
  let duckBus = null;
  let settings = normalizeSettings();
  let unlocked = false;
  let available = typeof AudioContextCtor === "function";
  let destroyed = false;
  let activeTrack = null;
  let music = null;
  let fading = [];
  let timer = null;
  let lastTickTime = null;
  let liveMusicVoices = 0;
  let scheduledMusicNotes = 0;
  let createdEffectCount = 0;
  const ducks = new Map();
  let musicDuck = 1;

  function report(state, message) {
    try { onStatus(Object.freeze({ state, message, available, unlocked, track: activeTrack })); } catch {}
  }

  function applySettings() {
    if (!masterBus) return;
    masterBus.gain.value = settings.muted ? 0 : settings.masterVolume / 100;
    musicBus.gain.value = settings.musicVolume / 100;
    sfxBus.gain.value = settings.sfxVolume / 100;
  }

  function applyDuck() {
    if (!duckBus) return;
    const param = duckBus.gain;
    if (typeof param.setTargetAtTime === "function") {
      param.cancelScheduledValues?.(context.currentTime);
      param.setTargetAtTime(musicDuck, context.currentTime, AUDIO_MIX.duckTimeConstantSeconds);
    } else {
      param.value = musicDuck;
    }
  }

  function createGain(value) {
    const node = context.createGain();
    node.gain.value = value;
    return node;
  }

  function createBuses() {
    masterBus = context.createGain();
    musicBus = context.createGain();
    sfxBus = context.createGain();
    duckBus = createGain(musicDuck);
    musicBus.connect(duckBus);
    duckBus.connect(masterBus);
    sfxBus.connect(masterBus);
    // A gentle limiter keeps chords and effects that land together from clipping.
    if (typeof context.createDynamicsCompressor === "function") {
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.knee.value = 10;
      limiter.ratio.value = 4;
      limiter.attack.value = 0.004;
      limiter.release.value = 0.25;
      masterBus.connect(limiter);
      limiter.connect(context.destination);
    } else {
      masterBus.connect(context.destination);
    }
    const reverb = createReverb(context, {
      seconds: AUDIO_MIX.reverbSeconds,
      decayPower: AUDIO_MIX.reverbDecayPower,
      preDelaySeconds: AUDIO_MIX.reverbPreDelaySeconds
    });
    if (reverb) {
      const musicSend = createGain(AUDIO_MIX.musicReverbSend);
      const effectsSend = createGain(AUDIO_MIX.effectsReverbSend);
      duckBus.connect(musicSend);
      sfxBus.connect(effectsSend);
      musicSend.connect(reverb);
      effectsSend.connect(reverb);
      reverb.connect(masterBus);
    }
    applySettings();
  }

  async function unlock() {
    if (destroyed) return false;
    if (!available) {
      report("unsupported", "Audio is not available in this browser. The academy will continue without sound.");
      return false;
    }
    try {
      if (!context) {
        context = new AudioContextCtor();
        if (!context || typeof context.createGain !== "function" || typeof context.createOscillator !== "function") {
          throw new Error("The browser returned an incomplete Web Audio implementation.");
        }
        createBuses();
      }
      if (context.state === "suspended" && typeof context.resume === "function") await context.resume();
      unlocked = context.state !== "closed";
      applySettings();
      report(unlocked ? "ready" : "unavailable", unlocked
        ? "Sound is ready. Music and effects will play at your chosen levels."
        : "Audio could not be started. You can continue playing without sound.");
      return unlocked;
    } catch (error) {
      available = false;
      unlocked = false;
      report("error", "Sound could not be started. The academy will continue without audio.");
      return false;
    }
  }

  function stopTimer() {
    if (timer !== null) clearIntervalFn(timer);
    timer = null;
    lastTickTime = null;
  }

  function scheduleBar(piece, bar, startTime) {
    for (const event of bar.events) {
      liveMusicVoices += 1;
      scheduledMusicNotes += 1;
      playInstrumentNote(context, piece.gain, INSTRUMENTS[event.instrument], {
        time: startTime + event.beat * piece.track.secondsPerBeat,
        midi: event.midi,
        length: event.length * piece.track.secondsPerBeat,
        velocity: event.velocity,
        onEnded: () => { liveMusicVoices = Math.max(0, liveMusicVoices - 1); }
      });
    }
  }

  /** Schedules every bar that starts before the look-ahead horizon, and drops faded pieces. */
  function scheduleAhead() {
    if (!context || destroyed) return;
    const now = context.currentTime;
    // A throttled timer (a background tab) ticks rarely, so the horizon stretches to cover the gap.
    const gap = lastTickTime === null ? 0 : now - lastTickTime;
    lastTickTime = now;
    const horizon = now + Math.min(AUDIO_MIX.maxLookaheadSeconds, Math.max(AUDIO_MIX.lookaheadSeconds, gap * 1.5));
    if (music) {
      // After a stall, the piece carries on from here rather than crowding the missed notes together.
      if (music.nextBarTime < now - 0.02) music.nextBarTime = now + 0.05;
      while (music.nextBarTime < horizon) {
        scheduleBar(music, music.track.bars[music.barIndex], music.nextBarTime);
        music.nextBarTime += music.track.barSeconds;
        music.barIndex = (music.barIndex + 1) % music.track.bars.length;
      }
    }
    const kept = [];
    for (const piece of fading) {
      if (now >= piece.silentAt) {
        try { piece.gain.disconnect(); } catch {}
      } else {
        kept.push(piece);
      }
    }
    fading = kept;
    if (!music && fading.length === 0) stopTimer();
  }

  function fadeOut(piece, seconds) {
    const now = context.currentTime;
    const param = piece.gain.gain;
    param.cancelScheduledValues?.(now);
    param.setValueAtTime(Math.max(SILENT, Number(param.value) || SILENT), now);
    param.exponentialRampToValueAtTime(SILENT, now + seconds);
    fading.push({ gain: piece.gain, silentAt: now + seconds + 0.05 });
  }

  function stopMusic() {
    for (const piece of [music, ...fading]) {
      if (!piece) continue;
      try { piece.gain.disconnect(); } catch {}
    }
    music = null;
    fading = [];
    activeTrack = null;
    liveMusicVoices = 0;
    stopTimer();
  }

  function startMusic(sceneId = "academy") {
    if (destroyed || !unlocked || !context || !musicBus) return false;
    try {
      const track = getSceneTrack(sceneId);
      if (music && music.track.id === track.id) {
        activeTrack = sceneId;
        return true;
      }
      if (music) fadeOut(music, AUDIO_MIX.fadeOutSeconds);
      const now = context.currentTime;
      const gain = context.createGain();
      gain.gain.setValueAtTime(SILENT, now);
      gain.gain.exponentialRampToValueAtTime(AUDIO_MIX.musicLevel, now + AUDIO_MIX.fadeInSeconds);
      gain.connect(musicBus);
      music = { track, gain, barIndex: 0, nextBarTime: now + AUDIO_MIX.startDelaySeconds };
      activeTrack = sceneId;
      scheduleAhead();
      if (timer === null) timer = setIntervalFn(scheduleAhead, AUDIO_MIX.schedulerIntervalMs);
      report("playing", track.title + " is playing.");
      return true;
    } catch (error) {
      stopMusic();
      report("error", "Background music could not be played. Sound effects may still be available.");
      return false;
    }
  }

  function playSfx(effectId = "select") {
    if (destroyed || !unlocked || !context || !sfxBus) return false;
    const phrase = Object.hasOwn(SOUND_EFFECTS, effectId) ? SOUND_EFFECTS[effectId] : null;
    if (!phrase) return false;
    try {
      const now = context.currentTime;
      for (const note of phrase) {
        playInstrumentNote(context, sfxBus, INSTRUMENTS[note.instrument], {
          time: now + note.at,
          midi: noteToMidi(note.note),
          length: 0.2,
          velocity: note.velocity
        });
      }
      createdEffectCount += 1;
      return true;
    } catch {
      report("error", "A sound effect could not be played.");
      return false;
    }
  }

  /**
   * Lowers the music while something needs to be heard over it: narration, or the beat of a
   * gymnastics routine. Each source keeps its own level, and the quietest wins; 1 releases it.
   */
  function setMusicDuck(factor = 1, source = "narration") {
    const level = Number.isFinite(factor) ? Math.min(1, Math.max(0, factor)) : 1;
    if (level >= 1) ducks.delete(source);
    else ducks.set(source, level);
    musicDuck = Math.min(1, ...ducks.values());
    applyDuck();
    return musicDuck;
  }

  function setSettings(nextSettings = {}) {
    if (destroyed) return settings;
    settings = normalizeSettings({ ...settings, ...nextSettings });
    applySettings();
    return settings;
  }

  async function destroy() {
    if (destroyed) return;
    stopMusic();
    destroyed = true;
    unlocked = false;
    try {
      if (context && context.state !== "closed" && typeof context.close === "function") await context.close();
    } catch {}
    context = null;
    masterBus = null;
    musicBus = null;
    sfxBus = null;
    duckBus = null;
    report("stopped", "Audio has been stopped.");
  }

  return Object.freeze({
    unlock, startMusic, stopMusic, playSfx, setSettings, setMusicDuck, destroy,
    getSettings: () => settings,
    getDiagnostics: () => Object.freeze({
      available, unlocked, destroyed, activeTrack,
      activePiece: music?.track.id ?? null,
      activeMusicVoices: liveMusicVoices,
      scheduledMusicNotes,
      createdEffectCount,
      musicDuck,
      settings
    })
  });
}
