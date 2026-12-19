/**
 * The gymnast figure shared by Starlight Tumble and the Gymnastics Studio: joint positions for
 * each pose, the drawing itself, and small pose icons for buttons. Presentation only.
 *
 * Poses are drawn around the body's middle, in figure units with y pointing down and the
 * gymnast facing +x; the feet of a standing pose rest 29 units below the middle.
 */

export const GYMNAST_BODY_MIDDLE = 29;
const TAU = Math.PI * 2;

/** How high each jumping pose rises at its peak, in figure units. */
export const GYMNAST_JUMP_HEIGHTS = Object.freeze({ star: 26, leap: 30, tuck: 36 });

export function starPath(ctx, x, y, outer, inner, rotation = -Math.PI / 2) {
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

/**
 * Joint positions for a pose. `stride` (-1 to 1) swings the running legs, `clock` drives the
 * wobble, and `still` holds it in place for reduced motion.
 */
export function describeGymnastPose(pose, { stride = 0, clock = 0, still = false } = {}) {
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
    case "star":
      return {
        lean: 0,
        knees: [[-7, 16], [7, 16]], feet: [[-14, 28], [14, 28]],
        elbows: [[-11, -17], [11, -17]], hands: [[-19, -27], [19, -27]]
      };
    case "arabesque":
      return {
        lean: 0.2,
        knees: [[-13, 9], [1, 17]], feet: [[-27, 3], [1, 29]],
        elbows: [[-9, -15], [9, -14]], hands: [[-16, -21], [18, -19]]
      };
    case "leap":
      return {
        lean: -0.04,
        knees: [[-12, 12], [12, 10]], feet: [[-26, 14], [26, 11]],
        elbows: [[-10, -14], [10, -14]], hands: [[-18, -18], [18, -18]]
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
      const sway = still ? 0.6 : Math.sin(clock / 55);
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

/**
 * Draws the gymnast standing on `floorY` at `x`, `lift` figure units above the floor, turned
 * by `angle` degrees. `facing` -1 mirrors the figure to face left. `palette` holds leotard,
 * ribbon, skin, hair and accent colors, and may set `backSkin` for the far limbs and `glow`
 * for a soft halo. Returns where the body's middle was drawn, in canvas pixels.
 */
export function drawGymnastFigure(ctx, {
  x, floorY, scale, lift = 0, angle = 0, pose = "ready", palette, now = 0, still = false, stride = 0, facing = 1
}) {
  const shape = describeGymnastPose(pose, { stride, clock: now, still });
  const middleY = floorY - (lift + GYMNAST_BODY_MIDDLE - (shape.sit ?? 0)) * scale;
  const shadowShare = Math.max(0.25, 1 - lift / 360);
  ctx.fillStyle = "rgba(40, 28, 66, " + (0.22 * shadowShare).toFixed(3) + ")";
  ctx.beginPath();
  ctx.ellipse(x, floorY + 4 * scale, 18 * scale * shadowShare, 4.5 * scale * shadowShare, 0, 0, TAU);
  ctx.fill();

  ctx.save();
  ctx.translate(x, middleY);
  ctx.scale(scale * facing, scale);
  ctx.rotate((angle * Math.PI) / 180 + shape.lean);
  if (palette.glow) {
    ctx.shadowColor = palette.glow;
    ctx.shadowBlur = 14;
  }
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const head = shape.head ?? [0, -21];
  const shoulder = [0, -10];
  const hip = [0, 6];
  const [backKnee, frontKnee] = shape.knees;
  const [backFoot, frontFoot] = shape.feet;
  const [backElbow, frontElbow] = shape.elbows;
  const [backHand, frontHand] = shape.hands;
  const backSkin = palette.backSkin ?? "#d9ad98";

  limb(ctx, hip, backKnee, backFoot, 5, backSkin);
  limb(ctx, shoulder, backElbow, backHand, 3.6, backSkin);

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
  const glowBlur = ctx.shadowBlur;
  ctx.shadowBlur = 0;
  ctx.fillStyle = "rgba(255, 255, 255, .6)";
  for (const [px, py] of [[-2, -7], [2, -3], [-1, 2]]) {
    starPath(ctx, px, py, 1.6, 0.7);
    ctx.fill();
  }
  ctx.shadowBlur = glowBlur;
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
  return Object.freeze({ middleY });
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

/**
 * A small SVG picture of a pose for a button, drawn from the same joints as the figure. It is
 * decorative: the button around it names the pose.
 */
export function createGymnastPoseIconMarkup(pose) {
  const shape = describeGymnastPose(pose, { still: true });
  const lift = GYMNAST_JUMP_HEIGHTS[pose] ? 6 : 0;
  const rotate = round1((shape.lean * 180) / Math.PI);
  // A tuck curls up small, so its icon is drawn larger to read as well as the others at button size.
  const zoom = pose === "tuck" ? 1.3 : 1;
  const head = shape.head ?? [0, -21];
  const curve = (from, middle, to) => "M" + from.join(" ") + " Q" + middle.join(" ") + " " + to.join(" ");
  // The far arm and leg go behind the body and the near ones in front, so a tuck still shows its knees.
  const limbs = (side) => curve([0, 6], shape.knees[side], shape.feet[side]) + " "
    + curve([0, -10], shape.elbows[side], shape.hands[side]);
  const floor = lift ? '<path class="pose-icon-floor" d="M-20 35 H20" />' : '<path class="pose-icon-floor" d="M-24 31 H24" />';
  return '<svg class="pose-icon" viewBox="-34 -38 68 76" aria-hidden="true" focusable="false">'
    + floor
    + '<g transform="translate(0 ' + (-lift) + ') rotate(' + rotate + ')' + (zoom === 1 ? "" : " scale(" + zoom + ")") + '">'
    + '<path class="pose-icon-limbs pose-icon-far" d="' + limbs(0) + '" />'
    + '<path class="pose-icon-body" d="M-6 -12 Q0 -14 6 -12 L5 3 Q3 9 0 9 Q-3 9 -5 3 Z" />'
    + '<path class="pose-icon-limbs" d="' + limbs(1) + '" />'
    + '<circle class="pose-icon-head" cx="' + head[0] + '" cy="' + head[1] + '" r="7.5" />'
    + "</g></svg>";
}
