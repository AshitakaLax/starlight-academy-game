import { checkActivityAnswer } from "./answerRules.js";

const MAX_RECORDED_ATTEMPTS = 5;

/** Mouse clicks pass "12" where the keyboard passes 12; both are the same choice. */
function answerKey(answer) {
  const numeric = typeof answer === "number" ? answer
    : typeof answer === "string" && answer.trim() !== "" ? Number(answer) : Number.NaN;
  if (Number.isFinite(numeric)) return "n:" + numeric;
  return "s:" + String(answer).normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
}

/**
 * A stable identity for what the learner sees: the prompt and its stimulus.
 * Two questions with the same key look the same, even if their choices are shuffled.
 */
export function questionContentKey(question) {
  if (!question || typeof question.prompt !== "string") {
    throw new TypeError("questionContentKey requires a generated question with a prompt.");
  }
  return JSON.stringify([question.prompt, question.stimulus ?? null]);
}

/**
 * Generate a question the learner has not just seen. Small curated pools
 * repeat, so this tries a few seeds and prefers, in order, a question not
 * yet asked in this run, then one that differs from the last question.
 * The result stays deterministic for the same seeds.
 */
export function pickFreshQuestion({ generate, seeds, askedKeys = [], lastKey = null } = {}) {
  if (typeof generate !== "function") throw new TypeError("pickFreshQuestion requires a generate(seed) function.");
  if (!Array.isArray(seeds) || seeds.length === 0) throw new TypeError("pickFreshQuestion requires at least one seed.");
  const asked = new Set(askedKeys);
  let differentFromLast = null;
  let first = null;
  for (const seed of seeds) {
    const question = generate(seed);
    const key = questionContentKey(question);
    first ??= question;
    if (!asked.has(key)) return question;
    if (key !== lastKey) differentFromLast ??= question;
  }
  return differentFromLast ?? first;
}

/**
 * Tracks one learner's attempts at one question.
 *
 * Curriculum evidence is one record per question, written when the question
 * is solved or abandoned. A record is "correct" only when the first answer was
 * right, so guessing through every choice is not independent success, and a
 * single hard question cannot fill the whole adaptive window with misses.
 */
export function createQuestionAttempt(question) {
  if (!question || !Array.isArray(question.choices) || !question.answerRules) {
    throw new TypeError("createQuestionAttempt requires a generated question with choices and answer rules.");
  }
  const tried = new Set();
  let attempts = 0;
  let solved = false;
  let evidenceRecorded = false;

  function hasTried(answer) {
    return tried.has(answerKey(answer));
  }

  /** Check an answer. A choice that was already tried is ignored, not counted again. */
  function submit(answer) {
    if (solved) return Object.freeze({ status: "already-solved", correct: true, attempts });
    if (hasTried(answer)) return Object.freeze({ status: "repeated", correct: false, attempts });
    attempts += 1;
    const correct = checkActivityAnswer(answer, question.correctAnswer, question.answerRules);
    tried.add(answerKey(answer));
    if (correct) solved = true;
    return Object.freeze({ status: correct ? "correct" : "incorrect", correct, attempts });
  }

  /**
   * The evidence payload for `curriculum/evidence-recorded`, or null when there
   * is nothing to record (no answer given yet, or already recorded).
   */
  function takeEvidence(hintLevel = 0) {
    if (evidenceRecorded || attempts === 0 || !question.skillIds?.length) return null;
    evidenceRecorded = true;
    return Object.freeze({
      skillId: question.skillIds[0],
      activityId: question.activityId,
      tier: question.tier,
      correct: solved && attempts === 1,
      hintLevel: Math.max(0, Math.min(3, Number.isInteger(hintLevel) ? hintLevel : 0)),
      attempts: Math.min(MAX_RECORDED_ATTEMPTS, attempts)
    });
  }

  return Object.freeze({
    question,
    hasTried,
    submit,
    takeEvidence,
    get attempts() { return attempts; },
    get solved() { return solved; }
  });
}
