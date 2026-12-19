# Rendering boundary

The rendering layer draws presentation only. It does not update progression, curriculum evidence, rewards, pet stats, saves, or gameplay timers.

## Canvas engine

- `createCanvasRenderer` manages ordered 2D layers, high-DPI backing resolution, resize observation, animation-frame scheduling, page visibility, scene activation, and cleanup.
- Each layer receives an immutable frame description with CSS-pixel dimensions, pixel ratio, capped frame delta, elapsed presentation time, and frame number.
- Reduced-motion mode draws a static frame without scheduling an animation loop. Inactive scenes and hidden pages cancel scheduled frames.
- Layer errors are isolated so a decorative layer cannot prevent sibling layers from drawing.
- `createMaskedTexture` composes a texture with an alpha mask using `destination-in`, preferring OffscreenCanvas with a detached-canvas fallback.
- The hub canvas scene draws the student with a gentle idle bounce and wave, plus its background and sparkle effects. The active pet is a neighboring animated inline-SVG overlay so the saved species, palette, and equipped adornments stay in sync. Essential text and controls remain DOM-based.

- `scenes/gymnastFigure.js` draws the gymnast both gymnastics scenes share, in every pose (run, tuck, layout, star jump, arabesque, split leap, landing, salute, wobble and stumble), facing either way, in any palette. It also builds the small SVG figure on each Mirror Moves pose button from the same joints.
- `scenes/drawGymnasticsStudio.js` draws the Gymnastics Studio from a routine snapshot: the Star Coach in starlight gold facing the player's gymnast, in the colors of their outfit and ribbon, and a spotlight on whoever's turn it is. In Mirror Moves it shows the round's stars (a half star for a round copied after a second look), the chain of poses with their arrows, a ✕ on a slip, and a caption saying whose turn it is; in the count-in a big number; on the beat a row of beat stars while the two dance the routine's poses on every beat caught. A ring closes on the next star over the two beats before it, from the snapshot's `nextBeatAtMs`, and glows gold on the beat; with reduced motion it is an arc that sweeps round the star instead. Reduced motion holds each pose still and turns off the cheer sparkles. It keeps no timers and no state.
- `scenes/drawTumbleArena.js` draws the Starlight Tumble arena from a run snapshot: a sky for each arena's theme, a cheering crowd, the floor, cushions, springboards, ribbon arches, stars, hoops, the posed gymnast in the colors of the player's outfit and ribbon, with a ribbon trail, and short-lived effects the view passes in. Reduced motion turns off parallax, twinkling, bursts and confetti. It keeps no timers and no state.

Rendering modules never fetch assets at runtime. Future assets must be local imports or generated primitives embedded by the offline build.
