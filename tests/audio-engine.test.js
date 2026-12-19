import test from "node:test";
import assert from "node:assert/strict";
import { createAudioEngine } from "../src/systems/audio/createAudioEngine.js";
import { createAudioService } from "../src/systems/audio/createAudioService.js";
import { selectAudioSettings } from "../src/systems/audio/audioSettings.js";
import { createGameStore } from "../src/core/state/createGameStore.js";

class AudioParam {
  constructor(value = 0) { this.value = value; this.events = []; }
  setValueAtTime(value, time) { this.value = value; this.events.push(["set", value, time]); }
  linearRampToValueAtTime(value, time) { this.value = value; this.events.push(["linear", value, time]); }
  exponentialRampToValueAtTime(value, time) { this.value = value; this.events.push(["ramp", value, time]); }
  setTargetAtTime(value, time, constant) { this.value = value; this.events.push(["target", value, time, constant]); }
  cancelScheduledValues(time) { this.events.push(["cancel", time]); }
}
class AudioNode {
  constructor(kind) {
    this.kind = kind; this.gain = new AudioParam(1); this.frequency = new AudioParam(440); this.detune = new AudioParam();
    this.Q = new AudioParam(1); this.connections = []; this.stops = 0; this.startTime = null; this.stopTime = null;
    for (const name of ["threshold", "knee", "ratio", "attack", "release"]) this[name] = new AudioParam();
  }
  connect(node) { this.connections.push(node); }
  disconnect() { this.disconnected = true; }
  start(time) { this.started = true; this.startTime = time; }
  stop(time) { this.stops += 1; this.stopTime = time; this.onended?.(); }
}
class FakeAudioContext {
  static instances = [];
  constructor() {
    this.state = "suspended"; this.currentTime = 4; this.sampleRate = 8000; this.destination = new AudioNode("destination");
    this.gains = []; this.oscillators = []; this.filters = []; this.convolvers = []; this.resumed = false; this.closed = false;
    FakeAudioContext.instances.push(this);
  }
  createGain() { const node = new AudioNode("gain"); this.gains.push(node); return node; }
  createOscillator() { const node = new AudioNode("oscillator"); this.oscillators.push(node); return node; }
  createBiquadFilter() { const node = new AudioNode("filter"); this.filters.push(node); return node; }
  createDynamicsCompressor() { return new AudioNode("compressor"); }
  createConvolver() { const node = new AudioNode("convolver"); this.convolvers.push(node); return node; }
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { numberOfChannels: channels, length, sampleRate, getChannelData: (channel) => data[channel] };
  }
  async resume() { this.resumed = true; this.state = "running"; }
  async close() { this.closed = true; this.state = "closed"; }
}
/** A manual scheduler clock: tests run its ticks themselves after moving the audio clock. */
function makeTimers() {
  const timers = { callback: null, cleared: 0, created: 0 };
  timers.setIntervalFn = (callback) => { timers.callback = callback; timers.created += 1; return timers.created; };
  timers.clearIntervalFn = () => { timers.callback = null; timers.cleared += 1; };
  timers.tick = () => timers.callback?.();
  return timers;
}
async function unlockedEngine() {
  const timers = makeTimers();
  const engine = createAudioEngine({ AudioContextCtor: FakeAudioContext, ...timers });
  await engine.unlock();
  return { engine, timers, context: FakeAudioContext.instances.at(-1) };
}
class EventTargetStub {
  constructor() { this.listeners = new Map(); }
  addEventListener(type, callback) {
    const records = this.listeners.get(type) ?? new Set();
    records.add(callback); this.listeners.set(type, records);
  }
  removeEventListener(type, callback) { this.listeners.get(type)?.delete(callback); }
  async emit(type, event = {}) {
    for (const callback of [...(this.listeners.get(type) ?? [])]) await callback(event);
  }
  count(type) { return this.listeners.get(type)?.size ?? 0; }
}

test("audio engine creates no AudioContext before an explicit unlock", () => {
  FakeAudioContext.instances.length = 0;
  const engine = createAudioEngine({ AudioContextCtor: FakeAudioContext, ...makeTimers() });
  assert.equal(FakeAudioContext.instances.length, 0);
  assert.equal(engine.playSfx("select"), false);
  assert.equal(engine.startMusic("academy"), false);
  assert.equal(engine.getDiagnostics().unlocked, false);
});

test("unlock builds the mixer, a generated reverb and a limiter, and music starts a piece", async () => {
  FakeAudioContext.instances.length = 0;
  const { engine, timers, context } = await unlockedEngine();
  assert.equal(context.resumed, true);
  assert.equal(context.convolvers.length, 1);
  const impulse = context.convolvers[0].buffer;
  assert.equal(impulse.numberOfChannels, 2);
  assert.ok(impulse.getChannelData(0).some((sample) => sample !== 0), "the reverb tail is generated");
  assert.equal(engine.startMusic("academy"), true);
  const diagnostics = engine.getDiagnostics();
  assert.equal(diagnostics.activeTrack, "academy");
  assert.equal(diagnostics.activePiece, "starlight-waltz");
  assert.ok(diagnostics.scheduledMusicNotes > 0, "the first bar is scheduled at once");
  assert.equal(timers.created, 1);
  assert.ok(context.oscillators.every((oscillator) => oscillator.startTime >= context.currentTime));
  await engine.destroy();
  assert.equal(context.closed, true);
  assert.equal(timers.cleared, 1);
});

test("the scheduler plays bars just ahead of the audio clock and recovers from a stalled timer", async () => {
  const { engine, timers, context } = await unlockedEngine();
  engine.startMusic("academy");
  const firstBar = engine.getDiagnostics().scheduledMusicNotes;
  // Nothing new is due until the next bar comes within the look-ahead.
  timers.tick();
  assert.equal(engine.getDiagnostics().scheduledMusicNotes, firstBar);
  context.currentTime += 1.4;
  timers.tick();
  assert.ok(engine.getDiagnostics().scheduledMusicNotes > firstBar);
  // After a long stall the piece carries on from now; no note is scheduled in the past.
  const before = context.oscillators.length;
  context.currentTime += 30;
  timers.tick();
  const late = context.oscillators.slice(before);
  assert.ok(late.length > 0);
  assert.ok(late.every((oscillator) => oscillator.startTime >= context.currentTime));
  await engine.destroy();
});

test("a new scene fades the old piece out, and a scene with the same piece keeps playing", async () => {
  const { engine, context } = await unlockedEngine();
  engine.startMusic("academy");
  const academyGain = context.gains.find((gain) => gain.gain.events.some((event) => event[0] === "ramp" && event[1] > 1));
  assert.ok(academyGain, "the piece fades in to its mix level");
  engine.startMusic("pets");
  assert.equal(engine.getDiagnostics().activePiece, "moonbeam-lullaby");
  assert.deepEqual(academyGain.gain.events.at(-1).slice(0, 2), ["ramp", 0.0001]);
  const scheduled = engine.getDiagnostics().scheduledMusicNotes;
  assert.equal(engine.startMusic("pets"), true);
  assert.equal(engine.getDiagnostics().scheduledMusicNotes, scheduled, "the same piece is not restarted");
  engine.stopMusic();
  assert.equal(engine.getDiagnostics().activeTrack, null);
  assert.equal(engine.getDiagnostics().activePiece, null);
  assert.equal(academyGain.disconnected, true);
  await engine.destroy();
});

test("every scene has its own piece", async () => {
  const { engine } = await unlockedEngine();
  const pieces = new Set();
  for (const scene of ["academy", "gymnastics", "pets", "wardrobe", "quests"]) {
    engine.startMusic(scene);
    pieces.add(engine.getDiagnostics().activePiece);
  }
  assert.equal(pieces.size, 5);
  engine.startMusic("somewhere-new");
  assert.equal(engine.getDiagnostics().activePiece, "starlight-waltz");
  await engine.destroy();
});

test("effects play short chime phrases, and unknown effect IDs are ignored", async () => {
  const { engine, context } = await unlockedEngine();
  assert.equal(engine.playSfx("sparkle"), true);
  assert.equal(engine.playSfx("not-a-sound"), false);
  assert.equal(engine.playSfx("toString"), false);
  const notes = context.oscillators.filter((oscillator) => oscillator.started);
  assert.ok(notes.length >= 5, "the sparkle is a run of notes");
  assert.ok(notes.every((oscillator) => oscillator.stops === 1));
  assert.equal(engine.getDiagnostics().createdEffectCount, 1);
  await engine.destroy();
});

test("the gymnastics metronome beat is a short, immediate tick", async () => {
  const { engine, context } = await unlockedEngine();
  assert.equal(engine.playSfx("beat"), true);
  const tick = context.oscillators.filter((oscillator) => oscillator.started);
  assert.ok(tick.length > 0);
  assert.ok(tick.every((oscillator) => oscillator.startTime === context.currentTime));
  assert.ok(tick.every((oscillator) => oscillator.stopTime - context.currentTime < 0.25));
  assert.equal(engine.getDiagnostics().createdEffectCount, 1);
  await engine.destroy();
});

test("master, music, effects, and mute update their independent buses immediately", async () => {
  const { engine, context } = await unlockedEngine();
  const [master, music, effects, duck] = context.gains;
  engine.setSettings({ masterVolume: 50, musicVolume: 30, sfxVolume: 80 });
  assert.equal(master.gain.value, 0.5);
  assert.equal(music.gain.value, 0.3);
  assert.equal(effects.gain.value, 0.8);
  engine.setSettings({ muted: true });
  assert.equal(master.gain.value, 0);
  assert.equal(music.gain.value, 0.3);
  engine.setSettings({ muted: false, masterVolume: 140 });
  assert.equal(master.gain.value, 1);
  engine.setMusicDuck(0.25);
  assert.equal(duck.gain.value, 0.25);
  assert.equal(music.gain.value, 0.3, "ducking leaves the saved music volume alone");
  engine.setSettings({ musicVolume: 40 });
  assert.equal(music.gain.value, 0.4);
  assert.equal(duck.gain.value, 0.25);
  engine.setMusicDuck(1);
  assert.equal(duck.gain.value, 1);
  await engine.destroy();
});

test("ducks from narration and a gymnastics routine combine, and each releases on its own", async () => {
  const { engine, context } = await unlockedEngine();
  const duck = context.gains[3];
  assert.equal(engine.setMusicDuck(0.35), 0.35);
  assert.equal(engine.setMusicDuck(0.2, "gymnastics-rhythm"), 0.2);
  assert.equal(duck.gain.value, 0.2);
  assert.equal(engine.setMusicDuck(1, "gymnastics-rhythm"), 0.35, "narration still holds the music down");
  assert.equal(engine.setMusicDuck(1), 1);
  assert.equal(duck.gain.value, 1);
  assert.deepEqual(duck.gain.events.at(-1).slice(0, 2), ["target", 1], "the level glides rather than jumps");
  await engine.destroy();
});

test("a duck set before sound is unlocked applies once it is", async () => {
  const timers = makeTimers();
  const engine = createAudioEngine({ AudioContextCtor: FakeAudioContext, ...timers });
  engine.setMusicDuck(0.2, "gymnastics-rhythm");
  await engine.unlock();
  assert.equal(FakeAudioContext.instances.at(-1).gains[3].gain.value, 0.2);
  await engine.destroy();
});

test("unsupported or failing audio contexts return a graceful unavailable result", async () => {
  const unsupported = createAudioEngine({ AudioContextCtor: null });
  assert.equal(await unsupported.unlock(), false);
  assert.equal(unsupported.playSfx("select"), false);
  await unsupported.destroy();

  class BrokenContext { constructor() { throw new Error("blocked by browser"); } }
  const broken = createAudioEngine({ AudioContextCtor: BrokenContext });
  assert.equal(await broken.unlock(), false);
  assert.equal(broken.getDiagnostics().available, false);
  await broken.destroy();
});

test("service unlocks only after a user gesture and removes gesture listeners", async () => {
  const calls = [];
  const engine = {
    setSettings: (settings) => calls.push(["settings", settings]),
    unlock: async () => { calls.push(["unlock"]); return true; },
    startMusic: (track) => calls.push(["music", track]),
    playSfx: (name) => calls.push(["sfx", name]),
    destroy: async () => calls.push(["destroy"])
  };
  const target = new EventTargetStub();
  const root = { contains: (node) => node.inside === true };
  const store = createGameStore();
  const service = createAudioService({ engine, store, gestureTarget: target, root });
  await service.start();
  assert.equal(target.count("pointerdown"), 1);
  assert.equal(target.count("keydown"), 1);
  await target.emit("pointerdown", { target: { inside: false } });
  assert.equal(calls.some((call) => call[0] === "unlock"), false);
  await target.emit("pointerdown", { target: { inside: true } });
  assert.equal(calls.some((call) => call[0] === "unlock"), true);
  assert.equal(target.count("pointerdown"), 0);
  assert.deepEqual(calls.find((call) => call[0] === "music"), ["music", "academy"]);
  await service.stop();
  assert.equal(calls.at(-1)[0], "destroy");
});

test("service forwards persisted mixer settings and plays UI navigation sounds", async () => {
  const calls = [];
  const engine = {
    setSettings: (settings) => calls.push(["settings", settings]),
    unlock: async () => true,
    startMusic: (track) => calls.push(["music", track]),
    playSfx: (name) => calls.push(["sfx", name]),
    destroy: async () => {}
  };
  const target = new EventTargetStub();
  const store = createGameStore();
  const service = createAudioService({ engine, store, gestureTarget: target });
  await service.start();
  store.dispatch({ type: "audio/settings-updated", payload: { masterVolume: 42, muted: true } });
  assert.deepEqual(calls.at(-1), ["settings", { masterVolume: 42, musicVolume: 24, sfxVolume: 55, muted: true }]);
  store.dispatch({ type: "hub/dock-selected", payload: { dockId: "pets" } });
  assert.deepEqual(calls.slice(-3).map((call) => call[0]), ["settings", "music", "sfx"]);
  assert.equal(calls.at(-2)[1], "pets");
  store.dispatch({ type: "ui/overlay-opened", payload: { overlayId: "settings" } });
  assert.deepEqual(calls.at(-1), ["sfx", "open"]);
  store.dispatch({ type: "ui/overlay-closed" });
  assert.deepEqual(calls.at(-1), ["sfx", "close"]);
  await service.stop();
});

test("service passes a named music duck to the engine", async () => {
  const ducks = [];
  const engine = {
    setSettings() {}, unlock: async () => true, startMusic() {}, playSfx() {}, destroy: async () => {},
    setMusicDuck: (factor, source) => { ducks.push([source, factor]); return factor; }
  };
  const service = createAudioService({ engine, store: createGameStore(), gestureTarget: new EventTargetStub() });
  assert.equal(service.setMusicDuck("gymnastics-rhythm", 0.2), 0.2);
  service.setMusicDuck("gymnastics-rhythm", 1);
  assert.deepEqual(ducks, [["gymnastics-rhythm", 0.2], ["gymnastics-rhythm", 1]]);
  assert.throws(() => service.setMusicDuck("", 0.5), /source name/);
});

test("service plays a scene's music on request, and remembers it until sound is unlocked", async () => {
  const music = [];
  const engine = {
    setSettings() {}, unlock: async () => true, startMusic: (track) => music.push(track), playSfx() {}, destroy: async () => {}
  };
  const target = new EventTargetStub();
  const service = createAudioService({ engine, store: createGameStore(), gestureTarget: target });
  await service.start();
  assert.equal(service.playScene("arcade"), false, "nothing plays before a gesture unlocks sound");
  assert.deepEqual(music, []);
  await target.emit("pointerdown", {});
  assert.deepEqual(music, ["arcade"], "unlocking starts the scene asked for last");
  service.playScene("gymnastics");
  assert.deepEqual(music, ["arcade", "gymnastics"]);
  assert.throws(() => service.playScene(""), /scene name/);
  await service.stop();
});

test("audio settings selector provides safe defaults for older saves", () => {
  assert.deepEqual(selectAudioSettings({}), {
    masterVolume: 70, musicVolume: 24, sfxVolume: 55, muted: false
  });
});

test("audio settings actions validate ranges and preserve unspecified mixer settings", () => {
  const store = createGameStore();
  store.dispatch({ type: "audio/settings-updated", payload: { masterVolume: 33 } });
  store.dispatch({ type: "audio/settings-updated", payload: { muted: true } });
  assert.deepEqual(selectAudioSettings(store.getState()), {
    masterVolume: 33, musicVolume: 24, sfxVolume: 55, muted: true
  });
  const current = store.getState();
  assert.throws(() => store.dispatch({ type: "audio/settings-updated", payload: { musicVolume: 101 } }), /0 to 100/);
  assert.throws(() => store.dispatch({ type: "audio/settings-updated", payload: { muted: 1 } }), /boolean/);
  assert.throws(() => store.dispatch({ type: "audio/settings-updated", payload: {} }), /at least one/);
  assert.equal(store.getState(), current);
});
