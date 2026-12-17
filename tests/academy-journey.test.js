import test from "node:test";
import assert from "node:assert/strict";
import { chapterDefinitions } from "../src/chapters/registry.js";
import { sideQuestDefinitions } from "../src/side-quests/registry.js";
import { buildAcademyJourney } from "../src/gameplay/chapter-runtime/academyJourney.js";
import { createAcademyContentRegistries } from "../src/validation/academyContent.js";

function entry(definition, { status = "not-started", prerequisitesMet = true, completedRuns = 0, stars = null } = {}) {
  return {
    ...definition,
    prerequisitesMet,
    progress: {
      status,
      completedRuns,
      personalBest: stars === null ? null : { scorePercent: 80, starRating: stars },
      currentActivityIndex: 0,
      lastRun: null
    }
  };
}

function entriesFor(chapterStates = {}) {
  let previousDone = true;
  const chapters = chapterDefinitions.map((definition) => {
    const state = chapterStates[definition.id] ?? {};
    const result = entry(definition, { prerequisitesMet: previousDone, ...state });
    previousDone = state.completedRuns > 0;
    return result;
  });
  const quests = sideQuestDefinitions.map((definition) => entry(definition, {
    prerequisitesMet: (chapterStates[definition.prerequisiteChapterIds?.[0]]?.completedRuns ?? 0) > 0
  }));
  return [...chapters, ...quests];
}

const { rewardRegistry } = createAcademyContentRegistries();

test("a new academy points to Chapter 1 and has every keepsake still to earn", () => {
  const journey = buildAcademyJourney({ progressionEntries: entriesFor(), rewardRegistry });
  assert.equal(journey.chapterCount, 10);
  assert.equal(journey.questCount, 20);
  assert.equal(journey.chaptersCompleted, 0);
  assert.equal(journey.nextChapter.id, "chapter-01");
  assert.equal(journey.nextChapter.number, 1);
  assert.equal(journey.nextChapter.status, "available");
  assert.equal(journey.questsAvailable, 0);
  assert.equal(journey.keepsakes.length, 30);
  assert.equal(journey.keepsakesEarned, 0);
  assert.ok(journey.keepsakes.every((keepsake) => keepsake.title !== keepsake.sourceLabel));
  assert.equal(Object.isFrozen(journey), true);
});

test("the next chapter is the one in progress, then the first one unlocked", () => {
  const done = { status: "completed", completedRuns: 1, stars: 3 };
  const unlocked = buildAcademyJourney({
    progressionEntries: entriesFor({ "chapter-01": done, "chapter-02": done }),
    rewardRegistry
  });
  assert.equal(unlocked.nextChapter.id, "chapter-03");
  assert.equal(unlocked.chaptersCompleted, 2);
  assert.equal(unlocked.starsEarned, 6);

  const resumed = buildAcademyJourney({
    progressionEntries: entriesFor({ "chapter-01": done, "chapter-02": { status: "in-progress" } }),
    rewardRegistry
  });
  assert.equal(resumed.nextChapter.id, "chapter-02");
  assert.equal(resumed.nextChapter.status, "in-progress");
});

test("a chapter being replayed still counts as completed and does not hide the next new chapter", () => {
  const journey = buildAcademyJourney({
    progressionEntries: entriesFor({
      "chapter-01": { status: "in-progress", completedRuns: 1, stars: 2 }
    }),
    rewardRegistry
  });
  assert.equal(journey.chaptersCompleted, 1);
  assert.equal(journey.nextChapter.id, "chapter-02");

  const states = Object.fromEntries(chapterDefinitions.map((definition) =>
    [definition.id, { status: "completed", completedRuns: 1, stars: 3 }]));
  states["chapter-04"] = { status: "in-progress", completedRuns: 1, stars: 3 };
  const replaying = buildAcademyJourney({ progressionEntries: entriesFor(states), rewardRegistry });
  assert.equal(replaying.allChaptersComplete, true);
  assert.equal(replaying.nextChapter.id, "chapter-04");
});

test("keepsakes come from the reward registry and are earned once claimed", () => {
  const firstReward = chapterDefinitions[0].majorRewardIds[0];
  const journey = buildAcademyJourney({
    progressionEntries: entriesFor({ "chapter-01": { status: "completed", completedRuns: 1, stars: 1 } }),
    state: { economy: { rewardClaims: { [firstReward]: 1 } } },
    rewardRegistry
  });
  const keepsake = journey.keepsakes.find((item) => item.rewardId === firstReward);
  assert.equal(keepsake.earned, true);
  assert.equal(keepsake.title, rewardRegistry.get(firstReward).title);
  assert.equal(keepsake.sourceLabel, "Chapter 1");
  assert.equal(journey.keepsakesEarned, 1);
  assert.ok(journey.questsAvailable > 0);
});

test("finishing every chapter leaves no next chapter", () => {
  const states = Object.fromEntries(chapterDefinitions.map((definition) =>
    [definition.id, { status: "completed", completedRuns: 1, stars: 3 }]));
  const journey = buildAcademyJourney({ progressionEntries: entriesFor(states), rewardRegistry });
  assert.equal(journey.allChaptersComplete, true);
  assert.equal(journey.nextChapter, null);
  assert.throws(() => buildAcademyJourney({}), /progressionEntries/);
});
