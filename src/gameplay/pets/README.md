# Pet collection, care, and abilities (STEP-16–18)

- `petCatalog.js` defines validated, immutable Pegasus, Phoenix, and Nymph Kitten definitions, stable IDs, species-specific appearance palettes, and one starter companion (Pegasus).
- Every companion that is not a starter names its `unlockChapterId`: Phoenix joins after Chapter 2 and Nymph Kitten after Chapter 5. `petCatalog.listUnlockedBy(chapterId)` lists the companions a chapter brings.
- `petCollectionState.js` owns the serializable `petCollection` save domain. Each pet has independent unlock source, palette selection, bond experience, and feeding/grooming/play progress counters. Selectors normalize older or malformed optional fields without sharing progress between companions.
- `petActions.js` validates unlock, active-pet, appearance, and care actions. Locked companions cannot be selected, customized, or receive care; unlock source IDs are recorded.
- `createPetCollectionService.js` exposes collection snapshots, unlocks, active selection, per-pet appearance updates, and the `performCare` API. It never resets another pet's state when switching.
- `unlockSource(chapterId)` unlocks every companion that chapter brings and reports which were new. The chapter runtime calls it when a chapter is completed, and `restoreCompletionUnlocks()` calls it for every completed chapter when a save is loaded or imported, so saves made before companions had unlock chapters catch up. Locked companion cards and the hub rail name the chapter that brings each friend.
- Feeding, grooming, and ribbon play are optional actions. Each awards +25 to its own bounded care meter (maximum 100) and +5 bond experience. A care moment is recorded separately, so using an activity while its meter is full still gives positive friendship progression.
- Care progression settings live in `gameConfig.petCare`. Action payloads contain only pet ID and care type; callers cannot choose their own progress or bond rewards.
- `gameConfig.petAbilities.definitions` assigns one unique, species-specific ability to each companion. Pegasus's Skyward Shine adds 10 care points to grooming, Phoenix's Ember Treat adds 10 to feeding, and Nymph Kitten's Ribbontail Whirl adds 10 to ribbon play.
- `petAbilities.js` derives one active ability from the saved active pet. Only a matching care interaction performed for that active pet receives its bonus. Switching companions immediately replaces the bonus; inactive pet interactions receive only the base care amount.
- Ability configuration affects only optional care-meter progression. It is not read by question generation, adaptive difficulty, hint selection, answer validation, or curriculum mastery.
- The browser initializes pet collection defaults before save restoration; the existing default merge keeps legacy saves compatible.
- The Pets destination displays the collection, locked/unlocked status, active companion, appearance palette, care meters, and one-click treat feeding, sparkle grooming, and ribbon-toss play. Each card displays its ability, while the active companion's ability is highlighted and summarized in the Pets status area.

No elapsed-time or inactivity logic exists in the collection model, so care and bond progress cannot decay.



## Animated companion presentation

The Pets screen uses the presentation-only `src/ui/petCharacter.js` helper to render each species as a small inline SVG character in the selected appearance palette. Every species shares one rig: a body that breathes, a head that tilts, wings that flutter, a tail that wags, and a face with open eyes that blink, happy eyes, blush and a mouth that opens. The Phoenix's crest flickers, the Nymph Kitten's ears twitch, and each species has its own drifting motes (stars and a cloud, embers, or fireflies and a petal).

Each care moment plays its own one-shot reaction with a happy face: a treat drops in and the pet chomps before hearts rise; a brush sweeps across while the pet wiggles and glows; the pet flips for the ribbon in a burst of confetti. Tapping a met companion (its "Say hi" button) plays a giggle with a heart and a greeting in the Pets status line. Saying hi changes no care, bond, reward, or ability progress. Reactions are not persisted. With reduced motion, a reaction is shown as a still picture with its effects and a happy face. The artwork is bundled into the self-contained offline HTML.

CSS animations replace an element's own SVG `transform`, so a moving part never carries one: it wraps a child that holds its position. Worn adornments sit inside the moving character, so headwear tilts with the head and the necklace swings at the neck. After a pet control rebuilds the collection, keyboard focus returns to the same control.


Appearance selection dispatches the validated `pets/appearance-updated` action. The UI resolves the saved palette ID into a pet-character presentation and applies its primary, secondary, and accent colors to the character stage as well as the inline SVG. This forces every palette-driven part of the artwork to repaint immediately. The selected palette ID is saved with the pet and is verified after an offline browser reload; changing appearance does not affect care or bond progress.

The academy hub places the active animated companion beside the student, where it does a little hop and smile every few seconds. It follows the saved active pet and appearance palette. Currently equipped Wardrobe headwear and accessory-slot items are echoed as small, animated pet adornments; unequipped, merely owned, and locked pieces are not shown. Both the hub companion and the Pets collection preview refresh when a pet, palette, or equipped accessory changes.
