import { ACTIVITY_GAMES, ACTIVITY_GAME_TUNING, SORT_BASKETS } from "./activityGameCatalog.js";

/**
 * Hands-on games for chapter questions.
 *
 * A game is built from a question the curriculum generators already made, so the question, its
 * answer rules, hints and evidence stay as they are: the game only changes how the student gives the
 * answer. Each game ends in a value formatted like the question's own answer ("14", "3/8", "300 g"),
 * which the chapter submits like a chosen answer. Games and their states are plain frozen objects and
 * every update returns a new state, so they can be tested without a page.
 */

function parseFraction(value) {
  const match = /^(\d+)\/(\d+)$/.exec(String(value).trim());
  return match ? { numerator: Number(match[1]), denominator: Number(match[2]) } : null;
}

function parseGrams(value) {
  const match = /^([\d,]+)\s*g$/.exec(String(value).trim());
  return match ? Number(match[1].replaceAll(",", "")) : Number.NaN;
}

function formatGrams(grams) {
  return grams.toLocaleString("en-US") + " g";
}

/** The fewest tray weights that make `mass`, or Infinity when they cannot make it. */
function fewestWeights(mass, weights) {
  const best = new Array(mass + 1).fill(Number.POSITIVE_INFINITY);
  best[0] = 0;
  for (let total = 1; total <= mass; total += 1) {
    for (const weight of weights) {
      if (weight <= total && best[total - weight] + 1 < best[total]) best[total] = best[total - weight] + 1;
    }
  }
  return best[mass];
}

function createHopGame(question, tuning) {
  const answer = question.correctAnswer;
  const sequence = question.stimulus?.sequence;
  if (!Number.isInteger(answer) || !Array.isArray(sequence) || sequence.length < 2) return null;
  const gapIndex = sequence.indexOf(null);
  let stones;
  let minimum;
  let maximum;
  if (question.stimulus.kind === "firefly-gap-sequence") {
    const before = sequence[gapIndex - 1];
    const after = sequence[gapIndex + 1];
    if (gapIndex < 1 || !Number.isInteger(before) || !Number.isInteger(after)) return null;
    stones = sequence.map((value) => Object.freeze({ value, target: value === null }));
    minimum = before + 1;
    maximum = after - 1;
  } else {
    if (gapIndex !== -1 || !sequence.every(Number.isInteger)) return null;
    const last = sequence.at(-1);
    stones = [...sequence.map((value) => Object.freeze({ value, target: false })),
      Object.freeze({ value: null, target: true })];
    minimum = last + 1;
    maximum = last + tuning.lookAhead;
  }
  if (answer < minimum || answer > maximum) return null;
  return Object.freeze({
    mode: "hop",
    variant: question.stimulus.kind === "firefly-gap-sequence" ? "gap" : "next",
    prompt: question.prompt,
    instructions: "Choose where the firefly lands with the arrow buttons, the arrow keys or a tap on the number line. Then press Hop!",
    replacesStimulus: true,
    stones: Object.freeze(stones),
    minimum,
    maximum
  });
}

function createShadeGame(question, entry, tuning) {
  const bar = question.stimulus?.kind === "fraction-bars" ? question.stimulus.bars?.[0] : null;
  const answer = parseFraction(question.correctAnswer);
  if (!bar || !answer || !Number.isInteger(bar.numerator) || !Number.isInteger(bar.denominator)) return null;
  if (answer.denominator < 2 || answer.denominator > tuning.maximumParts) return null;
  const subject = entry.subject ?? "ribbon";
  if (entry.task === "match") {
    // The answer names how finely the new ribbon is split; the student finds how much of it to shade.
    if (answer.numerator * bar.denominator !== bar.numerator * answer.denominator) return null;
    return Object.freeze({
      mode: "shade",
      task: "match",
      prompt: "Shade the " + subject + " so it shows the same amount as " + bar.numerator + "/" + bar.denominator + ".",
      instructions: "Tap a part to shade up to it, or use the arrow keys. Make both ribbons glow the same length, then press Check.",
      replacesStimulus: true,
      parts: answer.denominator,
      reference: Object.freeze({ numerator: bar.numerator, denominator: bar.denominator })
    });
  }
  if (answer.numerator !== bar.numerator || answer.denominator !== bar.denominator) return null;
  return Object.freeze({
    mode: "shade",
    task: "build",
    prompt: "Shade " + answer.numerator + "/" + answer.denominator + " of the " + subject + ".",
    instructions: "Tap a part to shade up to it, or use the arrow keys. Then press Check.",
    replacesStimulus: true,
    parts: answer.denominator,
    reference: null
  });
}

function createBalanceGame(question, tuning) {
  const stimulus = question.stimulus;
  const massGrams = parseGrams(question.correctAnswer);
  const weights = tuning.weightsByTier[question.tier];
  if (stimulus?.kind !== "measurement-balance" || !Number.isInteger(massGrams) || massGrams <= 0
      || !Array.isArray(weights) || !Array.isArray(question.choices)) {
    return null;
  }
  if (fewestWeights(massGrams, weights) > tuning.maximumPanWeights) return null;
  return Object.freeze({
    mode: "balance",
    prompt: "Put weights on the pan until the beam is level. Then find the mass of the object.",
    instructions: "Press a weight to put it on the pan. Press a weight on the pan to take it off.",
    replacesStimulus: true,
    object: String(stimulus.object ?? "The object"),
    massGrams,
    weights: Object.freeze(weights.slice().sort((left, right) => left - right)),
    maximumPanWeights: tuning.maximumPanWeights,
    maximumTiltDegrees: tuning.maximumTiltDegrees,
    fullTiltGrams: tuning.fullTiltGrams,
    choices: Object.freeze(question.choices.slice())
  });
}

function describeSortToken(stimulus) {
  switch (stimulus?.kind) {
    case "adaptation-clue":
      return { symbol: stimulus.symbol ?? "🐾", text: stimulus.feature, detail: stimulus.animal ?? "" };
    case "grammar-target":
      return { symbol: "📜", text: stimulus.targetWord, detail: "" };
    case "grammar-pair":
      return {
        symbol: "📜",
        text: (stimulus.examples ?? []).map((example) => example.targetWord).join(" + "),
        detail: ""
      };
    case "geometry-angle":
      return { symbol: "📐", text: stimulus.degrees + "°", detail: "" };
    default:
      return null;
  }
}

function createSortGame(question) {
  const token = describeSortToken(question.stimulus);
  const choices = question.choices;
  if (!token || typeof token.text !== "string" || !token.text.trim() || !Array.isArray(choices)
      || choices.length < 2 || choices.length > 4 || !choices.every((choice) => typeof choice === "string")) {
    return null;
  }
  return Object.freeze({
    mode: "sort",
    prompt: question.prompt,
    instructions: "Drag the card into the basket where it belongs, or press a basket.",
    replacesStimulus: false,
    token: Object.freeze(token),
    baskets: Object.freeze(choices.map((answer) => {
      const label = SORT_BASKETS[answer.toLocaleLowerCase("en-US")];
      return Object.freeze({
        answer,
        title: label?.title ?? answer,
        detail: label?.detail ?? "",
        icon: label?.icon ?? "🧺"
      });
    }))
  });
}

/** The game mode an activity is played in, or null when it keeps multiple-choice answers. */
export function getActivityGameMode(activityId, catalog = ACTIVITY_GAMES) {
  return Object.hasOwn(catalog, activityId) ? catalog[activityId].mode : null;
}

/**
 * The hands-on game for a generated question, or null when its activity has none or the question
 * does not fit the game; the chapter then shows the question's answer buttons.
 */
export function createActivityGame(question, { catalog = ACTIVITY_GAMES, tuning = ACTIVITY_GAME_TUNING } = {}) {
  if (!question || typeof question.activityId !== "string" || !Object.hasOwn(catalog, question.activityId)) {
    return null;
  }
  const entry = catalog[question.activityId];
  switch (entry.mode) {
    case "hop": return createHopGame(question, tuning.hop);
    case "shade": return createShadeGame(question, entry, tuning.shade);
    case "balance": return createBalanceGame(question, tuning.balance);
    case "sort": return createSortGame(question);
    default: throw new TypeError("Unknown activity game mode: " + String(entry.mode));
  }
}

/** The state a game starts in. */
export function createActivityGameState(game) {
  switch (game?.mode) {
    case "hop": return Object.freeze({ value: game.minimum });
    case "shade": return Object.freeze({ shaded: 0 });
    case "balance": return Object.freeze({ pan: Object.freeze([]) });
    case "sort": return Object.freeze({});
    default: throw new TypeError("createActivityGameState requires an activity game.");
  }
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

/**
 * Apply one move to a game's state and return the new state. A move the game does not allow, such
 * as a weight that is not in the tray, returns the state unchanged.
 */
export function updateActivityGame(game, state, action) {
  const type = action?.type;
  if (game?.mode === "hop" && (type === "hop/move" || type === "hop/set")) {
    const target = type === "hop/move" ? state.value + action.delta : action.value;
    if (!Number.isInteger(target)) return state;
    const value = clamp(target, game.minimum, game.maximum);
    return value === state.value ? state : Object.freeze({ value });
  }
  if (game?.mode === "shade" && (type === "shade/step" || type === "shade/set")) {
    const target = type === "shade/step" ? state.shaded + action.delta : action.count;
    if (!Number.isInteger(target)) return state;
    const shaded = clamp(target, 0, game.parts);
    return shaded === state.shaded ? state : Object.freeze({ shaded });
  }
  if (game?.mode === "balance") {
    if (type === "balance/add") {
      if (!game.weights.includes(action.grams) || state.pan.length >= game.maximumPanWeights) return state;
      return Object.freeze({ pan: Object.freeze([...state.pan, action.grams]) });
    }
    if (type === "balance/remove") {
      if (!Number.isInteger(action.index) || action.index < 0 || action.index >= state.pan.length) return state;
      return Object.freeze({ pan: Object.freeze(state.pan.filter((_, index) => index !== action.index)) });
    }
    if (type === "balance/clear") return state.pan.length ? Object.freeze({ pan: Object.freeze([]) }) : state;
  }
  return state;
}

/** How a pan balance looks for the weights on its pan, in words as well as an angle. */
export function describeBalance(game, state) {
  const total = state.pan.reduce((sum, grams) => sum + grams, 0);
  const difference = game.massGrams - total;
  const level = difference === 0;
  const share = clamp(difference / game.fullTiltGrams, -1, 1);
  // A positive angle lowers the object's pan, on the left.
  const angleDegrees = Math.round(share * game.maximumTiltDegrees * 10) / 10;
  let message;
  if (level) message = "The beam is level! Both pans have the same mass.";
  else if (difference > 0) {
    message = state.pan.length
      ? "The object's side is still lower, so the object is heavier. Add more weight."
      : "The object's side is down. Add weights to the other pan.";
  } else message = "The weights' side is lower now, so the weights are too heavy. Take a weight off.";
  return Object.freeze({
    total,
    level,
    heavierSide: level ? "level" : difference > 0 ? "object" : "weights",
    angleDegrees: level ? 0 : angleDegrees,
    full: state.pan.length >= game.maximumPanWeights,
    message
  });
}

/** Words for where the firefly will land. */
export function describeHop(game, state) {
  return "The firefly will land on " + state.value + ".";
}

/** Words for a shaded ribbon, e.g. "3 of 8 parts shaded: 3/8". */
export function describeShade(game, state) {
  return state.shaded + " of " + game.parts + " parts shaded: " + state.shaded + "/" + game.parts;
}

/**
 * The value a game submits for its Check button, formatted like the question's answer, or null
 * when the game has no Check button or nothing to check yet.
 */
export function getActivityGameAnswer(game, state) {
  if (game?.mode === "hop") return state.value;
  if (game?.mode === "shade") return state.shaded > 0 ? state.shaded + "/" + game.parts : null;
  return null;
}

/**
 * The answers shown as buttons right now, in order, which the number keys pick from. A balance
 * shows its answers only once the beam is level; hop and shade games have none.
 */
export function getActivityGameChoices(game, state) {
  if (game?.mode === "sort") return game.baskets.map((basket) => basket.answer);
  if (game?.mode === "balance") return describeBalance(game, state).level ? game.choices.slice() : [];
  return [];
}

export { formatGrams };
