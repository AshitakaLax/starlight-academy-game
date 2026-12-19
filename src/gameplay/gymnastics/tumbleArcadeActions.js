import { isPlainObject } from "../../core/state/stateUtils.js";
import { describeTumbleMedal, TUMBLE_TUNING } from "./tumbleArcadeCatalog.js";
import { selectTumbleArcadeProgress } from "./tumbleArcadeState.js";

const RUN_FIELDS = Object.freeze(["arenaId", "score", "bestCombo", "flips", "cleanLandings", "stars", "hoops"]);

function isCount(value, maximum) {
  return Number.isInteger(value) && value >= 0 && value <= maximum;
}

export function createTumbleArcadeActionDefinitions({ arenaCatalog } = {}) {
  if (!arenaCatalog || typeof arenaCatalog.has !== "function" || typeof arenaCatalog.get !== "function") {
    throw new TypeError("createTumbleArcadeActionDefinitions requires a tumble arena catalog.");
  }
  const { score: scoreLimit, count: countLimit } = TUMBLE_TUNING.recordLimits;
  return Object.freeze({
    "tumble-arcade/run-finished": Object.freeze({
      validate(payload) {
        return isPlainObject(payload) && Object.keys(payload).length === RUN_FIELDS.length
          && Object.keys(payload).every((key) => RUN_FIELDS.includes(key))
          && typeof payload.arenaId === "string" && arenaCatalog.has(payload.arenaId)
          && isCount(payload.score, scoreLimit)
          && ["bestCombo", "flips", "cleanLandings", "stars", "hoops"].every((key) => isCount(payload[key], countLimit))
          ? true : "tumble-arcade/run-finished expects a registered arena, a score and whole-number counts.";
      },
      reduce(state, payload) {
        const arena = arenaCatalog.get(payload.arenaId);
        const current = selectTumbleArcadeProgress(state, arenaCatalog).arenas[payload.arenaId];
        const medal = describeTumbleMedal(arena, payload.score).rank;
        const domain = isPlainObject(state.tumbleArcade) ? state.tumbleArcade : {};
        return {
          ...state,
          tumbleArcade: {
            ...domain,
            arenas: {
              ...(isPlainObject(domain.arenas) ? domain.arenas : {}),
              [payload.arenaId]: {
                runs: Math.min(Number.MAX_SAFE_INTEGER, current.runs + 1),
                bestScore: Math.max(current.bestScore, payload.score),
                bestMedal: Math.max(current.bestMedal, medal),
                bestCombo: Math.max(current.bestCombo, payload.bestCombo),
                lastScore: payload.score,
                lastMedal: medal,
                totalFlips: Math.min(Number.MAX_SAFE_INTEGER, current.totalFlips + payload.flips),
                totalStars: Math.min(Number.MAX_SAFE_INTEGER, current.totalStars + payload.stars)
              }
            }
          }
        };
      }
    })
  });
}
