function freezePoint(point) {
  return Object.freeze({ x: point.x, y: point.y });
}

/** Validated, data-driven definition for one trace-and-rhythm routine. */
export function createGymnasticsRoutine(definition = {}) {
  if (!definition || typeof definition !== "object" || Array.isArray(definition)) {
    throw new TypeError("A gymnastics routine must be an object.");
  }
  const {
    id, title, description, bpm = 96, countInBeats = 4, tracePath, beatCheckpoints, unlockChapterId = null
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
  if (!Array.isArray(tracePath) || tracePath.length < 2 || tracePath.length > 64
      || !tracePath.every((point) => point && Number.isFinite(point.x) && Number.isFinite(point.y)
        && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1)) {
    throw new TypeError("A routine tracePath must contain 2 to 64 normalized points.");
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
    tracePath: Object.freeze(tracePath.map(freezePoint)),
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
    description: "Follow the glowing ribbon, then tap each star as the music reaches its beat. Every try is practice, and every routine reaches its finish.",
    bpm: 96,
    countInBeats: 4,
    tracePath: [
      { x: 0.12, y: 0.58 }, { x: 0.22, y: 0.32 }, { x: 0.38, y: 0.2 },
      { x: 0.55, y: 0.25 }, { x: 0.74, y: 0.42 }, { x: 0.84, y: 0.62 },
      { x: 0.72, y: 0.78 }, { x: 0.52, y: 0.72 }, { x: 0.34, y: 0.82 },
      { x: 0.16, y: 0.68 }
    ],
    beatCheckpoints: [0, 1, 2, 3, 4, 5, 6, 7]
  }),
  createGymnasticsRoutine({
    id: "routine.lyre-arcs",
    title: "Apollo's Lyre Arcs",
    description: "Sweep one long, gentle arc like the curve of Apollo's lyre. Then tap the stars, and listen for the little rests between some beats.",
    bpm: 88,
    countInBeats: 4,
    unlockChapterId: "chapter-02",
    tracePath: [
      { x: 0.2, y: 0.18 }, { x: 0.17, y: 0.42 }, { x: 0.24, y: 0.66 },
      { x: 0.38, y: 0.81 }, { x: 0.5, y: 0.85 }, { x: 0.62, y: 0.81 },
      { x: 0.76, y: 0.66 }, { x: 0.83, y: 0.42 }, { x: 0.8, y: 0.18 }
    ],
    beatCheckpoints: [0, 2, 3, 4, 6, 7, 8, 10]
  }),
  createGymnasticsRoutine({
    id: "routine.beam-zigzag",
    title: "Balance Beam Zigzag",
    description: "Step along a path of sharp corners, like leaps across the balance beam. Then tap a bright, steady beat.",
    bpm: 100,
    countInBeats: 4,
    unlockChapterId: "chapter-04",
    tracePath: [
      { x: 0.1, y: 0.72 }, { x: 0.24, y: 0.28 }, { x: 0.38, y: 0.72 },
      { x: 0.52, y: 0.28 }, { x: 0.66, y: 0.72 }, { x: 0.8, y: 0.28 },
      { x: 0.9, y: 0.5 }
    ],
    beatCheckpoints: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
  }),
  createGymnasticsRoutine({
    id: "routine.tidal-spiral",
    title: "Poseidon's Tidal Spiral",
    description: "Swirl inward like a gentle whirlpool, slowing as you reach the center. Then tap the stars as the waves rise and rest.",
    bpm: 80,
    countInBeats: 4,
    unlockChapterId: "chapter-08",
    tracePath: [
      { x: 0.5, y: 0.1 }, { x: 0.7, y: 0.2 }, { x: 0.8, y: 0.39 }, { x: 0.78, y: 0.6 },
      { x: 0.66, y: 0.75 }, { x: 0.5, y: 0.78 }, { x: 0.36, y: 0.71 }, { x: 0.3, y: 0.57 },
      { x: 0.32, y: 0.44 }, { x: 0.4, y: 0.35 }, { x: 0.5, y: 0.34 }, { x: 0.57, y: 0.39 },
      { x: 0.6, y: 0.47 }, { x: 0.58, y: 0.53 }
    ],
    beatCheckpoints: [0, 2, 4, 5, 6, 8, 10, 11, 12]
  })
]);
