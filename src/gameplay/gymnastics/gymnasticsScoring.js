import { gameConfig } from "../../config/gameConfig.js";

/** The routine's combined score: the two halves weighted by `scoreWeights`. */
export function combineGymnasticsScores(movesScore, rhythmTimingScore, config = gameConfig.gymnastics) {
  const weights = config.scoreWeights;
  return Math.round(movesScore * weights.moves + rhythmTimingScore * weights.rhythm);
}

/**
 * Stars for a finished routine. Reaching the end earns one, whatever the scores; two and three
 * need both halves at `starMinimums.twoStars` and `starMinimums.threeStars`. Rating the lower
 * half means a high score in one never hides a low score in the other.
 */
export function rateGymnasticsRoutine(movesScore, rhythmTimingScore, config = gameConfig.gymnastics) {
  const lower = Math.min(movesScore, rhythmTimingScore);
  const { twoStars, threeStars } = config.starMinimums;
  return lower >= threeStars ? 3 : lower >= twoStars ? 2 : 1;
}
