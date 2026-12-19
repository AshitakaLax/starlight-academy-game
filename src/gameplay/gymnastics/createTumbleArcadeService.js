import { describeTumbleMedal, TUMBLE_MEDALS, TUMBLE_TUNING } from "./tumbleArcadeCatalog.js";
import { createTumbleRun } from "./tumbleArcadeEngine.js";
import { selectTumbleArcadeProgress } from "./tumbleArcadeState.js";

/**
 * Starts Starlight Tumble runs and records each finished one once. Each run of an arena gets
 * the next seed, so the course changes from run to run and the same save replays the same.
 */
export function createTumbleArcadeService({ store, arenaCatalog, tuning = TUMBLE_TUNING } = {}) {
  if (!store || typeof store.getState !== "function" || typeof store.dispatch !== "function") {
    throw new TypeError("createTumbleArcadeService requires a compatible game store.");
  }
  if (!arenaCatalog || typeof arenaCatalog.get !== "function" || typeof arenaCatalog.list !== "function") {
    throw new TypeError("createTumbleArcadeService requires a tumble arena catalog.");
  }
  const runs = new WeakMap();
  const recorded = new WeakSet();

  function getProgress() {
    return selectTumbleArcadeProgress(store.getState(), arenaCatalog);
  }

  function getSnapshot() {
    const progress = getProgress();
    return Object.freeze({
      arenas: Object.freeze(arenaCatalog.list().map((arena) => Object.freeze({
        ...arena,
        progress: progress.arenas[arena.id],
        unlocked: progress.arenas[arena.id].unlocked,
        bestMedal: TUMBLE_MEDALS[progress.arenas[arena.id].bestMedal]
      }))),
      totals: progress.totals
    });
  }

  function createRun(arenaId) {
    const arena = arenaCatalog.get(arenaId);
    if (!arena) throw new RangeError("Unknown tumble arena: " + arenaId);
    const record = getProgress().arenas[arena.id];
    if (!record.unlocked) throw new Error(arena.title + " opens after you finish the arena before it.");
    const run = createTumbleRun({ arena, seed: record.runs, tuning });
    runs.set(run, arena);
    return run;
  }

  function recordRun(run) {
    if (!run || typeof run.getSnapshot !== "function" || !runs.has(run)) {
      throw new TypeError("recordRun requires a run started by this service.");
    }
    if (recorded.has(run)) return Object.freeze({ recorded: false, reason: "already-recorded" });
    const snapshot = run.getSnapshot();
    if (!snapshot.completed || !snapshot.result) throw new Error("A tumble run must reach the finish before it is recorded.");
    const arena = runs.get(run);
    const beforeAll = getProgress();
    const before = beforeAll.arenas[arena.id];
    const { result } = snapshot;
    store.dispatch({
      type: "tumble-arcade/run-finished",
      payload: {
        arenaId: arena.id,
        score: result.score,
        bestCombo: result.bestCombo,
        flips: result.flips,
        cleanLandings: result.cleanLandings,
        stars: result.stars,
        hoops: result.hoops
      }
    });
    recorded.add(run);
    const after = getProgress();
    const medal = describeTumbleMedal(arena, result.score);
    return Object.freeze({
      recorded: true,
      result,
      medal,
      firstRun: before.runs === 0,
      newBest: before.runs > 0 && result.score > before.bestScore,
      newMedal: medal.rank > before.bestMedal,
      unlockedArenas: Object.freeze(arenaCatalog.list()
        .filter((candidate) => !beforeAll.arenas[candidate.id].unlocked && after.arenas[candidate.id].unlocked)
        .map((candidate) => candidate.title)),
      progress: after.arenas[arena.id]
    });
  }

  return Object.freeze({ getSnapshot, getProgress, createRun, recordRun });
}
