import test from "node:test";
import assert from "node:assert/strict";
import { createAcademyContentRegistries } from "../src/validation/academyContent.js";
import { checkActivityAnswer } from "../src/systems/curriculum/answerRules.js";
import { createQuestionAttempt } from "../src/systems/curriculum/questionAttempt.js";
import {
  ACTIVITY_GAMES, ACTIVITY_GAME_TUNING, COMPANION_CHEERS
} from "../src/gameplay/activity-games/activityGameCatalog.js";
import {
  createActivityGame, createActivityGameState, describeBalance, describeShade, getActivityGameAnswer,
  getActivityGameChoices, getActivityGameMode, updateActivityGame
} from "../src/gameplay/activity-games/activityGames.js";
import {
  advanceStreak, describeCompanionCheer, describeStarTrail, STREAK_CHEER_MINIMUM
} from "../src/gameplay/activity-games/activityCheer.js";

const registries = createAcademyContentRegistries();

function questionsFor(activityId, count = 40) {
  const definition = registries.activityRegistry.get(activityId);
  assert.ok(definition, "Activity is registered: " + activityId);
  return definition.supportedTiers.flatMap((tier) => Array.from({ length: count }, (_, index) =>
    registries.questionGeneratorRegistry.generate(definition, { seed: activityId + ":" + tier + ":" + index, tier })));
}

/** Play a game the way a student who knows the answer would, and return the value it submits. */
function solve(game, state, question) {
  if (game.mode === "hop") return updateActivityGame(game, state, { type: "hop/set", value: question.correctAnswer });
  if (game.mode === "shade") {
    const numerator = Number(String(question.correctAnswer).split("/")[0]);
    return updateActivityGame(game, state, { type: "shade/set", count: numerator });
  }
  if (game.mode === "balance") {
    let next = state;
    let remaining = game.massGrams;
    for (const grams of [...game.weights].reverse()) {
      while (remaining >= grams) {
        next = updateActivityGame(game, next, { type: "balance/add", grams });
        remaining -= grams;
      }
    }
    return next;
  }
  return state;
}

test("every listed activity exists and names a known game mode", () => {
  for (const [activityId, entry] of Object.entries(ACTIVITY_GAMES)) {
    assert.ok(registries.activityRegistry.get(activityId), activityId + " is not a registered activity");
    assert.ok(["hop", "shade", "balance", "sort"].includes(entry.mode), activityId + " has an unknown mode");
    assert.equal(getActivityGameMode(activityId), entry.mode);
  }
  assert.equal(getActivityGameMode("chapter-07.main-idea"), null);
  assert.equal(createActivityGame(questionsFor("chapter-07.main-idea", 1)[0]), null);
});

test("every generated question of a game activity becomes a game that can be won", () => {
  for (const activityId of Object.keys(ACTIVITY_GAMES)) {
    for (const question of questionsFor(activityId)) {
      const game = createActivityGame(question);
      assert.ok(game, "No game for " + question.id);
      assert.equal(typeof game.prompt, "string");
      assert.ok(game.instructions.length > 10);
      let state = createActivityGameState(game);
      if (game.mode === "sort") {
        assert.ok(getActivityGameChoices(game, state).includes(question.correctAnswer));
        continue;
      }
      state = solve(game, state, question);
      if (game.mode === "balance") {
        assert.equal(describeBalance(game, state).level, true, question.id + " could not be balanced");
        assert.ok(state.pan.length <= game.maximumPanWeights);
        const choices = getActivityGameChoices(game, state);
        assert.ok(choices.includes(question.correctAnswer));
        continue;
      }
      const answer = getActivityGameAnswer(game, state);
      assert.ok(checkActivityAnswer(answer, question.correctAnswer, question.answerRules),
        question.id + " submitted " + answer + " for " + question.correctAnswer);
      assert.equal(createQuestionAttempt(question).submit(answer).correct, true);
    }
  }
});

test("the firefly hop lands only on stones it could reach, without giving the jump away", () => {
  for (const question of questionsFor("chapter-01.skip-counting")) {
    const game = createActivityGame(question);
    const last = question.stimulus.sequence.at(-1);
    assert.equal(game.variant, "next");
    assert.equal(game.minimum, last + 1);
    assert.equal(game.maximum, last + ACTIVITY_GAME_TUNING.hop.lookAhead);
    assert.equal(game.stones.at(-1).target, true);
    assert.equal(game.stones.length, question.stimulus.sequence.length + 1);
  }
  const gapQuestion = questionsFor("quest-01.firefly-gap-maze", 1)[0];
  const gap = createActivityGame(gapQuestion);
  const index = gapQuestion.stimulus.missingIndex;
  assert.equal(gap.variant, "gap");
  assert.equal(gap.stones[index].target, true);
  assert.equal(gap.minimum, gapQuestion.stimulus.sequence[index - 1] + 1);
  assert.equal(gap.maximum, gapQuestion.stimulus.sequence[index + 1] - 1);

  const game = createActivityGame(questionsFor("chapter-01.skip-counting", 1)[0]);
  const start = createActivityGameState(game);
  assert.equal(start.value, game.minimum);
  assert.equal(updateActivityGame(game, start, { type: "hop/move", delta: -1 }), start, "It cannot hop backwards.");
  assert.equal(updateActivityGame(game, start, { type: "hop/move", delta: 3 }).value, game.minimum + 3);
  assert.equal(updateActivityGame(game, start, { type: "hop/set", value: 10_000 }).value, game.maximum);
  assert.equal(updateActivityGame(game, start, { type: "hop/set", value: 2.5 }), start);
});

test("shading builds a fraction from the left and checks only once something is shaded", () => {
  const question = questionsFor("chapter-02.fraction-models", 1)[0];
  const game = createActivityGame(question);
  const bar = question.stimulus.bars[0];
  assert.equal(game.task, "build");
  assert.equal(game.parts, bar.denominator);
  assert.equal(game.prompt, "Shade " + bar.numerator + "/" + bar.denominator + " of the moonstone ribbon.");
  assert.equal(game.replacesStimulus, true, "The question's own picture shows the answer, so the game replaces it.");
  let state = createActivityGameState(game);
  assert.equal(getActivityGameAnswer(game, state), null);
  state = updateActivityGame(game, state, { type: "shade/step", delta: 2 });
  assert.equal(getActivityGameAnswer(game, state), "2/" + game.parts);
  assert.equal(describeShade(game, state), "2 of " + game.parts + " parts shaded: 2/" + game.parts);
  assert.equal(updateActivityGame(game, state, { type: "shade/set", count: 99 }).shaded, game.parts);
  assert.equal(updateActivityGame(game, state, { type: "shade/step", delta: -5 }).shaded, 0);
  assert.deepEqual(getActivityGameChoices(game, state), []);
});

test("the harmony ribbon matches a starting fraction on a ribbon with more parts", () => {
  for (const question of questionsFor("chapter-02.equivalent-fractions", 10)) {
    const game = createActivityGame(question);
    const [, denominator] = String(question.correctAnswer).split("/").map(Number);
    assert.equal(game.task, "match");
    assert.equal(game.parts, denominator);
    assert.deepEqual({ ...game.reference }, {
      numerator: question.stimulus.bars[0].numerator, denominator: question.stimulus.bars[0].denominator
    });
    assert.ok(game.parts <= ACTIVITY_GAME_TUNING.shade.maximumParts);
  }
});

test("the balance tips toward the heavier pan and shows its answers only when level", () => {
  const question = questionsFor("chapter-08.mass-balance", 1)[0];
  const game = createActivityGame(question);
  assert.deepEqual([...game.weights], [...ACTIVITY_GAME_TUNING.balance.weightsByTier[question.tier]].sort((a, b) => a - b));
  let state = createActivityGameState(game);
  let view = describeBalance(game, state);
  assert.equal(view.heavierSide, "object");
  assert.ok(view.angleDegrees > 0);
  assert.match(view.message, /Add weights/);
  assert.deepEqual(getActivityGameChoices(game, state), []);

  state = solve(game, state, question);
  view = describeBalance(game, state);
  assert.equal(view.level, true);
  assert.equal(view.angleDegrees, 0);
  assert.deepEqual(getActivityGameChoices(game, state), [...question.choices]);

  const heavy = updateActivityGame(game, state, { type: "balance/add", grams: game.weights[0] });
  view = describeBalance(game, heavy);
  assert.equal(view.heavierSide, "weights");
  assert.ok(view.angleDegrees < 0);
  assert.match(view.message, /Take a weight off/);
  assert.deepEqual(getActivityGameChoices(game, heavy), []);

  const removed = updateActivityGame(game, heavy, { type: "balance/remove", index: heavy.pan.length - 1 });
  assert.deepEqual([...removed.pan], [...state.pan]);
  assert.equal(updateActivityGame(game, state, { type: "balance/add", grams: 7 }), state, "Only tray weights fit.");
  assert.equal(updateActivityGame(game, state, { type: "balance/remove", index: 99 }), state);
  assert.deepEqual([...updateActivityGame(game, state, { type: "balance/clear" }).pan], []);
});

test("the balance pan holds a limited number of weights", () => {
  const question = questionsFor("chapter-08.mass-balance", 1)[0];
  const game = createActivityGame(question);
  let state = createActivityGameState(game);
  for (let index = 0; index < game.maximumPanWeights + 3; index += 1) {
    state = updateActivityGame(game, state, { type: "balance/add", grams: game.weights[0] });
  }
  assert.equal(state.pan.length, game.maximumPanWeights);
  assert.equal(describeBalance(game, state).full, true);
});

test("sorting baskets keep the question's answers and name each basket", () => {
  const adaptation = createActivityGame(questionsFor("chapter-05.adaptation-lab", 1)[0]);
  assert.equal(adaptation.mode, "sort");
  assert.equal(adaptation.replacesStimulus, false);
  assert.deepEqual(adaptation.baskets.map((basket) => basket.title).sort(), ["Behavioral", "Structural"]);
  assert.ok(adaptation.token.text.length > 0 && adaptation.token.symbol.length > 0);

  const speech = questionsFor("chapter-07.parts-of-speech", 1)[0];
  const game = createActivityGame(speech);
  assert.deepEqual(getActivityGameChoices(game, createActivityGameState(game)), [...speech.choices]);
  assert.equal(game.token.text, speech.stimulus.targetWord);

  const pair = questionsFor("quest-13.grammar-pair-detective", 1)[0];
  assert.equal(createActivityGame(pair).token.text,
    pair.stimulus.examples.map((example) => example.targetWord).join(" + "));
  const angle = questionsFor("chapter-04.angle-turn", 1)[0];
  assert.equal(createActivityGame(angle).token.text, angle.stimulus.degrees + "°");
});

test("a question that does not fit its game falls back to answer buttons", () => {
  const question = questionsFor("chapter-02.fraction-models", 1)[0];
  assert.equal(createActivityGame({ ...question, correctAnswer: "not a fraction" }), null);
  assert.equal(createActivityGame({ ...question, stimulus: null }), null);
  const balance = questionsFor("chapter-08.mass-balance", 1)[0];
  assert.equal(createActivityGame({ ...balance, correctAnswer: "13 g" }), null, "13 g cannot be made from the tray.");
  const hop = questionsFor("chapter-01.skip-counting", 1)[0];
  assert.equal(createActivityGame({ ...hop, correctAnswer: hop.stimulus.sequence.at(-1) + 500 }), null);
  assert.throws(() => createActivityGameState(null), /activity game/);
});

test("the first-try streak grows on first-try answers and restarts after a miss", () => {
  assert.equal(advanceStreak(0, { correct: true, attempts: 1 }), 1);
  assert.equal(advanceStreak(2, { correct: true, attempts: 1 }), 3);
  assert.equal(advanceStreak(4, { correct: false, attempts: 1 }), 0);
  assert.equal(advanceStreak(0, { correct: true, attempts: 2 }), 0);
  assert.equal(advanceStreak(-3, { correct: true, attempts: 1 }), 1);
});

test("companion cheers name the companion, rotate, and celebrate a streak", () => {
  assert.equal(describeCompanionCheer({ event: "start", name: "Pegasus", turn: 0 }),
    COMPANION_CHEERS.start[0].replace("{name}", "Pegasus"));
  assert.notEqual(describeCompanionCheer({ event: "correct", name: "Pegasus", turn: 0 }),
    describeCompanionCheer({ event: "correct", name: "Pegasus", turn: 1 }));
  assert.match(describeCompanionCheer({ event: "correct", name: "Phoenix", streak: STREAK_CHEER_MINIMUM }),
    new RegExp("Phoenix.*" + STREAK_CHEER_MINIMUM));
  assert.match(describeCompanionCheer({ event: "incorrect", name: "" }), /^Professor Hoot/);
  assert.match(describeCompanionCheer({ event: "mystery", name: "Pegasus", turn: 5 }), /Pegasus/);
  for (const lines of Object.values(COMPANION_CHEERS)) {
    for (const line of lines) assert.match(line, /\{name\}/, "Every cheer names the companion: " + line);
  }
});

test("the star trail lights one star per solved question and says so in words", () => {
  assert.deepEqual(describeStarTrail({ solved: 1, total: 3 }), {
    stars: ["lit", "current", "waiting"], label: "1 of 3 stars lit"
  });
  assert.deepEqual(describeStarTrail({ solved: 0, total: 1 }), { stars: ["current"], label: "0 of 1 star lit" });
  assert.deepEqual(describeStarTrail({ solved: 9, total: 2 }).stars, ["lit", "lit"]);
  assert.deepEqual(describeStarTrail({ solved: 0, total: 0 }).stars, ["current"]);
});
