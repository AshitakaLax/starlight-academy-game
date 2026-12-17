import test from "node:test";
import assert from "node:assert/strict";
import {
  createQuestionAttempt, pickFreshQuestion, questionContentKey
} from "../src/systems/curriculum/questionAttempt.js";
import { createAcademyContentRegistries } from "../src/validation/academyContent.js";
import { createHintService } from "../src/systems/hints/createHintService.js";
import { evaluateAdaptiveTier } from "../src/systems/curriculum/adaptiveDifficulty.js";

const question = Object.freeze({
  id: "q-1",
  activityId: "chapter-01.skip-counting",
  skillIds: ["math.skip-counting"],
  tier: "core",
  prompt: "What number comes next? 30, 35, 40, 45, …",
  stimulus: { sequence: [30, 35, 40, 45], step: 5 },
  correctAnswer: 50,
  choices: [67, 43, 65, 50],
  answerRules: { type: "numeric" }
});

test("a question solved on the first try is one correct evidence record", () => {
  const attempt = createQuestionAttempt(question);
  assert.equal(attempt.submit(50).status, "correct");
  assert.deepEqual(attempt.takeEvidence(0), {
    skillId: "math.skip-counting", activityId: "chapter-01.skip-counting", tier: "core",
    correct: true, hintLevel: 0, attempts: 1
  });
  assert.equal(attempt.takeEvidence(0), null, "evidence is recorded only once per question");
});

test("guessing through the choices is one incorrect record, not several", () => {
  const attempt = createQuestionAttempt(question);
  assert.equal(attempt.submit(67).status, "incorrect");
  assert.equal(attempt.submit(43).status, "incorrect");
  assert.equal(attempt.submit(65).status, "incorrect");
  assert.equal(attempt.submit(50).status, "correct");
  const evidence = attempt.takeEvidence(2);
  assert.equal(evidence.correct, false, "only a first-try answer counts as correct");
  assert.equal(evidence.attempts, 4);
  assert.equal(evidence.hintLevel, 2);
});

test("a choice that was already tried is ignored and not counted again", () => {
  const attempt = createQuestionAttempt(question);
  attempt.submit(67);
  assert.equal(attempt.hasTried(67), true);
  assert.equal(attempt.hasTried("67"), true, "mouse clicks pass text and the keyboard passes numbers");
  assert.equal(attempt.submit("67").status, "repeated");
  assert.equal(attempt.attempts, 1);
  assert.equal(attempt.hasTried(50), false);
});

test("an abandoned question records a miss only if the learner answered it", () => {
  const untouched = createQuestionAttempt(question);
  assert.equal(untouched.takeEvidence(0), null);
  const missed = createQuestionAttempt(question);
  missed.submit(43);
  assert.deepEqual({ ...missed.takeEvidence(1) }, {
    skillId: "math.skip-counting", activityId: "chapter-01.skip-counting", tier: "core",
    correct: false, hintLevel: 1, attempts: 1
  });
});

test("one hard question no longer pushes the learner's recent successes out of the window", () => {
  // Four independent first-try successes, then one question solved on the fourth try.
  const evidence = [true, true, true, true].map(() => ({ correct: true, hintLevel: 0 }));
  const hard = createQuestionAttempt(question);
  for (const answer of [67, 43, 65, 50]) hard.submit(answer);
  evidence.push(hard.takeEvidence(3));
  assert.equal(evaluateAdaptiveTier({ currentTier: "core", evidence }).nextTier, "stretch");
  // Recording every click stored four records for that one question, leaving one of the four successes.
  const perClick = [{ correct: true, hintLevel: 0 }, { correct: false, hintLevel: 1 },
    { correct: false, hintLevel: 2 }, { correct: false, hintLevel: 3 }, { correct: true, hintLevel: 3 }];
  assert.equal(evaluateAdaptiveTier({ currentTier: "core", evidence: perClick }).nextTier, "core");
});

test("questionContentKey ignores choice order but not the prompt or stimulus", () => {
  assert.equal(questionContentKey(question), questionContentKey({ ...question, choices: [50, 43, 65, 67] }));
  assert.notEqual(questionContentKey(question), questionContentKey({ ...question, stimulus: { step: 2 } }));
  assert.throws(() => questionContentKey({}), /prompt/);
});

test("pickFreshQuestion prefers unseen questions, then any different from the last", () => {
  const make = (prompt) => ({ prompt, stimulus: null });
  const pool = { a: make("A"), b: make("B"), c: make("C") };
  const generate = (seed) => pool[seed];
  assert.equal(pickFreshQuestion({ generate, seeds: ["a", "b", "c"], askedKeys: [] }).prompt, "A");
  assert.equal(pickFreshQuestion({
    generate, seeds: ["a", "b", "c"], askedKeys: [questionContentKey(pool.a)]
  }).prompt, "B");
  const allSeen = [pool.a, pool.b, pool.c].map(questionContentKey);
  assert.equal(pickFreshQuestion({
    generate, seeds: ["a", "b"], askedKeys: allSeen, lastKey: questionContentKey(pool.a)
  }).prompt, "B");
  assert.equal(pickFreshQuestion({ generate, seeds: ["a"], askedKeys: allSeen, lastKey: allSeen[0] }).prompt, "A",
    "a pool of one question has to repeat");
});

test("every activity can fill its questions without an immediate repeat when its pool allows", () => {
  const { activityRegistry, questionGeneratorRegistry, chapterCatalog } = createAcademyContentRegistries();
  for (const chapter of chapterCatalog.list()) {
    for (const activity of chapter.activities) {
      if (!activity.activityId) continue;
      const definition = activityRegistry.get(activity.activityId);
      const count = activity.metadata?.questionCount ?? 1;
      for (const tier of definition.supportedTiers) {
        const asked = [];
        for (let index = 0; index < count; index += 1) {
          const base = chapter.id + ":" + activity.id + ":" + index;
          const next = pickFreshQuestion({
            generate: (seed) => questionGeneratorRegistry.generate(definition, { seed, tier }),
            seeds: Array.from({ length: 12 }, (_, offset) => base + ":" + offset),
            askedKeys: asked,
            lastKey: asked.at(-1) ?? null
          });
          const key = questionContentKey(next);
          assert.notEqual(key, asked.at(-1), activity.id + " repeated a question back to back at " + tier);
          asked.push(key);
        }
      }
    }
  }
});

test("a fresh example from Professor Hoot differs from the question it replaces", () => {
  const { activityRegistry, questionGeneratorRegistry, hintRegistry } = createAcademyContentRegistries();
  const hints = createHintService({ activityRegistry, hintRegistry, questionGeneratorRegistry });
  // The life-cycle pool at Foundation holds only two questions, so a single reseed often repeated.
  const activity = activityRegistry.get("chapter-06.lifecycle-sequence");
  for (let index = 0; index < 30; index += 1) {
    const original = questionGeneratorRegistry.generate(activity, { seed: "fresh:" + index, tier: "foundation" });
    hints.recordIncorrect(original);
    const parallel = hints.solveParallel(original.id).question;
    assert.notEqual(questionContentKey(parallel), questionContentKey(original));
  }
});
