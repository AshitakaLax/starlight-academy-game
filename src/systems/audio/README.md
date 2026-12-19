# Audio system

STEP-08 implements local synthesized audio using the Web Audio API. The system owns separate master, music, and sound-effect buses; it does not own progression, narration, curriculum, or save data.

- \`createAudioEngine\` creates no AudioContext until \`unlock()\` is invoked from a user gesture. This complies with browser autoplay restrictions.
- Music is six original pieces in a fairy-tale style, one per scene, written bar by bar in \`musicCatalog.js\`: the Starlight Waltz (academy and chapters), the Moonbeam Lullaby (pets), the Ballroom Gown Waltz (wardrobe), The Royal Map (quests), the Ribbon Ballet (gymnastics) and the Comet Galop, a quick 4/4 piece for the Starlight Tumble arcade. \`audioService.playScene(sceneId)\` switches to a scene that is not a dock destination, such as the arcade. Each has a melody, a harp accompaniment from its chord symbols, usually a soft string pad, and harp glissandos between sections. Each loops after 30 to 63 seconds.
- The instruments in \`instrumentCatalog.js\` (music box, harp, fairy flute, strings, chime and tick) are built from a few oscillators each, with struck or swelling envelopes, and play through a generated reverb and a gentle limiter. No external sound files or network requests are used.
- \`musicSequencer.js\` checks each piece when music is first needed, and turns it into timed note events: every bar must fill its meter, and every chord, note and instrument must exist. \`musicTheory.js\` reads note names, chord symbols and melody bars.
- The engine schedules a bar at a time, a little ahead of the audio clock, and stretches the look-ahead when a background tab slows its timer. A scene change fades the old piece out under the new one; a scene that plays the same piece carries on.
- Effects are short chime phrases for selection, dialog open/close, sparkle and correct answers, and a crisp tick for the gymnastics beat. Each Mirror Moves pose has its own harp-and-chime note, so a chain can be heard as well as seen. The arcade adds its own for the start, jumps, springboards, landings, bumps, stars, hoops and the finish. They use only the notes A, D and E, which belong to every piece's key, so an effect never clashes with the music.
- Mixer settings are validated state actions under \`audio/settings-updated\`; the normal save/autosave and JSON backup systems persist them.
- The mixer exposes master, music, and effects volumes as 0–100 values plus mute. Mute affects the master bus while retaining the independent channel levels.
- If Web Audio is unsupported or blocked, the service reports a quiet fallback and the game continues without audio.

The audio service unlocks on the first interaction inside the academy, routes screen and dialog changes to appropriate sounds, and closes audio resources on app shutdown.

- Narration can duck only the music through `setMusicDuck(factor)`; the saved music volume and sound-effect level remain unchanged. Each duck has a source (`setMusicDuck(factor, source)`, or `audioService.setMusicDuck(source, factor)`), the quietest wins, and each releases on its own. The gymnastics studio drops the music to `gameConfig.audio.rhythmMusicDuck` (20%) while a routine counts in and plays its beats, so the beat leads.
