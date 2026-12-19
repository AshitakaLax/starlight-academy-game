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

/**
 * A number in front of a numeric answer reads as part of it ("2. 12" looks like 2.12), so math
 * questions, and any question whose answers contain digits, list their answers without numbers.
 */
export function shouldNumberAnswerChoices(question) {
  const skillIds = Array.isArray(question?.skillIds) ? question.skillIds : [];
  if (skillIds.some((skillId) => String(skillId).startsWith("math."))) return false;
  const choices = Array.isArray(question?.choices) ? question.choices : [];
  return !choices.some((choice) => /\d/.test(String(choice)));
}

/** The visible text and the spoken label of one answer button. */
export function describeAnswerChoice(choice, choiceIndex, { numbered = true, tried = false } = {}) {
  const value = String(choice);
  const position = choiceIndex + 1;
  return Object.freeze({
    text: (numbered ? position + ". " : "") + value + (tried ? " ✕" : ""),
    label: (numbered ? "Choice " + position + ", answer " : "Answer ") + value + (tried ? ", already tried" : "")
  });
}

const ANSWER_KEY_HELP = Object.freeze([
  "press 1",
  "press 1 or 2 for the first or second answer",
  "press 1–3 for the first, second or third answer",
  "press 1–4 for the first to fourth answer"
]);

/**
 * The help line under a question. The 1–4 keys always choose answers by their place; when the
 * answers carry no numbers, the line says which key picks which.
 */
export function describeAnswerHelp({ numbered = true, choiceCount = 4 } = {}) {
  const count = Math.min(4, Math.max(1, Number.isSafeInteger(choiceCount) ? choiceCount : 4));
  const keys = numbered
    ? (count === 1 ? "press 1" : count === 2 ? "press 1 or 2" : "press 1–" + count)
    : ANSWER_KEY_HELP[count - 1];
  return "Choose with the mouse or " + keys + ". Press H whenever you would like a hint.";
}

const BASKET_KEY_HELP = Object.freeze([
  "press 1",
  "press 1 or 2 for the first or second basket",
  "press 1–3 for the first, second or third basket",
  "press 1–4 for the first to fourth basket"
]);

/** The help line under a hands-on game: how to play it, which keys work, and the hint key. */
export function describeGameHelp(game, { numbered = true } = {}) {
  const hint = " Press H whenever you would like a hint.";
  if (game?.mode === "sort") {
    const count = Math.min(4, Math.max(1, game.baskets.length));
    const keys = numbered ? (count === 2 ? "press 1 or 2" : "press 1–" + count) : BASKET_KEY_HELP[count - 1];
    return game.instructions + " You can also " + keys + "." + hint;
  }
  if (game?.mode === "balance") {
    return game.instructions + " Once the beam is level, choose the mass with the mouse or the 1–4 keys." + hint;
  }
  return String(game?.instructions ?? "") + hint;
}

/** The first words beside a new game, before the student has answered. */
export function describeGameStart(game) {
  const retry = " You can retry or ask Professor Hoot for a clue.";
  switch (game?.mode) {
    case "hop": return "Find the stone where the firefly lands." + retry;
    case "shade": return "Shade the ribbon, then check it." + retry;
    case "balance": return "Level the beam, then find the mass." + retry;
    case "sort": return "Choose the basket where the card belongs." + retry;
    default: return "Choose an answer." + retry;
  }
}
