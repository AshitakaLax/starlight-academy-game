import {
  describeTumbleCheer, describeTumbleMedal, describeTumbleTrick, TUMBLE_MEDALS
} from "../gameplay/gymnastics/tumbleArcadeCatalog.js";
import {
  describeTumblePalette, drawTumbleArena, getTumbleHandPoint, TUMBLE_STAGE_UNITS
} from "../rendering/scenes/drawTumbleArena.js";

/** Keys that work the tumble pad while it has focus. */
const PAD_KEYS = new Set([" ", "Spacebar", "Enter", "ArrowUp", "w", "W"]);
const NUMBER = new Intl.NumberFormat("en-US");
const REACTION_MS = 900;
const TRAIL_LENGTH = 12;
const TRAIL_SPACING_MS = 24;
const EFFECT_LIFETIME_MS = 2600;

const TEMPLATE = `
  <div class="tumble-hud" data-tumble-hud hidden>
    <div class="tumble-hud-item"><span>Score</span><strong data-tumble-score>0</strong></div>
    <div class="tumble-hud-item"><span>Combo</span><strong data-tumble-combo>×1</strong></div>
    <div class="tumble-hud-item"><span>Stars</span><strong data-tumble-stars>0</strong></div>
    <div class="tumble-hud-progress">
      <span id="tumble-progress-label">To the finish ribbon</span>
      <div class="tumble-progress-track" role="progressbar" aria-labelledby="tumble-progress-label"
        aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-tumble-progress><span data-tumble-progress-fill></span></div>
    </div>
  </div>
  <div class="tumble-stage-wrap">
    <button class="tumble-stage" type="button" data-tumble-pad aria-label="Tumble pad" aria-describedby="tumble-controls-help" disabled>
      <canvas class="tumble-canvas" data-tumble-canvas aria-hidden="true"></canvas>
    </button>
    <div class="tumble-paused" data-tumble-paused hidden>
      <p><strong>Paused</strong> The floor will wait for you.</p>
      <button class="wardrobe-primary-action" type="button" data-tumble-action="resume">Resume</button>
    </div>
  </div>
  <div class="tumble-cheer">
    <div class="tumble-cheer-companion" data-tumble-companion aria-hidden="true"></div>
    <p class="tumble-cheer-line" data-tumble-cheer role="status" aria-live="polite"></p>
  </div>
  <div class="tumble-play-actions" data-tumble-play-actions hidden>
    <p id="tumble-controls-help" class="tumble-help">Press Space, Enter or the up arrow, or click or tap the floor, to jump. Hold to flip, and let go before you land. Press P to pause.</p>
    <div class="tumble-play-buttons">
      <button class="wardrobe-secondary-action" type="button" data-tumble-action="pause">Pause</button>
      <button class="wardrobe-secondary-action" type="button" data-tumble-action="leave">Leave this run</button>
    </div>
  </div>
  <div class="tumble-lobby" data-tumble-lobby>
    <ol class="tumble-howto" aria-label="How to play">
      <li><span class="tumble-howto-icon" aria-hidden="true">⤴</span><span><strong>Press</strong> to jump over the star cushions. Stay on the floor under ribbon arches.</span></li>
      <li><span class="tumble-howto-icon" aria-hidden="true">↻</span><span><strong>Hold</strong> to flip. A springboard bounces you high: hold longer for a double!</span></li>
      <li><span class="tumble-howto-icon" aria-hidden="true">✦</span><span><strong>Let go</strong> before you land to stick it. Flips over cushions, springboards and hoops build a combo.</span></li>
    </ol>
    <div class="tumble-arenas" data-tumble-arenas role="group" aria-label="Choose an arena"></div>
    <div class="tumble-lobby-actions">
      <button class="wardrobe-primary-action" type="button" data-tumble-action="start">Start tumbling</button>
      <p class="tumble-totals" data-tumble-totals></p>
    </div>
  </div>
  <section class="tumble-results" data-tumble-results hidden aria-labelledby="tumble-results-title"></section>
`;

function formatPoints(value) {
  return NUMBER.format(Math.max(0, Math.round(value)));
}

/**
 * The Starlight Tumble panel: arena choice, the run with its pad and live counters, and the
 * results card. It drives the run's clock with animation frames, draws through the rendering
 * layer, and records each finished run through the service. Every essential number and
 * instruction is text in the panel; the canvas only shows them.
 */
export function createTumbleArcadeView({
  root, documentRef = globalThis.document, windowRef = globalThis.window, service, audioService = null,
  getCompanion = () => null, getPalette = () => describeTumblePalette(), isReducedMotion = () => false,
  onExit = () => {}
} = {}) {
  if (!root || typeof root.querySelector !== "function") throw new TypeError("createTumbleArcadeView requires a panel element.");
  if (!service || typeof service.getSnapshot !== "function" || typeof service.createRun !== "function"
      || typeof service.recordRun !== "function") {
    throw new TypeError("createTumbleArcadeView requires the tumble arcade service.");
  }
  const body = root.querySelector("[data-tumble-body]");
  if (!body) throw new Error("The tumble panel needs a [data-tumble-body] element.");
  body.innerHTML = TEMPLATE;
  const find = (selector) => body.querySelector(selector);
  const refs = {
    hud: find("[data-tumble-hud]"),
    score: find("[data-tumble-score]"),
    combo: find("[data-tumble-combo]"),
    stars: find("[data-tumble-stars]"),
    progress: find("[data-tumble-progress]"),
    progressFill: find("[data-tumble-progress-fill]"),
    pad: find("[data-tumble-pad]"),
    canvas: find("[data-tumble-canvas]"),
    paused: find("[data-tumble-paused]"),
    resume: find('[data-tumble-action="resume"]'),
    companion: find("[data-tumble-companion]"),
    cheer: find("[data-tumble-cheer]"),
    playActions: find("[data-tumble-play-actions]"),
    pause: find('[data-tumble-action="pause"]'),
    lobby: find("[data-tumble-lobby]"),
    arenas: find("[data-tumble-arenas]"),
    start: find('[data-tumble-action="start"]'),
    totals: find("[data-tumble-totals]"),
    results: find("[data-tumble-results]")
  };

  let visible = false;
  let disposed = false;
  let mode = "lobby";
  let paused = false;
  let selectedArenaId = null;
  let run = null;
  let runArena = null;
  let preview = null;
  let snapshot = null;
  let outcome = null;
  let effects = [];
  let trail = [];
  let lastTrailAt = -Infinity;
  let lastFrameAt = null;
  let frameRequest = null;
  let activePointer = null;
  let padHeld = false;
  let cheerTurn = 0;
  let springCheers = 0;
  let finishCheer = "";
  let reaction = { kind: "idle", until: 0 };
  let shownReaction = null;
  let crowdCheerAt = null;
  const hud = { score: null, combo: null, stars: null, progress: null };

  const now = () => windowRef?.performance?.now?.() ?? globalThis.performance?.now?.() ?? Date.now();
  const sfx = (id) => { try { audioService?.playSfx?.(id); } catch {} };

  function companionName() {
    try { return getCompanion()?.name ?? null; } catch { return null; }
  }

  function cheerLine(event, details = {}) {
    cheerTurn += 1;
    return describeTumbleCheer({ event, name: companionName(), turn: cheerTurn, ...details });
  }

  function setCheer(text) {
    if (refs.cheer.textContent !== text) refs.cheer.textContent = text;
  }

  function react(kind) {
    reaction = { kind, until: now() + REACTION_MS };
    renderCompanion();
  }

  function renderCompanion() {
    const kind = now() < reaction.until ? reaction.kind : "idle";
    const companion = (() => { try { return getCompanion(); } catch { return null; } })();
    const key = (companion?.name ?? "owl") + ":" + kind;
    if (key === shownReaction) return;
    shownReaction = key;
    if (companion && typeof companion.markup === "function") {
      refs.companion.dataset.species = companion.species ?? "pet";
      refs.companion.innerHTML = companion.markup(kind);
    } else {
      refs.companion.dataset.species = "owl";
      refs.companion.textContent = "🦉";
    }
    refs.companion.dataset.reaction = kind;
  }

  function arenas() {
    return service.getSnapshot().arenas;
  }

  function selectedArena() {
    const list = arenas();
    const chosen = list.find((arena) => arena.id === selectedArenaId && arena.unlocked);
    if (chosen) return chosen;
    const fallback = [...list].reverse().find((arena) => arena.unlocked) ?? list[0];
    selectedArenaId = fallback?.id ?? null;
    return fallback;
  }

  /** The run the lobby shows is the next run itself, so the floor you see is the floor you play. */
  function getPreview() {
    const arena = selectedArena();
    if (!arena?.unlocked) return null;
    if (!preview || preview.arenaId !== arena.id || preview.runs !== arena.progress.runs) {
      preview = { arenaId: arena.id, runs: arena.progress.runs, run: service.createRun(arena.id), arena };
    }
    return preview;
  }

  function addEffect(effect) {
    effects.push({ bornAt: now(), ...effect });
  }

  function popup(text, { big = false, color, lift = 70 } = {}) {
    if (!snapshot) return;
    addEffect({ kind: "popup", text, big, color, x: snapshot.distance, height: snapshot.gymnast.height + lift });
  }

  function burst({ color, count, reach, lift = 29 } = {}) {
    if (!snapshot) return;
    addEffect({ kind: "burst", color, count, reach, x: snapshot.distance, height: snapshot.gymnast.height + lift });
  }

  function onLanding(event) {
    if (event.quality === "clean") {
      const trick = describeTumbleTrick(event.flips);
      sfx("stuck");
      setCheer(cheerLine(!event.cleared ? "floor" : event.multiplier > 1 ? "combo" : "clean", {
        trick, points: formatPoints(event.points), multiplier: event.multiplier
      }));
      popup(trick + "!", { big: true, lift: 96 });
      popup("+" + formatPoints(event.points), { color: "#ffe7a3", lift: 70 });
      burst({ color: "#ffd45e", count: 10, reach: 36, lift: 10 });
      react("play");
      crowdCheerAt = now();
    } else if (event.quality === "wobble") {
      sfx("wobble");
      if (event.flips > 0) {
        setCheer(cheerLine("wobble", { trick: describeTumbleTrick(event.flips), points: formatPoints(event.points) }));
        popup("+" + formatPoints(event.points), { color: "#ffe7a3" });
      }
    } else if (event.quality === "tumble") {
      sfx("stumble");
      setCheer(cheerLine("tumble"));
      popup("Oops!", { color: "#f8c4d8" });
      react("pat");
    } else {
      addEffect({ kind: "dust", x: snapshot.distance, height: 0 });
    }
  }

  function handleEvents(events) {
    for (const event of events) {
      if (event.type === "countdown") {
        sfx("beat");
        setCheer(String(event.count) + "…");
      } else if (event.type === "go") {
        sfx("go");
        setCheer(cheerLine("go"));
      } else if (event.type === "jump") {
        sfx("jump");
      } else if (event.type === "spring") {
        sfx("spring");
        burst({ color: "#7fb6e8", count: 6, reach: 22, lift: 4 });
        if (springCheers < 2) setCheer(cheerLine("spring"));
        springCheers += 1;
      } else if (event.type === "land") {
        onLanding(event);
      } else if (event.type === "bump") {
        sfx("bump");
        setCheer(cheerLine(event.kind === "arch" ? "arch" : "bump"));
        popup("Boing!", { color: "#f8c4d8" });
        react("pat");
      } else if (event.type === "star") {
        sfx("star");
        burst({ color: "#ffd45e", count: 6, reach: 20 });
      } else if (event.type === "hoop") {
        sfx("hoop");
        setCheer(cheerLine("hoop", { points: formatPoints(event.points) }));
        popup("+" + formatPoints(event.points), { color: "#ffe7a3" });
        burst({ color: "#fff1a8", count: 12, reach: 44 });
        react("play");
        crowdCheerAt = now();
      } else if (event.type === "finish") {
        sfx("finish");
        finishCheer = cheerLine("finish") + " " + (event.flawless ? "Flawless bonus" : "Finish bonus") + " +" + formatPoints(event.points) + ".";
        setCheer(finishCheer);
        addEffect({ kind: "confetti", x: 0, height: 0 });
        react("play");
        crowdCheerAt = now();
      } else if (event.type === "complete") {
        if (finishCheer) setCheer(finishCheer);
        finishRun();
      }
    }
  }

  function pressPad() {
    if (mode !== "play" || paused || !run) return;
    run.press();
    padHeld = true;
    refs.pad.classList.add("is-pressed");
  }

  function releasePad() {
    if (padHeld) run?.release();
    padHeld = false;
    activePointer = null;
    refs.pad.classList.remove("is-pressed");
  }

  function startRun() {
    const chosen = getPreview();
    if (!chosen) return;
    run = chosen.run;
    runArena = chosen.arena;
    preview = null;
    snapshot = run.getSnapshot();
    outcome = null;
    paused = false;
    effects = [];
    trail = [];
    springCheers = 0;
    finishCheer = "";
    lastFrameAt = null;
    mode = "play";
    setCheer(cheerLine("ready") + " 3…");
    sfx("beat");
    render();
    refs.pad.focus?.({ preventScroll: true });
    schedule();
  }

  function abandonRun() {
    releasePad();
    run = null;
    runArena = null;
    snapshot = null;
    paused = false;
    outcome = null;
    effects = [];
    trail = [];
    mode = "lobby";
  }

  function finishRun() {
    releasePad();
    try {
      outcome = service.recordRun(run);
    } catch (error) {
      const result = run.getSnapshot().result;
      outcome = { recorded: false, error: error?.message || "This run could not be saved.", result, medal: describeTumbleMedal(runArena, result?.score ?? 0) };
    }
    mode = "results";
    render();
    if (outcome.medal?.rank > 0 || outcome.newBest) windowRef?.setTimeout?.(() => sfx("sparkle"), 450);
    refs.results.querySelector("h3")?.focus?.({ preventScroll: true });
  }

  function pause(reason = "button") {
    if (mode !== "play" || paused || !run || snapshot?.completed) return;
    paused = true;
    releasePad();
    setCheer("Paused. Choose Resume when you are ready.");
    render();
    if (reason === "button" || reason === "key") refs.resume.focus?.();
  }

  function resume() {
    if (mode !== "play" || !paused) return;
    paused = false;
    lastFrameAt = null;
    setCheer("Back to it!");
    render();
    refs.pad.focus?.({ preventScroll: true });
    schedule();
  }

  function updateHud() {
    if (!snapshot) return;
    const score = formatPoints(snapshot.score);
    if (hud.score !== score) refs.score.textContent = hud.score = score;
    const combo = "×" + snapshot.multiplier;
    if (hud.combo !== combo) {
      refs.combo.textContent = hud.combo = combo;
      refs.combo.parentElement.dataset.hot = String(snapshot.multiplier > 1);
    }
    const stars = snapshot.stars + " of " + snapshot.starsTotal;
    if (hud.stars !== stars) refs.stars.textContent = hud.stars = stars;
    const progress = Math.round(snapshot.progress * 100);
    if (hud.progress !== progress) {
      hud.progress = progress;
      refs.progress.setAttribute("aria-valuenow", String(progress));
      refs.progress.setAttribute("aria-valuetext", progress + "% of the way to the finish");
      refs.progressFill.style.width = progress + "%";
    }
  }

  function renderArenas() {
    const list = arenas();
    const chosen = selectedArena();
    refs.arenas.replaceChildren(...list.map((arena) => {
      const button = documentRef.createElement("button");
      button.type = "button";
      button.className = "tumble-arena";
      button.dataset.tumbleArena = arena.id;
      button.dataset.theme = arena.theme;
      button.dataset.arenaState = arena.unlocked ? "open" : "locked";
      button.setAttribute("aria-pressed", String(arena.id === chosen?.id));
      button.disabled = !arena.unlocked;
      const medal = documentRef.createElement("span");
      medal.className = "tumble-arena-medal";
      medal.setAttribute("aria-hidden", "true");
      medal.textContent = arena.unlocked ? (arena.progress.bestMedal > 0 ? arena.bestMedal.symbol : "✧") : "🔒";
      const title = documentRef.createElement("strong");
      title.textContent = arena.title;
      const description = documentRef.createElement("small");
      description.textContent = arena.description;
      const record = documentRef.createElement("small");
      record.className = "tumble-arena-record";
      const opener = list.find((candidate) => candidate.id === arena.unlockAfter);
      record.textContent = !arena.unlocked ? "Opens after you finish " + (opener?.title ?? "the arena before it") + "."
        : arena.progress.runs === 0 ? "New floor · gold at " + formatPoints(arena.medals[2])
          : "Best " + formatPoints(arena.progress.bestScore) + " · " + arena.bestMedal.title
            + (arena.progress.bestMedal < 3 ? " · next medal at " + formatPoints(arena.medals[arena.progress.bestMedal]) : "");
      button.append(medal, title, description, record);
      return button;
    }));
    const { totals } = service.getSnapshot();
    const medals = [["gold", totals.medals.gold], ["silver", totals.medals.silver], ["bronze", totals.medals.bronze]]
      .filter(([, count]) => count > 0).map(([name, count]) => count + " " + name);
    refs.totals.textContent = totals.runs === 0
      ? "Your medals and best scores will appear here."
      : "So far: " + NUMBER.format(totals.flips) + " flips and " + NUMBER.format(totals.stars) + " stars. "
        + (medals.length > 0 ? "Best medals: " + medals.join(", ") + "." : "No medals yet. Keep flipping!");
  }

  function appendText(parent, tag, text, className) {
    const element = documentRef.createElement(tag);
    if (className) element.className = className;
    element.textContent = text;
    parent.append(element);
    return element;
  }

  function renderResults() {
    const result = outcome?.result;
    if (!result) {
      refs.results.replaceChildren();
      return;
    }
    const arena = runArena;
    const medal = outcome.medal ?? TUMBLE_MEDALS[0];
    const medalLine = documentRef.createElement("p");
    medalLine.className = "tumble-medal";
    medalLine.dataset.medal = medal.id;
    appendText(medalLine, "span", medal.symbol, "tumble-medal-symbol").setAttribute("aria-hidden", "true");
    appendText(medalLine, "span", medal.rank > 0 ? medal.title + "!" : "Routine finished!");
    const heading = appendText(documentRef.createDocumentFragment(), "h3", result.flawless ? "Flawless routine!" : "Routine complete!");
    heading.id = "tumble-results-title";
    heading.tabIndex = -1;
    const score = documentRef.createElement("p");
    score.className = "tumble-final-score";
    appendText(score, "strong", formatPoints(result.score));
    score.append(" points on " + arena.title);
    const badges = [];
    if (outcome.firstRun) badges.push("Your first score on this floor!");
    if (outcome.newBest) badges.push("New personal best!");
    if (outcome.newMedal && medal.rank > 0 && !outcome.firstRun) badges.push("A shinier medal than ever before!");
    const stats = documentRef.createElement("dl");
    stats.className = "tumble-stats";
    for (const [label, value] of [
      ["Flips", NUMBER.format(result.flips)],
      ["Clean landings", NUMBER.format(result.cleanLandings)],
      ["Best combo", result.bestCombo > 0 ? NUMBER.format(result.bestCombo) + " in a row" : "Not yet"],
      ["Stars", result.stars + " of " + result.starsTotal],
      ["Hoops", result.hoops + " of " + result.hoopsTotal],
      ["Finish bonus", "+" + formatPoints(result.finishBonus) + (result.flawless ? " (flawless)" : "")]
    ]) {
      const row = documentRef.createElement("div");
      appendText(row, "dt", label);
      appendText(row, "dd", value);
      stats.append(row);
    }
    const best = outcome.progress?.bestScore ?? result.score;
    const nextMedal = TUMBLE_MEDALS[Math.min(3, (outcome.progress?.bestMedal ?? medal.rank) + 1)];
    const goal = (outcome.progress?.bestMedal ?? medal.rank) >= 3
      ? "Gold on " + arena.title + "! Can you beat your best of " + formatPoints(best) + "?"
      : nextMedal.title + " at " + formatPoints(arena.medals[nextMedal.rank - 1]) + " points. Your best is " + formatPoints(best) + ".";
    const nodes = [medalLine, heading, score];
    for (const badge of badges) nodes.push(Object.assign(documentRef.createElement("p"), { className: "tumble-badge", textContent: badge }));
    nodes.push(stats, Object.assign(documentRef.createElement("p"), { className: "tumble-goal", textContent: goal }));
    for (const title of outcome.unlockedArenas ?? []) {
      nodes.push(Object.assign(documentRef.createElement("p"), { className: "tumble-unlock", textContent: "New arena open: " + title + "!" }));
    }
    if (outcome.error) nodes.push(Object.assign(documentRef.createElement("p"), { className: "tumble-error", textContent: outcome.error }));
    const actions = documentRef.createElement("div");
    actions.className = "tumble-results-actions";
    const again = Object.assign(documentRef.createElement("button"), { type: "button", className: "wardrobe-primary-action", textContent: "Tumble again" });
    again.dataset.tumbleAction = "again";
    const lobby = Object.assign(documentRef.createElement("button"), { type: "button", className: "wardrobe-secondary-action", textContent: "Choose an arena" });
    lobby.dataset.tumbleAction = "lobby";
    actions.append(again, lobby);
    nodes.push(actions);
    refs.results.replaceChildren(...nodes);
  }

  function render() {
    if (disposed) return;
    root.dataset.tumbleMode = mode;
    root.dataset.tumblePaused = String(paused);
    const playing = mode === "play";
    refs.hud.hidden = !playing && mode !== "results";
    refs.playActions.hidden = !playing;
    refs.lobby.hidden = mode !== "lobby";
    refs.results.hidden = mode !== "results";
    refs.paused.hidden = !(playing && paused);
    refs.pad.disabled = !playing || paused;
    refs.pause.textContent = paused ? "Resume" : "Pause";
    if (mode === "lobby") {
      renderArenas();
      const arena = selectedArena();
      refs.start.disabled = !arena?.unlocked;
      refs.start.textContent = arena ? "Start " + arena.title : "Start tumbling";
      if (!refs.cheer.textContent || refs.cheer.textContent.endsWith("…")) setCheer(cheerLine("ready"));
    }
    if (mode === "results") renderResults();
    if (playing || mode === "results") updateHud();
    renderCompanion();
    draw(now());
  }

  function draw(time) {
    const canvas = refs.canvas;
    const context = canvas.getContext?.("2d");
    if (!context) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!(width > 0) || !(height > 0)) return;
    const ratio = Math.min(2, Math.max(1, windowRef?.devicePixelRatio || 1));
    const pixelWidth = Math.round(width * ratio);
    const pixelHeight = Math.round(height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const source = mode === "lobby" ? getPreview() : run ? { run, arena: runArena } : null;
    if (!source) {
      context.clearRect(0, 0, pixelWidth, pixelHeight);
      return;
    }
    const shown = mode === "lobby" ? source.run.getSnapshot() : snapshot;
    const scale = height / TUMBLE_STAGE_UNITS;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    let palette;
    try { palette = getPalette(); } catch { palette = describeTumblePalette(); }
    drawTumbleArena(context, {
      width, height, snapshot: shown,
      pieces: source.run.getPieces(shown.distance - (width * 0.3) / scale, shown.distance + (width * 0.8) / scale),
      theme: source.arena.theme,
      effects, trail, now: time,
      reducedMotion: isReducedMotion() === true,
      palette,
      cheerAge: crowdCheerAt === null ? null : time - crowdCheerAt,
      showCountdown: mode === "play"
    });
  }

  function schedule() {
    if (frameRequest !== null || !visible || disposed) return;
    const request = windowRef?.requestAnimationFrame?.bind(windowRef);
    if (!request) return;
    frameRequest = request(frame);
  }

  function frame(time) {
    frameRequest = null;
    if (!visible || disposed) return;
    const delta = lastFrameAt === null ? 0 : Math.max(0, time - lastFrameAt);
    lastFrameAt = time;
    if (mode === "play" && run && !paused) {
      const events = run.step(delta);
      snapshot = run.getSnapshot();
      if (time - lastTrailAt >= TRAIL_SPACING_MS) {
        lastTrailAt = time;
        trail = [...trail, getTumbleHandPoint(snapshot)].slice(-TRAIL_LENGTH);
      }
      updateHud();
      handleEvents(events);
      root.dataset.tumbleStage = snapshot.stage;
    }
    effects = effects.filter((effect) => time - effect.bornAt < EFFECT_LIFETIME_MS);
    renderCompanion();
    draw(time);
    const animating = (mode === "play" && !paused) || effects.length > 0 || time < reaction.until
      || (crowdCheerAt !== null && time - crowdCheerAt < 800);
    if (animating) schedule();
    else lastFrameAt = null;
  }

  function handleClick(event) {
    const arenaButton = event.target?.closest?.("[data-tumble-arena]");
    if (arenaButton && body.contains(arenaButton) && !arenaButton.disabled) {
      selectedArenaId = arenaButton.dataset.tumbleArena;
      sfx("select");
      render();
      body.querySelector('[data-tumble-arena="' + selectedArenaId + '"]')?.focus?.();
      return;
    }
    const control = event.target?.closest?.("[data-tumble-action]");
    if (!control || !root.contains(control) || control.disabled) return;
    const action = control.dataset.tumbleAction;
    if (action === "start" || action === "again") {
      if (action === "again") selectedArenaId = runArena?.id ?? selectedArenaId;
      abandonRun();
      startRun();
    } else if (action === "pause") {
      if (paused) resume(); else pause("button");
    } else if (action === "resume") {
      resume();
    } else if (action === "leave" || action === "lobby") {
      abandonRun();
      setCheer(cheerLine("ready"));
      render();
      refs.start.focus?.();
    } else if (action === "back") {
      abandonRun();
      onExit();
    }
  }

  function handlePadKeyDown(event) {
    if (mode !== "play" || event.ctrlKey || event.metaKey || event.altKey) return;
    if (PAD_KEYS.has(event.key)) {
      event.preventDefault();
      if (!event.repeat) pressPad();
    } else if (event.key === "p" || event.key === "P") {
      event.preventDefault();
      if (!event.repeat) pause("key");
    } else if (/^[1-5]$/.test(event.key)) {
      // The academy's number shortcuts would leave the run; while it plays they stay in it.
      event.preventDefault();
    }
  }

  function handlePadKeyUp(event) {
    if (PAD_KEYS.has(event.key)) {
      event.preventDefault();
      releasePad();
    }
  }

  function handlePointerDown(event) {
    if (mode !== "play" || paused || activePointer !== null) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    refs.pad.focus?.({ preventScroll: true });
    activePointer = event.pointerId;
    try { refs.pad.setPointerCapture?.(event.pointerId); } catch {}
    pressPad();
  }

  function handlePointerUp(event) {
    if (event.pointerId !== activePointer) return;
    releasePad();
  }

  function handleContextMenu(event) {
    if (mode === "play") event.preventDefault();
  }

  function handleVisibilityChange() {
    if (documentRef.visibilityState === "hidden") pause("hidden");
  }

  function handleWindowBlur() {
    pause("blur");
  }

  function handleResize() {
    if (visible && frameRequest === null) draw(now());
  }

  root.addEventListener("click", handleClick);
  refs.pad.addEventListener("keydown", handlePadKeyDown);
  refs.pad.addEventListener("keyup", handlePadKeyUp);
  refs.pad.addEventListener("blur", releasePad);
  refs.pad.addEventListener("pointerdown", handlePointerDown);
  refs.pad.addEventListener("pointerup", handlePointerUp);
  refs.pad.addEventListener("pointercancel", handlePointerUp);
  refs.pad.addEventListener("lostpointercapture", handlePointerUp);
  refs.pad.addEventListener("contextmenu", handleContextMenu);
  documentRef?.addEventListener?.("visibilitychange", handleVisibilityChange);
  windowRef?.addEventListener?.("blur", handleWindowBlur);
  windowRef?.addEventListener?.("resize", handleResize);

  return Object.freeze({
    /** Shows or hides the panel. Hiding it leaves any run unfinished and unrecorded. */
    setVisible(value) {
      const next = value === true;
      if (next === visible) {
        if (next) render();
        return;
      }
      visible = next;
      if (!visible) {
        abandonRun();
        if (frameRequest !== null) windowRef?.cancelAnimationFrame?.(frameRequest);
        frameRequest = null;
        lastFrameAt = null;
        return;
      }
      mode = "lobby";
      shownReaction = null;
      setCheer(cheerLine("ready"));
      render();
      windowRef?.requestAnimationFrame?.(() => { if (visible && frameRequest === null) draw(now()); });
    },
    render,
    pause,
    /** Where keyboard focus goes when the panel opens. */
    focus() {
      (mode === "lobby" ? refs.start : mode === "results" ? refs.results.querySelector("h3") : refs.pad)?.focus?.();
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      abandonRun();
      if (frameRequest !== null) windowRef?.cancelAnimationFrame?.(frameRequest);
      root.removeEventListener("click", handleClick);
      refs.pad.removeEventListener("keydown", handlePadKeyDown);
      refs.pad.removeEventListener("keyup", handlePadKeyUp);
      refs.pad.removeEventListener("blur", releasePad);
      refs.pad.removeEventListener("pointerdown", handlePointerDown);
      refs.pad.removeEventListener("pointerup", handlePointerUp);
      refs.pad.removeEventListener("pointercancel", handlePointerUp);
      refs.pad.removeEventListener("lostpointercapture", handlePointerUp);
      refs.pad.removeEventListener("contextmenu", handleContextMenu);
      documentRef?.removeEventListener?.("visibilitychange", handleVisibilityChange);
      windowRef?.removeEventListener?.("blur", handleWindowBlur);
      windowRef?.removeEventListener?.("resize", handleResize);
    },
    getDiagnostics() {
      return Object.freeze({
        visible, mode, paused,
        arenaId: runArena?.id ?? selectedArenaId,
        stage: snapshot?.stage ?? null,
        score: snapshot?.score ?? 0,
        recorded: outcome?.recorded ?? false
      });
    }
  });
}
