import { TUMBLE_MEDALS, TUMBLE_TUNING } from "./tumbleArcadeCatalog.js";

function readCount(value, maximum = Number.MAX_SAFE_INTEGER) {
  return Number.isSafeInteger(value) && value >= 0 && value <= maximum ? value : 0;
}

function readMedal(value) {
  return Number.isInteger(value) && value >= 0 && value < TUMBLE_MEDALS.length ? value : 0;
}

export function createInitialTumbleArcadeState() {
  return { arenas: {} };
}

/**
 * Starlight Tumble records, read defensively: unknown arenas and malformed fields are ignored.
 * An arena opens once the one before it has been finished at least once, whatever the score.
 */
export function selectTumbleArcadeProgress(state, arenaCatalog) {
  if (!arenaCatalog || typeof arenaCatalog.list !== "function") {
    throw new TypeError("selectTumbleArcadeProgress requires a tumble arena catalog.");
  }
  const stored = state?.tumbleArcade?.arenas && typeof state.tumbleArcade.arenas === "object"
    ? state.tumbleArcade.arenas : {};
  const scoreLimit = TUMBLE_TUNING.recordLimits.score;
  const arenas = {};
  const totals = { runs: 0, flips: 0, stars: 0, medals: { bronze: 0, silver: 0, gold: 0 } };
  for (const arena of arenaCatalog.list()) {
    const raw = stored[arena.id] && typeof stored[arena.id] === "object" ? stored[arena.id] : {};
    const record = Object.freeze({
      runs: readCount(raw.runs),
      bestScore: readCount(raw.bestScore, scoreLimit),
      bestMedal: readMedal(raw.bestMedal),
      bestCombo: readCount(raw.bestCombo),
      lastScore: readCount(raw.lastScore, scoreLimit),
      lastMedal: readMedal(raw.lastMedal),
      totalFlips: readCount(raw.totalFlips),
      totalStars: readCount(raw.totalStars),
      unlocked: arena.unlockAfter === null || (arenas[arena.unlockAfter]?.runs ?? 0) > 0
    });
    arenas[arena.id] = record;
    totals.runs += record.runs;
    totals.flips += record.totalFlips;
    totals.stars += record.totalStars;
    if (record.bestMedal > 0) totals.medals[TUMBLE_MEDALS[record.bestMedal].id] += 1;
  }
  return Object.freeze({
    arenas: Object.freeze(arenas),
    totals: Object.freeze({ ...totals, medals: Object.freeze(totals.medals) })
  });
}
