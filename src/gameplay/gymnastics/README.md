# Gymnastics gameplay — STEP-19, STEP-57, STEP-58

The Gymnastics Studio has four routines and a deterministic, data-driven routine engine. Each routine opens with **Mirror Moves**, a pose memory game, and then dances on the beat. Mirror Moves replaced the original ribbon tracing at STEP-57.

| Routine | Opens | Tempo | The coach's chain | First round |
| --- | --- | --- | --- | --- |
| Starlight Ribbon Waltz | From the start | 96 bpm | star, tuck, arabesque, leap | 2 poses |
| Apollo's Lyre Arcs | After Chapter 2 | 88 bpm | arabesque, leap, star, arabesque, tuck | 3 poses |
| Balance Beam Zigzag | After Chapter 4 | 100 bpm | leap, arabesque, leap, tuck, star, arabesque | 3 poses |
| Poseidon's Tidal Spiral | After Chapter 8 | 80 bpm | tuck, star, arabesque, tuck, leap, star, arabesque | 4 poses |

The four poses are `GYMNASTICS_MOVES`: star jump (↑), arabesque (←), split leap (→) and tuck jump (↓). A routine's `moves` lists 3 to 8 of them, and `firstRound` says how many the first round copies; each round after it adds one, up to the whole chain.

A routine may set `unlockChapterId`; `isRoutineUnlocked(routine, hasCompleted)` checks it against completed chapters. The studio's routine picker names the chapter for a locked routine and shows the best stars for an unlocked one. It is disabled while a routine is under way. Inside a chapter, the gymnastics activity uses the routine its `metadata.routineId` names, and the picker is hidden.

## Routine flow

1. **Preview:** the player can review the routine before starting.
2. **Mirror Moves:** after a two-beat lead, the Star Coach shows the round's chain, one pose on each beat. Then it is the player's turn, with no clock: they copy the chain with the pose buttons or the arrow keys. A copied chain cheers, and the next round adds a pose. A slip shows the same chain once more; a second slip moves on to the next round. A pose chosen while the coach is still showing is ignored, not counted. "Skip to the beat" leaves Mirror Moves at any time. `resumeAfterPause` picks the routine up when the player comes back to a page that was hidden: a round with no pose copied yet is shown again as the same attempt, so the player is never asked to copy poses they did not see; a count-in starts again; and on the beat, a fresh count-in leads to the next star still waiting, and every star already caught stays caught.
3. **Count-in:** a four-beat count-in uses the routine's tempo, or three-quarters of it at gentle tempo. `createSession(routineId, { tempoScale })` sets the tempo for the whole routine, coach and beat alike.
4. **Rhythm:** the player taps each configured beat checkpoint, and the coach and gymnast dance the routine's poses on every beat caught. A generous timing window accepts early or late taps; missed checkpoints are marked without ending the routine. From the count-in on, the snapshot's `nextBeatAtMs` says when the next star's beat comes, so the studio can show it coming.
5. **Completion:** separate Mirror Moves and rhythm scores are recorded and combined with centralized weights. Stars follow the lower of the two halves, as the plan's §4.3 asks: finishing earns one, and two and three need both halves at the `starMinimums` (60 and 85), so a very high score in one half cannot hide a very low one in the other.

## Rules and persistence

- Routine tempo, the Mirror Moves lead and pause, the share of credit after a second look, the timing window, score weights, star minimums, the gentle tempo (`practiceTempoScale`) and history limits are centrally configured.
- Gentle tempo slows the coach, the count-in and the beat; the timing window stays the same, so each beat is easier to catch. Stars count the same at either tempo.
- Engine timing is timestamp-based, not frame-rate-based.
- The Mirror Moves score is the share of poses copied: a round copied first time earns every pose; after a second look, the poses copied before the slip and half of the rest (`movesRetryShare`); a round moved on from or skipped, the poses copied before the first slip. Rhythm precision is measured separately, and a missed beat never changes the Mirror Moves score.
- Every completed session is recorded once. Personal bests are maintained independently for Mirror Moves, rhythm, combined score, and stars; the most recent ten runs are retained. A finished run always has at least one star: an older record saved with none reads as one. A save from the tracing days keeps its runs: its `traceAccuracyScore` is read as the Mirror Moves score.
- Progress is part of the ordinary game save and is restored through the existing save-default merge process.
- Each pose chimes its own note when the coach shows it and when the player copies it, and a soft synthesized tick marks each count-in beat and routine checkpoint when audio is enabled. Rhythm taps work with mouse, touch, Enter, or Space when focused. Sound remains optional and unavailable audio never blocks completion.
- No score, number of stars, or missed cue blocks a player from continuing to the next chapter.

## Starlight Tumble arcade — STEP-56

A side arcade in the studio, separate from the routines and from chapter progress. The gymnast runs across a seeded course without help; the player presses to jump, holds to tuck into flips and lets go to open out before landing.

| Arena | Length | Speed | Medals (bronze, silver, gold) | Opens |
| --- | --- | --- | --- | --- |
| Moonlit Floor | 9,000 | 250 → 315 | 1,500 · 3,500 · 6,500 | From the start |
| Cloud Springboards | 11,000 | 270 → 345 | 2,500 · 7,000 · 12,000 | After finishing Moonlit Floor |
| Comet Vault Rally | 13,000 | 300 → 390 | 2,500 · 7,000 · 12,000 | After finishing Cloud Springboards |

- **Landings.** Letting go in time lands clean; a little late wobbles for half points; holding into the floor tumbles. A tumble or a bump costs the combo and some speed for a moment, and never ends the run.
- **Combos.** Only a flight that clears something grows the combo: passing over a cushion, a springboard launch, or a hoop. A clean flip over open floor scores half its points with no clean bonus and keeps the combo where it is, so flipping without looking does not pay. The multiplier stops at ×5.
- **Pieces.** Star cushions to hop, springboards that bounce high enough for a double or triple flip, stars along each jump's arc, golden hoops at the top of a jump, and ribbon arches that catch a gymnast who jumps under them.
- **Rules in data.** Physics, timing windows, points and limits are `TUMBLE_TUNING`; patterns, arenas, medals and cheers live in `tumbleArcadeCatalog.js`, which validates every arena.
- **Determinism.** `createTumbleRun` steps at a fixed 120 Hz whatever the frame rate, and the course comes from the arena and a seed (the number of runs so far), so the same presses always give the same run.
- **Saving.** One `tumble-arcade/run-finished` action per finished run keeps the best score, medal and combo, the last score, and totals per arena. A run left early saves nothing.

## Module responsibilities

- `gymnasticsCatalog.js` holds the four poses, validates routine definitions, owns the routine data, and decides which routines are unlocked.
- `gymnasticsScoring.js` combines the two halves into the combined score and rates the stars; the engine and the completion action both use it.
- `gymnasticsEngine.js` owns the preview, Mirror Moves, count-in, rhythm and completion transitions and deterministic scoring.
- `gymnasticsState.js` normalizes save-backed records.
- `gymnasticsActions.js` validates completion actions and updates high-water personal bests.
- `createGymnasticsService.js` creates sessions and records each completed session once.
- `tests/gymnastics.test.js` covers catalog rules, the Mirror Moves rounds, slips and skips, timing boundaries, misses, score aggregation, the star rule, gentle tempo, resuming after a pause, action validation, save restoration (tracing-era saves included) and the studio drawing.
- `tumbleArcadeCatalog.js` holds the arcade's tuning, patterns, arenas, medals and cheers.
- `tumbleArcadeEngine.js` builds a course from an arena and a seed and runs the fixed-step simulation, with its events and snapshot.
- `tumbleArcadeState.js` reads saved arcade progress defensively; `tumbleArcadeActions.js` validates and records a finished run.
- `createTumbleArcadeService.js` starts runs in open arenas and records each finished run once, reporting new bests, medals and arenas.
- `tests/tumble-arcade.test.js` covers the catalog, courses, landings, combos, arches, springboards, stars and hoops, replays, saving and damaged saves.
