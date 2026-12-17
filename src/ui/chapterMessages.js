/**
 * Player-facing wording for chapter and quest play. These are pure functions of
 * activity metadata and progress, so the wording can be tested without a DOM.
 */

function plural(count, singular, pluralForm = singular + "s") {
  return count + " " + (count === 1 ? singular : pluralForm);
}

/**
 * Feedback after a correct answer when more questions remain in the activity.
 * An activity may set `metadata.correctText` (for example "Lantern lit!") to
 * keep its own voice; otherwise the message is a plain "Correct!".
 */
export function describeQuestionSolved({ metadata = {}, solvedCount, questionCount }) {
  const remaining = Math.max(0, questionCount - solvedCount);
  const opener = typeof metadata.correctText === "string" && metadata.correctText.trim()
    ? metadata.correctText.trim() : "Correct!";
  if (remaining === 0) return opener;
  return opener + " " + (remaining === 1 ? "One more to go." : remaining + " more to go.");
}

/** Feedback after a wrong answer. It names the choice so a reader of the text alone knows what happened. */
export function describeIncorrectAnswer(answer, { hintStage = 0 } = {}) {
  const lead = "Not quite — " + String(answer) + " isn't it.";
  if (hintStage >= 3) return lead + " Professor Hoot has worked through an example below. Try again when you are ready.";
  if (hintStage >= 1) return lead + " Read Professor Hoot's clue, then try another answer.";
  return lead + " Take another look and try another answer. There is no penalty for taking your time.";
}

/** The label for a locked chapter or quest, naming the chapter that unlocks it. */
export function describeUnlockRequirement(prerequisiteChapterId) {
  if (typeof prerequisiteChapterId !== "string" || !/^chapter-\d{2}$/.test(prerequisiteChapterId)) {
    return "Complete earlier chapters first";
  }
  return "Complete Chapter " + Number(prerequisiteChapterId.slice(-2)) + " to unlock";
}

/** The rewards line on the completion screen, e.g. "Apollo's Harmony Medallion · +50 Star Gems · +3 Starlight Sparkles". */
export function describeRewardGrant(reward) {
  if (!reward) return "";
  const parts = [];
  if (typeof reward.title === "string" && reward.title.trim()) parts.push(reward.title.trim());
  if (Number.isSafeInteger(reward.starGems) && reward.starGems > 0) parts.push("+" + plural(reward.starGems, "Star Gem"));
  if (Number.isSafeInteger(reward.starlightSparkles) && reward.starlightSparkles > 0) {
    parts.push("+" + plural(reward.starlightSparkles, "Starlight Sparkle"));
  }
  return parts.join(" · ");
}

/** A star rating as text that does not rely on the star glyphs alone. */
export function describeStars(starRating) {
  const stars = Math.max(0, Math.min(3, Number.isInteger(starRating) ? starRating : 0));
  return Object.freeze({
    glyphs: "★".repeat(stars) + "☆".repeat(3 - stars),
    label: plural(stars, "star") + " of 3"
  });
}

/** The one-line run summary on the completion screen. */
export function describeRunSummary({ completed, skipped, scorePercent, newRewardCount }) {
  const parts = [plural(completed, "activity", "activities") + " completed"];
  if (skipped > 0) parts.push(plural(skipped, "skipped activity", "skipped activities"));
  parts.push(scorePercent + "% this run");
  if (newRewardCount > 0) parts.push(plural(newRewardCount, "new reward"));
  return parts.join(" · ");
}


function chapterNumber(chapterId) {
  return typeof chapterId === "string" && /^chapter-\d{2}$/.test(chapterId) ? Number(chapterId.slice(-2)) : null;
}

/** The line on a locked companion's card, naming the chapter that brings it. */
export function describeCompanionUnlock(unlockChapterId) {
  const number = chapterNumber(unlockChapterId);
  return number === null ? "A new friend to discover" : "Joins you after Chapter " + number;
}

/** Announces companions that a completion has just unlocked; empty when there are none. */
export function describeNewCompanions(titles) {
  const names = (Array.isArray(titles) ? titles : []).filter((title) => typeof title === "string" && title.trim());
  if (names.length === 0) return "";
  const list = names.length === 1 ? names[0] : names.slice(0, -1).join(", ") + " and " + names.at(-1);
  return list + (names.length === 1 ? " has" : " have") + " joined your companions! Visit Pets to say hello.";
}

/**
 * The label for the button that starts the next chapter, e.g. "Start Chapter 3: The Fraction Feast".
 * A chapter with saved progress is continued rather than started.
 */
export function describeNextChapterAction(nextChapter) {
  if (!nextChapter || typeof nextChapter.title !== "string") return "";
  const verb = nextChapter.status === "in-progress" ? "Continue" : "Start";
  const number = chapterNumber(nextChapter.id);
  return verb + (number === null ? "" : " Chapter " + number) + ": " + nextChapter.title;
}
