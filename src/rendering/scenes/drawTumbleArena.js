/**
 * Draws one frame of Starlight Tumble from a run snapshot. It is presentation only: it reads
 * the snapshot, the course pieces near the gymnast and the host's short-lived effects, and
 * never changes them. Floor units are scaled so the stage is 420 units tall.
 */

export const TUMBLE_STAGE_UNITS = 420;
const BODY_MIDDLE = 29;
const TAU = Math.PI * 2;

/** Leotard and ribbon colors for the wardrobe themes, so the gymnast wears the player's look. */
export const TUMBLE_THEME_COLORS = Object.freeze({
  rose: "#e27aa8", lavender: "#9b7fd0", golden: "#e2b54d", ocean: "#4f9fd6", forest: "#5fae7c",
  cloud: "#8fbfe6", comet: "#6b6fd8", moonbeam: "#b9a5ec", moonlight: "#8f9ee0", silver: "#a9b3c7",
  sparkle: "#e58fd6", starlight: "#f2c65a", sunrise: "#f29a6b"
});

export function describeTumblePalette({ outfitTheme = null, ribbonTheme = null } = {}) {
  return Object.freeze({
    leotard: TUMBLE_THEME_COLORS[outfitTheme] ?? "#8e6db1",
    ribbon: TUMBLE_THEME_COLORS[ribbonTheme] ?? TUMBLE_THEME_COLORS.rose,
    skin: "#edc6b2",
    hair: "#523755",
    accent: "#f4c86b"
  });
}

const SCENERY = Object.freeze({
  moonlit: Object.freeze({
    sky: ["#2f2350", "#6d4f93", "#d99bc0"], glow: "rgba(255, 228, 196, .55)",
    mat: "#cdb6e6", matTop: "#e4d6f3", matFront: "#9b7fc0", seam: "rgba(111, 79, 151, .28)",
    arch: "rgba(41, 29, 70, .55)", lantern: "#ffd98a", crowd: ["#f2a7c3", "#b9a5ec", "#ffd98a", "#8fd0c9", "#f6c9a8"]
  }),
  cloud: Object.freeze({
    sky: ["#8ccbf0", "#bfe0f5", "#f6c9dd"], glow: "rgba(255, 255, 255, .7)",
    mat: "#eaf4fb", matTop: "#ffffff", matFront: "#a9cbe6", seam: "rgba(111, 160, 200, .3)",
    arch: "rgba(255, 255, 255, .75)", lantern: "#ffe7a3", crowd: ["#f2a7c3", "#9b7fd0", "#ffd45e", "#6fc3b2", "#f29a6b"]
  }),
  comet: Object.freeze({
    sky: ["#0f1435", "#2b2463", "#5b3f8c"], glow: "rgba(186, 170, 255, .45)",
    mat: "#3c4a8a", matTop: "#5465a8", matFront: "#26305f", seam: "rgba(231, 195, 111, .45)",
    arch: "rgba(12, 14, 40, .6)", lantern: "#e7c36f", crowd: ["#e27aa8", "#8f9ee0", "#f2c65a", "#7fd6c2", "#f6c9a8"]
  })
});

function hash(index, salt = 0) {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

function starPath(ctx, x, y, outer, inner, rotation = -Math.PI / 2) {
  ctx.beginPath();
  for (let index = 0; index < 10; index += 1) {
    const radius = index % 2 === 0 ? outer : inner;
    const turn = rotation + (index * Math.PI) / 5;
    const px = x + Math.cos(turn) * radius;
    const py = y + Math.sin(turn) * radius;
    if (index === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function roundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

/** Where the gymnast's ribbon hand is, in floor units, for the host's ribbon trail. */
export function getTumbleHandPoint(snapshot) {
  const { gymnast, distance } = snapshot;
  const middle = gymnast.height + BODY_MIDDLE;
  if (!gymnast.airborne) return Object.freeze({ x: distance - 9, height: middle + 2 });
  const turn = (gymnast.angle * Math.PI) / 180;
  return Object.freeze({ x: distance + Math.sin(turn) * 26, height: middle + Math.cos(turn) * 26 });
}

function drawSky(ctx, frame, scenery) {
  const { width, height, distance, now, still, theme } = frame;
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, scenery.sky[0]);
  sky.addColorStop(0.62, scenery.sky[1]);
  sky.addColorStop(1, scenery.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  const glow = ctx.createRadialGradient(width * 0.8, height * 0.24, 0, width * 0.8, height * 0.24, height * 0.6);
  glow.addColorStop(0, scenery.glow);
  glow.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  const drift = still ? 0 : distance;

  if (theme === "cloud") {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ["#f49ac1", "#ffd45e", "#9be3c4", "#8fbfe6", "#b9a5ec"].forEach((color, index) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = height * 0.028;
      ctx.beginPath();
      ctx.arc(width * 0.62 - drift * 0.02, height * 0.95, height * (0.72 - index * 0.04), Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    });
    ctx.restore();
  } else {
    const moonX = width * 0.82 - drift * 0.01;
    ctx.fillStyle = theme === "comet" ? "#e9e4ff" : "#fff4d6";
    ctx.beginPath();
    ctx.arc(moonX, height * 0.2, height * 0.075, 0, TAU);
    ctx.fill();
    ctx.fillStyle = theme === "comet" ? "rgba(91, 63, 140, .25)" : "rgba(217, 155, 192, .3)";
    ctx.beginPath();
    ctx.arc(moonX - height * 0.022, height * 0.185, height * 0.018, 0, TAU);
    ctx.arc(moonX + height * 0.025, height * 0.225, height * 0.012, 0, TAU);
    ctx.fill();
  }

  const starCount = theme === "cloud" ? 0 : 34;
  for (let index = 0; index < starCount; index += 1) {
    const span = width + 40;
    const x = ((hash(index, 1) * span - drift * 0.05) % span + span) % span - 20;
    const y = hash(index, 2) * height * 0.55;
    const twinkle = still ? 0.7 : 0.45 + 0.45 * Math.sin(now / 520 + index * 1.7);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = "#fffaf0";
    starPath(ctx, x, y, 1.2 + hash(index, 3) * 2.2, 0.6, index * 0.4);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (theme === "comet" && !still) {
    for (let index = 0; index < 3; index += 1) {
      const cycle = 5200 + index * 1300;
      const t = ((now + index * 1700) % cycle) / cycle;
      const x = width * (1.1 - t * 1.4) + index * 60;
      const y = height * (0.08 + index * 0.1 + t * 0.25);
      const tail = ctx.createLinearGradient(x, y, x + 90, y - 26);
      tail.addColorStop(0, "rgba(255, 244, 206, .9)");
      tail.addColorStop(1, "rgba(255, 244, 206, 0)");
      ctx.strokeStyle = tail;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 90, y - 26);
      ctx.stroke();
      ctx.fillStyle = "#fff4ce";
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, TAU);
      ctx.fill();
    }
  }

  if (theme === "cloud") {
    for (let layer = 0; layer < 2; layer += 1) {
      const factor = layer === 0 ? 0.12 : 0.3;
      const spacing = width * (layer === 0 ? 0.42 : 0.33);
      const offset = ((drift * factor) % spacing + spacing) % spacing;
      ctx.fillStyle = layer === 0 ? "rgba(255, 255, 255, .55)" : "rgba(255, 255, 255, .85)";
      for (let x = -offset - spacing; x < width + spacing; x += spacing) {
        const index = Math.round((x + drift * factor) / spacing);
        const y = height * (layer === 0 ? 0.22 : 0.4) + hash(index, layer + 5) * height * 0.1;
        const size = height * (layer === 0 ? 0.05 : 0.065);
        ctx.beginPath();
        ctx.arc(x, y, size, 0, TAU);
        ctx.arc(x + size * 1.1, y - size * 0.45, size * 1.2, 0, TAU);
        ctx.arc(x + size * 2.3, y, size * 0.95, 0, TAU);
        ctx.fill();
      }
    }
  }
}

function drawStands(ctx, frame, scenery) {
  const { width, floorY, scale, distance, still, cheerAge } = frame;
  const drift = still ? 0 : distance;
  const archSpacing = 230 * scale;
  const archOffset = ((drift * scale * 0.25) % archSpacing + archSpacing) % archSpacing;
  const archTop = floorY - 150 * scale;
  ctx.fillStyle = scenery.arch;
  for (let x = -archOffset - archSpacing; x < width + archSpacing; x += archSpacing) {
    ctx.beginPath();
    ctx.moveTo(x, floorY);
    ctx.lineTo(x, archTop + 40 * scale);
    ctx.quadraticCurveTo(x + archSpacing * 0.25, archTop - 10 * scale, x + archSpacing * 0.5, archTop + 40 * scale);
    ctx.lineTo(x + archSpacing * 0.5, floorY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = scenery.lantern;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(x + archSpacing * 0.25, archTop + 30 * scale, 5 * scale, 0, TAU);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = scenery.arch;
  }

  const seatSpacing = 24 * scale;
  const crowdOffset = ((drift * scale * 0.5) % seatSpacing + seatSpacing) % seatSpacing;
  const cheering = !still && cheerAge !== null && cheerAge < 700;
  const crowdY = floorY - 30 * scale;
  ctx.fillStyle = "rgba(40, 28, 66, .35)";
  ctx.fillRect(0, crowdY + 6 * scale, width, 24 * scale);
  for (let x = -crowdOffset - seatSpacing; x < width + seatSpacing; x += seatSpacing) {
    const index = Math.round((x + drift * scale * 0.5) / seatSpacing);
    const hop = cheering ? Math.abs(Math.sin(cheerAge / 90 + index)) * 7 * scale * (1 - cheerAge / 700) : 0;
    const color = scenery.crowd[Math.abs(index) % scenery.crowd.length];
    const y = crowdY + hash(index, 9) * 5 * scale - hop;
    ctx.fillStyle = color;
    roundedRect(ctx, x - 7 * scale, y, 14 * scale, 18 * scale, 6 * scale);
    ctx.fill();
    ctx.fillStyle = "#f3d6c4";
    ctx.beginPath();
    ctx.arc(x, y - 3 * scale, 5.5 * scale, 0, TAU);
    ctx.fill();
    if (cheering && index % 3 === 0) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5 * scale;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - 6 * scale, y + 2 * scale);
      ctx.lineTo(x - 10 * scale, y - 10 * scale);
      ctx.moveTo(x + 6 * scale, y + 2 * scale);
      ctx.lineTo(x + 10 * scale, y - 10 * scale);
      ctx.stroke();
    }
  }
}

function drawFloor(ctx, frame, scenery) {
  const { width, height, floorY, scale, distance } = frame;
  const top = 18 * scale;
  ctx.fillStyle = scenery.matTop;
  ctx.fillRect(0, floorY - 2, width, top);
  ctx.fillStyle = scenery.mat;
  ctx.fillRect(0, floorY + top - 2, width, height - floorY - top + 2);
  ctx.fillStyle = scenery.matFront;
  ctx.fillRect(0, floorY + top + 22 * scale, width, height);
  ctx.strokeStyle = "rgba(255, 255, 255, .75)";
  ctx.lineWidth = 2.5 * scale;
  ctx.beginPath();
  ctx.moveTo(0, floorY + top + 8 * scale);
  ctx.lineTo(width, floorY + top + 8 * scale);
  ctx.stroke();
  const spacing = 120 * scale;
  const offset = ((distance * scale) % spacing + spacing) % spacing;
  ctx.strokeStyle = scenery.seam;
  ctx.lineWidth = 2;
  for (let x = -offset; x < width + spacing; x += spacing) {
    ctx.beginPath();
    ctx.moveTo(x, floorY - 1);
    ctx.lineTo(x - 10 * scale, floorY + top + 22 * scale);
    ctx.stroke();
  }
}

function drawFinish(ctx, frame, screenX) {
  const { floorY, scale, now, still } = frame;
  if (screenX < -80 * scale || screenX > frame.width + 80 * scale) return;
  const poleTop = floorY - 190 * scale;
  ctx.fillStyle = "#fff4ce";
  for (const offset of [-70, 70]) {
    roundedRect(ctx, screenX + offset * scale - 4 * scale, poleTop, 8 * scale, floorY - poleTop + 6 * scale, 3 * scale);
    ctx.fill();
  }
  const sway = still ? 0 : Math.sin(now / 380) * 4 * scale;
  ctx.fillStyle = "#e27aa8";
  ctx.beginPath();
  ctx.moveTo(screenX - 70 * scale, poleTop + 10 * scale);
  ctx.quadraticCurveTo(screenX, poleTop + 40 * scale + sway, screenX + 70 * scale, poleTop + 10 * scale);
  ctx.lineTo(screenX + 70 * scale, poleTop + 34 * scale);
  ctx.quadraticCurveTo(screenX, poleTop + 64 * scale + sway, screenX - 70 * scale, poleTop + 34 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 " + Math.round(15 * scale) + "px 'Trebuchet MS', Verdana, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("FINISH", screenX, poleTop + 36 * scale + sway * 0.8);
  ctx.fillStyle = "#ffd45e";
  for (let index = 0; index < 5; index += 1) {
    starPath(ctx, screenX - 56 * scale + index * 28 * scale, poleTop - 2 * scale, 6 * scale, 2.6 * scale);
    ctx.fill();
  }
}

function drawHurdle(ctx, frame, piece, x) {
  const { floorY, scale } = frame;
  const width = piece.width * scale;
  const height = piece.height * scale;
  ctx.save();
  ctx.translate(x, floorY);
  if (piece.scored) ctx.rotate(1.2);
  ctx.fillStyle = "rgba(40, 28, 66, .18)";
  ctx.beginPath();
  ctx.ellipse(width / 2, 4 * scale, width * 0.7, 4 * scale, 0, 0, TAU);
  ctx.fill();
  const body = ctx.createLinearGradient(0, -height, 0, 0);
  body.addColorStop(0, "#f8c4d8");
  body.addColorStop(1, "#e27aa8");
  ctx.fillStyle = body;
  roundedRect(ctx, 0, -height, width, height, 9 * scale);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, .55)";
  roundedRect(ctx, 4 * scale, -height + 4 * scale, width - 8 * scale, 7 * scale, 4 * scale);
  ctx.fill();
  ctx.fillStyle = "#fff4ce";
  starPath(ctx, width / 2, -height / 2 + 2 * scale, Math.min(10, piece.height / 4) * scale, 4 * scale);
  ctx.fill();
  ctx.restore();
}

function drawSpringboard(ctx, frame, piece, x) {
  const { floorY, scale } = frame;
  const width = piece.width * scale;
  ctx.save();
  ctx.translate(x, floorY);
  ctx.fillStyle = "#b48a4e";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(width, -16 * scale);
  ctx.lineTo(width, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#7f8aa6";
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  for (let turn = 0; turn <= 4; turn += 1) {
    const cx = width - 12 * scale;
    const y = -3 * scale - turn * 2.6 * scale;
    ctx.moveTo(cx - 6 * scale, y);
    ctx.lineTo(cx + 6 * scale, y - 1.3 * scale);
  }
  ctx.stroke();
  ctx.fillStyle = "#f2c65a";
  ctx.beginPath();
  ctx.moveTo(-2 * scale, -2 * scale);
  ctx.lineTo(width + 2 * scale, -20 * scale);
  ctx.lineTo(width + 2 * scale, -15 * scale);
  ctx.lineTo(-2 * scale, 2 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#7fb6e8";
  ctx.beginPath();
  ctx.moveTo(10 * scale, -6 * scale);
  ctx.lineTo(width - 4 * scale, -18 * scale);
  ctx.lineTo(width - 4 * scale, -15 * scale);
  ctx.lineTo(10 * scale, -3 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const ARCH_RIBBONS = ["#f59ac0", "#ffd45e", "#9fd3f5", "#c9a7f2", "#8fdcb4"];

/**
 * A ribbon arch: two poles, a bar at the top and a curtain of ribbons that hangs down to the
 * clearance, so the open space under it shows how low to stay. A bumped arch's ribbons swing.
 */
function drawArch(ctx, frame, piece, x) {
  const { floorY, scale, now, still } = frame;
  const width = piece.width * scale;
  const top = floorY - piece.top * scale;
  const hem = floorY - piece.height * scale;
  const reach = 16 * scale;
  ctx.save();
  ctx.fillStyle = "rgba(40, 28, 66, .16)";
  ctx.beginPath();
  ctx.ellipse(x + width / 2, floorY + 4 * scale, width * 0.9, 4 * scale, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#c9b6e8";
  for (const poleX of [x - reach, x + width + reach - 6 * scale]) {
    roundedRect(ctx, poleX, top, 6 * scale, floorY - top, 3 * scale);
    ctx.fill();
  }
  const strands = 7;
  const swing = piece.scored && !still ? Math.sin(now / 90) * 8 * scale : 0;
  for (let index = 0; index < strands; index += 1) {
    const strandX = x - reach + 6 * scale + ((width + reach * 2 - 12 * scale) * (index + 0.5)) / strands;
    const sway = still ? 0 : Math.sin(now / 420 + index * 0.9 + piece.x * 0.01) * 2.5 * scale;
    ctx.strokeStyle = ARCH_RIBBONS[index % ARCH_RIBBONS.length];
    ctx.lineWidth = 7 * scale;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(strandX, top + 6 * scale);
    ctx.quadraticCurveTo(strandX + sway * 2 + swing, (top + hem) / 2, strandX + sway + swing, hem - 6 * scale);
    ctx.stroke();
    ctx.fillStyle = "#fff4ce";
    starPath(ctx, strandX + sway + swing, hem - 2 * scale, 5.5 * scale, 2.4 * scale);
    ctx.fill();
  }
  const bar = ctx.createLinearGradient(0, top - 6 * scale, 0, top + 8 * scale);
  bar.addColorStop(0, "#ffe9a8");
  bar.addColorStop(1, "#e7b53f");
  ctx.fillStyle = bar;
  roundedRect(ctx, x - reach - 6 * scale, top - 4 * scale, width + reach * 2 + 6 * scale, 12 * scale, 6 * scale);
  ctx.fill();
  ctx.fillStyle = "#fff4ce";
  starPath(ctx, x + width / 2, top + 2 * scale, 9 * scale, 4 * scale);
  ctx.fill();
  ctx.restore();
}

function drawStar(ctx, frame, piece, x, y) {
  const { scale, now, still } = frame;
  const bob = still ? 0 : Math.sin(now / 260 + piece.x * 0.05) * 2.5 * scale;
  const glow = ctx.createRadialGradient(x, y + bob, 0, x, y + bob, 20 * scale);
  glow.addColorStop(0, "rgba(255, 228, 120, .65)");
  glow.addColorStop(1, "rgba(255, 228, 120, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y + bob, 20 * scale, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#ffd45e";
  starPath(ctx, x, y + bob, 11 * scale, 4.8 * scale, still ? -Math.PI / 2 : -Math.PI / 2 + Math.sin(now / 700 + piece.x) * 0.25);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, .75)";
  ctx.beginPath();
  ctx.arc(x - 3 * scale, y + bob - 3 * scale, 2 * scale, 0, TAU);
  ctx.fill();
}

function drawHoopHalf(ctx, frame, piece, x, y, front) {
  const { scale } = frame;
  ctx.save();
  ctx.lineWidth = 7 * scale;
  ctx.strokeStyle = piece.scored ? "#fff1a8" : "#e7b53f";
  if (piece.scored) {
    ctx.shadowColor = "rgba(255, 228, 120, .9)";
    ctx.shadowBlur = 16 * scale;
  }
  ctx.beginPath();
  ctx.ellipse(x, y, 15 * scale, 46 * scale, 0, front ? -Math.PI / 2 : Math.PI / 2, front ? Math.PI / 2 : Math.PI * 1.5);
  ctx.stroke();
  ctx.lineWidth = 2 * scale;
  ctx.strokeStyle = "rgba(255, 255, 255, .7)";
  ctx.beginPath();
  ctx.ellipse(x, y, 12 * scale, 43 * scale, 0, front ? -Math.PI / 2 : Math.PI / 2, front ? 0 : Math.PI);
  ctx.stroke();
  ctx.restore();
}

/** Joint positions for each pose, around the body's middle, in floor units with y pointing down. */
function describePose(pose, gymnast, distance, poseClock, still) {
  const stride = Math.sin(distance / 17);
  switch (pose) {
    case "run":
      return {
        lean: 0.14,
        knees: [[3 + 7 * stride, 17], [3 - 7 * stride, 17]],
        feet: [[-1 + 13 * stride, 29 - 4 * Math.max(0, stride)], [-1 - 13 * stride, 29 - 4 * Math.max(0, -stride)]],
        elbows: [[-5 * stride, -2], [5 * stride, -2]],
        hands: [[-9 * stride + 2, 5], [9 * stride + 2, 5]]
      };
    case "tuck":
      return {
        lean: 0, head: [3, -17],
        knees: [[10, -3], [11, -1]], feet: [[4, 9], [5, 11]],
        elbows: [[6, -4], [7, -2]], hands: [[10, 4], [11, 6]]
      };
    case "layout":
      return {
        lean: 0,
        knees: [[-1, 17], [1, 17]], feet: [[-2, 30], [1, 30]],
        elbows: [[-3, -20], [3, -20]], hands: [[-4, -30], [4, -30]]
      };
    case "land":
    case "salute":
      return {
        lean: 0,
        knees: pose === "land" ? [[-6, 16], [6, 16]] : [[-2, 17], [2, 17]],
        feet: [[-5, 29], [5, 29]],
        elbows: [[-8, -19], [8, -19]], hands: [[-13, -27], [13, -27]]
      };
    case "wobble": {
      const sway = still ? 0.6 : Math.sin(poseClock / 55);
      return {
        lean: 0.12 * sway,
        knees: [[-4, 17], [4, 17]], feet: [[-6, 29], [6, 29]],
        elbows: [[-11, -10 + 6 * sway], [11, -10 - 6 * sway]], hands: [[-18, -12 + 10 * sway], [18, -12 - 10 * sway]]
      };
    }
    case "stumble":
      return {
        lean: -0.35, sit: 14,
        knees: [[9, 12], [11, 14]], feet: [[19, 18], [21, 20]],
        elbows: [[-9, 2], [9, 2]], hands: [[-13, 10], [13, 10]]
      };
    default:
      return {
        lean: 0,
        knees: [[-3, 17], [3, 17]], feet: [[-4, 29], [4, 29]],
        elbows: [[-6, -3], [6, -3]], hands: [[-7, 5], [7, 5]]
      };
  }
}

function limb(ctx, from, middle, to, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(from[0], from[1]);
  ctx.quadraticCurveTo(middle[0], middle[1], to[0], to[1]);
  ctx.stroke();
}

function drawGymnast(ctx, frame, snapshot, palette) {
  const { gymnast } = snapshot;
  const { scale, gymnastX, floorY, now, still } = frame;
  const shape = describePose(gymnast.pose, gymnast, snapshot.distance, now, still);
  const middleY = floorY - (gymnast.height + BODY_MIDDLE - (shape.sit ?? 0)) * scale;
  const shadowShare = Math.max(0.25, 1 - gymnast.height / 360);
  ctx.fillStyle = "rgba(40, 28, 66, " + (0.22 * shadowShare).toFixed(3) + ")";
  ctx.beginPath();
  ctx.ellipse(gymnastX, floorY + 4 * scale, 18 * scale * shadowShare, 4.5 * scale * shadowShare, 0, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.translate(gymnastX, middleY);
  ctx.scale(scale, scale);
  ctx.rotate((gymnast.angle * Math.PI) / 180 + shape.lean);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const head = shape.head ?? [0, -21];
  const shoulder = [0, -10];
  const hip = [0, 6];
  const [backKnee, frontKnee] = shape.knees;
  const [backFoot, frontFoot] = shape.feet;
  const [backElbow, frontElbow] = shape.elbows;
  const [backHand, frontHand] = shape.hands;

  limb(ctx, hip, backKnee, backFoot, 5, "#d9ad98");
  limb(ctx, shoulder, backElbow, backHand, 3.6, "#d9ad98");

  const sway = still ? 0 : Math.sin(now / 160) * 2;
  ctx.strokeStyle = palette.hair;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(head[0] - 6, head[1] - 4);
  ctx.quadraticCurveTo(head[0] - 15, head[1] - 2 + sway, head[0] - 17, head[1] + 9 + sway);
  ctx.stroke();

  ctx.fillStyle = palette.leotard;
  ctx.beginPath();
  ctx.moveTo(-6, -12);
  ctx.quadraticCurveTo(0, -14, 6, -12);
  ctx.lineTo(5, 3);
  ctx.quadraticCurveTo(3, 9, 0, 9);
  ctx.quadraticCurveTo(-3, 9, -5, 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, .6)";
  for (const [x, y] of [[-2, -7], [2, -3], [-1, 2]]) {
    starPath(ctx, x, y, 1.6, 0.7);
    ctx.fill();
  }
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.arc(0, -11, 1.8, 0, TAU);
  ctx.fill();

  limb(ctx, hip, frontKnee, frontFoot, 5, palette.skin);
  limb(ctx, shoulder, frontElbow, frontHand, 3.6, palette.skin);
  ctx.fillStyle = palette.skin;
  ctx.fillRect(head[0] - 2, head[1] + 4, 4, 6);
  ctx.beginPath();
  ctx.arc(head[0], head[1], 8, 0, TAU);
  ctx.fill();
  ctx.fillStyle = palette.hair;
  ctx.beginPath();
  ctx.arc(head[0] - 1, head[1] - 2, 8.4, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(head[0] - 5, head[1] - 7, 4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = palette.ribbon;
  ctx.beginPath();
  ctx.arc(head[0] - 7, head[1] - 4, 2.2, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#4a3352";
  ctx.beginPath();
  ctx.arc(head[0] + 3.6, head[1] + 0.5, 1.1, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#c46a86";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(head[0] + 3.2, head[1] + 3, 2, 0.1, Math.PI * 0.8);
  ctx.stroke();
  ctx.restore();

  if (gymnast.pose === "stumble") {
    ctx.fillStyle = "#ffd45e";
    for (let index = 0; index < 3; index += 1) {
      const turn = (still ? 0 : now / 220) + (index * TAU) / 3;
      starPath(ctx, gymnastX + Math.cos(turn) * 14 * scale, middleY - 30 * scale + Math.sin(turn) * 4 * scale, 4 * scale, 1.8 * scale);
      ctx.fill();
    }
  }
}

function drawRibbon(ctx, frame, trail, palette) {
  if (!Array.isArray(trail) || trail.length < 2) return;
  const { scale, gymnastX, floorY, distance, now, still } = frame;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = palette.ribbon;
  for (let index = 1; index < trail.length; index += 1) {
    const from = trail[index - 1];
    const to = trail[index];
    const share = index / trail.length;
    const wave = still ? 0 : Math.sin(now / 90 - index * 0.8) * 3 * scale * share;
    ctx.globalAlpha = 0.25 + 0.7 * share;
    ctx.lineWidth = (2 + 4 * share) * scale;
    ctx.beginPath();
    ctx.moveTo(gymnastX + (from.x - distance) * scale, floorY - from.height * scale + wave);
    ctx.lineTo(gymnastX + (to.x - distance) * scale, floorY - to.height * scale - wave);
    ctx.stroke();
  }
  ctx.restore();
}

function drawEffects(ctx, frame, effects) {
  const { scale, gymnastX, floorY, distance, now, still, width, height } = frame;
  for (const effect of effects ?? []) {
    const age = now - effect.bornAt;
    if (age < 0) continue;
    const x = gymnastX + (effect.x - distance) * scale;
    const y = floorY - effect.height * scale;
    if (effect.kind === "popup") {
      if (age > 1100) continue;
      const rise = still ? 0 : (age / 1100) * 34 * scale;
      ctx.globalAlpha = Math.max(0, 1 - age / 1100);
      ctx.font = "800 " + Math.round((effect.big ? 22 : 16) * scale) + "px 'Trebuchet MS', Verdana, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 4 * scale;
      ctx.strokeStyle = "rgba(60, 38, 90, .75)";
      ctx.strokeText(effect.text, x, y - rise);
      ctx.fillStyle = effect.color ?? "#fff4ce";
      ctx.fillText(effect.text, x, y - rise);
      ctx.globalAlpha = 1;
    } else if (still) {
      continue;
    } else if (effect.kind === "burst") {
      if (age > 650) continue;
      const share = age / 650;
      ctx.globalAlpha = 1 - share;
      ctx.fillStyle = effect.color ?? "#ffd45e";
      const count = effect.count ?? 8;
      for (let index = 0; index < count; index += 1) {
        const turn = (index * TAU) / count;
        const reach = (8 + share * (effect.reach ?? 30)) * scale;
        starPath(ctx, x + Math.cos(turn) * reach, y + Math.sin(turn) * reach, 4 * scale * (1 - share * 0.5), 1.8 * scale);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (effect.kind === "dust") {
      if (age > 380) continue;
      const share = age / 380;
      ctx.globalAlpha = 0.5 * (1 - share);
      ctx.fillStyle = "#ffffff";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(x + side * (8 + share * 18) * scale, floorY - 3 * scale, (3 + share * 4) * scale, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    } else if (effect.kind === "confetti") {
      if (age > 2600) continue;
      const colors = ["#e27aa8", "#ffd45e", "#8fbfe6", "#9be3c4", "#b9a5ec"];
      for (let index = 0; index < 70; index += 1) {
        const fall = ((age / 2600) * 1.1 + hash(index, 4) * 0.4) * height;
        const px = hash(index, 6) * width + Math.sin(age / 240 + index) * 10;
        ctx.globalAlpha = Math.max(0, 1 - age / 2600);
        ctx.fillStyle = colors[index % colors.length];
        ctx.save();
        ctx.translate(px, fall - height * 0.2);
        ctx.rotate(age / 200 + index);
        ctx.fillRect(-3, -1.5, 6, 3);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
  }
}

/**
 * Draws the arena. `frame` holds the canvas size in CSS pixels, the run `snapshot`, the
 * course `pieces` near the gymnast, the arena `theme`, the host's `effects` and ribbon `trail`,
 * the clock `now`, whether motion is reduced, the gymnast's `palette`, when the crowd last
 * cheered (`cheerAge`, or null), and whether to show the countdown (a lobby preview does not).
 */
export function drawTumbleArena(ctx, {
  width, height, snapshot, pieces = [], theme = "moonlit", effects = [], trail = [], now = 0,
  reducedMotion = false, palette = describeTumblePalette(), cheerAge = null, showCountdown = true
} = {}) {
  if (!ctx || !snapshot || !(width > 0) || !(height > 0)) return;
  const scenery = SCENERY[theme] ?? SCENERY.moonlit;
  const scale = height / TUMBLE_STAGE_UNITS;
  const baseFloor = height * 0.8;
  const reach = (snapshot.gymnast.height + 58 + 34) * scale;
  const lift = Math.max(0, reach - (baseFloor - 12));
  const frame = {
    width, height, scale, theme, now, still: reducedMotion === true, cheerAge,
    distance: snapshot.distance,
    floorY: baseFloor + lift,
    gymnastX: width * 0.26
  };
  const toScreen = (x) => frame.gymnastX + (x - snapshot.distance) * scale;

  ctx.save();
  drawSky(ctx, frame, scenery);
  drawStands(ctx, frame, scenery);
  drawFloor(ctx, frame, scenery);
  drawFinish(ctx, frame, toScreen(snapshot.length));
  for (const piece of pieces) {
    const x = toScreen(piece.x);
    if (piece.kind === "springboard") drawSpringboard(ctx, frame, piece, x);
    else if (piece.kind === "hurdle") drawHurdle(ctx, frame, piece, x);
    else if (piece.kind === "arch") drawArch(ctx, frame, piece, x);
    else if (piece.kind === "hoop") drawHoopHalf(ctx, frame, piece, x, frame.floorY - piece.height * scale, false);
  }
  for (const piece of pieces) {
    if (piece.kind === "star" && !piece.scored) drawStar(ctx, frame, piece, toScreen(piece.x), frame.floorY - piece.height * scale);
  }
  drawRibbon(ctx, frame, trail, palette);
  drawGymnast(ctx, frame, snapshot, palette);
  for (const piece of pieces) {
    if (piece.kind === "hoop") drawHoopHalf(ctx, frame, piece, toScreen(piece.x), frame.floorY - piece.height * scale, true);
  }
  drawEffects(ctx, frame, effects);
  if (showCountdown && snapshot.stage === "countdown" && snapshot.countdown) {
    ctx.font = "800 " + Math.round(76 * scale) + "px 'Trebuchet MS', Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 8 * scale;
    ctx.strokeStyle = "rgba(60, 38, 90, .7)";
    ctx.strokeText(String(snapshot.countdown), width / 2, height * 0.4);
    ctx.fillStyle = "#fff4ce";
    ctx.fillText(String(snapshot.countdown), width / 2, height * 0.4);
  }
  ctx.restore();
}
