import {
  describeBalance, describeHop, describeShade, getActivityGameAnswer, updateActivityGame
} from "../gameplay/activity-games/activityGames.js";

/**
 * The page side of the hands-on chapter games (see gameplay/activity-games). A game redraws itself
 * in place as the student plays, and reports each new state through `onStateChange` so the chapter
 * can draw it again after an answer. Answering goes through a button that carries
 * `data-chapter-answer`, like the answer buttons, so the chapter checks it the same way.
 *
 * Every game can be played with the keyboard alone, and every state is also given in words.
 */

const SVG_NS = "http://www.w3.org/2000/svg";
const BALANCE_ARM = 140;

function element(documentRef, tagName, className = "", text = null) {
  const node = documentRef.createElement(tagName);
  if (className) node.className = className;
  if (text !== null) node.textContent = text;
  return node;
}

function button(documentRef, className, text, label = null) {
  const node = element(documentRef, "button", className, text);
  node.type = "button";
  if (label) node.setAttribute("aria-label", label);
  return node;
}

function svgElement(documentRef, tagName, attributes = {}) {
  const node = documentRef.createElementNS(SVG_NS, tagName);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, String(value));
  return node;
}

/** Typing digits sets a number: "1" then "4" within a moment makes 14. `apply` says whether a value fits. */
function createDigitEntry(apply) {
  let buffer = "";
  let lastTime = Number.NEGATIVE_INFINITY;
  return (digit, time) => {
    if (!(time - lastTime < 1200)) buffer = "";
    lastTime = time;
    buffer = (buffer + digit).slice(-3);
    if (!apply(Number(buffer))) {
      buffer = digit;
      apply(Number(buffer));
    }
  };
}

/** Arrow, Page, Home and End keys for a slider, as steps or a jump to one end. */
function sliderKeyAction(key) {
  switch (key) {
    case "ArrowRight": case "ArrowUp": return { delta: 1 };
    case "ArrowLeft": case "ArrowDown": return { delta: -1 };
    case "PageUp": return { delta: 5 };
    case "PageDown": return { delta: -5 };
    case "Home": return { end: "minimum" };
    case "End": return { end: "maximum" };
    default: return null;
  }
}

function isPlainKey(event) {
  return !event.ctrlKey && !event.metaKey && !event.altKey && !event.isComposing;
}

function markTried(control, tried) {
  control.disabled = tried;
  if (tried) control.dataset.answerState = "tried";
  else delete control.dataset.answerState;
}

function createGameSection(documentRef, mode, label) {
  const section = element(documentRef, "section", "activity-game activity-game--" + mode);
  section.dataset.activityGame = mode;
  section.setAttribute("aria-label", label);
  return section;
}

function renderHopGame({ documentRef, game, state, hasTried, onStateChange }) {
  let current = state;
  const section = createGameSection(documentRef, "hop", "Firefly hop");

  const stones = element(documentRef, "ol", "hop-stones");
  stones.setAttribute("aria-hidden", "true");
  let targetValue = null;
  game.stones.forEach((stone, index) => {
    const item = element(documentRef, "li", "hop-stone");
    item.style.setProperty("--stone-index", String(index));
    if (stone.target) {
      item.dataset.stone = "target";
      targetValue = element(documentRef, "span", "hop-stone-value");
      item.append(element(documentRef, "span", "hop-firefly", "✦"), targetValue);
    } else {
      item.dataset.stone = "lit";
      item.append(element(documentRef, "span", "hop-stone-value", String(stone.value)));
    }
    stones.append(item);
  });

  // The number line is for pointers; the dial below gives the keyboard the same choices.
  const ruler = element(documentRef, "div", "hop-ruler");
  ruler.setAttribute("aria-hidden", "true");
  const ticks = [];
  for (let value = game.minimum; value <= game.maximum; value += 1) {
    const tick = element(documentRef, "span", "hop-tick", String(value));
    tick.dataset.hopValue = String(value);
    if (hasTried(value)) tick.dataset.tried = "true";
    ticks.push(tick);
    ruler.append(tick);
  }

  const controls = element(documentRef, "div", "activity-game-controls");
  const back = button(documentRef, "activity-game-step", "◀", "Move the landing spot back one");
  const dial = element(documentRef, "div", "activity-game-dial hop-dial");
  dial.tabIndex = 0;
  dial.dataset.gameFocus = "true";
  dial.setAttribute("role", "slider");
  dial.setAttribute("aria-label", "Firefly landing number");
  dial.setAttribute("aria-valuemin", String(game.minimum));
  dial.setAttribute("aria-valuemax", String(game.maximum));
  const forward = button(documentRef, "activity-game-step", "▶", "Move the landing spot forward one");
  const hop = button(documentRef, "activity-game-submit");
  controls.append(back, dial, forward, hop);

  const status = element(documentRef, "p", "activity-game-status");
  section.append(stones, ruler, controls, status);

  function update() {
    const value = current.value;
    const tried = hasTried(value);
    targetValue.textContent = String(value);
    dial.textContent = String(value);
    dial.setAttribute("aria-valuenow", String(value));
    dial.setAttribute("aria-valuetext", "Land on " + value + (tried ? ", already tried" : ""));
    for (const tick of ticks) tick.dataset.selected = String(Number(tick.dataset.hopValue) === value);
    // On a narrow screen the number line scrolls; keep the chosen number in the middle of it.
    const selected = ticks[value - game.minimum];
    if (selected && ruler.scrollWidth > ruler.clientWidth) {
      ruler.scrollLeft = selected.offsetLeft - (ruler.clientWidth - selected.offsetWidth) / 2;
    }
    section.dataset.hopValue = String(value);
    hop.dataset.chapterAnswer = String(value);
    markTried(hop, tried);
    hop.textContent = tried ? "Tried " + value + " ✕" : "Hop to " + value + "!";
    hop.setAttribute("aria-label", tried ? "Already tried " + value : "Hop the firefly to " + value);
    status.textContent = describeHop(game, current)
      + (tried ? " You tried that stone already, so choose another one." : "");
  }

  function apply(action) {
    const next = updateActivityGame(game, current, action);
    if (next === current) return next.value === action.value;
    current = next;
    onStateChange(current);
    update();
    return true;
  }

  const digits = createDigitEntry((value) => value >= game.minimum && value <= game.maximum
    && apply({ type: "hop/set", value }));
  back.addEventListener("click", () => apply({ type: "hop/move", delta: -1 }));
  forward.addEventListener("click", () => apply({ type: "hop/move", delta: 1 }));
  ruler.addEventListener("click", (event) => {
    const tick = event.target?.closest?.("[data-hop-value]");
    if (tick) apply({ type: "hop/set", value: Number(tick.dataset.hopValue) });
  });
  dial.addEventListener("keydown", (event) => {
    if (!isPlainKey(event)) return;
    const step = sliderKeyAction(event.key);
    if (step) {
      event.preventDefault();
      apply(step.end ? { type: "hop/set", value: game[step.end] } : { type: "hop/move", delta: step.delta });
    } else if (/^\d$/.test(event.key)) {
      // Typed digits set the landing number, and never reach the answer or dock shortcuts.
      event.preventDefault();
      digits(event.key, event.timeStamp);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!hop.disabled) hop.click();
    }
  });
  update();
  return section;
}

function renderShadeGame({ documentRef, game, state, hasTried, onStateChange }) {
  let current = state;
  const section = createGameSection(documentRef, "shade", "Fraction ribbon");

  if (game.reference) {
    const row = element(documentRef, "div", "shade-row shade-row--reference");
    row.append(element(documentRef, "p", "shade-label",
      "Starting amount: " + game.reference.numerator + "/" + game.reference.denominator));
    const reference = element(documentRef, "div", "shade-ribbon is-reference");
    reference.setAttribute("role", "img");
    reference.setAttribute("aria-label", game.reference.numerator + " of " + game.reference.denominator
      + " equal parts are shaded.");
    reference.style.setProperty("--parts", String(game.reference.denominator));
    for (let index = 0; index < game.reference.denominator; index += 1) {
      const part = element(documentRef, "span", index < game.reference.numerator ? "shade-part is-shaded" : "shade-part");
      part.setAttribute("aria-hidden", "true");
      reference.append(part);
    }
    row.append(reference);
    section.append(row);
  }

  const row = element(documentRef, "div", "shade-row");
  row.append(element(documentRef, "p", "shade-label",
    "Your " + (game.reference ? "harmony" : "moonstone") + " ribbon: " + game.parts + " equal parts"));
  const ribbon = element(documentRef, "div", "shade-ribbon");
  ribbon.tabIndex = 0;
  ribbon.dataset.gameFocus = "true";
  ribbon.setAttribute("role", "slider");
  ribbon.setAttribute("aria-label", "Shaded parts of the ribbon");
  ribbon.setAttribute("aria-valuemin", "0");
  ribbon.setAttribute("aria-valuemax", String(game.parts));
  ribbon.style.setProperty("--parts", String(game.parts));
  const parts = [];
  for (let index = 0; index < game.parts; index += 1) {
    const part = element(documentRef, "span", "shade-part");
    part.dataset.partIndex = String(index);
    parts.push(part);
    ribbon.append(part);
  }
  row.append(ribbon);

  const controls = element(documentRef, "div", "activity-game-controls");
  const less = button(documentRef, "activity-game-step", "−", "Shade one part less");
  const readout = element(documentRef, "p", "activity-game-dial shade-readout");
  readout.setAttribute("aria-hidden", "true");
  const more = button(documentRef, "activity-game-step", "+", "Shade one part more");
  const check = button(documentRef, "activity-game-submit");
  controls.append(less, readout, more, check);
  const status = element(documentRef, "p", "activity-game-status");
  section.append(row, controls, status);

  function update() {
    const answer = getActivityGameAnswer(game, current);
    const tried = answer !== null && hasTried(answer);
    parts.forEach((part, index) => part.classList.toggle("is-shaded", index < current.shaded));
    readout.textContent = current.shaded + "/" + game.parts;
    ribbon.setAttribute("aria-valuenow", String(current.shaded));
    ribbon.setAttribute("aria-valuetext", current.shaded + " of " + game.parts + " parts shaded");
    section.dataset.shaded = String(current.shaded);
    if (answer === null) {
      delete check.dataset.chapterAnswer;
      check.disabled = true;
      delete check.dataset.answerState;
      check.textContent = "Shade a part first";
      check.removeAttribute("aria-label");
    } else {
      check.dataset.chapterAnswer = answer;
      markTried(check, tried);
      check.textContent = tried ? "Tried " + answer + " ✕" : "Check " + answer;
      check.setAttribute("aria-label", tried ? "Already tried " + answer : "Check " + answer);
    }
    status.textContent = describeShade(game, current) + "."
      + (tried ? " You tried that amount already, so change the shading." : "");
  }

  function apply(action) {
    const next = updateActivityGame(game, current, action);
    if (next === current) return next.shaded === action.count;
    current = next;
    onStateChange(current);
    update();
    return true;
  }

  // A tap shades the ribbon up to that part; tapping the last shaded part again unshades it.
  // Dragging along the ribbon shades as far as the pointer goes.
  let dragging = false;
  function partAt(event) {
    for (const part of parts) {
      const box = part.getBoundingClientRect();
      if (event.clientX >= box.left && event.clientX <= box.right) return Number(part.dataset.partIndex);
    }
    return null;
  }
  ribbon.addEventListener("pointerdown", (event) => {
    const index = partAt(event);
    if (index === null) return;
    event.preventDefault();
    dragging = true;
    ribbon.setPointerCapture?.(event.pointerId);
    apply({ type: "shade/set", count: current.shaded === index + 1 ? index : index + 1 });
  });
  ribbon.addEventListener("pointermove", (event) => {
    if (!dragging) return;
    const index = partAt(event);
    if (index !== null) apply({ type: "shade/set", count: index + 1 });
  });
  const stopDragging = () => { dragging = false; };
  ribbon.addEventListener("pointerup", stopDragging);
  ribbon.addEventListener("pointercancel", stopDragging);

  const digits = createDigitEntry((count) => count <= game.parts && apply({ type: "shade/set", count }));
  less.addEventListener("click", () => apply({ type: "shade/step", delta: -1 }));
  more.addEventListener("click", () => apply({ type: "shade/step", delta: 1 }));
  ribbon.addEventListener("keydown", (event) => {
    if (!isPlainKey(event)) return;
    const step = sliderKeyAction(event.key);
    if (step) {
      event.preventDefault();
      apply(step.end
        ? { type: "shade/set", count: step.end === "minimum" ? 0 : game.parts }
        : { type: "shade/step", delta: step.delta });
    } else if (/^\d$/.test(event.key)) {
      event.preventDefault();
      digits(event.key, event.timeStamp);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!check.disabled) check.click();
    }
  });
  update();
  return section;
}

function weightHeight(grams) {
  return grams >= 200 ? 22 : grams >= 100 ? 19 : grams >= 50 ? 16 : 13;
}

function drawBalanceScene(documentRef) {
  const svg = svgElement(documentRef, "svg", {
    class: "balance-scene", viewBox: "0 0 420 236", "aria-hidden": "true", focusable: "false"
  });
  const stand = svgElement(documentRef, "g", { class: "balance-stand" });
  stand.append(
    svgElement(documentRef, "path", { d: "M160 224 Q210 196 260 224 Z", class: "balance-base" }),
    svgElement(documentRef, "rect", { x: 204, y: 60, width: 12, height: 150, rx: 5, class: "balance-post" }),
    svgElement(documentRef, "circle", { cx: 210, cy: 46, r: 9, class: "balance-crown" })
  );
  const beam = svgElement(documentRef, "g", { class: "balance-beam" });
  beam.append(
    svgElement(documentRef, "rect", { x: 66, y: 55, width: 288, height: 10, rx: 5, class: "balance-arm" }),
    svgElement(documentRef, "circle", { cx: 210, cy: 60, r: 8, class: "balance-pivot" })
  );
  function pan(side, centerX) {
    const group = svgElement(documentRef, "g", { class: "balance-pan balance-pan--" + side });
    group.append(
      svgElement(documentRef, "path", {
        d: "M" + centerX + " 62 L" + (centerX - 46) + " 150 M" + centerX + " 62 L" + (centerX + 46) + " 150",
        class: "balance-string"
      }),
      svgElement(documentRef, "path", {
        d: "M" + (centerX - 58) + " 150 Q" + centerX + " 178 " + (centerX + 58) + " 150 Z", class: "balance-dish"
      })
    );
    const load = svgElement(documentRef, "g", { class: "balance-load" });
    group.append(load);
    return { group, load, centerX };
  }
  const objectPan = pan("object", 70);
  const weightPan = pan("weights", 350);
  // The mystery object: a ribboned treasure box with a question mark.
  objectPan.load.append(
    svgElement(documentRef, "rect", { x: 44, y: 110, width: 52, height: 40, rx: 7, class: "balance-object" }),
    svgElement(documentRef, "rect", { x: 66, y: 110, width: 8, height: 40, class: "balance-object-ribbon" }),
    svgElement(documentRef, "path", { d: "M70 110 q-14 -16 -18 -2 q4 6 18 2 q14 4 18 -2 q-4 -14 -18 2Z", class: "balance-object-bow" })
  );
  const mark = svgElement(documentRef, "text", { x: 70, y: 138, "text-anchor": "middle", class: "balance-object-mark" });
  mark.textContent = "?";
  objectPan.load.append(mark);
  svg.append(stand, objectPan.group, weightPan.group, beam);
  return { svg, beam, objectPan, weightPan };
}

function drawPanWeights(documentRef, load, centerX, pan) {
  load.replaceChildren();
  const perRow = 4;
  let rowBottom = 150;
  for (let start = 0; start < pan.length; start += perRow) {
    const row = pan.slice(start, start + perRow);
    const height = Math.max(...row.map(weightHeight));
    const width = 26;
    const left = centerX - (row.length * (width + 3) - 3) / 2;
    row.forEach((grams, index) => {
      const weightHeightValue = weightHeight(grams);
      const x = left + index * (width + 3);
      const y = rowBottom - weightHeightValue;
      load.append(svgElement(documentRef, "rect", {
        x, y, width, height: weightHeightValue, rx: 4, class: "balance-weight-shape", "data-grams": grams
      }));
      const label = svgElement(documentRef, "text", {
        x: x + width / 2, y: y + weightHeightValue / 2 + 3.5, "text-anchor": "middle", class: "balance-weight-label"
      });
      label.textContent = String(grams);
      load.append(label);
    });
    rowBottom -= height + 2;
  }
}

function renderBalanceGame({ documentRef, game, state, onStateChange, renderChoices }) {
  let current = state;
  const section = createGameSection(documentRef, "balance", "Treasure balance");
  const scene = drawBalanceScene(documentRef);
  const sceneFrame = element(documentRef, "div", "balance-frame");
  sceneFrame.append(scene.svg);

  const objectLine = element(documentRef, "p", "balance-object-line");
  const objectLabel = element(documentRef, "strong", "", "Object pan: ");
  objectLine.append(objectLabel, documentRef.createTextNode(game.object + ", mass unknown"));

  const panGroup = element(documentRef, "div", "balance-shelf");
  const panHeading = element(documentRef, "p", "balance-shelf-label", "Weight pan");
  const panList = element(documentRef, "div", "balance-shelf-items");
  panList.setAttribute("role", "group");
  panList.setAttribute("aria-label", "Weights on the pan");
  panGroup.append(panHeading, panList);

  const trayGroup = element(documentRef, "div", "balance-shelf balance-shelf--tray");
  const trayHeading = element(documentRef, "p", "balance-shelf-label", "Weight tray");
  const trayList = element(documentRef, "div", "balance-shelf-items");
  trayList.setAttribute("role", "group");
  trayList.setAttribute("aria-label", "Weight tray");
  const trayButtons = game.weights.map((grams, index) => {
    const control = button(documentRef, "balance-weight", grams + " g", "Put a " + grams + " g weight on the pan");
    control.dataset.balanceAdd = String(grams);
    control.style.setProperty("--weight-size", String(weightHeight(grams)));
    if (index === 0) control.dataset.gameFocus = "true";
    control.addEventListener("click", () => apply({ type: "balance/add", grams }));
    return control;
  });
  trayList.append(...trayButtons);
  trayGroup.append(trayHeading, trayList);

  const status = element(documentRef, "p", "activity-game-status balance-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");

  const answers = element(documentRef, "div", "balance-answers");
  answers.append(element(documentRef, "p", "balance-answers-prompt",
    "The beam is level! Add up the weights on the pan. How heavy is the object?"));
  answers.append(renderChoices(game.choices));

  section.append(sceneFrame, objectLine, panGroup, trayGroup, status, answers);

  function update(focusAfterRemoving = null) {
    const view = describeBalance(game, current);
    // The beam turns about its pivot; each pan hangs from its end of the beam, so it moves with it.
    const radians = (-view.angleDegrees * Math.PI) / 180;
    scene.beam.style.transform = "rotate(" + (-view.angleDegrees) + "deg)";
    const objectEnd = { x: -BALANCE_ARM * Math.cos(radians) + BALANCE_ARM, y: -BALANCE_ARM * Math.sin(radians) };
    const weightEnd = { x: BALANCE_ARM * Math.cos(radians) - BALANCE_ARM, y: BALANCE_ARM * Math.sin(radians) };
    scene.objectPan.group.style.transform = "translate(" + objectEnd.x.toFixed(2) + "px, " + objectEnd.y.toFixed(2) + "px)";
    scene.weightPan.group.style.transform = "translate(" + weightEnd.x.toFixed(2) + "px, " + weightEnd.y.toFixed(2) + "px)";
    drawPanWeights(documentRef, scene.weightPan.load, scene.weightPan.centerX, current.pan);
    section.dataset.balance = view.heavierSide;

    panList.replaceChildren();
    if (current.pan.length === 0) {
      panList.append(element(documentRef, "span", "balance-empty", "No weights yet"));
    }
    current.pan.forEach((grams, index) => {
      const control = button(documentRef, "balance-weight is-on-pan", grams + " g ✕",
        "Take the " + grams + " g weight off the pan");
      control.dataset.balanceRemove = String(index);
      control.style.setProperty("--weight-size", String(weightHeight(grams)));
      control.addEventListener("click", () => apply({ type: "balance/remove", index }, index));
      panList.append(control);
    });
    for (const control of trayButtons) control.disabled = view.full;
    trayHeading.textContent = view.full ? "Weight tray (the pan is full)" : "Weight tray";
    status.textContent = view.message;
    answers.hidden = !view.level;
    if (focusAfterRemoving !== null) {
      const next = panList.querySelectorAll("[data-balance-remove]")[Math.min(focusAfterRemoving, current.pan.length - 1)];
      (next ?? trayButtons.find((control) => !control.disabled))?.focus?.();
    }
  }

  function apply(action, removedIndex = null) {
    const next = updateActivityGame(game, current, action);
    if (next === current) return;
    current = next;
    onStateChange(current);
    update(removedIndex);
  }
  update();
  return section;
}

function renderSortGame({ documentRef, game, hasTried, numbered }) {
  const section = createGameSection(documentRef, "sort", "Sorting baskets");
  const token = element(documentRef, "div", "sort-token");
  token.setAttribute("aria-hidden", "true");
  token.append(element(documentRef, "span", "sort-token-symbol", game.token.symbol),
    element(documentRef, "strong", "sort-token-text", game.token.text));
  if (game.token.detail) token.append(element(documentRef, "small", "sort-token-detail", game.token.detail));
  const tokenRow = element(documentRef, "div", "sort-token-row");
  tokenRow.append(token);

  const baskets = element(documentRef, "div", "sort-baskets");
  baskets.setAttribute("role", "group");
  baskets.setAttribute("aria-label", "Baskets");
  baskets.style.setProperty("--basket-count", String(game.baskets.length));
  const basketButtons = game.baskets.map((basket, index) => {
    const tried = hasTried(basket.answer);
    const control = button(documentRef, "sort-basket");
    control.dataset.chapterAnswer = basket.answer;
    markTried(control, tried);
    if (numbered) control.append(element(documentRef, "kbd", "sort-basket-key", String(index + 1)));
    const icon = element(documentRef, "span", "sort-basket-icon", basket.icon);
    icon.setAttribute("aria-hidden", "true");
    control.append(icon, element(documentRef, "strong", "sort-basket-title", basket.title));
    if (basket.detail) control.append(element(documentRef, "small", "sort-basket-detail", basket.detail));
    if (tried) control.append(element(documentRef, "small", "sort-basket-tried", "✕ tried"));
    control.setAttribute("aria-label", (numbered ? "Choice " + (index + 1) + ", basket " : "Basket ")
      + basket.title + (basket.detail ? ", " + basket.detail : "") + (tried ? ", already tried" : ""));
    baskets.append(control);
    return control;
  });
  section.append(tokenRow, baskets);

  // Dragging the card is a shortcut for pressing a basket; it ends in the same click.
  let drag = null;
  function basketAt(event) {
    return basketButtons.find((control) => {
      const box = control.getBoundingClientRect();
      return !control.disabled && event.clientX >= box.left && event.clientX <= box.right
        && event.clientY >= box.top && event.clientY <= box.bottom;
    }) ?? null;
  }
  function highlight(target) {
    for (const control of basketButtons) control.classList.toggle("is-drop-target", control === target);
  }
  token.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    token.setPointerCapture?.(event.pointerId);
    drag = { x: event.clientX, y: event.clientY };
    token.classList.add("is-dragging");
  });
  token.addEventListener("pointermove", (event) => {
    if (!drag) return;
    token.style.transform = "translate(" + (event.clientX - drag.x) + "px, " + (event.clientY - drag.y) + "px) rotate(-4deg)";
    highlight(basketAt(event));
  });
  function finish(event, dropped) {
    if (!drag) return;
    drag = null;
    token.classList.remove("is-dragging");
    const target = dropped ? basketAt(event) : null;
    highlight(null);
    token.style.transform = "";
    target?.click();
  }
  token.addEventListener("pointerup", (event) => finish(event, true));
  token.addEventListener("pointercancel", (event) => finish(event, false));
  return section;
}

/**
 * Draw a hands-on game for the chapter question.
 * - `hasTried(answer)` says whether an answer was already given, so it is marked and cannot be repeated.
 * - `onStateChange(state)` receives each new game state.
 * - `renderChoices(choices)` draws answer buttons, for a game that ends with a choice (the balance).
 * - `numbered` puts the 1–4 keys on the sorting baskets.
 */
export function renderActivityGame({
  documentRef, game, state, hasTried = () => false, onStateChange = () => {}, renderChoices, numbered = false
}) {
  const options = { documentRef, game, state, hasTried, onStateChange, renderChoices, numbered };
  switch (game?.mode) {
    case "hop": return renderHopGame(options);
    case "shade": return renderShadeGame(options);
    case "balance": return renderBalanceGame(options);
    case "sort": return renderSortGame(options);
    default: throw new TypeError("renderActivityGame requires an activity game.");
  }
}
