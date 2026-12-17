import test from "node:test";
import assert from "node:assert/strict";
import {
  describeIncorrectAnswer, describeQuestionSolved, describeRewardGrant, describeRunSummary,
  describeStars, describeUnlockRequirement
} from "../src/ui/chapterMessages.js";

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
