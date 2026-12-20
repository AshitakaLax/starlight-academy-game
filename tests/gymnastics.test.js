import test from "node:test";
import assert from "node:assert/strict";
import { createGameStore } from "../src/core/state/createGameStore.js";
import { createInitialGameState, mergeGameStateDefaults } from "../src/core/state/actions.js";
import { gameConfig } from "../src/config/gameConfig.js";
import {
  GYMNASTICS_MOVES, createGymnasticsRoutine, createGymnasticsRoutineCatalog, defaultGymnasticsRoutines,
  findGymnasticsMoveByKey, isRoutineUnlocked
} from "../src/gameplay/gymnastics/gymnasticsCatalog.js";
import { createGymnasticsEngine } from "../src/gameplay/gymnastics/gymnasticsEngine.js";
import { createInitialGymnasticsState, selectGymnasticsProgress } from "../src/gameplay/gymnastics/gymnasticsState.js";
import { createGymnasticsActionDefinitions } from "../src/gameplay/gymnastics/gymnasticsActions.js";
import { createGymnasticsService } from "../src/gameplay/gymnastics/createGymnasticsService.js";
import { combineGymnasticsScores, rateGymnasticsRoutine } from "../src/gameplay/gymnastics/gymnasticsScoring.js";
import { describeStudioPoses, drawGymnasticsStudio } from "../src/rendering/scenes/drawGymnasticsStudio.js";
import { createGymnastPoseIconMarkup } from "../src/rendering/scenes/gymnastFigure.js";

const routineCatalog = createGymnasticsRoutineCatalog(defaultGymnasticsRoutines);
const routine = routineCatalog.list()[0];
const beatIntervalMs = 60000 / routine.bpm;
const countInDurationMs = routine.countInBeats * beatIntervalMs;
const leadMs = gameConfig.gymnastics.movesLeadBeats * beatIntervalMs;
const pauseMs = gameConfig.gymnastics.movesPauseBeats * beatIntervalMs;
const STEP = 25;

function makeHarness(saved = null) {
  const defaults = {
    ...createInitialGameState(),
    gymnastics: createInitialGymnasticsState()
  };
  const initialState = saved ? mergeGameStateDefaults(defaults, saved) : defaults;
  const store = createGameStore({
    initialState,
    actions: createGymnasticsActionDefinitions({ routineCatalog })
  });
  const service = createGymnasticsService({ store, routineCatalog });
  return { store, service };
}

/** Lets time pass until it is the player's turn to copy, or Mirror Moves has ended. */
function untilCopy(engine, at) {
  let snapshot = engine.update(at);
  while (snapshot.stage === "moves" && snapshot.moves.phase !== "copy") {
    at += STEP;
    snapshot = engine.update(at);
  }
  return at;
}

/** Copies the round on screen; the pose at index `slipAt`, if any, is answered wrongly instead. */
function copyRound(engine, at, slipAt = null) {
  at = untilCopy(engine, at);
  const snapshot = engine.getSnapshot();
  if (snapshot.stage !== "moves") return { at, result: null };
  let result = null;
  for (let index = 0; index < snapshot.moves.sequence.length; index += 1) {
    const expected = snapshot.moves.sequence[index];
    const choice = index === slipAt ? GYMNASTICS_MOVES.find((move) => move.id !== expected).id : expected;
    result = engine.chooseMove(choice, at);
    at += 300;
    if (!result.correct) break;
  }
  return { at, result };
}

function copyEveryRound(engine, startAt = 0) {
  engine.start(startAt);
  let at = startAt;
  while (engine.getSnapshot().stage === "moves") at = copyRound(engine, at).at;
  return at;
}

function untilRhythm(engine, at) {
  let snapshot = engine.update(at);
  while (snapshot.stage !== "rhythm") {
    at += STEP;
    snapshot = engine.update(at);
  }
  return snapshot.rhythmStartedAtMs;
}

function beginRhythm(engine, startAt = 0) {
  engine.start(startAt);
  engine.skipMoves(startAt + 1);
  return untilRhythm(engine, startAt + 1);
}

function finishRhythm(engine, rhythmStart) {
  return engine.update(rhythmStart + routine.beatCheckpoints.at(-1) * beatIntervalMs
    + gameConfig.gymnastics.timingWindowMs + 1);
}

function completeWithNoBeats(engine, startAt = 0, copy = true) {
  if (!copy) return finishRhythm(engine, beginRhythm(engine, startAt));
  return finishRhythm(engine, untilRhythm(engine, copyEveryRound(engine, startAt)));
}

function completeWithPerfectBeats(engine, startAt = 0) {
  const rhythmStart = untilRhythm(engine, copyEveryRound(engine, startAt));
  for (const beat of routine.beatCheckpoints) {
    const result = engine.tapBeat(rhythmStart + beat * beatIntervalMs);
    assert.equal(result.accepted, true);
  }
  return finishRhythm(engine, rhythmStart);
}

test("routine catalog registers a valid data-driven ribbon routine", () => {
  assert.equal(routineCatalog.list()[0], routine);
  assert.equal(routine.id, "routine.starlight-ribbon");
  assert.equal(routine.unlockChapterId, null);
  assert.equal(routine.bpm, 96);
  assert.equal(routine.countInBeats, 4);
  assert.deepEqual(routine.moves, ["star", "tuck", "arabesque", "leap"]);
  assert.equal(routine.firstRound, 2);
  assert.ok(routine.beatCheckpoints.length >= 2);
  assert.equal(routineCatalog.get(routine.id), routine);
  assert.equal(routineCatalog.has("routine.unknown"), false);
});

test("the four poses each have their own name, arrow key and cue", () => {
  assert.deepEqual(GYMNASTICS_MOVES.map((move) => move.id), ["star", "arabesque", "leap", "tuck"]);
  for (const property of ["title", "key", "arrow", "cue"]) {
    assert.equal(new Set(GYMNASTICS_MOVES.map((move) => move[property])).size, 4, property + " repeats");
  }
  assert.equal(findGymnasticsMoveByKey("ArrowDown").id, "tuck");
  assert.equal(findGymnasticsMoveByKey("ArrowUp").title, "Star jump");
  assert.equal(findGymnasticsMoveByKey(" "), null);
});

test("every routine is valid, and the later ones open as chapters are completed", () => {
  const routines = routineCatalog.list();
  assert.deepEqual(routines.map((entry) => entry.id), [
    "routine.starlight-ribbon", "routine.lyre-arcs", "routine.beam-zigzag", "routine.tidal-spiral"
  ]);
  assert.deepEqual(routines.map((entry) => entry.unlockChapterId), [null, "chapter-02", "chapter-04", "chapter-08"]);
  assert.ok(routines.every((entry, index) => index === 0 || entry.moves.length >= routines[index - 1].moves.length),
    "each later routine has a chain at least as long");
  for (const entry of routines) {
    const engine = createGymnasticsEngine({ routine: entry, config: gameConfig.gymnastics });
    const snapshot = engine.start(0);
    assert.equal(snapshot.stage, "moves", entry.id + " should open with Mirror Moves.");
    assert.equal(snapshot.moves.roundCount, entry.moves.length - entry.firstRound + 1);
  }
  const completed = new Set(["chapter-01", "chapter-02"]);
  const unlocked = routines.filter((entry) => isRoutineUnlocked(entry, (id) => completed.has(id)));
  assert.deepEqual(unlocked.map((entry) => entry.id), ["routine.starlight-ribbon", "routine.lyre-arcs"]);
  assert.equal(isRoutineUnlocked(routines[3]), false);
  assert.throws(() => createGymnasticsRoutine({ ...routine, unlockChapterId: "quest-02" }), /chapter-NN/);
});

test("routine definitions reject invalid identifiers, tempo, moves, first rounds and beat order", () => {
  assert.throws(() => createGymnasticsRoutine({ ...routine, id: "bad-id" }), /routine namespace/);
  assert.throws(() => createGymnasticsRoutine({ ...routine, bpm: 200 }), /40 and 180/);
  assert.throws(() => createGymnasticsRoutine({ ...routine, moves: ["star", "cartwheel", "tuck"] }), /known poses/);
  assert.throws(() => createGymnasticsRoutine({ ...routine, moves: ["star", "tuck"] }), /3 to 8/);
  assert.throws(() => createGymnasticsRoutine({ ...routine, firstRound: 5 }), /first round/);
  assert.throws(() => createGymnasticsRoutine({ ...routine, firstRound: 1 }), /first round/);
  assert.throws(() => createGymnasticsRoutine({ ...routine, beatCheckpoints: [0, 2, 2] }), /increasing/);
  assert.throws(() => createGymnasticsRoutineCatalog([routine, routine]), /already registered/);
});

test("after a short lead the Star Coach shows one pose a beat, then it is the player's turn", () => {
  const engine = createGymnasticsEngine({ routine });
  assert.equal(engine.getSnapshot().stage, "preview");
  assert.equal(engine.getSnapshot().moves, null);
  engine.start(500);
  assert.equal(engine.update(500 + leadMs - 1).moves.phase, "watch");
  let snapshot = engine.update(500 + leadMs);
  assert.equal(snapshot.moves.phase, "show");
  assert.deepEqual(snapshot.moves.sequence, routine.moves.slice(0, routine.firstRound));
  assert.equal(snapshot.moves.shownIndex, 0);
  assert.equal(engine.update(500 + leadMs + beatIntervalMs).moves.shownIndex, 1);
  snapshot = engine.update(500 + leadMs + routine.firstRound * beatIntervalMs);
  assert.equal(snapshot.moves.phase, "copy");
  assert.equal(snapshot.moves.shownIndex, null);
  assert.equal(snapshot.moves.enteredCount, 0);
});

test("a pose chosen while the coach is still showing is ignored, not counted as a slip", () => {
  const engine = createGymnasticsEngine({ routine });
  engine.start(0);
  const early = engine.chooseMove("tuck", leadMs + 10);
  assert.deepEqual({ accepted: early.accepted, reason: early.reason }, { accepted: false, reason: "watch-first" });
  assert.equal(early.snapshot.moves.lastEntry, null);
  assert.throws(() => engine.chooseMove("cartwheel", leadMs + 20), /Unknown gymnastics move/);
});

test("copying a round cheers, then the chain grows by one pose", () => {
  const engine = createGymnasticsEngine({ routine });
  engine.start(0);
  const { at, result } = copyRound(engine, 0);
  assert.equal(result.reason, "round-copied");
  assert.equal(result.snapshot.moves.phase, "cheer");
  assert.equal(result.snapshot.moves.rounds[0].status, "perfect");
  const next = engine.update(at + pauseMs);
  assert.equal(next.moves.phase, "show");
  assert.equal(next.moves.roundIndex, 1);
  assert.equal(next.moves.roundLength, routine.firstRound + 1);
  assert.equal(next.moves.attempt, 1);
});

test("a slip earns one more look, and a second slip moves on without ending the routine", () => {
  const engine = createGymnasticsEngine({ routine });
  engine.start(0);
  let step = copyRound(engine, 0, 1);
  assert.deepEqual({ reason: step.result.reason, phase: step.result.snapshot.moves.phase },
    { reason: "look-again", phase: "oops" });
  assert.deepEqual(step.result.snapshot.moves.lastEntry.expectedId, routine.moves[1]);
  const replay = engine.update(step.at + pauseMs);
  assert.deepEqual({ phase: replay.moves.phase, attempt: replay.moves.attempt, entered: replay.moves.enteredCount },
    { phase: "show", attempt: 2, entered: 0 });
  step = copyRound(engine, step.at + pauseMs);
  assert.equal(step.result.reason, "round-copied");
  assert.equal(step.result.snapshot.moves.rounds[0].status, "second-look");

  step = copyRound(engine, step.at, 0);
  assert.equal(step.result.reason, "look-again");
  step = copyRound(engine, step.at, 2);
  assert.deepEqual({ reason: step.result.reason, phase: step.result.snapshot.moves.phase },
    { reason: "moving-on", phase: "next" });
  assert.equal(step.result.snapshot.moves.rounds[1].status, "moved-on");
  assert.equal(engine.update(step.at + pauseMs).moves.roundIndex, 2);
});

test("the Mirror Moves score counts first-try poses, and half the rest after a second look", () => {
  const engine = createGymnasticsEngine({ routine });
  engine.start(0);
  let step = copyRound(engine, 0);
  step = copyRound(engine, step.at, 1);
  step = copyRound(engine, step.at);
  step = copyRound(engine, step.at, 0);
  step = copyRound(engine, step.at, 0);
  const at = untilCopy(engine, step.at);
  const snapshot = engine.getSnapshot();
  assert.equal(snapshot.stage, "count-in");
  assert.deepEqual(snapshot.moves.rounds.map((round) => [round.status, round.credit]),
    [["perfect", 2], ["second-look", 1 + 2 * gameConfig.gymnastics.movesRetryShare], ["moved-on", 0]]);
  assert.equal(snapshot.movesScore, Math.round(((2 + 2) / (2 + 3 + 4)) * 100));
  assert.equal(snapshot.countInStartedAtMs <= at, true);
});

test("after a pause the coach shows the round again, as the same attempt, before any pose is copied", () => {
  const engine = createGymnasticsEngine({ routine, config: gameConfig.gymnastics });
  engine.start(0);
  // Away for the lead and the whole demonstration: the routine reaches the player's turn unseen.
  const back = leadMs + routine.firstRound * beatIntervalMs + 5000;
  assert.equal(engine.update(back).moves.phase, "copy");
  const replay = engine.resumeAfterPause(back);
  assert.equal(replay.accepted, true);
  assert.equal(replay.reason, "replaying");
  assert.equal(replay.snapshot.moves.phase, "show");
  assert.equal(replay.snapshot.moves.phaseStartedAtMs, back);
  assert.equal(replay.snapshot.moves.attempt, 1);
  assert.equal(engine.update(back + beatIntervalMs / 2).moves.shownIndex, 0);
  const at = untilCopy(engine, back + beatIntervalMs);
  assert.equal(engine.chooseMove(routine.moves[0], at).reason, "move-copied");
  assert.equal(engine.resumeAfterPause(at + 10).accepted, false, "a pose already copied is never undone");
});

test("after a pause the count-in starts over, and on the beat a count-in leads back to the next star", () => {
  const engine = createGymnasticsEngine({ routine });
  engine.start(0);
  const counting = engine.skipMoves(1);
  const resumedCountIn = engine.resumeAfterPause(counting.countInStartedAtMs + beatIntervalMs * 2);
  assert.equal(resumedCountIn.reason, "counting-in");
  assert.equal(resumedCountIn.snapshot.countInStartedAtMs, counting.countInStartedAtMs + beatIntervalMs * 2);
  assert.equal(resumedCountIn.snapshot.countInBeat, routine.countInBeats);

  const rhythmStart = untilRhythm(engine, resumedCountIn.snapshot.countInStartedAtMs);
  assert.equal(engine.tapBeat(rhythmStart + routine.beatCheckpoints[0] * beatIntervalMs).accepted, true);
  const away = rhythmStart + routine.beatCheckpoints[1] * beatIntervalMs - 100;
  const resumed = engine.resumeAfterPause(away);
  assert.equal(resumed.reason, "counting-in");
  assert.equal(resumed.snapshot.stage, "count-in");
  assert.equal(resumed.snapshot.checkpoints[0].status, "hit", "a star already caught stays caught");
  assert.equal(resumed.snapshot.nextCheckpointId, resumed.snapshot.checkpoints[1].id);
  const secondStarAt = away + countInDurationMs;
  assert.equal(resumed.snapshot.nextBeatAtMs, secondStarAt, "the next star lands where the count-in ends");
  const back = untilRhythm(engine, away);
  assert.equal(back + routine.beatCheckpoints[1] * beatIntervalMs, secondStarAt);
  assert.equal(engine.tapBeat(secondStarAt).accepted, true);
  assert.equal(engine.getSnapshot().checkpoints[1].offsetMs, 0);
  const finished = engine.update(back + routine.beatCheckpoints.at(-1) * beatIntervalMs + gameConfig.gymnastics.timingWindowMs + 1);
  assert.equal(finished.completed, true);
  assert.equal(engine.resumeAfterPause(back + routine.beatCheckpoints.at(-1) * beatIntervalMs + 1000).reason, "nothing-to-resume");
});

test("the next beat's time is known from the count-in on, so the studio can show it coming", () => {
  const engine = createGymnasticsEngine({ routine });
  engine.start(0);
  assert.equal(engine.getSnapshot().nextBeatAtMs, null, "no beat is due during Mirror Moves");
  const counting = engine.skipMoves(10);
  const firstStarAt = counting.countInStartedAtMs + countInDurationMs + routine.beatCheckpoints[0] * beatIntervalMs;
  assert.equal(counting.nextBeatAtMs, firstStarAt);
  const rhythmStart = untilRhythm(engine, 10);
  engine.tapBeat(rhythmStart + routine.beatCheckpoints[0] * beatIntervalMs);
  assert.equal(engine.getSnapshot().nextBeatAtMs, rhythmStart + routine.beatCheckpoints[1] * beatIntervalMs);
});

test("gentle tempo slows the whole routine and scores it the same", () => {
  const scale = gameConfig.gymnastics.practiceTempoScale;
  const engine = createGymnasticsEngine({ routine, tempoScale: scale });
  engine.start(0);
  const snapshot = engine.getSnapshot();
  assert.equal(snapshot.tempoScale, scale);
  assert.equal(snapshot.beatIntervalMs, 60000 / (routine.bpm * scale));
  assert.ok(snapshot.beatIntervalMs > beatIntervalMs);
  assert.throws(() => createGymnasticsEngine({ routine, tempoScale: 0.2 }), /tempo scale/);
  assert.throws(() => createGymnasticsEngine({ routine, tempoScale: 1.5 }), /tempo scale/);
  const { service } = makeHarness();
  assert.equal(service.createSession(routine.id, { tempoScale: scale }).getSnapshot().tempoScale, scale);
  assert.equal(service.createSession(routine.id).getSnapshot().tempoScale, 1);
});

test("skipping Mirror Moves keeps the poses copied so far and starts the count-in", () => {
  const engine = createGymnasticsEngine({ routine });
  engine.start(0);
  let { at } = copyRound(engine, 0);
  at = untilCopy(engine, at + pauseMs);
  engine.chooseMove(routine.moves[0], at);
  engine.chooseMove(routine.moves[1], at + 200);
  const snapshot = engine.skipMoves(at + 400);
  assert.equal(snapshot.stage, "count-in");
  assert.equal(snapshot.countInStartedAtMs, at + 400);
  assert.equal(snapshot.countInBeat, routine.countInBeats);
  assert.deepEqual(snapshot.moves.rounds.map((round) => round.status), ["perfect", "skipped", "skipped"]);
  assert.equal(snapshot.movesScore, Math.round((4 / 9) * 100));
  assert.throws(() => engine.skipMoves(at + 500), /only be skipped/);
});

test("after the last round a count-in leads into the beat", () => {
  const engine = createGymnasticsEngine({ routine });
  const at = copyEveryRound(engine, 0);
  const counting = engine.update(at);
  assert.equal(counting.stage, "count-in");
  assert.equal(counting.movesScore, 100);
  assert.deepEqual(counting.moves.rounds.map((round) => round.status), ["perfect", "perfect", "perfect"]);
  const nextBeat = Math.max(at, counting.countInStartedAtMs + beatIntervalMs);
  assert.equal(engine.update(nextBeat).countInBeat, routine.countInBeats - 1);
  const rhythmStart = untilRhythm(engine, nextBeat);
  assert.equal(rhythmStart, counting.countInStartedAtMs + countInDurationMs, "the beat follows the count-in exactly");
});

test("lenient rhythm windows accept early or late taps and score precision separately", () => {
  const engine = createGymnasticsEngine({ routine });
  const rhythmStart = beginRhythm(engine);
  assert.equal(engine.tapBeat(rhythmStart + 200).accepted, true);
  assert.equal(engine.tapBeat(rhythmStart + beatIntervalMs - 200).accepted, true);
  const snapshot = engine.getSnapshot();
  assert.equal(snapshot.checkpoints[0].offsetMs, 200);
  assert.equal(snapshot.checkpoints[1].offsetMs, -200);
  assert.equal(snapshot.rhythmTimingScore, null);
});

test("a tap on the inclusive timing-window boundary is accepted", () => {
  const engine = createGymnasticsEngine({ routine });
  const rhythmStart = beginRhythm(engine);
  const boundary = rhythmStart + gameConfig.gymnastics.timingWindowMs;
  assert.equal(engine.tapBeat(boundary).accepted, true);
  assert.equal(engine.getSnapshot().checkpoints[0].status, "hit");
});

test("tapping outside the lenient window does not consume the next checkpoint", () => {
  const engine = createGymnasticsEngine({ routine });
  const rhythmStart = beginRhythm(engine);
  const result = engine.tapBeat(rhythmStart + gameConfig.gymnastics.timingWindowMs + 1);
  assert.equal(result.accepted, false);
  assert.equal(engine.getSnapshot().checkpoints[0].status, "missed");
  assert.equal(engine.getSnapshot().checkpoints[1].status, "pending");
});

test("perfect moves and on-beat taps produce independent 100 scores and three stars", () => {
  const engine = createGymnasticsEngine({ routine });
  const result = completeWithPerfectBeats(engine);
  assert.equal(result.stage, "completed");
  assert.equal(result.movesScore, 100);
  assert.equal(result.rhythmTimingScore, 100);
  assert.equal(result.combinedScore, 100);
  assert.equal(result.starRating, 3);
  assert.equal(result.completed, true);
});

test("missing every beat still completes the routine and preserves the Mirror Moves score", () => {
  const engine = createGymnasticsEngine({ routine });
  const result = completeWithNoBeats(engine, 0, true);
  assert.equal(result.stage, "completed");
  assert.equal(result.movesScore, 100);
  assert.equal(result.rhythmTimingScore, 0);
  assert.equal(result.combinedScore, 50);
  assert.equal(result.starRating, 1);
  assert.equal(result.checkpoints.every((checkpoint) => checkpoint.status === "missed"), true);
});

test("missing every cue and skipping Mirror Moves still finishes with one star", () => {
  const engine = createGymnasticsEngine({ routine });
  const result = completeWithNoBeats(engine, 0, false);
  assert.equal(result.completed, true);
  assert.equal(result.movesScore, 0);
  assert.equal(result.rhythmTimingScore, 0);
  assert.equal(result.combinedScore, 0);
  assert.equal(result.starRating, 1);
});

test("two and three stars need both halves at the minimums, so a high half never hides a low one", () => {
  const { twoStars, threeStars } = gameConfig.gymnastics.starMinimums;
  assert.equal(rateGymnasticsRoutine(100, twoStars - 1), 1);
  assert.equal(rateGymnasticsRoutine(twoStars, twoStars), 2);
  assert.equal(rateGymnasticsRoutine(100, threeStars - 1), 2);
  assert.equal(rateGymnasticsRoutine(threeStars, 100), 3);
  assert.equal(combineGymnasticsScores(100, 40), 70, "the combined score is still the weighted average");
  const { store, service } = makeHarness();
  const session = service.createSession(routine.id);
  completeWithNoBeats(session, 0, true);
  service.recordCompletion(session);
  const saved = selectGymnasticsProgress(store.getState(), routineCatalog).routines[routine.id];
  assert.equal(saved.lastRun.starRating, 1, "every pose copied with no beats caught is one star");
});

test("routine timestamps must be finite, non-negative, and monotonic", () => {
  const engine = createGymnasticsEngine({ routine });
  assert.throws(() => engine.start(-1), /non-negative/);
  engine.start(100);
  assert.throws(() => engine.update(99), /monotonic/);
  assert.throws(() => engine.update(Number.NaN), /finite/);
  assert.equal(engine.tapBeat(200).reason, "not-in-rhythm-stage");
});

test("gymnastics configuration keeps weighted scores, pacing and star thresholds centralized", () => {
  assert.equal(gameConfig.gymnastics.scoreWeights.moves + gameConfig.gymnastics.scoreWeights.rhythm, 1);
  assert.deepEqual({ ...gameConfig.gymnastics.starMinimums }, { twoStars: 60, threeStars: 85 });
  assert.ok(gameConfig.gymnastics.practiceTempoScale >= 0.5 && gameConfig.gymnastics.practiceTempoScale < 1);
  assert.ok(gameConfig.gymnastics.timingWindowMs >= 200);
  assert.ok(gameConfig.gymnastics.movesRetryShare > 0 && gameConfig.gymnastics.movesRetryShare < 1);
  assert.throws(() => createGymnasticsEngine({ routine, config: { ...gameConfig.gymnastics, movesLeadBeats: 0 } }), /configuration/);
  assert.throws(() => createGymnasticsEngine({
    routine, config: { ...gameConfig.gymnastics, starMinimums: { twoStars: 90, threeStars: 80 } }
  }), /configuration/);
});

test("service records completed runs once and keeps independent personal bests", () => {
  const { service } = makeHarness();
  const missed = service.createSession(routine.id);
  completeWithNoBeats(missed);
  const first = service.recordCompletion(missed);
  assert.equal(first.recorded, true);
  assert.equal(first.progress.completedRuns, 1);
  assert.equal(first.progress.lastRun.movesScore, 100);
  assert.equal(first.progress.lastRun.rhythmTimingScore, 0);
  assert.equal(first.progress.personalBest.movesScore, 100);
  assert.equal(first.progress.personalBest.rhythmTimingScore, 0);
  assert.equal(service.recordCompletion(missed).recorded, false);

  const perfect = service.createSession(routine.id);
  completeWithPerfectBeats(perfect);
  const second = service.recordCompletion(perfect);
  assert.equal(second.progress.completedRuns, 2);
  assert.equal(second.progress.personalBest.rhythmTimingScore, 100);
  assert.equal(second.progress.personalBest.combinedScore, 100);
  assert.equal(second.progress.personalBest.starRating, 3);

  const laterMissed = service.createSession(routine.id);
  completeWithNoBeats(laterMissed, 100000, false);
  const third = service.recordCompletion(laterMissed);
  assert.equal(third.progress.completedRuns, 3);
  assert.equal(third.progress.personalBest.combinedScore, 100);
  assert.equal(third.progress.personalBest.movesScore, 100);
  assert.equal(third.progress.lastRun.combinedScore, 0);
});

test("service rejects unfinished or foreign sessions", () => {
  const { service } = makeHarness();
  const session = service.createSession(routine.id);
  session.start(0);
  assert.throws(() => service.recordCompletion(session), /must reach completion/);
  assert.throws(() => service.recordCompletion(createGymnasticsEngine({ routine })), /session created by this service/);
});

test("routine action rejects forged IDs, invalid scores, and extra payload fields", () => {
  const { store } = makeHarness();
  assert.throws(() => store.dispatch({
    type: "gymnastics/routine-completed",
    payload: { routineId: "routine.missing", movesScore: 100, rhythmTimingScore: 100 }
  }), /registered routine/);
  assert.throws(() => store.dispatch({
    type: "gymnastics/routine-completed",
    payload: { routineId: routine.id, movesScore: 101, rhythmTimingScore: 100 }
  }), /scores from 0 to 100/);
  assert.throws(() => store.dispatch({
    type: "gymnastics/routine-completed",
    payload: { routineId: routine.id, movesScore: 100, rhythmTimingScore: 100, starRating: 3 }
  }), /scores from 0 to 100/);
});

test("gymnastics progress survives save serialization and legacy defaults are merged", () => {
  const original = makeHarness();
  const session = original.service.createSession(routine.id);
  completeWithPerfectBeats(session);
  original.service.recordCompletion(session);
  const serialized = JSON.parse(JSON.stringify(original.store.getState()));

  const restored = makeHarness(serialized);
  const progress = restored.service.getProgress().routines[routine.id];
  assert.equal(progress.completedRuns, 1);
  assert.equal(progress.personalBest.movesScore, 100);
  assert.equal(progress.personalBest.rhythmTimingScore, 100);
  assert.equal(progress.lastRun.starRating, 3);

  const legacy = mergeGameStateDefaults({
    ...createInitialGameState(),
    gymnastics: createInitialGymnasticsState()
  }, { app: { screenId: "academy" } });
  assert.deepEqual(selectGymnasticsProgress(legacy, routineCatalog).routines[routine.id].recentRuns, []);
});

test("a save from the ribbon-tracing days keeps its runs, bests and stars", () => {
  const traced = { traceAccuracyScore: 80, rhythmTimingScore: 60, combinedScore: 70, starRating: 2 };
  const saved = {
    gymnastics: {
      routines: {
        [routine.id]: { completedRuns: 3, personalBest: traced, lastRun: traced, recentRuns: [traced, traced] }
      }
    }
  };
  const { store, service } = makeHarness(saved);
  const progress = service.getProgress().routines[routine.id];
  assert.equal(progress.completedRuns, 3);
  assert.deepEqual({ ...progress.personalBest }, { movesScore: 80, rhythmTimingScore: 60, combinedScore: 70, starRating: 2 });
  assert.equal(progress.recentRuns.length, 2);
  assert.equal(progress.lastRun.movesScore, 80);

  store.dispatch({ type: "gymnastics/routine-completed", payload: { routineId: routine.id, movesScore: 90, rhythmTimingScore: 50 } });
  const record = store.getState().gymnastics.routines[routine.id];
  assert.equal(record.completedRuns, 4);
  assert.equal(record.personalBest.movesScore, 90);
  assert.equal(record.personalBest.combinedScore, 70);
  assert.equal("traceAccuracyScore" in record.personalBest, false, "a new record is written with the new name");
});

test("saved progress ignores malformed runs and unknown routine identifiers", () => {
  const state = {
    gymnastics: {
      routines: {
        [routine.id]: {
          completedRuns: -2,
          personalBest: { movesScore: 500, rhythmTimingScore: 45, combinedScore: 60, starRating: 8 },
          lastRun: { movesScore: 101, rhythmTimingScore: 20, combinedScore: 30, starRating: 1 },
          recentRuns: [{ movesScore: 30, rhythmTimingScore: 40, combinedScore: 35, starRating: 0 }]
        },
        "routine.unknown": { completedRuns: 999 }
      }
    }
  };
  const progress = selectGymnasticsProgress(state, routineCatalog).routines[routine.id];
  assert.equal(progress.completedRuns, 0);
  assert.equal(progress.personalBest.movesScore, 0);
  assert.equal(progress.personalBest.rhythmTimingScore, 45);
  assert.equal(progress.personalBest.starRating, 0);
  assert.equal(progress.lastRun, null);
  assert.equal(progress.recentRuns.length, 1);
  assert.equal(progress.recentRuns[0].starRating, 1, "a finished run saved with no stars reads as one");
});

test("a routine finished with no stars before every finish earned one now shows one", () => {
  const zero = { movesScore: 20, rhythmTimingScore: 10, combinedScore: 15, starRating: 0 };
  const progress = selectGymnasticsProgress({
    gymnastics: { routines: { [routine.id]: { completedRuns: 1, personalBest: zero, lastRun: zero, recentRuns: [zero] } } }
  }, routineCatalog).routines[routine.id];
  assert.equal(progress.personalBest.starRating, 1);
  assert.equal(progress.lastRun.starRating, 1);
  const unplayed = selectGymnasticsProgress({ gymnastics: { routines: {} } }, routineCatalog).routines[routine.id];
  assert.equal(unplayed.personalBest.starRating, 0, "a routine never finished has no stars");
});

/** A 2D context that accepts every drawing call, for checking that a scene draws without errors. */
function createRecordingContext() {
  const calls = [];
  const gradient = { addColorStop() {} };
  return new Proxy({ calls }, {
    get(target, name) {
      if (name in target) return target[name];
      if (name === "createLinearGradient" || name === "createRadialGradient") return () => gradient;
      if (name === "measureText") return (text) => ({ width: String(text).length * 6 });
      return () => { calls.push(String(name)); };
    },
    set(target, name, value) {
      target[name] = value;
      return true;
    }
  });
}

test("the studio puts the coach in the spotlight to show each pose, then hands it to the player", () => {
  const engine = createGymnasticsEngine({ routine, config: gameConfig.gymnastics });
  assert.deepEqual(describeStudioPoses(null, routine, 0).coach, { pose: "salute", lift: 0 });
  engine.start(0);
  const showing = engine.update(leadMs + beatIntervalMs / 2);
  const shownPose = describeStudioPoses(showing, routine, leadMs + beatIntervalMs / 2, true);
  assert.equal(shownPose.spotlight, "coach");
  assert.equal(shownPose.coach.pose, showing.moves.sequence[0]);
  untilCopy(engine, leadMs + beatIntervalMs);
  const turn = engine.getSnapshot();
  assert.equal(describeStudioPoses(turn, routine, turn.moves.phaseStartedAtMs, true).spotlight, "player");
});

test("the studio draws every stage of a routine, with or without reduced motion", () => {
  const engine = createGymnasticsEngine({ routine, config: gameConfig.gymnastics });
  const arrows = Object.fromEntries(GYMNASTICS_MOVES.map((move) => [move.id, move.arrow]));
  const draw = (snapshot, now, reducedMotion) => {
    const ctx = createRecordingContext();
    drawGymnasticsStudio(ctx, { width: 720, height: 360, routine, snapshot, now, reducedMotion, moveArrows: arrows });
    assert.ok(ctx.calls.length > 20, "the studio drew nothing for stage " + (snapshot?.stage ?? "preview"));
  };
  draw(null, 0, false);
  engine.start(0);
  const stages = new Set();
  for (let at = 0; !engine.getSnapshot().completed; at += 100) {
    const snapshot = engine.update(at);
    if (snapshot.stage === "moves" && snapshot.moves.phase === "copy") engine.skipMoves(at);
    stages.add(snapshot.stage === "moves" ? "moves:" + snapshot.moves.phase : snapshot.stage);
    draw(snapshot, at, at % 200 === 0);
  }
  draw(engine.getSnapshot(), 99999, false);
  assert.ok(stages.has("moves:show") && stages.has("count-in") && stages.has("rhythm"));
});

test("each pose button gets its own decorative figure", () => {
  const icons = GYMNASTICS_MOVES.map((move) => createGymnastPoseIconMarkup(move.id));
  assert.equal(new Set(icons).size, GYMNASTICS_MOVES.length);
  for (const icon of icons) {
    assert.match(icon, /^<svg class="pose-icon"[^>]*aria-hidden="true"/);
    assert.match(icon, /pose-icon-head/);
  }
});
