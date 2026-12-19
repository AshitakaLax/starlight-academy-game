import { GYMNAST_JUMP_HEIGHTS, drawGymnastFigure, starPath } from "./gymnastFigure.js";
import { describeTumblePalette } from "./drawTumbleArena.js";

/**
 * Draws the Gymnastics Studio floor for a routine snapshot: the Star Coach on the left and the
 * player's gymnast facing them on the right, like a mirror. In Mirror Moves the coach shows
 * each pose and the gymnast copies the ones chosen; above them sit the rounds and the chain of
 * poses. Later the two dance together on every beat caught, under a row of beat stars.
 * Presentation only: everything comes from the snapshot and the clock `now`, on the same
 * timeline as the routine's timestamps.
 */

const TAU = Math.PI * 2;
const STUDIO_UNITS = 150;

/** The Star Coach glows in starlight gold, so the two figures never look alike. */
export const STAR_COACH_PALETTE = Object.freeze({
  leotard: "#f2c65a", ribbon: "#fff1a8", skin: "#fff3dc", backSkin: "#f3dcb4", hair: "#c9963c",
  accent: "#ffffff", glow: "rgba(255, 214, 102, .85)"
});

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}

/** How high a pose rises `elapsed` ms into a beat: jumps arc up and down, the rest stay down. */
function liftFor(pose, elapsed, beatMs, still) {
  const peak = GYMNAST_JUMP_HEIGHTS[pose] ?? 0;
  if (!peak) return 0;
  if (still) return peak * 0.6;
  return peak * Math.sin(Math.PI * clamp01(elapsed / (beatMs * 0.8)));
}

function figure(pose, elapsed, beatMs, still) {
  return { pose, lift: liftFor(pose, elapsed, beatMs, still) };
}

/** Which pose each figure strikes, and who is in the spotlight. */
export function describeStudioPoses(snapshot, routine, now, still = false) {
  const ready = { pose: "ready", lift: 0 };
  if (!snapshot || snapshot.stage === "preview") {
    return { coach: { pose: "salute", lift: 0 }, player: ready, spotlight: null, cheer: false };
  }
  const beat = snapshot.beatIntervalMs;
  const moves = snapshot.moves;
  if (snapshot.stage === "moves") {
    const sinceEntry = moves.lastEntry ? now - moves.lastEntry.atMs : Infinity;
    switch (moves.phase) {
      case "watch":
        return { coach: { pose: "salute", lift: 0 }, player: ready, spotlight: "coach", cheer: false };
      case "show": {
        const index = moves.shownIndex ?? 0;
        const elapsed = now - (moves.phaseStartedAtMs + index * beat);
        return { coach: figure(moves.sequence[index], elapsed, beat, still), player: ready, spotlight: "coach", cheer: false };
      }
      case "copy":
        return {
          coach: ready,
          player: moves.lastEntry?.correct && sinceEntry < beat ? figure(moves.lastEntry.moveId, sinceEntry, beat, still) : ready,
          spotlight: "player",
          cheer: false
        };
      case "oops":
        return { coach: ready, player: { pose: "wobble", lift: 0 }, spotlight: "player", cheer: false };
      case "next":
        return {
          coach: sinceEntry < beat * 1.5 ? figure(moves.lastEntry.expectedId, sinceEntry, beat, still) : ready,
          player: { pose: sinceEntry < beat ? "wobble" : "ready", lift: 0 },
          spotlight: "coach",
          cheer: false
        };
      case "cheer":
        return {
          coach: { pose: "salute", lift: 0 },
          player: sinceEntry < beat ? figure(moves.lastEntry.moveId, sinceEntry, beat, still) : { pose: "salute", lift: 0 },
          spotlight: "both",
          cheer: true
        };
      default:
        return { coach: ready, player: ready, spotlight: null, cheer: false };
    }
  }
  if (snapshot.stage === "count-in") {
    const elapsed = Math.max(0, now - snapshot.countInStartedAtMs) % beat;
    const bounce = still ? 0 : Math.max(0, 3 - (elapsed / beat) * 12);
    return { coach: { pose: "ready", lift: bounce }, player: { pose: "ready", lift: bounce }, spotlight: "both", cheer: false };
  }
  if (snapshot.stage === "rhythm") {
    const hits = snapshot.checkpoints.filter((checkpoint) => checkpoint.status === "hit");
    const last = hits.at(-1);
    if (last && snapshot.rhythmStartedAtMs !== null) {
      const since = now - (snapshot.rhythmStartedAtMs + last.atMs + last.offsetMs);
      if (since >= 0 && since < beat * 0.9) {
        const pose = routine.moves[(hits.length - 1) % routine.moves.length];
        const shown = figure(pose, since, beat, still);
        return { coach: shown, player: shown, spotlight: "both", cheer: false };
      }
    }
    return { coach: ready, player: ready, spotlight: "both", cheer: false };
  }
  return { coach: { pose: "salute", lift: 0 }, player: { pose: "salute", lift: 0 }, spotlight: "both", cheer: true };
}

function drawRoom(ctx, frame) {
  const { width, height, floorY, now, still, scale } = frame;
  const wall = ctx.createLinearGradient(0, 0, 0, floorY);
  wall.addColorStop(0, "#f7effc");
  wall.addColorStop(1, "#e8dbf4");
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, width, floorY);
  ctx.fillStyle = "rgba(155, 127, 208, .16)";
  for (let index = 0; index < 18; index += 1) {
    const x = ((index * 97) % 100) / 100 * width;
    const y = (((index * 53) % 60) / 100) * floorY + 10 * scale;
    const twinkle = still ? 1 : 0.6 + 0.4 * Math.sin(now / 500 + index);
    starPath(ctx, x, y, 3 * scale * twinkle, 1.3 * scale * twinkle);
    ctx.fill();
  }
  const mat = ctx.createLinearGradient(0, floorY - 4 * scale, 0, height);
  mat.addColorStop(0, "#f6d6e6");
  mat.addColorStop(0.25, "#efc1d8");
  mat.addColorStop(1, "#dba2c2");
  ctx.fillStyle = mat;
  ctx.fillRect(0, floorY - 4 * scale, width, height - floorY + 4 * scale);
  ctx.strokeStyle = "rgba(255, 255, 255, .7)";
  ctx.lineWidth = 1.5 * scale;
  ctx.beginPath();
  ctx.moveTo(0, floorY - 4 * scale);
  ctx.lineTo(width, floorY - 4 * scale);
  ctx.stroke();
  ctx.strokeStyle = "rgba(160, 90, 130, .18)";
  ctx.lineWidth = 1;
  for (let x = width / 8; x < width; x += width / 8) {
    ctx.beginPath();
    ctx.moveTo(x, floorY - 4 * scale);
    ctx.lineTo(x + (x - width / 2) * 0.25, height);
    ctx.stroke();
  }
}

function drawSpotlight(ctx, frame, x, bright) {
  const { floorY, scale } = frame;
  const light = ctx.createRadialGradient(x, floorY, 0, x, floorY, 46 * scale);
  light.addColorStop(0, bright ? "rgba(255, 236, 170, .75)" : "rgba(255, 255, 255, .35)");
  light.addColorStop(1, "rgba(255, 236, 170, 0)");
  ctx.fillStyle = light;
  ctx.beginPath();
  ctx.ellipse(x, floorY, 46 * scale, 12 * scale, 0, 0, TAU);
  ctx.fill();
}

function drawNameTag(ctx, frame, x, text) {
  const { floorY, scale } = frame;
  ctx.font = "700 " + Math.round(7 * scale) + "px 'Trebuchet MS', Verdana, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(92, 58, 120, .8)";
  ctx.fillText(text, x, floorY + 14 * scale);
}

/** A chain slot: a pose shown or copied carries its arrow, so nothing is told by color alone. */
function drawSlot(ctx, x, y, radius, { filled = false, current = false, glyph = "", slip = false, pulse = 1 }) {
  ctx.save();
  ctx.lineWidth = Math.max(1.5, radius * 0.16);
  ctx.strokeStyle = slip ? "#b44a7a" : current ? "#8e6db1" : "rgba(142, 109, 177, .55)";
  ctx.fillStyle = filled ? "#f4c86b" : slip ? "#fbe3ee" : "rgba(255, 255, 255, .85)";
  ctx.beginPath();
  ctx.arc(x, y, radius * (current ? pulse : 1), 0, TAU);
  ctx.fill();
  ctx.stroke();
  if (glyph) {
    ctx.fillStyle = slip ? "#8f2f5c" : "#4a3352";
    ctx.font = "800 " + Math.round(radius * 1.15) + "px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(glyph, x, y + radius * 0.05);
  }
  ctx.restore();
}

function drawRounds(ctx, frame, moves) {
  const { scale } = frame;
  const size = 5.5 * scale;
  const startX = 14 * scale;
  const y = 14 * scale;
  ctx.font = "700 " + Math.round(7 * scale) + "px 'Trebuchet MS', Verdana, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(92, 58, 120, .85)";
  ctx.fillText("Round " + Math.min(moves.roundIndex + 1, moves.roundCount) + " of " + moves.roundCount, startX, y);
  moves.rounds.forEach((round, index) => {
    const x = startX + size + index * size * 2.6;
    const py = y + 12 * scale;
    if (round.status === "perfect" || round.status === "second-look") {
      ctx.fillStyle = "#f4c86b";
      starPath(ctx, x, py, size, size * 0.45);
      ctx.fill();
      if (round.status === "second-look") {
        ctx.fillStyle = "rgba(255, 255, 255, .8)";
        ctx.fillRect(x, py - size, size, size * 2);
      }
      ctx.strokeStyle = "#b98a2e";
      ctx.lineWidth = 1;
      starPath(ctx, x, py, size, size * 0.45);
      ctx.stroke();
    } else if (round.status === "moved-on" || round.status === "skipped") {
      ctx.strokeStyle = "rgba(142, 109, 177, .6)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(x, py, size * 0.4, 0, TAU);
      ctx.stroke();
    } else {
      ctx.strokeStyle = round.status === "active" ? "#8e6db1" : "rgba(142, 109, 177, .45)";
      ctx.lineWidth = round.status === "active" ? 2 : 1.2;
      starPath(ctx, x, py, size, size * 0.45);
      ctx.stroke();
    }
  });
}

/** A word under the chain says whose turn it is, for players still learning to read the status line. */
const CHAIN_CAPTIONS = Object.freeze({
  watch: "Watch the coach",
  show: "Watch the coach",
  copy: "Your turn!",
  oops: "One more look",
  next: "On to the next round",
  cheer: "Lovely!"
});

function drawChain(ctx, frame, moves, moveArrows) {
  const { width, scale, now, still } = frame;
  const radius = 8.5 * scale;
  const gap = radius * 2.7;
  const y = 22 * scale;
  const startX = width / 2 - ((moves.roundLength - 1) * gap) / 2;
  const pulse = still ? 1 : 1 + 0.08 * Math.sin(now / 140);
  for (let index = 0; index < moves.roundLength; index += 1) {
    const x = startX + index * gap;
    const move = moves.sequence[index];
    let slot = {};
    if (moves.phase === "show") {
      const shown = moves.shownIndex ?? -1;
      slot = { filled: index === shown, current: index === shown, glyph: index <= shown ? moveArrows[move] : "", pulse };
    } else if (moves.phase === "copy" || moves.phase === "oops" || moves.phase === "next") {
      const slip = moves.phase !== "copy" && moves.lastEntry?.correct === false && moves.lastEntry.index === index;
      slot = {
        filled: index < moves.enteredCount,
        current: moves.phase === "copy" && index === moves.enteredCount,
        glyph: slip ? "✕" : index < moves.enteredCount ? moveArrows[move] : "",
        slip,
        pulse
      };
    } else if (moves.phase === "cheer") {
      slot = { filled: true, glyph: moveArrows[move] };
    }
    drawSlot(ctx, x, y, radius, slot);
  }
  const caption = CHAIN_CAPTIONS[moves.phase];
  if (caption) {
    ctx.font = "800 " + Math.round(7.5 * scale) + "px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = moves.phase === "copy" ? "#8e5fb6" : "#8a7397";
    ctx.fillText(caption, width / 2, y + radius + 5 * scale);
  }
}

/** How many beats ahead of its beat a star's timing ring appears. */
const BEAT_RING_LEAD_BEATS = 2;

/**
 * The timing cue on the next beat star: a ring that closes in on the star and meets it on the
 * beat, so the player can see the beat coming instead of reacting to its tick. With reduced
 * motion the ring stays the same size and fills in around the star like a clock hand. A soft
 * glow marks the moment itself.
 */
function drawBeatRing(ctx, frame, x, y, size, untilMs, beatMs) {
  const lead = beatMs * BEAT_RING_LEAD_BEATS;
  if (untilMs > lead || untilMs < -beatMs * 0.3) return;
  const progress = clamp01(1 - untilMs / lead);
  ctx.save();
  if (untilMs <= beatMs * 0.15) {
    ctx.fillStyle = "rgba(255, 214, 102, .45)";
    ctx.beginPath();
    ctx.arc(x, y, size * 1.6, 0, TAU);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(142, 95, 182, " + (0.35 + 0.6 * progress).toFixed(2) + ")";
  ctx.lineWidth = Math.max(2, size * 0.18);
  ctx.lineCap = "round";
  ctx.beginPath();
  if (frame.still) ctx.arc(x, y, size * 1.35, -Math.PI / 2, -Math.PI / 2 + TAU * progress);
  else ctx.arc(x, y, size * (1.05 + 1.4 * (1 - progress)), 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawBeatStars(ctx, frame, snapshot) {
  const { width, scale, now, still } = frame;
  const count = snapshot.checkpoints.length;
  const size = 7 * scale;
  const gap = Math.min(size * 3, (width * 0.8) / Math.max(1, count));
  const startX = width / 2 - ((count - 1) * gap) / 2;
  const y = 20 * scale;
  snapshot.checkpoints.forEach((checkpoint, index) => {
    const x = startX + index * gap;
    const next = checkpoint.id === snapshot.nextCheckpointId;
    if (checkpoint.status === "hit") {
      ctx.fillStyle = "#f4c86b";
      starPath(ctx, x, y, size, size * 0.45);
      ctx.fill();
      ctx.strokeStyle = "#b98a2e";
      ctx.lineWidth = 1;
      ctx.stroke();
    } else if (checkpoint.status === "missed") {
      ctx.strokeStyle = "rgba(120, 100, 140, .45)";
      ctx.lineWidth = 1.2;
      starPath(ctx, x, y, size * 0.6, size * 0.27);
      ctx.stroke();
    } else {
      // The next star's ring keeps time; a pulse of its own would beat against it.
      ctx.strokeStyle = next ? "#8e6db1" : "rgba(142, 109, 177, .5)";
      ctx.lineWidth = next ? 2.2 : 1.2;
      starPath(ctx, x, y, size, size * 0.45);
      ctx.stroke();
      if (next && snapshot.nextBeatAtMs !== null && snapshot.nextBeatAtMs !== undefined) {
        drawBeatRing(ctx, frame, x, y, size, snapshot.nextBeatAtMs - now, snapshot.beatIntervalMs);
      }
    }
  });
}

function drawCheer(ctx, frame, x, middleY) {
  const { scale, now, still } = frame;
  if (still) return;
  ctx.fillStyle = "#ffd45e";
  for (let index = 0; index < 6; index += 1) {
    const turn = now / 400 + (index * TAU) / 6;
    starPath(ctx, x + Math.cos(turn) * 26 * scale, middleY - 6 * scale + Math.sin(turn) * 22 * scale, 3 * scale, 1.3 * scale);
    ctx.fill();
  }
}

/**
 * Draws the studio. `moveArrows` maps each pose to its arrow, for the chain of slots; `palette`
 * dresses the player's gymnast; `routine` supplies the moves danced on the beat.
 */
export function drawGymnasticsStudio(ctx, {
  width, height, routine, snapshot = null, now = 0, reducedMotion = false, palette = describeTumblePalette(), moveArrows = {}
} = {}) {
  if (!ctx || !routine || !(width > 0) || !(height > 0)) return;
  const still = reducedMotion === true;
  const scale = height / STUDIO_UNITS;
  const frame = { width, height, scale, now, still, floorY: height * 0.8 };
  const coachX = width * 0.3;
  const playerX = width * 0.7;
  const poses = describeStudioPoses(snapshot, routine, now, still);
  ctx.save();
  drawRoom(ctx, frame);
  drawSpotlight(ctx, frame, coachX, poses.spotlight === "coach" || poses.spotlight === "both");
  drawSpotlight(ctx, frame, playerX, poses.spotlight === "player" || poses.spotlight === "both");
  drawGymnastFigure(ctx, {
    x: coachX, floorY: frame.floorY, scale, lift: poses.coach.lift, pose: poses.coach.pose,
    palette: STAR_COACH_PALETTE, now, still, facing: 1
  });
  const { middleY } = drawGymnastFigure(ctx, {
    x: playerX, floorY: frame.floorY, scale, lift: poses.player.lift, pose: poses.player.pose,
    palette, now, still, facing: -1
  });
  if (poses.cheer) drawCheer(ctx, frame, playerX, middleY);
  drawNameTag(ctx, frame, coachX, "Star Coach");
  drawNameTag(ctx, frame, playerX, "You");
  if (snapshot?.stage === "moves" && snapshot.moves) {
    drawRounds(ctx, frame, snapshot.moves);
    drawChain(ctx, frame, snapshot.moves, moveArrows);
  } else if (snapshot && (snapshot.stage === "rhythm" || snapshot.stage === "count-in" || snapshot.stage === "completed")) {
    drawBeatStars(ctx, frame, snapshot);
  }
  if (snapshot?.stage === "count-in" && snapshot.countInBeat) {
    ctx.font = "800 " + Math.round(34 * scale) + "px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 4 * scale;
    ctx.strokeStyle = "rgba(255, 255, 255, .9)";
    ctx.strokeText(String(snapshot.countInBeat), width / 2, height * 0.45);
    ctx.fillStyle = "#6d4f93";
    ctx.fillText(String(snapshot.countInBeat), width / 2, height * 0.45);
  }
  ctx.restore();
}
