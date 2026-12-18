import { COMPANION_CHEERS, FALLBACK_COMPANION_NAME } from "./activityGameCatalog.js";

/** How many first-try answers in a row earn the companion's streak cheer. */
export const STREAK_CHEER_MINIMUM = 3;

/**
 * The first-try streak after an answer. A question solved on its first answer adds one; a wrong
 * first answer starts the streak again. A question solved after a retry leaves it where it is,
 * which is zero after that wrong first answer.
 */
export function advanceStreak(streak, { correct, attempts } = {}) {
  const current = Number.isSafeInteger(streak) && streak > 0 ? streak : 0;
  if (correct === true) return attempts === 1 ? current + 1 : current;
  return 0;
}

/**
 * What the companion says beside a question.
 * `event` is "start", "correct", "incorrect" or "hint"; `turn` rotates through the lines.
 */
export function describeCompanionCheer({ event, name, streak = 0, turn = 0, lines = COMPANION_CHEERS } = {}) {
  const set = event === "correct" && streak >= STREAK_CHEER_MINIMUM ? "streak" : event;
  const options = lines[set] ?? lines.start;
  const index = Number.isSafeInteger(turn) && turn >= 0 ? turn % options.length : 0;
  const companion = typeof name === "string" && name.trim() ? name.trim() : FALLBACK_COMPANION_NAME;
  return options[index].replaceAll("{name}", companion).replaceAll("{streak}", String(streak));
}

/**
 * The trail of stars across the top of a question: one per question in the activity, lit once
 * solved. The current question's star is marked, and the label says the same in words.
 */
export function describeStarTrail({ solved, total }) {
  const count = Number.isSafeInteger(total) && total > 0 ? total : 1;
  const lit = clamp(Number.isSafeInteger(solved) ? solved : 0, 0, count);
  const stars = Array.from({ length: count }, (_, index) => {
    if (index < lit) return "lit";
    return index === lit ? "current" : "waiting";
  });
  return Object.freeze({
    stars: Object.freeze(stars),
    label: lit + " of " + count + (count === 1 ? " star" : " stars") + " lit"
  });
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}
