# Chapter runtime — STEP-20

The chapter runtime supplies shared sequencing, checkpoints, safe exits, completion, replay records, and major reward hooks without imposing one universal sequence on all chapters.

## Chapter definitions

A chapter defines its own ordered `activities`. Each activity has a stable chapter-scoped ID, title, type (`story`, `learning`, `challenge`, `gymnastics`, `reflection`, or `custom`), description, and optional curriculum activity/skill references and JSON metadata. Definitions also declare learning objectives, required one-time major reward IDs, and optional prerequisite chapter IDs. The catalog rejects duplicate IDs, unknown skill references, missing prerequisite chapters, and prerequisite cycles.

## Runtime behavior

- Only one live chapter session can advance shared saved progress at a time. Starting an available chapter begins a new run or resumes the current saved checkpoint.
- Completing or skipping an activity writes an ordered checkpoint. A checkpoint cannot remove earlier activity results.
- Finishing the final activity records the chapter run and claims its catalog-defined major rewards through the economy service.
- Major chapter rewards must reference their chapter as the reward source and use a once-only claim policy. Replaying a chapter does not duplicate a major reward.
- Safe exit preserves the current checkpoint. A new session resumes at the next unfinished activity.
- Prerequisites use `hasCompletedChapter(progress)`, which counts past runs and a personal best as well as the current status. Replaying a chapter sets it back to `in-progress`; reading the status alone would lock every later chapter while a replay was left unfinished.
- Completion also unlocks the chapter's outfits (`wardrobeService.unlockSource`) and companions (`petCollectionService.unlockSource`); the receipt lists both. `restoreCompletionUnlocks()` grants them for every chapter already finished, and the browser calls it after loading or importing a save.
- A skipped activity is recorded as skipped, not as a hard failure. The chapter still reaches completion.
- Recent run history is bounded by `gameConfig.chapterRuntime.completedHistoryLimit`; older saves receive empty runtime defaults.
- The chapter path UI displays chapter status, prerequisite availability, current activity, progress, and replay options. Chapter 1 is registered in `src/chapters/chapterOne.js`; its browser integration supplies tiered curriculum questions and Professor Hoot hints, routes the ribbon activity through the shared gymnastics service, and unlocks chapter-sourced wardrobe cosmetics when the run completes.

## Module responsibilities

- `chapterCatalog.js` validates definitions and stores chapter-owned sequences.
- `chapterRuntimeState.js` normalizes persisted checkpoints and replay records.
- `chapterRuntimeActions.js` validates starts, ordered checkpoints, exits, and completion transitions.
- `createChapterRuntimeService.js` coordinates sessions, resumes, completion, and reward claims.
- `academyJourney.js` builds the player's journey from runtime progress, saved reward claims and the reward registry: chapters, quests, stars and keepsakes earned, and the next chapter to play. New chapters come before a half-finished replay. The hub hero, the side rail, the completion screen's next-chapter button and the Quest Board's keepsake shelf read it.
- `src/chapters/registry.js` exports the shared registry and current authored definitions.
- `tests/chapter-runtime.test.js` covers sequence differences, prerequisites, replay (including an unfinished replay), checkpoint integrity, reward idempotency, completion unlocks, and save restoration. `tests/academy-journey.test.js` covers the journey summary.


## Lifetime replay records

Completed chapter and quest runs are scored by the percentage of activities completed rather than skipped. The configured chapter-runtime star thresholds map that percentage to a zero-to-three-star rating. Each progression record stores its lifetime personal best separately from the bounded recent-run list, so replay history can remain small without losing achievements. Restored older saves derive an initial best from their valid recent and last-run records.
