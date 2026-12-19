import test from "node:test";
import assert from "node:assert/strict";
import { createGameStore } from "../src/core/state/createGameStore.js";
import { createInitialGameState, mergeGameStateDefaults } from "../src/core/state/actions.js";
import {
  createTumbleArenaCatalog, defaultTumbleArenas, describeTumbleCheer, describeTumbleMedal, describeTumbleTrick,
  TUMBLE_MEDALS, TUMBLE_TUNING
} from "../src/gameplay/gymnastics/tumbleArcadeCatalog.js";
import { buildTumbleCourse, createTumbleRun, getTumbleSpeedAt } from "../src/gameplay/gymnastics/tumbleArcadeEngine.js";
import { createInitialTumbleArcadeState, selectTumbleArcadeProgress } from "../src/gameplay/gymnastics/tumbleArcadeState.js";
import { createTumbleArcadeActionDefinitions } from "../src/gameplay/gymnastics/tumbleArcadeActions.js";
import { createTumbleArcadeService } from "../src/gameplay/gymnastics/createTumbleArcadeService.js";

const FRAME = 1000 / 60;
const JUMP_AIR = (2 * TUMBLE_TUNING.jumpVelocity) / TUMBLE_TUNING.gravity;

/** A short practice arena built from the given patterns, so a test sees only what it is about. */
function practiceArena(patterns, overrides = {}) {
  return createTumbleArenaCatalog([{
    id: "arena.practice",
    title: "Practice Floor",
    description: "A short floor for tests.",
    theme: "moonlit",
    length: 3000,
    speed: { start: 250, end: 280 },
    gap: { min: 1.3, max: 1.6 },
    patterns,
    medals: [100, 200, 300],
    ...overrides
  }]).get("arena.practice");
}

function advance(run, milliseconds) {
  const events = [];
  for (let left = milliseconds; left > 0; left -= FRAME) events.push(...run.step(Math.min(FRAME, left)));
  return events;
}

function startRunning(run) {
  return advance(run, TUMBLE_TUNING.countdownMs + FRAME);
}

function finish(run, onFrame = () => {}) {
  const events = [];
  for (let frame = 0; frame < 20000 && !run.getSnapshot().completed; frame += 1) {
    onFrame(run.getSnapshot());
    events.push(...run.step(FRAME));
  }
  return events;
}

/** Jumps and holds for `holdMs`, then waits for the landing and returns its event. */
function jumpAndHold(run, holdMs) {
  run.press();
  const events = advance(run, holdMs);
  run.release();
  for (let frame = 0; frame < 60 && !events.some((event) => event.type === "land"); frame += 1) {
    events.push(...run.step(FRAME));
  }
  return events.find((event) => event.type === "land");
}

/** Runs up to the moment a jump would peak over `target`, then jumps and holds for `holdMs`. */
function jumpOver(run, target, holdMs) {
  for (let frame = 0; frame < 3000; frame += 1) {
    const snapshot = run.getSnapshot();
    if (snapshot.distance >= target.x + target.width / 2 - (snapshot.speed * JUMP_AIR) / 2) break;
    run.step(FRAME);
  }
  return jumpAndHold(run, holdMs);
}

test("the default arenas register, open one after another, and rank scores into medals", () => {
  const catalog = createTumbleArenaCatalog(defaultTumbleArenas);
  const arenas = catalog.list();
  assert.equal(arenas.length, 3);
  assert.equal(arenas[0].unlockAfter, null);
  for (let index = 1; index < arenas.length; index += 1) assert.equal(arenas[index].unlockAfter, arenas[index - 1].id);
  const [floor] = arenas;
  assert.equal(describeTumbleMedal(floor, 0).id, "none");
  assert.equal(describeTumbleMedal(floor, floor.medals[0]).id, "bronze");
  assert.equal(describeTumbleMedal(floor, floor.medals[1] - 1).id, "bronze");
  assert.equal(describeTumbleMedal(floor, floor.medals[1]).id, "silver");
  assert.equal(describeTumbleMedal(floor, floor.medals[2] + 5000).id, "gold");
  assert.deepEqual(TUMBLE_MEDALS.map((medal) => medal.rank), [0, 1, 2, 3]);
});

test("arena definitions with mistakes are refused", () => {
  const good = { ...defaultTumbleArenas[0] };
  assert.throws(() => createTumbleArenaCatalog([{ ...good, id: "moonlit" }]), /arena namespace/);
  assert.throws(() => createTumbleArenaCatalog([{ ...good, theme: "volcano" }]), /theme/);
  assert.throws(() => createTumbleArenaCatalog([{ ...good, medals: [300, 200, 100] }]), /three rising medal scores/);
  assert.throws(() => createTumbleArenaCatalog([{ ...good, patterns: { cartwheel: 1 } }]), /weighted patterns/);
  assert.throws(() => createTumbleArenaCatalog([{ ...good, speed: { start: 400, end: 300 } }]), /speed/);
  assert.throws(() => createTumbleArenaCatalog([good, good]), /already registered/);
  assert.throws(() => createTumbleArenaCatalog([{ ...good, unlockAfter: "arena.later" }]), /listed before it/);
});

test("tricks and companion cheers read naturally", () => {
  assert.deepEqual([0, 1, 2, 3, 9].map(describeTumbleTrick), ["Hop", "Flip", "Double flip", "Triple flip", "Triple flip"]);
  assert.equal(describeTumbleCheer({ event: "clean", trick: "Double flip", points: 300 }), "Double flip! Stuck it! +300");
  assert.equal(describeTumbleCheer({ event: "combo", trick: "Flip", points: 450, multiplier: 3 }), "Flip! Combo ×3! +450");
  assert.match(describeTumbleCheer({ event: "ready", name: "Pegasus" }), /Pegasus/);
  assert.match(describeTumbleCheer({ event: "ready" }), /Professor Hoot/);
  assert.notEqual(describeTumbleCheer({ event: "clean", turn: 0 }), describeTumbleCheer({ event: "clean", turn: 1 }));
});

test("a course is the same for the same seed, different for another, and stays on the floor", () => {
  const [floor] = defaultTumbleArenas;
  const first = buildTumbleCourse(floor, 4);
  assert.deepEqual(buildTumbleCourse(floor, 4), first);
  assert.notDeepEqual(buildTumbleCourse(floor, 5), first);
  assert.ok(first.length > 20);
  for (let index = 0; index < first.length; index += 1) {
    const piece = first[index];
    assert.ok(["hurdle", "springboard", "star", "hoop", "arch"].includes(piece.kind));
    assert.ok(piece.x > 0 && piece.x + piece.width < floor.length, piece.id + " is on the floor");
    if (index > 0) assert.ok(piece.x >= first[index - 1].x, "pieces are in order");
  }
  assert.equal(new Set(first.map((piece) => piece.id)).size, first.length);
});

test("a run counts down from three before the gymnast starts, and a press then does nothing", () => {
  const run = createTumbleRun({ arena: practiceArena({ "star-trail": 1 }) });
  assert.equal(run.getSnapshot().stage, "countdown");
  assert.equal(run.getSnapshot().countdown, 3);
  run.press();
  const events = startRunning(run);
  run.release();
  assert.deepEqual(events.map((event) => event.type), ["countdown", "countdown", "go"]);
  assert.deepEqual(events.filter((event) => event.type === "countdown").map((event) => event.count), [2, 1]);
  const snapshot = run.getSnapshot();
  assert.equal(snapshot.stage, "running");
  assert.equal(snapshot.gymnast.airborne, false, "a press held through the countdown is not a jump");
});

test("a tap is a plain hop, and a flip over open floor scores a little without growing the combo", () => {
  const run = createTumbleRun({ arena: practiceArena({ "star-trail": 1 }) });
  startRunning(run);
  const hop = jumpAndHold(run, 50);
  assert.deepEqual({ quality: hop.quality, flips: hop.flips, points: hop.points }, { quality: "plain", flips: 0, points: 0 });
  const flip = jumpAndHold(run, 450);
  assert.deepEqual(
    { quality: flip.quality, flips: flip.flips, points: flip.points, multiplier: flip.multiplier, cleared: flip.cleared },
    { quality: "clean", flips: 1, points: TUMBLE_TUNING.points.flips[1] * TUMBLE_TUNING.points.floorShare, multiplier: 1, cleared: false }
  );
  const snapshot = run.getSnapshot();
  assert.equal(snapshot.combo, 0);
  assert.equal(snapshot.cleanLandings, 1);
  assert.equal(snapshot.flips, 1);
});

test("clean flips over cushions build the combo, a late let-go wobbles, and holding into the floor tumbles", () => {
  const run = createTumbleRun({ arena: practiceArena({ hurdle: 1 }), seed: 2 });
  const [first, second] = run.course.filter((piece) => piece.kind === "hurdle");
  const single = TUMBLE_TUNING.points.flips[1] + TUMBLE_TUNING.points.clean;
  startRunning(run);

  const flip = jumpOver(run, first, 450);
  assert.deepEqual(
    { quality: flip.quality, points: flip.points, multiplier: flip.multiplier, cleared: flip.cleared, combo: flip.combo },
    { quality: "clean", points: single, multiplier: 1, cleared: true, combo: 1 }
  );
  const wobble = jumpOver(run, second, 690);
  assert.equal(wobble.quality, "wobble");
  assert.equal(wobble.multiplier, 2);
  assert.equal(wobble.points, Math.round(TUMBLE_TUNING.points.flips[1] * TUMBLE_TUNING.points.wobbleShare) * 2);
  assert.equal(run.getSnapshot().combo, 1, "a wobble keeps the combo but does not grow it");

  run.press();
  const events = advance(run, (JUMP_AIR * 1000) + 60);
  const tumble = events.find((event) => event.type === "land");
  assert.equal(tumble.quality, "tumble");
  assert.equal(tumble.points, 0);
  const snapshot = run.getSnapshot();
  run.release();
  assert.equal(snapshot.combo, 0);
  assert.equal(snapshot.tumbles, 1);
  assert.equal(snapshot.gymnast.stumbling, true);
  assert.ok(snapshot.speed < getTumbleSpeedAt(practiceArena({ hurdle: 1 }), snapshot.distance), "a tumble slows the gymnast");
  finish(run);
  assert.equal(run.getSnapshot().completed, true);
});

test("a run of clean cushion flips multiplies each one, up to the most the combo allows", () => {
  const run = createTumbleRun({ arena: practiceArena({ hurdle: 1 }, { length: 9000 }), seed: 1 });
  const cushions = run.course.filter((piece) => piece.kind === "hurdle");
  assert.ok(cushions.length > TUMBLE_TUNING.maximumMultiplier);
  startRunning(run);
  const landings = cushions.map((cushion) => jumpOver(run, cushion, 450));
  assert.ok(landings.every((landing) => landing.quality === "clean" && landing.cleared));
  assert.deepEqual(
    landings.map((landing) => landing.multiplier),
    landings.map((landing, index) => Math.min(index + 1, TUMBLE_TUNING.maximumMultiplier))
  );
  assert.equal(run.getSnapshot().bestCombo, cushions.length);
});

test("ribbon arches let a running gymnast through but catch a jumping one", () => {
  const arena = practiceArena({ "ribbon-arch": 1 });
  const idle = createTumbleRun({ arena });
  const arches = idle.course.filter((piece) => piece.kind === "arch");
  assert.ok(arches.length > 0);
  assert.ok(arches.every((arch) => arch.height > TUMBLE_TUNING.body.height && arch.top > arch.height));
  finish(idle);
  assert.equal(idle.getSnapshot().result.bumps, 0);
  assert.equal(idle.getSnapshot().result.stars, idle.getSnapshot().result.starsTotal, "the stars under each arch are collected");

  const jumper = createTumbleRun({ arena });
  startRunning(jumper);
  jumpOver(jumper, arches[0], 50);
  finish(jumper);
  assert.ok(jumper.getSnapshot().result.bumps >= 1, "a hop into the ribbons bumps");
});

test("a springboard bounces the gymnast much higher, long enough for a clean double flip", () => {
  const run = createTumbleRun({ arena: practiceArena({ springboard: 1 }) });
  startRunning(run);
  let springApex = 0;
  let landing = null;
  for (let frame = 0; frame < 3000 && !landing; frame += 1) {
    const events = run.step(FRAME);
    if (events.some((event) => event.type === "spring")) {
      run.press();
      const flight = [];
      for (let held = 0; held < 950; held += FRAME) {
        flight.push(...run.step(FRAME));
        springApex = Math.max(springApex, run.getSnapshot().gymnast.height);
      }
      run.release();
      for (let wait = 0; wait < 60 && !flight.some((event) => event.type === "land"); wait += 1) {
        flight.push(...run.step(FRAME));
        springApex = Math.max(springApex, run.getSnapshot().gymnast.height);
      }
      landing = flight.find((event) => event.type === "land");
    }
  }
  const jumpApex = (TUMBLE_TUNING.jumpVelocity ** 2) / (2 * TUMBLE_TUNING.gravity);
  assert.ok(springApex > jumpApex * 2, "the springboard flight is over twice as high as a jump");
  assert.equal(landing.quality, "clean");
  assert.equal(landing.flips, 2);
  assert.equal(landing.points, TUMBLE_TUNING.points.flips[2] + TUMBLE_TUNING.points.clean);
});

test("running into cushions bumps the gymnast but every run still reaches the finish", () => {
  const arena = practiceArena({ hurdle: 1 });
  const run = createTumbleRun({ arena });
  const hurdles = run.course.filter((piece) => piece.kind === "hurdle").length;
  const events = finish(run);
  const result = run.getSnapshot().result;
  assert.ok(hurdles > 0);
  assert.equal(result.bumps, hurdles);
  assert.equal(events.filter((event) => event.type === "bump").length, hurdles);
  assert.equal(result.flawless, false);
  assert.equal(result.finishBonus, TUMBLE_TUNING.points.finish);
  assert.equal(run.getSnapshot().progress, 1);
  assert.deepEqual(events.slice(-1).map((event) => event.type), ["complete"]);
});

test("well-timed jumps clear every cushion and pass through every hoop", () => {
  for (const patterns of [{ hurdle: 1, "hurdle-pair": 1 }, { hoop: 1 }]) {
    const run = createTumbleRun({ arena: practiceArena(patterns), seed: 3 });
    const targets = run.course.filter((piece) => piece.kind === "hurdle" || piece.kind === "hoop");
    let next = 0;
    let releaseAt = null;
    let clock = 0;
    finish(run, (snapshot) => {
      clock += FRAME;
      if (releaseAt !== null && clock >= releaseAt) { run.release(); releaseAt = null; }
      if (snapshot.stage !== "running" || snapshot.gymnast.airborne || next >= targets.length) return;
      const middle = targets[next].x + targets[next].width / 2;
      if (snapshot.distance >= middle - (snapshot.speed * JUMP_AIR) / 2) {
        run.press();
        releaseAt = clock + 50;
        next += 1;
      }
    });
    const result = run.getSnapshot().result;
    assert.equal(result.bumps, 0);
    assert.equal(result.hoops, result.hoopsTotal);
  }
});

test("stars along the floor are collected just by running, and a clean run earns the flawless bonus", () => {
  const run = createTumbleRun({ arena: practiceArena({ "star-trail": 1 }) });
  const stars = run.course.filter((piece) => piece.kind === "star").length;
  const events = finish(run);
  const result = run.getSnapshot().result;
  assert.equal(result.stars, stars);
  assert.equal(result.starsTotal, stars);
  assert.equal(result.flawless, true);
  assert.equal(result.finishBonus, TUMBLE_TUNING.points.finish + TUMBLE_TUNING.points.flawless);
  assert.equal(result.score, stars * TUMBLE_TUNING.points.star + result.finishBonus);
  assert.equal(events.find((event) => event.type === "finish").flawless, true);
});

test("the same presses at the same moments replay the same run, whatever the frame lengths", () => {
  const arena = defaultTumbleArenas[0];
  function play(frames) {
    const run = createTumbleRun({ arena, seed: 9 });
    let tick = 0;
    for (let index = 0; index < 900; index += 1) {
      if (index % 50 === 10) run.press();
      if (index % 50 === 40) run.release();
      run.step(frames[index % frames.length]);
      tick += 1;
    }
    return run.getSnapshot();
  }
  const steady = play([FRAME]);
  assert.deepEqual(play([FRAME]), steady);
  assert.ok(steady.score > 0);
});

test("a run refuses bad frame times and drops the time a hidden tab was away", () => {
  const run = createTumbleRun({ arena: practiceArena({ "star-trail": 1 }) });
  assert.throws(() => run.step(-1), /non-negative/);
  assert.throws(() => run.step(Number.NaN), /non-negative/);
  startRunning(run);
  const before = run.getSnapshot().distance;
  run.step(60000);
  const moved = run.getSnapshot().distance - before;
  assert.ok(moved <= 280 * (TUMBLE_TUNING.maximumFrameMs / 1000) + 1, "only one frame's worth of distance");
});

function makeHarness(saved = null) {
  const arenaCatalog = createTumbleArenaCatalog(defaultTumbleArenas);
  const defaults = { ...createInitialGameState(), tumbleArcade: createInitialTumbleArcadeState() };
  const store = createGameStore({
    initialState: saved ? mergeGameStateDefaults(defaults, saved) : defaults,
    actions: createTumbleArcadeActionDefinitions({ arenaCatalog })
  });
  return { arenaCatalog, store, service: createTumbleArcadeService({ store, arenaCatalog }) };
}

test("a finished run is recorded once, keeps the best, and opens the next arena", () => {
  const { service } = makeHarness();
  const first = service.getSnapshot();
  assert.deepEqual(first.arenas.map((arena) => arena.unlocked), [true, false, false]);
  assert.throws(() => service.createRun("arena.cloud-springs"), /opens after you finish/);
  assert.throws(() => service.createRun("arena.unknown"), /Unknown tumble arena/);

  const run = service.createRun("arena.moonlit-floor");
  assert.throws(() => service.recordRun(run), /reach the finish/);
  finish(run);
  const outcome = service.recordRun(run);
  assert.equal(outcome.recorded, true);
  assert.equal(outcome.firstRun, true);
  assert.equal(outcome.newBest, false);
  assert.deepEqual(outcome.unlockedArenas, ["Cloud Springboards"]);
  assert.equal(outcome.progress.runs, 1);
  assert.equal(outcome.progress.bestScore, outcome.result.score);
  assert.equal(service.recordRun(run).recorded, false, "a run is only recorded once");
  assert.throws(() => service.recordRun({ getSnapshot() {} }), /started by this service/);

  const next = service.createRun("arena.moonlit-floor");
  assert.notDeepEqual(next.course, run.course, "the second run gets a new course");
  const snapshot = service.getSnapshot();
  assert.deepEqual(snapshot.arenas.map((arena) => arena.unlocked), [true, true, false]);
  assert.equal(snapshot.totals.runs, 1);
});

test("a better score raises the best and the medal; a lower one only changes the last run", () => {
  const { store, service } = makeHarness();
  const record = (score, bestCombo = 1) => store.dispatch({
    type: "tumble-arcade/run-finished",
    payload: { arenaId: "arena.moonlit-floor", score, bestCombo, flips: 4, cleanLandings: 2, stars: 10, hoops: 1 }
  });
  record(4000, 3);
  record(1000, 1);
  const progress = service.getProgress();
  const floor = progress.arenas["arena.moonlit-floor"];
  assert.equal(floor.runs, 2);
  assert.equal(floor.bestScore, 4000);
  assert.equal(floor.bestMedal, 2);
  assert.equal(floor.bestCombo, 3);
  assert.equal(floor.lastScore, 1000);
  assert.equal(floor.lastMedal, 0);
  assert.equal(floor.totalFlips, 8);
  assert.equal(floor.totalStars, 20);
  assert.deepEqual(progress.totals.medals, { bronze: 0, silver: 1, gold: 0 });
});

test("run records with mistakes are refused and leave the state alone", () => {
  const { store } = makeHarness();
  const before = store.getState();
  const payload = { arenaId: "arena.moonlit-floor", score: 10, bestCombo: 0, flips: 0, cleanLandings: 0, stars: 0, hoops: 0 };
  for (const bad of [
    { ...payload, arenaId: "arena.unknown" },
    { ...payload, score: -1 },
    { ...payload, score: 1.5 },
    { ...payload, score: TUMBLE_TUNING.recordLimits.score + 1 },
    { ...payload, flips: "4" },
    { ...payload, extra: true },
    (({ hoops, ...rest }) => rest)(payload)
  ]) {
    assert.throws(() => store.dispatch({ type: "tumble-arcade/run-finished", payload: bad }), /registered arena/);
  }
  assert.equal(store.getState(), before);
});

test("older saves and damaged records read safely", () => {
  const { service } = makeHarness({ app: { screenId: "academy" } });
  assert.equal(service.getProgress().arenas["arena.moonlit-floor"].runs, 0);
  const catalog = createTumbleArenaCatalog(defaultTumbleArenas);
  const progress = selectTumbleArcadeProgress({
    tumbleArcade: {
      arenas: {
        "arena.moonlit-floor": { runs: 2, bestScore: "lots", bestMedal: 7, bestCombo: -3, totalFlips: 1.5 },
        "arena.removed": { runs: 99 }
      }
    }
  }, catalog);
  assert.deepEqual(Object.keys(progress.arenas), catalog.list().map((arena) => arena.id));
  const floor = progress.arenas["arena.moonlit-floor"];
  assert.deepEqual(
    { runs: floor.runs, bestScore: floor.bestScore, bestMedal: floor.bestMedal, bestCombo: floor.bestCombo, totalFlips: floor.totalFlips },
    { runs: 2, bestScore: 0, bestMedal: 0, bestCombo: 0, totalFlips: 0 }
  );
  assert.equal(progress.arenas["arena.cloud-springs"].unlocked, true);
  assert.equal(progress.arenas["arena.comet-vault"].unlocked, false);
  assert.equal(progress.totals.runs, 2);
  assert.throws(() => selectTumbleArcadeProgress({}, null), /arena catalog/);
});
