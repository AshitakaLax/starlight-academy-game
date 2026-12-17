import test from "node:test";
import assert from "node:assert/strict";
import { createAcademyContentRegistries } from "../src/validation/academyContent.js";
import { checkActivityAnswer } from "../src/systems/curriculum/answerRules.js";

const { activityRegistry, questionGeneratorRegistry } = createAcademyContentRegistries();

function generateMany(activityId, count = 300) {
  const definition = activityRegistry.get(activityId);
  const questions = [];
  for (const tier of definition.supportedTiers) {
    for (let index = 0; index < count; index += 1) {
      questions.push(questionGeneratorRegistry.generate(definition, { seed: "distractor:" + tier + ":" + index, tier }));
    }
  }
  return questions;
}

function assertValidChoices(question) {
  assert.equal(new Set(question.choices).size, question.choices.length, "choices are distinct");
  assert.equal(question.choices.filter((choice) =>
    checkActivityAnswer(choice, question.correctAnswer, question.answerRules)).length, 1, "exactly one choice is correct");
  assert.ok(question.choices.every((choice) => Number.isSafeInteger(choice) && choice >= 0), "choices are whole numbers");
}

test("multiplication choices include the mistakes learners actually make", () => {
  let sawAddition = 0;
  let sawExtraGroup = 0;
  const questions = generateMany("chapter-01.multiplication-challenge");
  for (const question of questions) {
    assertValidChoices(question);
    const { left, right } = question.stimulus;
    if (left + right !== question.correctAnswer && question.choices.includes(left + right)) sawAddition += 1;
    if (question.choices.includes(left * (right + 1)) || question.choices.includes((left + 1) * right)) sawExtraGroup += 1;
  }
  assert.ok(sawAddition > questions.length / 4, "adding instead of multiplying is a frequent distractor");
  assert.ok(sawExtraGroup > questions.length / 2, "one group too many is a frequent distractor");
});

test("skip-counting choices include counting on by one and jumping a stone too far", () => {
  let sawMisconception = 0;
  const questions = generateMany("chapter-01.skip-counting");
  for (const question of questions) {
    assertValidChoices(question);
    const { sequence, step } = question.stimulus;
    const last = sequence.at(-1);
    if ((step > 1 && question.choices.includes(last + 1)) || question.choices.includes(question.correctAnswer + step)) {
      sawMisconception += 1;
    }
  }
  assert.ok(sawMisconception > questions.length * 0.75);
});

test("the optional arithmetic quests keep valid, distinct whole-number choices", () => {
  for (const activityId of ["quest-01.firefly-gap-maze", "quest-02.moonberry-picnic"]) {
    for (const question of generateMany(activityId, 150)) assertValidChoices(question);
  }
});
