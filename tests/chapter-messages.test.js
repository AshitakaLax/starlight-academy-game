import test from "node:test";
import assert from "node:assert/strict";
import {
  describeAnswerChoice, describeAnswerHelp, describeCompanionUnlock, describeGameHelp, describeGameStart,
  describeIncorrectAnswer,
  describeNewCompanions, describeNextChapterAction, describeQuestionSolved, describeRewardGrant,
  describeRunSummary, describeStars, describeUnlockRequirement, shouldNumberAnswerChoices
} from "../src/ui/chapterMessages.js";
import { createAcademyContentRegistries } from "../src/validation/academyContent.js";

test("progress after a correct answer uses the activity's own words or a plain default", () => {
  assert.equal(describeQuestionSolved({ metadata: { correctText: "Lantern lit!" }, solvedCount: 1, questionCount: 3 }),
    "Lantern lit! 2 more to go.");
  assert.equal(describeQuestionSolved({ metadata: { correctText: "Lantern lit!" }, solvedCount: 2, questionCount: 3 }),
    "Lantern lit! One more to go.");
  assert.equal(describeQuestionSolved({ metadata: {}, solvedCount: 1, questionCount: 4 }), "Correct! 3 more to go.");
  assert.equal(describeQuestionSolved({ solvedCount: 4, questionCount: 4 }), "Correct!");
});

test("feedback for a wrong answer names the choice and points to the hint that appeared", () => {
  assert.match(describeIncorrectAnswer(67), /^Not quite — 67 isn't it\. .*no penalty/);
  assert.match(describeIncorrectAnswer("3/6", { hintStage: 1 }), /3\/6 isn't it\. Read Professor Hoot's clue/);
  assert.match(describeIncorrectAnswer(12, { hintStage: 3 }), /worked through an example/);
});

test("locked content names the chapter that unlocks it", () => {
  assert.equal(describeUnlockRequirement("chapter-02"), "Complete Chapter 2 to unlock");
  assert.equal(describeUnlockRequirement("chapter-10"), "Complete Chapter 10 to unlock");
  assert.equal(describeUnlockRequirement(undefined), "Complete earlier chapters first");
});

test("reward lines name the keepsake and only the currencies it grants", () => {
  assert.equal(describeRewardGrant({ title: "Apollo's Harmony Medallion", starGems: 50, starlightSparkles: 3 }),
    "Apollo's Harmony Medallion · +50 Star Gems · +3 Starlight Sparkles");
  assert.equal(describeRewardGrant({ title: "Tiny Token", starGems: 1, starlightSparkles: 0 }), "Tiny Token · +1 Star Gem");
  assert.equal(describeRewardGrant(null), "");
});

test("star ratings and run summaries read correctly in the singular and plural", () => {
  assert.deepEqual({ ...describeStars(2) }, { glyphs: "★★☆", label: "2 stars of 3" });
  assert.deepEqual({ ...describeStars(1) }, { glyphs: "★☆☆", label: "1 star of 3" });
  assert.equal(describeStars(7).glyphs, "★★★");
  assert.equal(describeRunSummary({ completed: 4, skipped: 1, scorePercent: 80, newRewardCount: 1 }),
    "4 activities completed · 1 skipped activity · 80% this run · 1 new reward");
  assert.equal(describeRunSummary({ completed: 1, skipped: 0, scorePercent: 100, newRewardCount: 0 }),
    "1 activity completed · 100% this run");
});

test("companion wording names the chapter that brings a friend and announces new arrivals", () => {
  assert.equal(describeCompanionUnlock("chapter-02"), "Joins you after Chapter 2");
  assert.equal(describeCompanionUnlock(null), "A new friend to discover");
  assert.equal(describeNewCompanions([]), "");
  assert.equal(describeNewCompanions(["Phoenix"]), "Phoenix has joined your companions! Visit Pets to say hello.");
  assert.equal(describeNewCompanions(["Phoenix", "Nymph Kitten"]),
    "Phoenix and Nymph Kitten have joined your companions! Visit Pets to say hello.");
});

test("the next-chapter button starts a new chapter or continues a saved one", () => {
  assert.equal(describeNextChapterAction({ id: "chapter-03", title: "The Fraction Feast", status: "available" }),
    "Start Chapter 3: The Fraction Feast");
  assert.equal(describeNextChapterAction({ id: "chapter-04", title: "Tidal Patterns", status: "in-progress" }),
    "Continue Chapter 4: Tidal Patterns");
  assert.equal(describeNextChapterAction(null), "");
});

test("math answers are listed without numbers, so a number is never read as part of the answer", () => {
  assert.equal(shouldNumberAnswerChoices({ skillIds: ["math.skip-count.by-5"], choices: [12, 15, 18, 20] }), false);
  assert.equal(shouldNumberAnswerChoices({ skillIds: ["math.angles.classify"], choices: ["acute", "right"] }), false);
  assert.equal(shouldNumberAnswerChoices({ skillIds: ["science.states"], choices: ["solid", "liquid", "gas"] }), true);
  assert.equal(shouldNumberAnswerChoices({ skillIds: ["language.context-clues"], choices: ["brave", "tired"] }), true);
  // Any answer with a digit in it goes unnumbered, whatever the subject.
  assert.equal(shouldNumberAnswerChoices({ skillIds: ["science.moon"], choices: ["28 days", "a year"] }), false);
  assert.equal(shouldNumberAnswerChoices({ choices: ["3/6", "1/2"] }), false);
  assert.equal(shouldNumberAnswerChoices({ choices: ["north", "south"] }), true);
  assert.equal(shouldNumberAnswerChoices(undefined), true);
});

test("every math question in the catalog shows its answers bare, and only math or digit answers do", () => {
  const { activityRegistry, questionGeneratorRegistry } = createAcademyContentRegistries();
  let mathQuestions = 0;
  for (const definition of activityRegistry.list()) {
    for (const tier of definition.supportedTiers) {
      for (let seed = 0; seed < 5; seed += 1) {
        const question = questionGeneratorRegistry.generate(definition, { seed: "numbering:" + seed, tier });
        const isMath = question.skillIds.some((skillId) => skillId.startsWith("math."));
        const hasDigits = question.choices.some((choice) => /\d/.test(String(choice)));
        assert.equal(shouldNumberAnswerChoices(question), !isMath && !hasDigits, definition.id);
        if (isMath) mathQuestions += 1;
      }
    }
  }
  assert.ok(mathQuestions > 0);
});

test("answer buttons carry a number only when the question is numbered, and say when they were tried", () => {
  assert.deepEqual(describeAnswerChoice(15, 1, { numbered: false }), { text: "15", label: "Answer 15" });
  assert.deepEqual(describeAnswerChoice(15, 1, { numbered: false, tried: true }),
    { text: "15 ✕", label: "Answer 15, already tried" });
  assert.deepEqual(describeAnswerChoice("liquid", 1), { text: "2. liquid", label: "Choice 2, answer liquid" });
  assert.deepEqual(describeAnswerChoice("gas", 2, { tried: true }),
    { text: "3. gas ✕", label: "Choice 3, answer gas, already tried" });
});

test("the help line names the keys for the answers on screen", () => {
  assert.equal(describeAnswerHelp({ numbered: true, choiceCount: 4 }),
    "Choose with the mouse or press 1–4. Press H whenever you would like a hint.");
  assert.equal(describeAnswerHelp({ numbered: true, choiceCount: 2 }),
    "Choose with the mouse or press 1 or 2. Press H whenever you would like a hint.");
  assert.equal(describeAnswerHelp({ numbered: false, choiceCount: 4 }),
    "Choose with the mouse or press 1–4 for the first to fourth answer. Press H whenever you would like a hint.");
  assert.equal(describeAnswerHelp({ numbered: false, choiceCount: 3 }),
    "Choose with the mouse or press 1–3 for the first, second or third answer. Press H whenever you would like a hint.");
  assert.equal(describeAnswerHelp({ numbered: false, choiceCount: 2 }),
    "Choose with the mouse or press 1 or 2 for the first or second answer. Press H whenever you would like a hint.");
});

test("game help names the way to play, the keys that work and the hint key", () => {
  const sort = { mode: "sort", instructions: "Drag the card.", baskets: [{}, {}] };
  assert.equal(describeGameHelp(sort, { numbered: true }),
    "Drag the card. You can also press 1 or 2. Press H whenever you would like a hint.");
  assert.equal(describeGameHelp({ ...sort, baskets: [{}, {}, {}, {}] }, { numbered: false }),
    "Drag the card. You can also press 1–4 for the first to fourth basket. Press H whenever you would like a hint.");
  assert.match(describeGameHelp({ mode: "balance", instructions: "Add weights." }), /^Add weights\. Once the beam is level.*1–4 keys/);
  assert.equal(describeGameHelp({ mode: "hop", instructions: "Hop." }), "Hop. Press H whenever you would like a hint.");
  for (const mode of ["hop", "shade", "balance", "sort"]) {
    assert.match(describeGameStart({ mode }), /Professor Hoot/);
  }
  assert.match(describeGameStart(null), /^Choose an answer\./);
});
