/**
 * The four poses the Star Coach demonstrates in Mirror Moves. Each has its own arrow key and
 * its own chime, so a pose is never told apart by color alone.
 */
export const GYMNASTICS_MOVES = Object.freeze([
  Object.freeze({ id: "star", title: "Star jump", key: "ArrowUp", arrow: "↑", cue: "Jump with your arms and legs out wide." }),
  Object.freeze({ id: "arabesque", title: "Arabesque", key: "ArrowLeft", arrow: "←", cue: "Balance on one foot and stretch the other leg back." }),
  Object.freeze({ id: "leap", title: "Split leap", key: "ArrowRight", arrow: "→", cue: "Leap with one leg forward and one leg back." }),
  Object.freeze({ id: "tuck", title: "Tuck jump", key: "ArrowDown", arrow: "↓", cue: "Jump and hug your knees." })
]);

const MOVE_IDS = new Set(GYMNASTICS_MOVES.map((move) => move.id));

/** The move a key chooses, or null. */
export function findGymnasticsMoveByKey(key) {
  return GYMNASTICS_MOVES.find((move) => move.key === key) ?? null;
}

/** Validated, data-driven definition for one routine: a Mirror Moves chain, then a beat to tap. */
export function createGymnasticsRoutine(definition = {}) {
  if (!definition || typeof definition !== "object" || Array.isArray(definition)) {
    throw new TypeError("A gymnastics routine must be an object.");
  }
  const {
    id, title, description, bpm = 96, countInBeats = 4, moves, firstRound = 3, beatCheckpoints, unlockChapterId = null
  } = definition;
  if (typeof id !== "string" || !/^routine\.[a-z0-9-]+$/.test(id)) {
    throw new TypeError("A gymnastics routine ID must use the routine namespace.");
  }
  if (typeof title !== "string" || !title.trim() || title.length > 100) {
    throw new TypeError("A gymnastics routine requires a short title.");
  }
  if (typeof description !== "string" || !description.trim() || description.length > 360) {
    throw new TypeError("A gymnastics routine requires a short description.");
  }
  if (!Number.isFinite(bpm) || bpm < 40 || bpm > 180) {
    throw new RangeError("Routine tempo must be between 40 and 180 beats per minute.");
  }
  if (!Number.isInteger(countInBeats) || countInBeats < 2 || countInBeats > 8) {
    throw new RangeError("A routine count-in must contain 2 to 8 beats.");
  }
  if (!Array.isArray(moves) || moves.length < 3 || moves.length > 8 || !moves.every((move) => MOVE_IDS.has(move))) {
    throw new TypeError("A routine's moves must list 3 to 8 known poses.");
  }
  if (!Number.isInteger(firstRound) || firstRound < 2 || firstRound > moves.length) {
    throw new RangeError("A routine's first round must copy at least 2 moves and no more than the whole chain.");
  }
  if (!Array.isArray(beatCheckpoints) || beatCheckpoints.length < 2 || beatCheckpoints.length > 32
      || !beatCheckpoints.every((beat, index) => Number.isInteger(beat) && beat >= 0
        && (index === 0 || beat > beatCheckpoints[index - 1]))) {
    throw new TypeError("Beat checkpoints must be increasing, non-negative beat numbers.");
  }
  if (unlockChapterId !== null && (typeof unlockChapterId !== "string" || !/^chapter-[0-9]{2}$/.test(unlockChapterId))) {
    throw new TypeError("A routine's unlockChapterId must be null or a chapter-NN ID.");
  }
  return Object.freeze({
    id,
    title: title.trim(),
    description: description.trim(),
    bpm,
    countInBeats,
    moves: Object.freeze([...moves]),
    firstRound,
    beatCheckpoints: Object.freeze([...beatCheckpoints]),
    unlockChapterId
  });
}

/**
 * Whether the player may practice a routine in the studio. A routine with no
 * unlock chapter is open from the start; the others open once their chapter
 * has been completed. `hasCompleted` answers for a chapter ID.
 */
export function isRoutineUnlocked(routine, hasCompleted) {
  if (!routine) return false;
  if (routine.unlockChapterId === null || routine.unlockChapterId === undefined) return true;
  return typeof hasCompleted === "function" && hasCompleted(routine.unlockChapterId) === true;
}

export function createGymnasticsRoutineCatalog(definitions = []) {
  if (!Array.isArray(definitions)) throw new TypeError("Routine definitions must be an array.");
  const routines = new Map();
  for (const definition of definitions) {
    const routine = createGymnasticsRoutine(definition);
    if (routines.has(routine.id)) throw new Error("Gymnastics routine already registered: " + routine.id);
    routines.set(routine.id, routine);
  }
  if (routines.size === 0) throw new Error("At least one gymnastics routine must be registered.");
  return Object.freeze({
    has(id) { return routines.has(id); },
    get(id) { return routines.get(id) ?? null; },
    list() { return Object.freeze([...routines.values()]); }
  });
}

export const defaultGymnasticsRoutines = Object.freeze([
  createGymnasticsRoutine({
    id: "routine.starlight-ribbon",
    title: "Starlight Ribbon Waltz",
    description: "Watch the Star Coach, copy each pose, then tap each star as the music reaches its beat. Every try is practice, and every routine reaches its finish.",
    bpm: 96,
    countInBeats: 4,
    moves: ["star", "tuck", "arabesque", "leap"],
    firstRound: 2,
    beatCheckpoints: [0, 1, 2, 3, 4, 5, 6, 7]
  }),
  createGymnasticsRoutine({
    id: "routine.lyre-arcs",
    title: "Apollo's Lyre Arcs",
    description: "Graceful arabesques and leaps, curved like Apollo's lyre. Copy the coach, then tap the stars, and listen for the little rests between some beats.",
    bpm: 88,
    countInBeats: 4,
    unlockChapterId: "chapter-02",
    moves: ["arabesque", "leap", "star", "arabesque", "tuck"],
    firstRound: 3,
    beatCheckpoints: [0, 2, 3, 4, 6, 7, 8, 10]
  }),
  createGymnasticsRoutine({
    id: "routine.beam-zigzag",
    title: "Balance Beam Zigzag",
    description: "Quick leaps and balances, like crossing the balance beam. Copy a six-move chain, then tap a bright, steady beat.",
    bpm: 100,
    countInBeats: 4,
    unlockChapterId: "chapter-04",
    moves: ["leap", "arabesque", "leap", "tuck", "star", "arabesque"],
    firstRound: 3,
    beatCheckpoints: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
  }),
  createGymnasticsRoutine({
    id: "routine.tidal-spiral",
    title: "Poseidon's Tidal Spiral",
    description: "Tuck, stretch and leap like a wave rolling in. Copy the coach's seven-move chain, then tap the stars as the waves rise and rest.",
    bpm: 80,
    countInBeats: 4,
    unlockChapterId: "chapter-08",
    moves: ["tuck", "star", "arabesque", "tuck", "leap", "star", "arabesque"],
    firstRound: 4,
    beatCheckpoints: [0, 2, 4, 5, 6, 8, 10, 11, 12]
  })
]);
