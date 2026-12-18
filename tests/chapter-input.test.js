import test from "node:test";
import assert from "node:assert/strict";
import { createChapterInputController } from "../src/gameplay/chapter-runtime/chapterInput.js";
import { createGameStore } from "../src/core/state/createGameStore.js";
import { createInputRouter } from "../src/core/input/createInputRouter.js";
import { registerStandardInputContexts } from "../src/core/input/standardContexts.js";

function makeEvent(key, overrides = {}) {
  let prevented = false;
  return {
    key,
    target: null,
    defaultPrevented: false,
    repeat: false,
    isComposing: false,
    keyCode: 0,
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    preventDefault() { prevented = true; },
    get wasPrevented() { return prevented; },
    ...overrides
  };
}

function setup({ activityType = "learning", choices = [9, 12, 15, 18] } = {}) {
  const answers = [];
  const hints = [];
  const activity = { type: activityType };
  const question = { choices };
  const controller = createChapterInputController({
    getCurrentActivity: () => activity,
    getCurrentQuestion: () => question,
    onAnswer: (answer) => answers.push(answer),
    onHint: (value) => hints.push(value)
  });
  return { controller, answers, hints, activity, question };
}

test("Chapter 1 number shortcuts select the matching generated answer and prevent page shortcuts", () => {
  const app = setup();
  for (const [key, expected] of [["1", 9], ["2", 12], ["3", 15], ["4", 18]]) {
    const event = makeEvent(key);
    assert.equal(app.controller.handleKeydown(event), true);
    assert.equal(event.wasPrevented, true);
    assert.equal(app.answers.at(-1), expected);
  }
  assert.deepEqual(app.answers, [9, 12, 15, 18]);
  assert.deepEqual(app.hints, []);
});

test("H requests an activity-specific hint only while a chapter question is active", () => {
  const app = setup();
  const event = makeEvent("H");
  assert.equal(app.controller.handleKeydown(event), true);
  assert.equal(event.wasPrevented, true);
  assert.deepEqual(app.hints, [app.question]);
});

test("Chapter shortcuts do not intercept story, gymnastics, or non-question activities", () => {
  for (const activityType of ["story", "gymnastics", "reflection", "custom"]) {
    const app = setup({ activityType });
    const numberEvent = makeEvent("1");
    const hintEvent = makeEvent("h");
    assert.equal(app.controller.handleKeydown(numberEvent), false);
    assert.equal(app.controller.handleKeydown(hintEvent), false);
    assert.equal(numberEvent.wasPrevented, false);
    assert.equal(hintEvent.wasPrevented, false);
  }
});

test("Chapter shortcuts ignore text entry, modifiers, repeats, and composition", () => {
  const app = setup();
  const editable = [
    { tagName: "INPUT" },
    { tagName: "TEXTAREA" },
    { tagName: "SELECT" },
    { tagName: "DIV", isContentEditable: true },
    { tagName: "DIV", closest: () => ({}) }
  ];
  for (const target of editable) {
    const event = makeEvent("2", { target });
    assert.equal(app.controller.handleKeydown(event), false);
    assert.equal(event.wasPrevented, false);
  }
  for (const overrides of [
    { ctrlKey: true }, { altKey: true }, { metaKey: true },
    { repeat: true }, { isComposing: true }, { keyCode: 229 },
    { defaultPrevented: true }
  ]) {
    const event = makeEvent("2", overrides);
    assert.equal(app.controller.handleKeydown(event), false);
    assert.equal(event.wasPrevented, false);
  }
  assert.deepEqual(app.answers, []);
});

test("number shortcuts ignore unavailable choices and unknown keys", () => {
  const app = setup({ choices: [4, 8] });
  const unavailable = makeEvent("4");
  const unknown = makeEvent("9");
  const enter = makeEvent("Enter");
  // A number with no answer behind it is still kept from the dock shortcuts, so it cannot end the activity.
  assert.equal(app.controller.handleKeydown(unavailable), true);
  assert.equal(unavailable.wasPrevented, true);
  assert.equal(app.controller.handleKeydown(unknown), false);
  assert.equal(app.controller.handleKeydown(enter), false);
  assert.deepEqual(app.answers, []);
});

test("chapter input controller validates callbacks", () => {
  assert.throws(() => createChapterInputController({}), /requires activity, question, answer, and hint callbacks/);
});

test("shortcuts stay inactive when the chapter is covered by a modal", () => {
  let modalOpen = false;
  const answers = [];
  const hints = [];
  const activity = { type: "learning" };
  const question = { choices: [2, 4, 6, 8] };
  const controller = createChapterInputController({
    getCurrentActivity: () => modalOpen ? null : activity,
    getCurrentQuestion: () => question,
    onAnswer: (answer) => answers.push(answer),
    onHint: (value) => hints.push(value)
  });
  modalOpen = true;
  const numberEvent = makeEvent("2");
  const hintEvent = makeEvent("h");
  assert.equal(controller.handleKeydown(numberEvent), false);
  assert.equal(controller.handleKeydown(hintEvent), false);
  assert.equal(numberEvent.wasPrevented, false);
  assert.equal(hintEvent.wasPrevented, false);
  assert.deepEqual(answers, []);
  assert.deepEqual(hints, []);
});

/** A page with the game's root in it, an element inside the game and one elsewhere on the page. */
function makePage() {
  const page = { documentElement: { tagName: "HTML" }, body: { tagName: "BODY" } };
  const inside = { tagName: "BUTTON" };
  const elsewhere = { tagName: "BUTTON" };
  const root = { tagName: "DIV", ownerDocument: page, contains: (node) => node === root || node === inside };
  return { page, root, inside, elsewhere };
}

test("given the game's root, shortcuts answer keys from the game or the page, and leave the rest of a page alone", () => {
  const { page, root, inside, elsewhere } = makePage();
  const answers = [];
  const controller = createChapterInputController({
    getCurrentActivity: () => ({ type: "learning" }),
    getCurrentQuestion: () => ({ choices: [5, 10, 15, 20] }),
    onAnswer: (answer) => answers.push(answer),
    onHint: () => {},
    root
  });
  // Focus on a button in the game, or nowhere after a click beside the game.
  for (const target of [inside, root, page.body, page.documentElement, page, null]) {
    const event = makeEvent("2", { target });
    assert.equal(controller.handleKeydown(event), true);
    assert.equal(event.wasPrevented, true);
  }
  assert.deepEqual(answers, [10, 10, 10, 10, 10, 10]);
  const outside = makeEvent("2", { target: elsewhere });
  assert.equal(controller.handleKeydown(outside), false);
  assert.equal(outside.wasPrevented, false);
  assert.equal(answers.length, 6);
});

test("with nothing focused, a number answers the chapter question instead of changing the dock", () => {
  const { page, root } = makePage();
  const store = createGameStore({
    initialState: { app: { screenId: "academy", activeDockId: "chapters" }, ui: { activeOverlayId: null } }
  });
  const windowListeners = [];
  const windowRef = { addEventListener: (type, listener) => windowListeners.push(listener), removeEventListener() {} };
  const router = createInputRouter({
    store, target: windowRef, documentRef: { activeElement: page.body },
    root: { ...root, addEventListener() {}, removeEventListener() {} }
  });
  const unregister = registerStandardInputContexts(router);
  router.start();
  const answers = [];
  const controller = createChapterInputController({
    getCurrentActivity: () => ({ type: "learning" }),
    getCurrentQuestion: () => ({ choices: [40, 45, 50, 55] }),
    onAnswer: (answer) => answers.push(answer),
    onHint: () => {},
    root
  });

  // The key bubbles from the page body to the document, where the chapter listens, then to the window.
  const event = makeEvent("2", { target: page.body });
  Object.defineProperty(event, "defaultPrevented", { get: () => event.wasPrevented });
  controller.handleKeydown(event);
  for (const listener of windowListeners) listener(event);
  assert.deepEqual(answers, [45]);
  assert.equal(store.getState().app.activeDockId, "chapters");

  // Once the activity has no question, the same key still selects a dock destination.
  const storyEvent = makeEvent("2", { target: page.body });
  Object.defineProperty(storyEvent, "defaultPrevented", { get: () => storyEvent.wasPrevented });
  const storyController = createChapterInputController({
    getCurrentActivity: () => ({ type: "story" }),
    getCurrentQuestion: () => null,
    onAnswer: (answer) => answers.push(answer),
    onHint: () => {},
    root
  });
  storyController.handleKeydown(storyEvent);
  for (const listener of windowListeners) listener(storyEvent);
  assert.equal(store.getState().app.activeDockId, "gymnastics");
  router.stop();
  unregister();
});

test("number shortcuts pick from the answers a hands-on game shows, and H still asks for a hint", () => {
  const answers = [];
  const hints = [];
  let shown = [];
  const question = { choices: ["200 g", "300 g", "400 g", "500 g"] };
  const controller = createChapterInputController({
    getCurrentActivity: () => ({ type: "learning" }),
    getCurrentQuestion: () => question,
    getAnswerChoices: () => shown,
    onAnswer: (answer) => answers.push(answer),
    onHint: (value) => hints.push(value)
  });
  const hidden = makeEvent("1");
  assert.equal(controller.handleKeydown(hidden), true);
  assert.equal(hidden.wasPrevented, true, "The number stays with the question instead of changing the dock.");
  assert.deepEqual(answers, [], "Nothing is chosen while the game shows no answers.");
  assert.equal(controller.handleKeydown(makeEvent("h")), true);
  assert.deepEqual(hints, [question]);
  shown = ["400 g", "200 g"];
  assert.equal(controller.handleKeydown(makeEvent("2")), true);
  controller.handleKeydown(makeEvent("3"));
  assert.deepEqual(answers, ["200 g"]);
});
