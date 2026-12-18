/**
 * Which activities are played as hands-on games instead of a row of answer buttons, and the values
 * that tune those games. An activity that is not listed keeps its multiple-choice answers.
 *
 * - hop: move a firefly along a number line and land it on the missing stone.
 * - shade: shade a ribbon of equal parts to build a fraction.
 * - balance: put weights on a pan balance until the beam is level, then name the mass.
 * - sort: toss a clue card into the basket it belongs in.
 */
export const ACTIVITY_GAMES = Object.freeze({
  "chapter-01.skip-counting": Object.freeze({ mode: "hop" }),
  "quest-01.firefly-gap-maze": Object.freeze({ mode: "hop" }),
  "chapter-02.fraction-models": Object.freeze({ mode: "shade", task: "build", subject: "moonstone ribbon" }),
  "chapter-02.equivalent-fractions": Object.freeze({ mode: "shade", task: "match", subject: "harmony ribbon" }),
  "chapter-08.mass-balance": Object.freeze({ mode: "balance" }),
  "chapter-04.angle-turn": Object.freeze({ mode: "sort" }),
  "chapter-05.adaptation-lab": Object.freeze({ mode: "sort" }),
  "chapter-07.parts-of-speech": Object.freeze({ mode: "sort" }),
  "quest-13.grammar-pair-detective": Object.freeze({ mode: "sort" })
});

export const ACTIVITY_GAME_TUNING = Object.freeze({
  hop: Object.freeze({
    // How many landing spots lie ahead of the last lit stone. It is wider than the biggest jump,
    // so the size of the number line never gives the answer away.
    lookAhead: 20
  }),
  shade: Object.freeze({ maximumParts: 40 }),
  balance: Object.freeze({
    // The weights in the tray at each tier; every mass in the balance problems can be made from them.
    weightsByTier: Object.freeze({
      foundation: Object.freeze([100, 200]),
      core: Object.freeze([50, 100, 200]),
      stretch: Object.freeze([25, 50, 100, 200])
    }),
    maximumPanWeights: 12,
    maximumTiltDegrees: 14,
    // The difference in grams at which the beam reaches its full tilt.
    fullTiltGrams: 300
  })
});

/** The words on each sorting basket. A basket for an answer missing here shows the answer itself. */
export const SORT_BASKETS = Object.freeze({
  structural: Object.freeze({ title: "Structural", detail: "a body feature", icon: "🦴" }),
  behavioral: Object.freeze({ title: "Behavioral", detail: "an action", icon: "🏃" }),
  noun: Object.freeze({ title: "Noun", detail: "", icon: "🏰" }),
  verb: Object.freeze({ title: "Verb", detail: "", icon: "💃" }),
  adjective: Object.freeze({ title: "Adjective", detail: "", icon: "🎨" }),
  adverb: Object.freeze({ title: "Adverb", detail: "", icon: "⏱️" }),
  acute: Object.freeze({ title: "Acute", detail: "", icon: "📐" }),
  right: Object.freeze({ title: "Right", detail: "", icon: "📐" }),
  obtuse: Object.freeze({ title: "Obtuse", detail: "", icon: "📐" }),
  straight: Object.freeze({ title: "Straight", detail: "", icon: "📏" })
});

/**
 * What the companion says beside a question. `{name}` is the companion's name and `{streak}` the
 * number of first-try answers in a row. Lines rotate so a long activity does not repeat itself.
 */
export const COMPANION_CHEERS = Object.freeze({
  start: Object.freeze([
    "{name} is right beside you. “You can do this!”",
    "{name} leans in to look. “Ooh, a puzzle!”",
    "{name} gives a little twirl. “Let's solve it together!”",
    "{name} holds up a tiny lantern so you can see."
  ]),
  correct: Object.freeze([
    "{name} does a happy flip. “Brilliant!”",
    "{name} sparkles all over. “You did it!”",
    "{name} cheers: “That's exactly right!”",
    "{name} spins in a circle of stars. “Hooray!”"
  ]),
  streak: Object.freeze([
    "{name} is dazzled: “{streak} in a row on the first try!”",
    "{name} cheers: “{streak} first-try answers! You're glowing!”"
  ]),
  incorrect: Object.freeze([
    "{name} nuzzles your hand. “Let's look again together.”",
    "{name} tilts their head. “Hmm, so close. Try another way!”",
    "{name} whispers: “Mistakes help us learn. Have another go!”"
  ]),
  hint: Object.freeze([
    "{name} listens to Professor Hoot's clue with you.",
    "{name} points at the clue. “This will help!”"
  ])
});

/** The name the cheers use when no companion has joined the student yet. */
export const FALLBACK_COMPANION_NAME = "Professor Hoot";
