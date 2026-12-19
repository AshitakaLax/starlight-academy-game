/**
 * Starlight Tumble: an arcade run across a gymnastics floor. The gymnast runs on their own;
 * the player presses to jump, holds to flip, and lets go to land. This catalog holds the
 * arenas and every tunable number the engine and the saved records use.
 *
 * Distances are floor units (about a pixel on a 420-unit-tall stage), heights are units above
 * the floor, speeds are units a second, and angles are degrees.
 */

export const TUMBLE_TUNING = Object.freeze({
  /** The simulation advances in fixed steps, so a run plays the same at any frame rate. */
  stepMs: 1000 / 120,
  /** The longest frame the simulation catches up on; a longer gap (a hidden tab) is dropped. */
  maximumFrameMs: 100,
  countdownMs: 2400,
  gravity: 2300,
  jumpVelocity: 860,
  springVelocity: 1300,
  /** A press this soon before touchdown still jumps on landing. */
  jumpBufferMs: 140,
  /** A hold shorter than this is a plain jump, so a quick tap never starts a flip. */
  spinDelayMs: 110,
  spinRate: 760,
  /** After letting go the gymnast opens out: forward past half a turn, back before it. */
  openRate: 620,
  cleanWindow: 28,
  wobbleWindow: 100,
  stumbleMs: 750,
  /** While stumbling the gymnast slows to this share of their speed, and cushions let them through. */
  stumbleSpeedShare: 0.55,
  /** How long, from the start of a stumble, before a new jump is accepted. */
  stumbleJumpLockMs: 320,
  landingPoseMs: 360,
  finishGlideMs: 1200,
  body: Object.freeze({ halfWidth: 14, height: 58 }),
  hurdleForgiveness: 6,
  /** A ribbon arch hangs down to this height: run under it, because a jump meets its ribbons. */
  archClearance: 74,
  archTop: 260,
  starRadius: 34,
  hoopRadius: 46,
  /** How close the gymnast's middle must pass to a hoop's middle. */
  hoopReach: 34,
  maximumMultiplier: 5,
  points: Object.freeze({
    /** By flips landed: none, single, double, triple. */
    flips: Object.freeze([0, 100, 250, 450]),
    clean: 50,
    wobbleShare: 0.5,
    /** A flip over open floor, with nothing cleared, scores this share and never grows the combo. */
    floorShare: 0.5,
    star: 10,
    hoop: 75,
    finish: 150,
    flawless: 200
  }),
  /** Generous limits for a saved run, so a malformed record is refused. */
  recordLimits: Object.freeze({ score: 1000000, count: 10000 })
});

/** The shapes an arena's course is built from. `weight` is how often each appears. */
export const TUMBLE_PATTERNS = Object.freeze([
  "hurdle", "tall-hurdle", "hurdle-pair", "springboard", "springboard-hoop", "vault", "star-trail", "hoop",
  "ribbon-arch"
]);

export const TUMBLE_MEDALS = Object.freeze([
  Object.freeze({ rank: 0, id: "none", title: "Finished", symbol: "✧" }),
  Object.freeze({ rank: 1, id: "bronze", title: "Bronze medal", symbol: "🥉" }),
  Object.freeze({ rank: 2, id: "silver", title: "Silver medal", symbol: "🥈" }),
  Object.freeze({ rank: 3, id: "gold", title: "Gold medal", symbol: "🥇" })
]);

const THEMES = Object.freeze(["moonlit", "cloud", "comet"]);

function freezeArena(definition) {
  const {
    id, title, description, theme, length, speed, gap, patterns, medals, unlockAfter = null
  } = definition;
  if (typeof id !== "string" || !/^arena\.[a-z0-9-]+$/.test(id)) {
    throw new TypeError("A tumble arena ID must use the arena namespace.");
  }
  if (typeof title !== "string" || !title.trim() || typeof description !== "string" || !description.trim()) {
    throw new TypeError("A tumble arena needs a title and a description.");
  }
  if (!THEMES.includes(theme)) throw new TypeError("A tumble arena theme must be one of " + THEMES.join(", ") + ".");
  if (!Number.isInteger(length) || length < 3000 || length > 40000) {
    throw new RangeError("A tumble arena must be 3,000 to 40,000 units long.");
  }
  if (!speed || !Number.isFinite(speed.start) || !Number.isFinite(speed.end)
      || speed.start < 120 || speed.end < speed.start || speed.end > 700) {
    throw new RangeError("A tumble arena's speed must rise from start to end within 120 to 700.");
  }
  if (!gap || !Number.isFinite(gap.min) || !Number.isFinite(gap.max) || gap.min < 0.8 || gap.max < gap.min) {
    throw new RangeError("A tumble arena's gap must be at least 0.8 seconds, with max at least min.");
  }
  if (!patterns || typeof patterns !== "object" || Object.keys(patterns).length === 0
      || !Object.entries(patterns).every(([pattern, weight]) => TUMBLE_PATTERNS.includes(pattern)
        && Number.isFinite(weight) && weight > 0)) {
    throw new TypeError("A tumble arena needs weighted patterns from TUMBLE_PATTERNS.");
  }
  if (!Array.isArray(medals) || medals.length !== 3
      || !medals.every((score, index) => Number.isInteger(score) && score > 0 && (index === 0 || score > medals[index - 1]))) {
    throw new TypeError("A tumble arena needs three rising medal scores: bronze, silver and gold.");
  }
  if (unlockAfter !== null && (typeof unlockAfter !== "string" || !/^arena\.[a-z0-9-]+$/.test(unlockAfter))) {
    throw new TypeError("A tumble arena's unlockAfter must be null or an arena ID.");
  }
  return Object.freeze({
    id,
    title: title.trim(),
    description: description.trim(),
    theme,
    length,
    speed: Object.freeze({ start: speed.start, end: speed.end }),
    gap: Object.freeze({ min: gap.min, max: gap.max }),
    patterns: Object.freeze({ ...patterns }),
    medals: Object.freeze([...medals]),
    unlockAfter
  });
}

export function createTumbleArenaCatalog(definitions = []) {
  if (!Array.isArray(definitions) || definitions.length === 0) {
    throw new TypeError("At least one tumble arena must be registered.");
  }
  const arenas = new Map();
  for (const definition of definitions) {
    const arena = freezeArena(definition);
    if (arenas.has(arena.id)) throw new Error("Tumble arena already registered: " + arena.id);
    if (arena.unlockAfter !== null && !arenas.has(arena.unlockAfter)) {
      throw new Error("A tumble arena can only unlock after an arena listed before it: " + arena.id);
    }
    arenas.set(arena.id, arena);
  }
  return Object.freeze({
    has(id) { return arenas.has(id); },
    get(id) { return arenas.get(id) ?? null; },
    list() { return Object.freeze([...arenas.values()]); }
  });
}

/** The medal a score earns in an arena; every finished run gets at least "Finished". */
export function describeTumbleMedal(arena, score) {
  const rank = !arena || !Number.isFinite(score) ? 0
    : arena.medals.reduce((total, threshold) => total + (score >= threshold ? 1 : 0), 0);
  return TUMBLE_MEDALS[rank];
}

/** Names a landing the way a gymnastics announcer might. */
export function describeTumbleTrick(flips) {
  return ["Hop", "Flip", "Double flip", "Triple flip"][Math.max(0, Math.min(3, flips))];
}

/**
 * What the companion says after each moment of a run. `{name}` is the active pet's name,
 * `{trick}` the trick, `{points}` the points it scored and `{multiplier}` the combo.
 */
export const TUMBLE_CHEERS = Object.freeze({
  ready: Object.freeze(["{name} is in the stands, waving a little flag!", "{name} is ready to cheer you on!"]),
  go: Object.freeze(["Go, go, go!", "Off you tumble!"]),
  clean: Object.freeze(["{trick}! Stuck it! +{points}", "{trick}, perfect landing! +{points}", "Wow, a {trick}! +{points}"]),
  floor: Object.freeze(["Floor {trick}! +{points}. Flip over a cushion to build a combo.", "Pretty {trick}! +{points}. Combos grow over cushions and hoops."]),
  combo: Object.freeze(["{trick}! Combo ×{multiplier}! +{points}", "Another one! ×{multiplier} combo, +{points}"]),
  wobble: Object.freeze(["{trick} with a little wobble. +{points}", "Wobbly, but you landed it! +{points}"]),
  tumble: Object.freeze(["Whoops! Roll up and keep going.", "A tumble! Let go a little sooner next time."]),
  bump: Object.freeze(["Boing! The cushion bounced you. Keep going!", "Bumped a cushion. Shake it off!"]),
  arch: Object.freeze(["Tangled in the ribbons! Stay on the floor under an arch.", "Oops, the ribbon arch! Run under it next time."]),
  hoop: Object.freeze(["Through the golden hoop! +{points}", "Right through the hoop! +{points}"]),
  spring: Object.freeze(["Springboard! Hold for a double!", "Up, up, up!"]),
  finish: Object.freeze(["What a routine!", "You reached the finish ribbon!"])
});

export function describeTumbleCheer({ event, name = null, trick = "", points = 0, multiplier = 1, turn = 0 } = {}) {
  const lines = TUMBLE_CHEERS[event] ?? TUMBLE_CHEERS.ready;
  const line = lines[Math.abs(Math.trunc(turn)) % lines.length];
  return line
    .replaceAll("{name}", name || "Professor Hoot")
    .replaceAll("{trick}", trick)
    .replaceAll("{points}", String(points))
    .replaceAll("{multiplier}", String(multiplier));
}

export const defaultTumbleArenas = Object.freeze([
  freezeArena({
    id: "arena.moonlit-floor",
    title: "Moonlit Floor",
    description: "A gentle first routine under the moon. Hop the plush star cushions, run under the ribbon arches, and try your first flips.",
    theme: "moonlit",
    length: 9000,
    speed: { start: 250, end: 315 },
    gap: { min: 1.3, max: 1.9 },
    patterns: { hurdle: 5, "star-trail": 1, springboard: 2, hoop: 2, "tall-hurdle": 1, "ribbon-arch": 2 },
    medals: [1500, 3500, 6500]
  }),
  freezeArena({
    id: "arena.cloud-springs",
    title: "Cloud Springboards",
    description: "Springboards bounce you high above the clouds. Hold on for a double flip, and sail through the golden hoops.",
    theme: "cloud",
    length: 11000,
    speed: { start: 270, end: 345 },
    gap: { min: 1.2, max: 1.8 },
    patterns: { springboard: 4, "springboard-hoop": 3, hurdle: 2, "hurdle-pair": 1, hoop: 1, "ribbon-arch": 2 },
    medals: [2500, 7000, 12000],
    unlockAfter: "arena.moonlit-floor"
  }),
  freezeArena({
    id: "arena.comet-vault",
    title: "Comet Vault Rally",
    description: "The fastest floor in the academy. Vault the tall cushions from a springboard and chain your flips into a big combo.",
    theme: "comet",
    length: 13000,
    speed: { start: 300, end: 390 },
    gap: { min: 1.1, max: 1.7 },
    patterns: { vault: 3, "hurdle-pair": 3, "tall-hurdle": 2, springboard: 2, "springboard-hoop": 1, hoop: 1, "ribbon-arch": 3 },
    medals: [2500, 7000, 12000],
    unlockAfter: "arena.cloud-springs"
  })
]);
