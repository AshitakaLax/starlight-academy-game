import { TUMBLE_TUNING } from "./tumbleArcadeCatalog.js";

function hashSeed(seed) {
  const text = String(seed);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** A small seeded generator, so the same arena and seed always build the same course. */
function createRandom(seed) {
  let state = hashSeed(seed);
  return function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function pickWeighted(random, weights) {
  const entries = Object.entries(weights);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [key, weight] of entries) {
    roll -= weight;
    if (roll < 0) return key;
  }
  return entries.at(-1)[0];
}

/** The arena's running speed at a distance: it rises steadily from start to finish. */
export function getTumbleSpeedAt(arena, distance) {
  const share = Math.max(0, Math.min(1, distance / arena.length));
  return arena.speed.start + (arena.speed.end - arena.speed.start) * share;
}

function heightAt(velocity, seconds, gravity) {
  return velocity * seconds - (gravity * seconds * seconds) / 2;
}

/**
 * Each pattern places its pieces from `x`, timed for the speed there. Stars follow the arc a
 * well-timed jump takes, so they show the player where to jump.
 */
function createPatternBuilders(tuning) {
  const middle = tuning.body.height / 2;
  const jumpAir = (2 * tuning.jumpVelocity) / tuning.gravity;
  const springAir = (2 * tuning.springVelocity) / tuning.gravity;
  const star = (x, height) => ({ kind: "star", x, height });
  const arcStars = (fromX, velocity, speed, fractions, air) => fractions.map((fraction) => {
    const seconds = air * fraction;
    return star(fromX + speed * seconds, heightAt(velocity, seconds, tuning.gravity) + middle);
  });
  const hurdle = (x, width, height) => ({ kind: "hurdle", x, width, height });
  const board = (x) => ({ kind: "springboard", x, width: 64, height: 14 });
  const launchFrom = (x) => x + 12;

  return Object.freeze({
    hurdle(x, speed) {
      const takeoff = x + 18 - (speed * jumpAir) / 2;
      return {
        length: 36 + speed * jumpAir * 0.55,
        entities: [hurdle(x, 36, 44), ...arcStars(takeoff, tuning.jumpVelocity, speed, [0.25, 0.5, 0.75], jumpAir)]
      };
    },
    "tall-hurdle"(x, speed) {
      const takeoff = x + 18 - (speed * jumpAir) / 2;
      return {
        length: 36 + speed * jumpAir * 0.6,
        entities: [hurdle(x, 36, 70), ...arcStars(takeoff, tuning.jumpVelocity, speed, [0.35, 0.65], jumpAir)]
      };
    },
    "hurdle-pair"(x, speed) {
      const spacing = Math.max(300, speed * 1.2);
      const stars = [x, x + spacing].map((hurdleX) =>
        arcStars(hurdleX + 18 - (speed * jumpAir) / 2, tuning.jumpVelocity, speed, [0.5], jumpAir)[0]);
      return {
        length: spacing + 36 + speed * jumpAir * 0.55,
        entities: [hurdle(x, 36, 44), hurdle(x + spacing, 36, 44), ...stars]
      };
    },
    springboard(x, speed) {
      return {
        length: 64 + speed * springAir * 0.6,
        entities: [board(x), ...arcStars(launchFrom(x), tuning.springVelocity, speed, [0.2, 0.4, 0.6, 0.8], springAir)]
      };
    },
    "springboard-hoop"(x, speed) {
      const apexSeconds = springAir / 2;
      return {
        length: 64 + speed * springAir * 0.6,
        entities: [
          board(x),
          { kind: "hoop", x: launchFrom(x) + speed * apexSeconds, height: heightAt(tuning.springVelocity, apexSeconds, tuning.gravity) + middle - 10 },
          ...arcStars(launchFrom(x), tuning.springVelocity, speed, [0.18, 0.82], springAir)
        ]
      };
    },
    vault(x, speed) {
      return {
        length: 64 + speed * springAir * 0.65,
        entities: [
          board(x),
          hurdle(launchFrom(x) + speed * springAir * 0.45 - 20, 40, 96),
          ...arcStars(launchFrom(x), tuning.springVelocity, speed, [0.3, 0.7], springAir)
        ]
      };
    },
    "star-trail"(x) {
      return {
        length: 5 * 68,
        entities: [0, 1, 2, 3, 4].map((index) => star(x + index * 68, middle + 6))
      };
    },
    "ribbon-arch"(x, speed) {
      return {
        length: 44 + speed * 0.5,
        entities: [
          { kind: "arch", x, width: 44, height: tuning.archClearance, top: tuning.archTop },
          ...[4, 22, 40].map((offset) => star(x + offset, middle + 6))
        ]
      };
    },
    hoop(x, speed) {
      const takeoff = x - (speed * jumpAir) / 2;
      return {
        length: speed * jumpAir * 0.6,
        entities: [
          { kind: "hoop", x, height: heightAt(tuning.jumpVelocity, jumpAir / 2, tuning.gravity) + middle - 15 },
          ...arcStars(takeoff, tuning.jumpVelocity, speed, [0.2, 0.35], jumpAir)
        ]
      };
    }
  });
}

/** Lays out an arena's course from a seed. The same arena and seed always give the same course. */
export function buildTumbleCourse(arena, seed, tuning = TUMBLE_TUNING) {
  if (!arena || typeof arena.id !== "string" || !arena.patterns) {
    throw new TypeError("buildTumbleCourse requires a tumble arena.");
  }
  const random = createRandom(arena.id + ":" + seed);
  const builders = createPatternBuilders(tuning);
  const end = arena.length - arena.speed.end * 0.8;
  const pieces = [];
  let x = arena.speed.start * 2.4;
  let previous = null;
  let repeat = 0;
  for (;;) {
    let pattern = pickWeighted(random, arena.patterns);
    if (pattern === previous && repeat >= 1) pattern = pickWeighted(random, arena.patterns);
    repeat = pattern === previous ? repeat + 1 : 0;
    previous = pattern;
    const speed = getTumbleSpeedAt(arena, x);
    const built = builders[pattern](x, speed);
    if (x + built.length > end) break;
    pieces.push(...built.entities);
    x += built.length + speed * (arena.gap.min + random() * (arena.gap.max - arena.gap.min));
  }
  pieces.sort((left, right) => left.x - right.x);
  return Object.freeze(pieces.map((piece, index) => Object.freeze({
    id: piece.kind + "-" + (index + 1),
    kind: piece.kind,
    x: Math.round(piece.x * 10) / 10,
    width: piece.width ?? 0,
    height: Math.round(piece.height * 10) / 10,
    top: piece.top ?? 0
  })));
}

/**
 * One Starlight Tumble run. The host calls `press` and `release` as the player holds the pad
 * and `step` with the time since the last frame. The run advances in fixed steps, so the same
 * inputs at the same moments always give the same run. A run always reaches the finish:
 * bumps and tumbles cost the combo and a moment of speed, never the run.
 */
export function createTumbleRun({ arena, seed = 0, tuning = TUMBLE_TUNING } = {}) {
  if (!arena || typeof arena.id !== "string" || !Number.isFinite(arena.length)) {
    throw new TypeError("createTumbleRun requires a tumble arena.");
  }
  const course = buildTumbleCourse(arena, seed, tuning);
  const pieces = course.map((piece) => ({ ...piece, done: false, scored: false }));
  const stepSeconds = tuning.stepMs / 1000;
  const middle = tuning.body.height / 2;

  let stage = "countdown";
  let countdownElapsed = 0;
  let countdown = 3;
  let runTimeMs = 0;
  let distance = 0;
  let speed = 0;
  let height = 0;
  let velocity = 0;
  let airborne = false;
  let angle = 0;
  let holding = false;
  let holdMs = 0;
  let spinning = false;
  let flightCleared = false;
  let pressAgeMs = null;
  let stumbleMs = 0;
  let pose = { name: "run", ms: 0 };
  let finishElapsed = 0;
  let accumulator = 0;
  let scanFrom = 0;
  const totals = {
    score: 0, combo: 0, bestCombo: 0, flips: 0, cleanLandings: 0, wobbles: 0, tumbles: 0,
    bumps: 0, stars: 0, hoops: 0, finishBonus: 0, flawless: false
  };
  const starsTotal = pieces.filter((piece) => piece.kind === "star").length;
  const hoopsTotal = pieces.filter((piece) => piece.kind === "hoop").length;
  let events = [];

  const emit = (event) => events.push(Object.freeze(event));
  const multiplier = () => 1 + Math.min(totals.combo, tuning.maximumMultiplier - 1);
  const stumbleElapsed = () => tuning.stumbleMs - stumbleMs;
  const canJump = () => stage === "running" && (stumbleMs === 0 || stumbleElapsed() >= tuning.stumbleJumpLockMs);

  function takeOff(launchVelocity, kind) {
    airborne = true;
    flightCleared = kind === "spring";
    velocity = launchVelocity;
    angle = 0;
    spinning = false;
    holdMs = 0;
    pose = { name: "air", ms: 0 };
    emit({ type: kind });
  }

  function startStumble() {
    stumbleMs = tuning.stumbleMs;
    totals.combo = 0;
    pose = { name: "stumble", ms: 0 };
  }

  function land() {
    const turn = ((angle % 360) + 360) % 360;
    const remaining = Math.min(turn, 360 - turn);
    const flips = Math.max(0, Math.round(angle / 360));
    airborne = false;
    velocity = 0;
    height = 0;
    angle = 0;
    spinning = false;
    holdMs = 0;
    const cleared = flightCleared;
    flightCleared = false;
    const comboMultiplier = cleared ? multiplier() : 1;
    const flipPoints = tuning.points.flips[Math.min(flips, tuning.points.flips.length - 1)];
    let quality;
    let points = 0;
    if (remaining <= tuning.cleanWindow) {
      quality = flips > 0 ? "clean" : "plain";
    } else if (remaining <= tuning.wobbleWindow) {
      quality = "wobble";
    } else {
      quality = "tumble";
    }
    if (quality === "clean") {
      points = cleared ? (flipPoints + tuning.points.clean) * comboMultiplier : Math.round(flipPoints * tuning.points.floorShare);
      if (cleared) {
        totals.combo += 1;
        totals.bestCombo = Math.max(totals.bestCombo, totals.combo);
      }
      totals.cleanLandings += 1;
      totals.flips += flips;
    } else if (quality === "wobble") {
      points = Math.round(flipPoints * tuning.points.wobbleShare * (cleared ? 1 : tuning.points.floorShare)) * comboMultiplier;
      totals.wobbles += 1;
      totals.flips += flips;
    } else if (quality === "tumble") {
      totals.tumbles += 1;
      startStumble();
    }
    totals.score += points;
    if (quality !== "tumble") pose = { name: quality === "wobble" ? "wobble" : "land", ms: 0 };
    emit({ type: "land", quality, flips, points, multiplier: comboMultiplier, combo: totals.combo, cleared });
  }

  function openOut(seconds) {
    const turn = ((angle % 360) + 360) % 360;
    if (turn < 0.001 || 360 - turn < 0.001) {
      angle = Math.round(angle / 360) * 360;
      return;
    }
    const step = tuning.openRate * seconds;
    if (turn >= 180) angle = Math.min(angle + step, angle - turn + 360);
    else angle = Math.max(angle - step, angle - turn);
  }

  function resolvePieces(previousDistance) {
    while (scanFrom < pieces.length && pieces[scanFrom].x + pieces[scanFrom].width < distance - 240) scanFrom += 1;
    const left = distance - tuning.body.halfWidth;
    const right = distance + tuning.body.halfWidth;
    for (let index = scanFrom; index < pieces.length && pieces[index].x < distance + 240; index += 1) {
      const piece = pieces[index];
      if (piece.done) continue;
      if (piece.kind === "hurdle") {
        const overlaps = right > piece.x + tuning.hurdleForgiveness
          && left < piece.x + piece.width - tuning.hurdleForgiveness;
        if (overlaps && height < piece.height - tuning.hurdleForgiveness) {
          piece.done = true;
          if (stumbleMs > 0) continue;
          piece.scored = true;
          totals.bumps += 1;
          if (airborne) {
            airborne = false;
            height = 0;
            velocity = 0;
            angle = 0;
            spinning = false;
          }
          startStumble();
          emit({ type: "bump", id: piece.id, kind: piece.kind });
        } else if (left > piece.x + piece.width) {
          piece.done = true;
          if (airborne) flightCleared = true;
        }
      } else if (piece.kind === "arch") {
        const overlaps = right > piece.x + tuning.hurdleForgiveness
          && left < piece.x + piece.width - tuning.hurdleForgiveness;
        const touches = height + tuning.body.height > piece.height + tuning.hurdleForgiveness && height < piece.top;
        if (overlaps && touches) {
          piece.done = true;
          if (stumbleMs > 0) continue;
          piece.scored = true;
          totals.bumps += 1;
          airborne = false;
          height = 0;
          velocity = 0;
          angle = 0;
          spinning = false;
          flightCleared = false;
          startStumble();
          emit({ type: "bump", id: piece.id, kind: piece.kind });
        } else if (left > piece.x + piece.width) {
          piece.done = true;
        }
      } else if (piece.kind === "star") {
        if (Math.hypot(distance - piece.x, height + middle - piece.height) <= tuning.starRadius) {
          piece.done = true;
          piece.scored = true;
          totals.stars += 1;
          totals.score += tuning.points.star;
          emit({ type: "star", id: piece.id, points: tuning.points.star });
        } else if (distance - piece.x > tuning.starRadius) {
          piece.done = true;
        }
      } else if (piece.kind === "hoop") {
        if (previousDistance < piece.x && distance >= piece.x) {
          piece.done = true;
          if (Math.abs(height + middle - piece.height) <= tuning.hoopReach) {
            piece.scored = true;
            flightCleared = true;
            const comboMultiplier = multiplier();
            const points = tuning.points.hoop * comboMultiplier;
            totals.hoops += 1;
            totals.score += points;
            emit({ type: "hoop", id: piece.id, points, multiplier: comboMultiplier });
          }
        }
      } else if (piece.kind === "springboard") {
        const onBoard = distance >= piece.x + 12 && distance <= piece.x + piece.width - 6;
        if (onBoard && (!airborne || (velocity < 0 && height <= 6)) && stage === "running" && stumbleMs === 0) {
          piece.done = true;
          piece.scored = true;
          if (airborne) land();
          if (stumbleMs === 0) takeOff(tuning.springVelocity, "spring");
        } else if (distance > piece.x + piece.width) {
          piece.done = true;
        }
      }
    }
  }

  function tick() {
    const ms = tuning.stepMs;
    if (stage === "complete") return;
    if (stage === "countdown") {
      countdownElapsed += ms;
      const remaining = tuning.countdownMs - countdownElapsed;
      const count = Math.max(1, Math.ceil(remaining / (tuning.countdownMs / 3)));
      if (remaining <= 0) {
        stage = "running";
        countdown = null;
        emit({ type: "go" });
      } else if (count < countdown) {
        countdown = count;
        emit({ type: "countdown", count });
      }
      return;
    }
    runTimeMs += ms;
    speed = getTumbleSpeedAt(arena, distance);
    if (stumbleMs > 0) {
      const recovered = stumbleElapsed() / tuning.stumbleMs;
      speed *= tuning.stumbleSpeedShare + (1 - tuning.stumbleSpeedShare) * recovered;
      stumbleMs = Math.max(0, stumbleMs - ms);
    }
    if (stage === "finishing") {
      finishElapsed += ms;
      speed *= Math.max(0, 1 - finishElapsed / tuning.finishGlideMs);
    }
    const previousDistance = distance;
    distance += speed * stepSeconds;

    if (pressAgeMs !== null) {
      pressAgeMs += ms;
      if (pressAgeMs > tuning.jumpBufferMs) pressAgeMs = null;
    }
    if (pressAgeMs !== null && !airborne && canJump()) {
      pressAgeMs = null;
      takeOff(tuning.jumpVelocity, "jump");
    }

    if (airborne) {
      if (holding) holdMs += ms;
      spinning = holding && holdMs >= tuning.spinDelayMs;
      if (spinning) angle += tuning.spinRate * stepSeconds;
      else openOut(stepSeconds);
      velocity -= tuning.gravity * stepSeconds;
      height += velocity * stepSeconds;
      if (height <= 0) {
        height = 0;
        land();
      }
    }
    resolvePieces(previousDistance);
    if (!airborne) pose = { ...pose, ms: pose.ms + ms };

    if (stage === "running" && distance >= arena.length) {
      stage = "finishing";
      finishElapsed = 0;
      totals.flawless = totals.bumps === 0 && totals.tumbles === 0;
      totals.finishBonus = tuning.points.finish + (totals.flawless ? tuning.points.flawless : 0);
      totals.score += totals.finishBonus;
      emit({ type: "finish", points: totals.finishBonus, flawless: totals.flawless });
    }
    if (stage === "finishing" && finishElapsed >= tuning.finishGlideMs && !airborne) {
      stage = "complete";
      holding = false;
      emit({ type: "complete", score: totals.score });
    }
  }

  function press() {
    if (stage === "complete") return false;
    holding = true;
    holdMs = 0;
    if (stage === "running") pressAgeMs = 0;
    return true;
  }

  function release() {
    holding = false;
    holdMs = 0;
    spinning = false;
  }

  function step(deltaMs) {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) throw new TypeError("step() needs a non-negative number of milliseconds.");
    events = [];
    accumulator += Math.min(deltaMs, tuning.maximumFrameMs);
    while (accumulator >= tuning.stepMs) {
      accumulator -= tuning.stepMs;
      tick();
    }
    return Object.freeze(events);
  }

  function describePose() {
    if (stumbleMs > 0) return "stumble";
    if (airborne) return spinning ? "tuck" : "layout";
    if ((pose.name === "land" || pose.name === "wobble") && pose.ms < tuning.landingPoseMs) return pose.name;
    return stage === "countdown" ? "ready" : stage === "complete" ? "salute" : "run";
  }

  function getResult() {
    if (stage !== "complete") return null;
    return Object.freeze({
      arenaId: arena.id,
      score: totals.score,
      bestCombo: totals.bestCombo,
      flips: totals.flips,
      cleanLandings: totals.cleanLandings,
      wobbles: totals.wobbles,
      tumbles: totals.tumbles,
      bumps: totals.bumps,
      stars: totals.stars,
      starsTotal,
      hoops: totals.hoops,
      hoopsTotal,
      finishBonus: totals.finishBonus,
      flawless: totals.flawless
    });
  }

  function getSnapshot() {
    return Object.freeze({
      arenaId: arena.id,
      seed,
      stage,
      countdown,
      runTimeMs,
      distance,
      length: arena.length,
      progress: Math.min(1, distance / arena.length),
      speed,
      gymnast: Object.freeze({
        height, velocity, angle, airborne, spinning, holding, pose: describePose(), stumbling: stumbleMs > 0
      }),
      score: totals.score,
      combo: totals.combo,
      multiplier: multiplier(),
      bestCombo: totals.bestCombo,
      flips: totals.flips,
      cleanLandings: totals.cleanLandings,
      tumbles: totals.tumbles,
      bumps: totals.bumps,
      stars: totals.stars,
      starsTotal,
      hoops: totals.hoops,
      hoopsTotal,
      completed: stage === "complete",
      result: getResult()
    });
  }

  /** The course pieces between two distances, for drawing. `scored` marks a star or hoop collected and a cushion bumped. */
  function getPieces(from, to) {
    const found = [];
    for (const piece of pieces) {
      if (piece.x + piece.width < from) continue;
      if (piece.x > to) break;
      found.push(Object.freeze({ ...piece }));
    }
    return Object.freeze(found);
  }

  return Object.freeze({ press, release, step, getSnapshot, getPieces, course });
}
