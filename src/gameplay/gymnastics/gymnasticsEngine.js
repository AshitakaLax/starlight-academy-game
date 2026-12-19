import { gameConfig } from "../../config/gameConfig.js";
import { GYMNASTICS_MOVES } from "./gymnasticsCatalog.js";
import { combineGymnasticsScores, rateGymnasticsRoutine } from "./gymnasticsScoring.js";

const MOVE_IDS = new Set(GYMNASTICS_MOVES.map((move) => move.id));

function assertTimestamp(nowMs, previous = null) {
  if (!Number.isFinite(nowMs) || nowMs < 0) throw new TypeError("A routine timestamp must be a non-negative finite number.");
  if (previous !== null && nowMs < previous) throw new RangeError("Routine timestamps must be monotonic.");
  return nowMs;
}

function isBeatCount(value) {
  return Number.isInteger(value) && value >= 1 && value <= 8;
}

function isScore(value) {
  return Number.isInteger(value) && value >= 1 && value <= 100;
}

function isTempoScale(value) {
  return Number.isFinite(value) && value >= 0.5 && value <= 1;
}

function validateConfig(config) {
  if (!config || !isBeatCount(config.movesLeadBeats) || !isBeatCount(config.movesPauseBeats)
      || !isTempoScale(config.practiceTempoScale)
      || !Number.isFinite(config.movesRetryShare) || config.movesRetryShare < 0 || config.movesRetryShare > 1
      || !Number.isFinite(config.timingWindowMs) || config.timingWindowMs < 50 || config.timingWindowMs > 1000
      || !config.scoreWeights || !Number.isFinite(config.scoreWeights.moves)
      || !Number.isFinite(config.scoreWeights.rhythm) || config.scoreWeights.moves < 0
      || config.scoreWeights.rhythm < 0
      || Math.abs(config.scoreWeights.moves + config.scoreWeights.rhythm - 1) > 0.000001
      || !config.starMinimums || !isScore(config.starMinimums.twoStars) || !isScore(config.starMinimums.threeStars)
      || config.starMinimums.twoStars >= config.starMinimums.threeStars) {
    throw new TypeError("Gymnastics scoring configuration is invalid.");
  }
}

/**
 * Deterministic routine state machine. A routine has two parts. In Mirror Moves the Star
 * Coach shows a chain of poses, one per beat, and the player copies it; each round adds a
 * pose. A slip earns one more look; a second slip moves on to the next round. Then a
 * count-in leads into the beat checkpoints, which the player taps. The host supplies
 * timestamps, so nothing depends on animation-frame frequency, and no part can be failed.
 *
 * Stages: preview, moves, count-in, rhythm, completed. Inside moves, the phase is watch
 * (before the first pose), show (the coach demonstrates), copy (the player's turn), then
 * cheer (a round copied), oops (a slip; the coach shows it again) or next (moving on).
 *
 * `tempoScale` slows the whole routine, for a gentler practice; scoring is the same at any tempo.
 */
export function createGymnasticsEngine({ routine, config = gameConfig.gymnastics, tempoScale = 1 } = {}) {
  if (!routine || typeof routine.id !== "string" || !Array.isArray(routine.moves)
      || !Number.isInteger(routine.firstRound) || !Array.isArray(routine.beatCheckpoints)) {
    throw new TypeError("createGymnasticsEngine requires a validated routine.");
  }
  validateConfig(config);
  if (!isTempoScale(tempoScale)) throw new RangeError("A routine's tempo scale must be from 0.5 to 1.");
  const beatIntervalMs = 60000 / (routine.bpm * tempoScale);
  const countInDurationMs = routine.countInBeats * beatIntervalMs;
  const leadMs = config.movesLeadBeats * beatIntervalMs;
  const pauseMs = config.movesPauseBeats * beatIntervalMs;
  const roundLengths = [];
  for (let length = routine.firstRound; length <= routine.moves.length; length += 1) roundLengths.push(length);
  const totalMoves = roundLengths.reduce((sum, length) => sum + length, 0);

  let stage = "preview";
  let lastTimestamp = null;
  let countInStartedAtMs = null;
  let rhythmStartedAtMs = null;
  // How far into the beats the rhythm picks up after its count-in: the next star's time after a pause.
  let rhythmResumeMs = 0;
  let movesScore = null;
  let rhythmTimingScore = null;
  let combinedScore = null;
  let starRating = null;
  let checkpoints = [];
  let rounds = [];
  let roundIndex = 0;
  let attempt = 1;
  let phase = null;
  let phaseStartedAtMs = null;
  let entered = 0;
  let lastEntry = null;

  function reset() {
    stage = "preview";
    lastTimestamp = null;
    countInStartedAtMs = null;
    rhythmStartedAtMs = null;
    rhythmResumeMs = 0;
    movesScore = null;
    rhythmTimingScore = null;
    combinedScore = null;
    starRating = null;
    rounds = roundLengths.map((length) => ({ length, status: "pending", firstTry: 0, credit: 0 }));
    roundIndex = 0;
    attempt = 1;
    phase = null;
    phaseStartedAtMs = null;
    entered = 0;
    lastEntry = null;
    checkpoints = routine.beatCheckpoints.map((beat, index) => ({
      id: routine.id + ".beat-" + (index + 1),
      beat,
      atMs: Math.round(beat * beatIntervalMs),
      status: "pending",
      offsetMs: null
    }));
  }
  reset();

  function enterPhase(next, atMs) {
    phase = next;
    phaseStartedAtMs = atMs;
  }

  /** Ends Mirror Moves at `atMs`: scores the rounds and starts the count-in. */
  function finishMoves(atMs) {
    const credit = rounds.reduce((sum, round) => sum + round.credit, 0);
    movesScore = Math.round((credit / totalMoves) * 100);
    enterPhase("done", atMs);
    stage = "count-in";
    countInStartedAtMs = atMs;
  }

  function startRound(index, atMs) {
    roundIndex = index;
    attempt = 1;
    entered = 0;
    lastEntry = null;
    rounds[index].status = "active";
    enterPhase("show", atMs);
  }

  /** Runs the moves phases forward to `now`; a long gap can pass several of them. */
  function advanceMoves(now) {
    for (let guard = 0; guard < 64 && stage === "moves"; guard += 1) {
      if (phase === "watch" && now >= phaseStartedAtMs + leadMs) {
        startRound(0, phaseStartedAtMs + leadMs);
      } else if (phase === "show" && now >= phaseStartedAtMs + rounds[roundIndex].length * beatIntervalMs) {
        enterPhase("copy", phaseStartedAtMs + rounds[roundIndex].length * beatIntervalMs);
      } else if (phase === "oops" && now >= phaseStartedAtMs + pauseMs) {
        attempt = 2;
        entered = 0;
        enterPhase("show", phaseStartedAtMs + pauseMs);
      } else if ((phase === "cheer" || phase === "next") && now >= phaseStartedAtMs + pauseMs) {
        const at = phaseStartedAtMs + pauseMs;
        if (roundIndex + 1 < rounds.length) startRound(roundIndex + 1, at);
        else finishMoves(at);
      } else {
        return;
      }
    }
  }

  function update(nowMs) {
    const now = assertTimestamp(nowMs, lastTimestamp);
    lastTimestamp = now;
    if (stage === "moves") advanceMoves(now);
    if (stage === "count-in" && now - countInStartedAtMs >= countInDurationMs) {
      stage = "rhythm";
      rhythmStartedAtMs = countInStartedAtMs + countInDurationMs - rhythmResumeMs;
    }
    if (stage === "rhythm") {
      const elapsed = now - rhythmStartedAtMs;
      for (const checkpoint of checkpoints) {
        if (checkpoint.status === "pending" && elapsed > checkpoint.atMs + config.timingWindowMs) {
          checkpoint.status = "missed";
        }
      }
      const lastCheckpoint = checkpoints.at(-1);
      if (lastCheckpoint && elapsed > lastCheckpoint.atMs + config.timingWindowMs
          && checkpoints.every((checkpoint) => checkpoint.status !== "pending")) {
        rhythmTimingScore = Math.round(checkpoints.reduce((total, checkpoint) => {
          if (checkpoint.status !== "hit") return total;
          const precision = 1 - Math.min(1, Math.abs(checkpoint.offsetMs) / config.timingWindowMs) * 0.35;
          return total + precision * 100;
        }, 0) / checkpoints.length);
        combinedScore = combineGymnasticsScores(movesScore ?? 0, rhythmTimingScore, config);
        starRating = rateGymnasticsRoutine(movesScore ?? 0, rhythmTimingScore, config);
        stage = "completed";
      }
    }
    return getSnapshot();
  }

  function start(nowMs) {
    if (stage !== "preview" && stage !== "completed") {
      throw new Error("A routine can only start from preview or after completion.");
    }
    reset();
    const now = assertTimestamp(nowMs);
    lastTimestamp = now;
    stage = "moves";
    enterPhase("watch", now);
    return getSnapshot();
  }

  /**
   * The player copies the next pose. Poses chosen while the coach is still showing the chain
   * are ignored rather than counted as slips.
   */
  function chooseMove(moveId, nowMs) {
    if (!MOVE_IDS.has(moveId)) throw new TypeError("Unknown gymnastics move: " + moveId);
    update(nowMs);
    if (stage !== "moves") return Object.freeze({ accepted: false, reason: "not-in-moves-stage", snapshot: getSnapshot() });
    if (phase !== "copy") {
      return Object.freeze({
        accepted: false,
        reason: phase === "watch" || phase === "show" ? "watch-first" : "wait-for-next-round",
        snapshot: getSnapshot()
      });
    }
    const round = rounds[roundIndex];
    const expectedId = routine.moves[entered];
    const correct = moveId === expectedId;
    lastEntry = Object.freeze({ moveId, expectedId, correct, index: entered, atMs: lastTimestamp });
    let reason;
    if (correct) {
      entered += 1;
      if (entered < round.length) {
        reason = "move-copied";
      } else {
        if (attempt === 1) {
          round.firstTry = round.length;
          round.credit = round.length;
          round.status = "perfect";
        } else {
          round.credit = round.firstTry + (round.length - round.firstTry) * config.movesRetryShare;
          round.status = "second-look";
        }
        reason = "round-copied";
        enterPhase("cheer", lastTimestamp);
      }
    } else if (attempt === 1) {
      round.firstTry = entered;
      round.credit = entered;
      reason = "look-again";
      enterPhase("oops", lastTimestamp);
    } else {
      round.status = "moved-on";
      reason = "moving-on";
      enterPhase("next", lastTimestamp);
    }
    return Object.freeze({ accepted: true, correct, reason, snapshot: getSnapshot() });
  }

  /**
   * Picks the routine up again after a pause, such as a page that was hidden, with a fresh start
   * at the part the player was in. Mirror Moves shows the round again, as the same attempt, if
   * no pose of it has been copied yet. The count-in starts over. On the beat, a count-in leads
   * back in and the next star lands where it ends; stars already caught or missed stay as they were.
   */
  function resumeAfterPause(nowMs) {
    update(nowMs);
    const resumed = (reason) => Object.freeze({ accepted: true, reason, snapshot: getSnapshot() });
    if (stage === "moves" && (phase === "show" || phase === "copy") && entered === 0) {
      enterPhase("show", lastTimestamp);
      return resumed("replaying");
    }
    if (stage === "count-in") {
      countInStartedAtMs = lastTimestamp;
      return resumed("counting-in");
    }
    const next = stage === "rhythm" ? checkpoints.find((checkpoint) => checkpoint.status === "pending") : null;
    if (next) {
      stage = "count-in";
      countInStartedAtMs = lastTimestamp;
      rhythmStartedAtMs = null;
      rhythmResumeMs = next.atMs;
      return resumed("counting-in");
    }
    return Object.freeze({ accepted: false, reason: "nothing-to-resume", snapshot: getSnapshot() });
  }

  /** Leaves Mirror Moves early: moves copied so far keep their credit, and the count-in begins. */
  function skipMoves(nowMs) {
    update(nowMs);
    if (stage !== "moves") throw new Error("Mirror Moves can only be skipped while it is under way.");
    for (let index = roundIndex; index < rounds.length; index += 1) {
      const round = rounds[index];
      if (round.status === "perfect" || round.status === "second-look" || round.status === "moved-on") continue;
      if (index === roundIndex && phase === "copy" && attempt === 1) {
        round.firstTry = entered;
        round.credit = entered;
      }
      round.status = "skipped";
    }
    finishMoves(lastTimestamp);
    return getSnapshot();
  }

  function tapBeat(nowMs) {
    update(nowMs);
    if (stage !== "rhythm") return Object.freeze({ accepted: false, reason: "not-in-rhythm-stage", snapshot: getSnapshot() });
    const elapsed = lastTimestamp - rhythmStartedAtMs;
    let nearest = null;
    for (const checkpoint of checkpoints) {
      if (checkpoint.status !== "pending") continue;
      const offset = elapsed - checkpoint.atMs;
      if (Math.abs(offset) <= config.timingWindowMs
          && (!nearest || Math.abs(offset) < Math.abs(nearest.offsetMs))) {
        nearest = { checkpoint, offsetMs: offset };
      }
    }
    if (!nearest) {
      const next = checkpoints.find((checkpoint) => checkpoint.status === "pending");
      return Object.freeze({
        accepted: false,
        reason: next && elapsed < next.atMs - config.timingWindowMs ? "too-early" : "outside-timing-window",
        snapshot: getSnapshot()
      });
    }
    nearest.checkpoint.status = "hit";
    nearest.checkpoint.offsetMs = Math.round(nearest.offsetMs);
    return Object.freeze({ accepted: true, reason: "beat-recorded", checkpointId: nearest.checkpoint.id, snapshot: getSnapshot() });
  }

  function describeMoves() {
    if (stage === "preview") return null;
    const round = rounds[roundIndex];
    const showing = stage === "moves" && phase === "show";
    const shownIndex = showing
      ? Math.min(round.length - 1, Math.floor((lastTimestamp - phaseStartedAtMs) / beatIntervalMs))
      : null;
    return Object.freeze({
      phase,
      phaseStartedAtMs,
      roundIndex,
      roundCount: rounds.length,
      roundLength: round.length,
      attempt,
      sequence: Object.freeze(routine.moves.slice(0, round.length)),
      shownIndex,
      enteredCount: entered,
      lastEntry,
      rounds: Object.freeze(rounds.map((entry) => Object.freeze({ ...entry })))
    });
  }

  function getSnapshot() {
    const elapsedCountIn = stage === "count-in" ? Math.max(0, lastTimestamp - countInStartedAtMs) : 0;
    const countInBeat = stage === "count-in"
      ? Math.max(1, routine.countInBeats - Math.floor(elapsedCountIn / beatIntervalMs))
      : null;
    const nextCheckpoint = checkpoints.find((checkpoint) => checkpoint.status === "pending") ?? null;
    const beatsStartAtMs = stage === "rhythm" ? rhythmStartedAtMs
      : stage === "count-in" ? countInStartedAtMs + countInDurationMs - rhythmResumeMs : null;
    return Object.freeze({
      routineId: routine.id,
      stage,
      countInBeat,
      beatIntervalMs,
      tempoScale,
      nextBeatAtMs: nextCheckpoint && beatsStartAtMs !== null ? beatsStartAtMs + nextCheckpoint.atMs : null,
      countInStartedAtMs,
      rhythmStartedAtMs,
      moves: describeMoves(),
      movesScore,
      rhythmTimingScore,
      combinedScore,
      starRating,
      nextCheckpointId: nextCheckpoint?.id ?? null,
      checkpoints: Object.freeze(checkpoints.map((checkpoint) => Object.freeze({ ...checkpoint }))),
      completed: stage === "completed"
    });
  }

  return Object.freeze({
    start,
    update,
    chooseMove,
    resumeAfterPause,
    skipMoves,
    tapBeat,
    reset,
    getSnapshot
  });
}
