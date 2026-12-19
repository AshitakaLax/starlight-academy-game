# User interface boundary

The UI layer owns semantic DOM screens, dialogs, menus, settings, accessible feedback, and focus management. It displays state and sends user intents as named actions. It does not contain curriculum answer keys, reward formulas, pet ability rules, or rendering loops. Canvas is reserved for decorative visuals; essential instructions and feedback remain readable DOM content.

## Design system and academy shell (STEP-06)

- createAcademyShell composes the responsive academy hub, destination dock, overview rail, and settings dialog.
- Destination selection is presentation state in app.activeDockId; the five destinations are Chapters, Gymnastics, Pets, Wardrobe, and Quests.
- Essential content, controls, labels, save feedback, and dialog content are semantic DOM. Decorative SVG and visual flourishes are hidden from assistive technology.
- Settings preferences are validated store actions under settings/preferences-updated. Text size and reduced-motion preferences are part of serialized game state and survive save/restore.
- The settings dialog uses dialog semantics, a labelled heading, focus placement, Tab focus trapping, background inertness, and focus restoration after close. Escape behavior is supplied by the shared input router.
- Import previews are validated before the player is asked to confirm. Confirming replacement is a separate action. Export creates a portable JSON backup through a local browser download.
- The frame uses a 16:9 desktop composition and adapts to narrower layouts. Text controls and focus indicators use consistent minimum sizes and visible keyboard focus.

UI components dispatch named actions or use injected services for browser file operations. They must not write directly to progression state or implement gameplay rules.


## Quest board

The Quests destination uses the chapter runtime snapshot and curriculum evidence to show all required chapters and optional side quests. It presents prerequisite status, saved run counts, personal-best star ratings, and per-skill mastery state. Replays use the normal chapter session flow and configured reward-claim policies; side-quest launches return to the board when the player exits.

## Hub, chapter play and completion

- The hub hero names the player's next step from `buildAcademyJourney()`: the first new chapter in progress or unlocked, and its button starts or resumes it. Once every chapter is done it points to the Quest Board.
- The side rail shows chapters, quests, stars and keepsakes earned, the next chapter, and each companion's state (with you, ready to play, or the chapter that brings it).
- While a chapter session is open, the hero and quick paths are hidden (`data-chapter-active="true"` on the shell) so the activity sits at the top of the page.
- Answer choices carry their shortcut number ("2. liquid") only when the question is not math and no answer contains a digit; a number in front of a numeric answer reads as part of it. Unnumbered answers are labelled "Answer 15", and the help line says that 1–4 pick the first to fourth answer. `chapterMessages.js` decides this and words the labels.
- Answer choices that were already tried are disabled, marked "✕" and labelled "already tried". Feedback names the chosen answer. An activity's `metadata.correctText` and `metadata.successText` are shown when a question or activity is solved.
- The completion screen shows the run's stars as glyphs and as text, the keepsake with its gems and sparkles, new companions, outfits and gymnastics routines, and a "Start Chapter N" button for the next chapter, which receives focus.
- The Quest Board ends with a keepsake shelf. Earned keepsakes are filled and say where they were earned; the rest say what to finish, so the state is never shown by color alone.
- `chapterMessages.js` holds this wording as pure functions, tested in `tests/chapter-messages.test.js`.

## Hands-on games and the game layer

- An activity listed in `src/gameplay/activity-games/activityGameCatalog.js` is played as a game instead of answer buttons. `activityGameView.js` draws it: the firefly hop's stones, number line and dial; the fraction ribbon, with a starting ribbon to match in the Harmony Lens; the treasure balance's beam, pans, weight tray and, once level, its answers; and the sorting baskets with a card to drag.
- A game redraws itself as it is played and hands each new state to the shell, so a redraw after an answer keeps it. It answers through a button with `data-chapter-answer`, like the answer buttons, so attempts, hints, evidence and stars are unchanged.
- The hop dial and the ribbon are sliders: arrow, Page, Home and End keys move them, typed digits set them, and Enter checks the answer. Balance weights and baskets are buttons. The tilt of the beam and every other state are also written out, and the balance's status line is announced.
- The keys 1–4 pick from the answers on screen (`getAnswerChoices`); with none showing, they do nothing rather than reach the dock shortcuts.
- Around every question: a trail of stars (one per question, also given as "1 of 3 stars lit"), a first-try streak from two answers in a row, and the active pet, or Professor Hoot before a pet has joined, in a speech bubble that holds the feedback. The pet flips for a correct answer and giggles kindly at a miss. A correct answer bursts into sparkles and a miss wobbles the answer area; reduced motion leaves out the sparkles and keeps everything still. None of this is saved.

## Gymnastics Studio and Mirror Moves

- A routine opens with Mirror Moves. Four pose buttons, built once from `GYMNASTICS_MOVES`, each show a small figure (`createGymnastPoseIconMarkup`), the pose's name and its arrow key. While the coach shows a pose, its button lights up and its name gains a ✦, so the light never depends on color alone; the buttons are `aria-disabled` until it is the player's turn, and a pose chosen early only says to watch first.
- The arrow keys copy poses from anywhere on the page while the pose buttons show. They are ignored with a modifier, on repeat, in text fields and sliders, and while an overlay is open.
- The status line is a polite live region that names every pose the coach shows, each pose copied, a slip and the pose it should have been, and each round copied. Feedback from a tap stays until the routine moves on to its next moment.
- "Skip to the beat" leaves Mirror Moves. When a stage's controls hide, focus moves on with them: from the pose buttons to "Tap the beat", shown but `aria-disabled` during the count-in, and from there to "Practice again". Starting a routine brings the pose buttons into view, and the keyboard with them when Begin practice had it.
- The shell's 50 ms clock steps the engine, plays each pose's chime as the coach shows it and the ticks of the count-in and beats, and redraws `src/rendering/scenes/drawGymnasticsStudio.js` at the screen's pixel ratio. The drawing only reads the snapshot. The routine's clock stops while the page is hidden. When the player comes back, the engine's `resumeAfterPause` has the coach show the round again if no pose of it was copied yet ("Welcome back! Watch the coach show the poses again."), or counts the beat back in before the next star still waiting ("Welcome back! The beat starts again in 4."); stars already caught stay caught.
- The routine card offers Full tempo and Gentle tempo, a pair of `aria-pressed` buttons that give each tempo's beats a minute; the chosen one also gains a ✓, so the choice never depends on color. It holds until changed and is locked while a routine is under way. Help text under them says that stars count the same at either tempo.

## Starlight Tumble arcade

- The Gymnastics Studio shows a Play Starlight Tumble card, hidden during a chapter's gymnastics activity. It opens the arcade panel in place of the studio; "Back to the studio" returns and focuses the card's button again. Leaving the Gymnastics dock closes the arcade.
- `tumbleArcadeView.js` owns the panel: a lobby with how to play, the arenas (a locked one is a disabled button that says what opens it) and a live preview; play, with the HUD, the stage and the companion's cheers; and results, with the medal, stats, the next goal and any arena just opened. Focus moves to Start, then the stage, then the results heading.
- The stage is one native button, so Space, Enter, a click and a tap all reach it; the up arrow and W also jump. Holding a key or the pointer is a hold. P pauses, and keys 1–5 are ignored during a run. Hiding the page, leaving the window or opening an overlay pauses the run.
- The score, combo, stars and progress bar are text; the progress bar has `aria-valuetext`, and the cheer line is a polite live region, so nothing depends on the canvas or on color.
- The view keeps the animation-frame loop and steps the engine; the canvas drawing in `src/rendering/scenes/drawTumbleArena.js` only reads snapshots. It plays the arcade's galop and effects through the audio service.

