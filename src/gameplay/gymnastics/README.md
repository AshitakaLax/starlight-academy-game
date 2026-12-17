# Gymnastics gameplay — STEP-19

The Gymnastics Studio has four routines and a deterministic, data-driven routine engine:

| Routine | Opens | Tempo | Character |
| --- | --- | --- | --- |
| Starlight Ribbon Waltz | From the start | 96 bpm | A looping ribbon and a steady beat |
| Apollo's Lyre Arcs | After Chapter 2 | 88 bpm | One long arc, with rests between some beats |
| Balance Beam Zigzag | After Chapter 4 | 100 bpm | Sharp corners and a steady beat |
| Poseidon's Tidal Spiral | After Chapter 8 | 80 bpm | An inward spiral; the beat rises and rests |

A routine may set `unlockChapterId`; `isRoutineUnlocked(routine, hasCompleted)` checks it against completed chapters. The studio's routine picker names the chapter for a locked routine and shows the best stars for an unlocked one. It is disabled while a routine is under way. Inside a chapter, the gymnastics activity uses the routine its `metadata.routineId` names, and the picker is hidden.

## Routine flow

1. **Preview:** the player can review the routine before starting.
2. **Count-in:** a four-beat count-in uses the routine's configured tempo.
3. **Tracing:** the player drags a mouse along the normalized ribbon path. A visible Continue control also allows tracing to be skipped.
4. **Rhythm:** the player taps each configured beat checkpoint. A generous timing window accepts early or late taps; missed checkpoints are marked without ending the routine.
5. **Completion:** separate tracing and rhythm scores are recorded, combined with centralized weights, then translated into zero to three stars.

## Rules and persistence

- Routine tempo, trace tolerance, target-sampling spacing, timing window, score weights, star thresholds, and history limits are centrally configured.
- Engine timing is timestamp-based, not frame-rate-based.
- Trace coverage and rhythm precision are measured independently. A missed beat never changes the trace score.
- Every completed session is recorded once. Personal bests are maintained independently for tracing, rhythm, combined score, and stars; the most recent ten runs are retained.
- Progress is part of the ordinary game save and is restored through the existing save-default merge process.
- A soft synthesized tick marks each count-in beat and routine checkpoint when audio is enabled. Rhythm taps work with mouse, touch, Enter, or Space when focused. Sound remains optional and unavailable audio never blocks completion.
- No score, number of stars, or missed cue blocks a player from continuing to the next chapter.

## Module responsibilities

- `gymnasticsCatalog.js` validates routine definitions, owns the routine data, and decides which routines are unlocked.
- `gymnasticsEngine.js` owns preview/count-in/trace/rhythm/completion transitions and deterministic scoring.
- `gymnasticsState.js` normalizes save-backed records.
- `gymnasticsActions.js` validates completion actions and updates high-water personal bests.
- `createGymnasticsService.js` creates sessions and records each completed session once.
- `tests/gymnastics.test.js` covers catalog rules, timing boundaries, misses, score aggregation, action validation, and save restoration.
