# Starlight Academy: Studio of Magic & Motion

This repository is a modular JavaScript ES-module source project. The player-facing release is a **single self-contained HTML file** for desktop Chrome and Edge. The delivered file embeds its JavaScript, CSS, vector art, and JSON release data and does not require an internet connection or sibling asset files.

## What is in the game

Starlight Academy is a learning adventure for players around third grade. Ten chapters mix a short story, learning
activities, challenges and a gymnastics routine. Twenty optional quests add extra practice. Everything runs from one HTML
file, with no internet connection or installation.

| Chapter | Learning focus | Keepsake | Optional quests |
| --- | --- | --- | --- |
| 1. The Lantern Tree's First Light | Skip counting, multiplication | Starlight Keepsake | The Firefly Gap Maze; The Moonberry Picnic Planner |
| 2. Apollo's Musical Fractions | Fractions, equivalent fractions | Apollo's Harmony Medallion | The Fraction Family Outlier; Fractions in the Celestial Amphitheater |
| 3. Spellbook of Spelling & Root Words | Prefixes, suffixes, roots | Lexicon Lantern | The Morphology Looking Glass; The Missing Word Library |
| 4. Geometry on the Balance Beam | Shapes, symmetry, angles, perimeter, area | Geometry Star Pin | The Sky Gallery Shape Riddles; The Balance Beam Builders |
| 5. Artemis and the Magical Habitats | Habitats, adaptations | Wildlife Compass | The Adaptation Pair Detective; The Ecosystem Cause Tracker |
| 6. Demeter's Enchanted Greenhouse | Plant life cycles, what plants need | Sunrise Seed Satchel | The Life-Cycle Time Traveler; The Greenhouse Recipe Restorer |
| 7. Athena's Logic & Word Wizardry | Parts of speech, main idea, inference | Athena's Quill of Clarity | The Grammar Twin Detective; The Evidence Matchmaker |
| 8. Poseidon's Volume & Measurement Lab | Volume, mass, metric units, elapsed time | Poseidon's Tideglass | The Metric Mislabel Mystery; The Harbor Cargo Calculator |
| 9. The Chimera's Multi-Step Challenge | Division, multi-digit arithmetic, multi-step problems | Chimera's Strategy Stone | The Chimera's Operation Blueprint; The Workshop Supply Planner |
| 10. The Grand Starlight Championship | A balanced review of math, science and language arts | Grand Starlight Crown | The Starlight Skill Matchmaker; The Grand Constellation Planner |

Each chapter unlocks after the one before it, and its two quests unlock with it. Quests never block the next chapter.

- **Learning that adapts.** New players start at the Core tier with no placement test. Each skill moves between
  Foundation, Core and Stretch on its own, based on the player's last five answers. A wrong answer is named in the
  feedback and cannot be chosen twice. Professor Hoot offers three stages of hints and a fresh example of the same
  skill. Wrong choices are based on common mistakes, so they show what a player misunderstood.
- **Hands-on games.** Several activities are played rather than picked from a list: hop a firefly along a number
  line to the next stepping stone, shade a moonstone ribbon to build a fraction or to match another, put weights on
  a treasure balance until the beam is level, and toss clue cards into baskets. Around every question, your
  companion cheers you on and reacts to each answer, a trail of stars lights up as you solve, first-try answers
  build a streak, and correct answers burst into sparkles. Reduced motion keeps all of it still.
- **Forgiving progress.** There is no failing. Activities can be skipped, a chapter can be left at any point and
  resumed, and replays only ever improve a personal best. Each keepsake is earned once.
- **Companions.** Pegasus starts the journey. Phoenix joins after Chapter 2 and Nymph Kitten after Chapter 5. Each
  has its own looks, care progress and ability. Care is optional and never decays. The animated pets breathe, blink,
  flutter and wag; they chomp a treat, wiggle under the brush and flip for the ribbon, and tapping one says hi.
- **Gymnastics studio.** Mirror Moves: the Star Coach shows a chain of poses on the beat, and you copy it with
  the pose buttons or the arrow keys. Each round adds a pose, and a slip earns one more look. Then the two of you
  dance it to the music as you tap along to the beat, with a ring closing on each star as its beat comes. Finishing
  earns a star; two and three need both halves to go well. Gentle tempo plays a routine at three-quarter speed, and
  leaving the page pauses it. There are four routines: the Starlight Ribbon Waltz from the
  start, then Apollo's Lyre Arcs, the Balance Beam Zigzag and Poseidon's Tidal Spiral after Chapters 2, 4 and 8.
- **Starlight Tumble.** A side arcade in the Gymnastics Studio. Your gymnast runs across the floor: press
  to jump, hold to flip and let go to land. Clean flips over cushions, springboards and hoops build a combo up to ×5;
  stay on the floor under the ribbon arches. Every run reaches the finish ribbon; a bump costs the combo and a little speed.
  Three arenas (Moonlit Floor, Cloud Springboards and Comet Vault Rally) open one after another and award bronze,
  silver and gold medals. Best scores are saved. Space, Enter, the up arrow, a click or a tap all work.
- **Wardrobe and coloring studio.** Star Gems from chapters and quests buy outfits, headwear, shoes and accessories.
  Chapters 1 and 10 award their own outfits. The coloring studio paints your own garment designs.
- **Quest Board.** Every chapter and quest with its status, star rating and skills, plus a shelf of all 30 keepsakes.
- **Music.** Six original fairy-tale pieces, one for each part of the academy: waltzes, a lullaby, a storybook
  adventure and a quick galop for the arcade, for music box, harp, fairy flute and strings, all synthesized in the
  browser. The music steps back
  while a gymnastics routine plays its beat.
- **Comfort and access.** Larger text, reduced motion, separate music and effects volumes, and optional read-aloud
  narration. Every spoken instruction is also on screen. Keyboard shortcuts work alongside the mouse.
- **Saves.** Progress saves automatically in the browser. Settings can export a JSON backup and import one.

## Quick start

To play in the browser, open https://ashitakalax.github.io/starlight-academy-game/. Every merge to `main` publishes it there. To play offline, build the
game (below) and open `dist/starlight-academy.html` in desktop Chrome or Edge.

To develop, use Node.js 20 or newer:

~~~sh
npm ci            # install the locked build dependencies
npm run check     # syntax-check every script in src/, tests/, build/ and scripts/
npm test          # the Node regression suite
npm run build     # write and validate dist/starlight-academy.html
~~~

## Implementation status

The plan is in `detailed_implementation_plan.md`, and `implementation_ledger.md` records each step's acceptance
criteria and evidence. `[x]` marks a completed step; `[~]` marks a step that is implemented and covered by automated
tests but still awaits desktop-browser or learner verification.

- [x] STEP-01 — Modular source foundation and interface boundaries
- [~] STEP-02 — Build pipeline implemented; npm install/check/test/build pass per user; manual local launch in Chrome and Edge remains to be confirmed
- [x] STEP-03 — Centralized immutable event-driven state store, validated actions, selectors, and scoped subscriptions
- [x] STEP-04 — Versioned save manager, autosave/checkpoints, JSON backup/restore, migrations, and recovery status (npm check/test/build confirmed passing by user)
- [x] STEP-05 — Context-aware keyboard shortcuts and delegated mouse-action routing (user confirmed npm check/test/build pass)
- [~] STEP-06 — Responsive academy hub, accessible settings, text scaling, reduced motion, and save backup controls implemented; verification pending
- [~] STEP-07 — Layered canvas renderer, student and Pegasus scene, high-DPI resize, visibility lifecycle, reduced motion, and masked offscreen texture utility implemented; verification pending
- [~] STEP-08 — User-gesture Web Audio activation, synthesized scene music/effects, separate mixer buses, saved volume/mute settings, and silent fallback implemented; verification pending
- [~] STEP-09 — Opt-in Web Speech narration, voice discovery/default-voice fallback, visible instruction captions, saved voice/speed preferences, interruption/cancel behavior, and music ducking implemented; verification pending
- [~] STEP-10 — Stable skill registry, Foundation/Core/Stretch tiers, validated activity contracts, deterministic seeded generators, answer rules, bounded learning evidence, and per-skill mastery records implemented; verification pending
- [~] STEP-11 — Guided-discovery onboarding without placement testing, Core starting tier, and independent bounded per-skill adaptations from rolling correct/assisted evidence implemented; verification pending
- [~] STEP-12 — Activity-specific three-stage hints, Professor Hoot visual/narrated worked examples, retry and deterministic parallel-question paths, and unconditional completion implemented; verification pending
- [~] STEP-13 — Save-backed Star Gem and Starlight Sparkle balances, atomic reward claims, explicit once/capped replay policies, bounded transaction history, and catalog-priced Star Gem purchases implemented; verification pending
- [~] STEP-14 — Cosmetic catalog, starter/chapter/quest/purchase ownership sources, four saved equipment slots, atomic Star Gem purchases, and functional wardrobe inventory UI implemented; verification pending
- [~] STEP-15 — Three garment templates, polygon clipping masks, brush/eraser/stamp tools, bounded undo/redo, reset confirmation, live canvas preview, and compressed save-backed texture designs implemented; verification pending
- [~] STEP-16 — Saved Pegasus, Phoenix, and Nymph Kitten collection with independent unlocks, appearance palettes, bond/care fields, active companion selection, legacy-save defaults, and Pets collection UI implemented; verification pending
- [~] STEP-17 — Optional treat feeding, sparkle grooming, ribbon-toss play, per-pet bounded care meters, positive bond experience, full-meter interactions, and no-decay save behavior implemented; verification pending
- [~] STEP-18 — Centrally configured Pegasus, Phoenix, and Nymph Kitten care abilities with one active bonus following the selected companion, no stacking, and strict isolation from curriculum/answer rules implemented; verification pending
- [~] STEP-19 — Data-driven Starlight Ribbon Waltz with preview/count-in, mouse tracing, forgiving beat checkpoints, separate trace/rhythm scoring, configurable combined score/stars, and save-backed personal bests implemented; verification pending
- [~] STEP-20 — Chapter-specific activity sequences, prerequisite validation, safe saved checkpoints, skip-without-fail outcomes, replay records, and once-only major reward hooks implemented; verification pending
- [~] STEP-21 — Chapter 1 vertical slice: Lantern Tree story, tiered skip-counting lesson, three-question multiplication relay, ribbon trace-and-rhythm routine, Professor Hoot hints, and one-time keepsake reward implemented; local playtest pending
- [~] STEP-22 — Chapter 1 source review, shortcut corrections, and regression coverage implemented; live Chrome/Edge and learner playtest still required
- [~] STEP-23 — Apollo's Musical Fractions: tiered fraction-bar identification, equivalent-fraction challenge, Professor Hoot demonstrations, Chapter 1 prerequisite, checkpoint resume, and once-only Harmony Medallion reward implemented; CI syntax check, all 234 regression tests, and standalone HTML build passed; live browser/learner playtest pending
- [~] STEP-24 — Spellbook of Spelling & Root Words: curated Foundation/Core/Stretch word bank, prefix and suffix word-building, contextual potion challenge, spelling-change guidance, Professor Hoot demonstrations, Chapter 2 prerequisite, checkpoints, and once-only Lexicon Lantern reward implemented; CI syntax checks, all 240 regression tests, and standalone HTML build passed; live browser/learner playtest pending
- [~] STEP-25 — Geometry on the Balance Beam: tiered shape properties, lines of symmetry, angle classification, perimeter and area measurement, accessible geometry diagrams, Professor Hoot demonstrations, Chapter 3 prerequisite, checkpoints, and once-only Geometry Star Pin reward implemented; CI syntax checks, all 246 regression tests, and standalone HTML build passed; live browser/learner playtest pending
- [~] STEP-26 — Artemis and the Magical Habitats: six curated creature/biome clues, structural and behavioral adaptation classification, survival-purpose reasoning, ecosystem connections, accessible clue cards, Professor Hoot demonstrations, Chapter 4 prerequisite, checkpoints, and once-only Wildlife Compass reward implemented; desktop browser and learner playtest pending
- [~] STEP-27 — Demeter's Enchanted Greenhouse: tiered flowering-plant life-cycle sequencing, scenario-based water/sunlight/carbon dioxide/mineral-nutrient choices, consistent photosynthesis inputs and outputs, accessible stage/resource cards, Professor Hoot demonstrations, Chapter 5 prerequisite, checkpoints, and once-only Sunrise Seed Satchel reward implemented; desktop browser and learner playtest pending
- [~] STEP-28 — Athena's Logic & Word Wizardry: curated noun/verb/adjective/adverb sentences, tiered main-idea and inference passages with verified answer keys, accessible highlighted-word and passage cards, Professor Hoot demonstrations, Chapter 6 prerequisite, checkpoints, and once-only Athena's Quill reward implemented; desktop browser and learner playtest pending
- [~] STEP-29 — Poseidon's Volume & Measurement Lab: tiered beaker graduations, balanced mass problems, metric length/capacity/mass conversions, elapsed-time clock challenges, accessible measurement cards, Professor Hoot demonstrations, Chapter 7 prerequisite, checkpoints, and once-only Poseidon's Tideglass reward implemented; desktop browser and learner playtest pending
- [~] STEP-30 — The Chimera's Multi-Step Challenge: exact-quotient equal-group division, tiered multi-digit addition/subtraction/multiplication, two- and three-step word problems with verified operation sequences, accessible calculation/story cards, Professor Hoot demonstrations, Chapter 8 prerequisite, checkpoints, and once-only Chimera's Strategy Stone reward implemented; desktop browser and learner playtest pending
- [~] STEP-31 — The Grand Starlight Championship: a 12-event cumulative sampler balanced across mathematics, science, and language arts; reused chapter question generators and hints; Starlight Ribbon performance; live character, outfit, companion, and gymnastics showcase; Chapter 9 prerequisite; resumable checkpoints; and once-only Grand Starlight Crown implemented; desktop browser and learner playtest pending
- [~] STEP-32 — Chapter 1 side quests: optional Firefly Gap Maze skip-counting mastery extension and Moonberry Picnic Planner multiplication application; separate tiered generators, Professor Hoot hints, completion/replay records, Chapter 1 unlock, and once-only quest rewards implemented; live browser/learner validation pending
- [~] STEP-33 — Chapter 2 side quests: The Fraction Family Outlier mastery extension and Fractions in the Celestial Amphitheater story application; independent tiered generators, accessible fraction-bar models, Professor Hoot hints, Chapter 2 unlock gating, saved completion/replay records, and once-only rewards implemented; live browser/learner validation pending
- [~] STEP-42 — Quest Board & Stars: all ten chapters and twenty optional quests appear with unlock/completion status, replay controls, skill mastery records, three-star personal-best scores, and lifetime-best preservation; regression tests cover replay improvements, save restoration, and once-only rewards; live browser/learner validation pending
- [~] STEP-49 — Review and play-experience pass: answer feedback and learning-evidence fixes, mistake-based distractors, chapter-unlocked companions and gymnastics routines, a fix for replays locking later chapters, a live hub and completion screen, a keepsake shelf, and a larger wardrobe shop; automated tests and Chromium browser QA pass; Chrome/Edge and learner playtests pending
- [~] STEP-50 — Playful companions: redrawn Pegasus, Phoenix and Nymph Kitten with expressive faces, idle life, a reaction for each care moment, a Say hi greeting and hub tricks; worn adornments move with the pet; reduced motion keeps still pictures; automated tests and Chromium browser QA pass; human visual review pending
- [~] STEP-51 — Web hosting: every merge to `main` publishes the tested standalone HTML to GitHub Pages, after all checks pass in Chrome and Edge; verified served from a subpath in headless Chromium, and the live site plays with no external requests
- [~] STEP-52 — Unnumbered math answers: math answers, and any answers with digits, show no number in front, so a shortcut number is never read as part of the answer; science and language answers keep theirs; keys 1–4 still pick the first to fourth answer; automated tests and Chromium browser QA pass; learner playtesting pending
- [~] STEP-53 — Chapter shortcuts with nothing focused: during a question, 1–4 and H answer and ask for a hint even after a click beside the game, where 1–4 used to switch the dock and leave the chapter; automated tests and Chromium browser QA pass; learner playtesting pending
- [~] STEP-54 — Fairy-tale music: five original synthesized pieces replace the single held chord per scene, with matching chime effects; the music steps back during a gymnastics routine's beat; automated tests, offline renders and Chromium browser QA pass; listening review pending
- [~] STEP-55 — Hands-on games: firefly hop, fraction ribbon, treasure balance and sorting baskets replace the answer buttons of nine activities, and every question gains a cheering companion, a star trail, first-try streaks, sparkles and a gentle wobble on a miss; keys 1–4 no longer leave a question; automated tests, a browser play-through of all ten chapters and Chromium browser QA pass; learner playtesting pending
- [~] STEP-56 — Starlight Tumble: a gymnastics side arcade in the Gymnastics Studio. Press to jump, hold to flip, let go to land; combos over cushions, springboards and hoops; ribbon arches to run under; three arenas that open in turn, with medals and saved best scores; its own galop and effects; automated tests, scripted bot runs and Chromium browser QA pass; learner playtesting pending
- [~] STEP-57 — Mirror Moves: a copy-the-coach pose game replaces ribbon tracing in every gymnastics routine. The Star Coach shows a growing chain of four poses on the beat, the player copies it with pose buttons or the arrow keys, a slip earns one more look, and the gymnasts then dance the poses on every beat caught; tracing-era saves keep their scores; automated tests and Chromium browser QA pass; learner playtesting pending
- [~] STEP-58 — Studio timing and tempo: a ring closes on each beat star over the two beats before it (a sweeping arc with reduced motion); Gentle tempo plays the coach and the beat at 75% speed; stars follow the plan (one for finishing, two and three when both halves reach 60 and 85); leaving the page pauses the routine, and coming back shows the coach's round again or counts the beat back in; automated tests and Chromium browser QA pass; learner playtesting pending

## Source layout

~~~text
src/
  index.js                 Public source entry point
  browser-entry.js         Browser entry point for the packaged HTML
  app/                     Application bootstrap and lifecycle
  validation/              Shared content registry construction and release contracts
  core/
    state/                 Immutable store, actions, selectors, subscription scopes
    save/                  Versioned persistence, import/export, migration and recovery
    input/                 Context-aware keyboard shortcuts and delegated mouse actions
  systems/                 Audio, narration, curriculum, hints, economy
  gameplay/                Chapter runtime, hands-on activity games, gymnastics and its arcade, pets, coloring
  chapters/                Data-driven chapter definitions and registry
  side-quests/             Data-driven optional quest definitions and registry
  rendering/               Canvas scenes, sprites, animation and effects
  ui/
    createAcademyShell.js  Responsive hub, chapter play, studios, settings dialog and save controls
    chapterMessages.js     Player-facing wording for feedback, unlocks, rewards and the next step
    activityGameView.js    The hands-on chapter games: firefly hop, fraction ribbon, treasure balance, baskets
    tumbleArcadeView.js    The Starlight Tumble arcade: lobby, play, results and its controls
    uiPreferences.js       Accessible presentation preference selectors
    screens/               Semantic DOM screens and controls
    styles.css             CSS embedded in the final HTML
  assets/                  Vector assets embedded by the build
  data/                    Release and game data

build/
  build.mjs                Bundles and validates the offline HTML
  index.template.html      HTML shell with inline CSS/JS insertion points

tests/                     Node built-in tests for foundation, state, save, input, UI, audio/narration, curriculum, hints, Chapters 1–10, Side Quests 1–20, rendering, build, and integrated academy playthroughs
scripts/                   Syntax check, offline packaged-browser QA for Chrome and Edge, release packaging
dist/                       Generated, git-ignored HTML deliverable
~~~

## Dependency rules

1. app/ is the composition root. It wires services together; feature modules must not import the application bootstrap.
2. core/ owns cross-cutting contracts and infrastructure. It must not depend on DOM screens, canvas rendering, or chapter content.
3. The state store is the sole authority for mutable game state. Systems submit validated named actions; no system or renderer mutates a state snapshot directly.
4. systems/ and gameplay/ contain rules and behavior. They communicate through injected services, named actions, events, and documented contracts—not direct mutation of unrelated modules.
5. rendering/ observes state through selectors and renders it. It does not award rewards, change progression, or write saves.
6. ui/ gathers player input and displays state. It dispatches actions and subscribes to selected state; it does not implement curriculum, economy, pet, or chapter rules.
7. chapters/ and side-quests/ provide content definitions and reference shared system APIs; content files do not implement infrastructure.
8. config/ is the source of shared defaults. Tunable values must not be scattered as duplicated constants throughout feature code.
9. Runtime modules must not make network requests. Build-time dependencies are permitted; the produced HTML embeds all runtime JavaScript, CSS, SVG, and JSON data.

## State and subscription rules

- Store snapshots and action payloads are copied, JSON-compatible, and deeply frozen.
- Every action is namespaced and registered with a payload validator and pure reducer. Unknown or invalid actions are rejected before state changes.
- Selectors are the read boundary for UI and rendering. Selector subscriptions notify only when the selected value changes.
- Screen-specific listeners belong to a screen-bound subscription scope. Navigating away disposes that scope automatically; application-wide listeners opt into screenId: null.
- Re-entrant dispatches from subscribers are queued FIFO so a transition finishes before the next transition begins.

See src/core/state/README.md for the store API and usage details.

## Input and navigation rules

- Keyboard shortcuts are registered by screen and overlay context; modal overlays suspend background shortcuts.
- Hub keys 1–5 select the five dock destinations. In chapter learning and challenge activities, keys 1–4 select the first to fourth visible answer; H requests a hint. Math answers, and any answers that contain digits, are shown without numbers in front, so "2. 12" is never read as 2.12; science and language answers keep theirs. During a question, 1–4 and H work even when nothing has focus, as after a click beside the game; they never switch the dock there. These shortcuts are inactive during stories, gymnastics, text entry, or modal dialogs.
- In Mirror Moves, the arrow keys copy the coach's poses: ↑ star jump, ← arabesque, → split leap and ↓ tuck jump. They work only while the pose buttons are on screen and no dialog is open.
- In a Starlight Tumble run, Space, Enter, the up arrow and W jump while held, and P pauses. Keys 1–5 do nothing during a run, so a stray key never leaves it. Leaving the page or opening Settings pauses the run.
- Enter/Space activate focused native controls or advance dialogue when appropriate. Chapter answer choices are native buttons, so Tab and Enter work as well as the number shortcuts.
- Escape closes the current overlay, or opens Settings when no overlay is active.
- Text inputs, textareas, selects, contenteditable regions and textboxes retain normal keyboard behavior. Native buttons and links keep browser-managed activation, preventing duplicate actions.
- Mouse clicks on `data-game-action` controls dispatch named actions once; optional JSON payloads and context gates are validated.

See src/core/input/README.md for context registration, action bindings and event-lifecycle details.

## Save and recovery rules

- Save files use a format identifier, schema version, timestamp, and JSON-compatible state.
- Browser storage is accessed defensively. Unavailable, blocked, full, malformed, or newer-version saves produce a readable save-health status.
- Autosave is debounced. Explicit checkpoints and shutdown flush pending progress.
- Save migrations are registered by source schema version and run before current-schema validation.
- Export produces a portable JSON backup. Import preview does not write; replacing an existing save requires explicit confirmation.
- A failed import or corrupt stored save never deletes or silently overwrites the existing data.
- The academy shell displays save-health status and exposes JSON backup export plus validated import with explicit confirmation. Recovery diagnostics remain visible without silently overwriting existing progress.

See src/core/save/README.md for the persistence API and migration rules.

## Development setup

Requires Node.js 20 or newer. Dependencies are locked in `package-lock.json`; `npm ci` installs exactly those versions.

~~~sh
npm ci
npm run check
npm test
npm run build
~~~

The build creates:

~~~text
dist/starlight-academy.html
~~~

The GitHub Actions workflow in `.github/workflows/ci.yml` installs the locked dependencies with `npm ci`, then runs the syntax check, Node regression suite, standalone HTML build and release packaging on Node.js 20 and 22. It runs on pushes to the implementation branch or `main` and on pull requests targeting `main`; a newer push cancels the older run, except on `main`, where runs are never cancelled part-way. A Windows browser-QA job also opens the built HTML by its local `file://` URL in branded Google Chrome and Microsoft Edge with network access disabled, then exercises chapter play, hints, quest unlocks, companion care, wardrobe purchases, save export/import, and restored progress.

A push to `main` (or a manual run of the workflow on `main`) then publishes the game to GitHub Pages at https://ashitakalax.github.io/starlight-academy-game/. The deploy job runs only when every other job has passed, Chrome and Edge included. It publishes the exact HTML file that the Node 20 job built and tested, as the site's `index.html`. The repository's Pages source must be set to **GitHub Actions** (Settings → Pages) for the deploy to succeed.

Open that file locally in desktop Chrome or Edge. The packaging validator rejects external script references, stylesheet links, remote resource URLs, unexpanded template placeholders, and missing application mount points. The generated dist/ directory is intentionally excluded from source control.

## Build behavior

- JavaScript modules are bundled into one inline browser script with esbuild.
- Project CSS is minified and embedded in one inline style element.
- Imported SVG files are embedded as JavaScript text and inserted as inline vector markup.
- Imported JSON data is bundled into the JavaScript output.
- Runtime modules reachable from the browser entry are bundled automatically, including the synthesized Web Audio engine and optional Web Speech narration.
- No runtime network requests, CDN dependencies, external fonts, or external asset files are permitted.

The chapter registry contains all ten chapters. The side-quest registry contains two optional quests for each chapter. The same content-registration factory is used by browser startup and automated contract tests, so missing generator, hint, skill, activity, or reward references fail before play begins. The cross-system integration suite runs all chapter and quest completions through the real runtime, verifies reward and cosmetic behavior, saves and restores the academy, and checks hint, mastery, pet-care, and gymnastics flows.

## Offline browser QA

The release build is tested as a local file in Chrome and Edge, not only through Node tests. The Windows CI job launches both browsers with network access disabled and verifies that no external requests or uncaught browser errors occur. It also completes a Chapter 1 run, requests a Professor Hoot hint, checks optional quest unlocks, changes companion care and wardrobe state, exports and imports a JSON backup, and starts a fresh browser context from the saved data.

To run the browser checks locally, install Python Playwright and the desired browser channel:

~~~sh
python -m pip install playwright
python -m playwright install chrome
~~~ 

Then build and run the test against the exact standalone file:

~~~sh
npm run build
BROWSER_CHANNEL=chrome HTML_PATH=dist/starlight-academy.html REQUIRE_FILE_URL=1 python scripts/offline-browser-qa.py
~~~

For Microsoft Edge, use `BROWSER_CHANNEL=msedge` and install it with `python -m playwright install msedge`. The test has an optional `BROWSER_EXECUTABLE` setting for a locally installed Chromium binary. On hosts that block local-file navigation, it can fall back to loading the same built HTML bytes into an offline browser document; the Windows CI job does not permit that fallback.


## Versioned release packaging

The current source release version is **0.1.0**. Create the standalone game and complete release folder with:

~~~sh
npm ci
npm run check
npm test
npm run package
npm run verify-release
~~~

The release folder is written to `dist/release-v0.1.0/` and contains:

- `starlight-academy-v0.1.0.html` — the complete, self-contained offline game.
- `starlight-academy-source-v0.1.0.zip` — a ZIP snapshot of the exact source commit.
- `release-manifest.json` — version, source commit, browser targets, content counts, sizes, and SHA-256 hashes.
- `SHA256SUMS.txt` — checksums for the HTML, source archive, manifest, and release notes.
- `RELEASE-README.txt` — local opening and rebuild instructions.

The CI release artifact is named `starlight-academy-release-v0.1.0`. Verify the checksums from the release folder with `sha256sum -c SHA256SUMS.txt` on Linux/macOS or an equivalent SHA-256 tool on Windows.
