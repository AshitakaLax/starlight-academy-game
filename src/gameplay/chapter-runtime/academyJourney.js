import { buildQuestBoardSnapshot } from "./questBoard.js";

function freezeRecursively(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) freezeRecursively(child);
  }
  return value;
}

function sourceLabel(id) {
  const number = Number(id.slice(-2));
  return id.startsWith("quest-") ? "Optional quest " + number : "Chapter " + number;
}

/**
 * The player's place in the academy: what is done, what to play next, and
 * which keepsakes are earned. It reads the chapter runtime, the saved economy
 * and the reward registry; it keeps no state of its own.
 *
 * The next chapter is the first new chapter in progress, or else the first
 * one that is unlocked and never completed. A half-finished replay comes
 * last, so it never hides a chapter the player has not seen. Once every
 * chapter is done and none is being replayed, it is null.
 */
export function buildAcademyJourney({ progressionEntries, state = {}, rewardRegistry = null } = {}) {
  if (!Array.isArray(progressionEntries)) {
    throw new TypeError("buildAcademyJourney requires progressionEntries from the chapter runtime.");
  }
  const board = buildQuestBoardSnapshot({ progressionEntries, state });
  const chapters = board.chapters;
  const unfinished = chapters.filter((entry) => !entry.completedOnce);
  const nextChapter = unfinished.find((entry) => entry.status === "in-progress")
    ?? unfinished.find((entry) => entry.status === "available")
    ?? chapters.find((entry) => entry.status === "in-progress")
    ?? null;

  const claims = state?.economy?.rewardClaims && typeof state.economy.rewardClaims === "object"
    ? state.economy.rewardClaims : {};
  const keepsakes = [...progressionEntries]
    .sort((left, right) => left.id.localeCompare(right.id))
    .flatMap((entry) => (entry.majorRewardIds ?? []).map((rewardId) => {
      const reward = rewardRegistry?.get?.(rewardId) ?? null;
      return {
        rewardId,
        sourceId: entry.id,
        sourceLabel: sourceLabel(entry.id),
        kind: entry.id.startsWith("quest-") ? "quest" : "chapter",
        title: reward?.title ?? entry.title,
        earned: Number.isSafeInteger(claims[rewardId]) && claims[rewardId] > 0
      };
    }));

  const chaptersCompleted = chapters.filter((entry) => entry.completedOnce).length;
  const questsCompleted = board.quests.filter((entry) => entry.completedOnce).length;
  return freezeRecursively({
    chapterCount: chapters.length,
    chaptersCompleted,
    questCount: board.quests.length,
    questsCompleted,
    questsAvailable: board.quests.filter((entry) => entry.status === "available" || entry.status === "in-progress").length,
    starsEarned: board.summary.starsEarned,
    starsPossible: board.summary.starsPossible,
    allChaptersComplete: chapters.length > 0 && chaptersCompleted === chapters.length,
    nextChapter: nextChapter ? {
      id: nextChapter.id,
      number: Number(nextChapter.id.slice(-2)),
      title: nextChapter.title,
      description: nextChapter.description,
      status: nextChapter.status,
      currentActivityIndex: nextChapter.currentActivityIndex,
      activityCount: nextChapter.activityCount
    } : null,
    keepsakes,
    keepsakesEarned: keepsakes.filter((keepsake) => keepsake.earned).length
  });
}
