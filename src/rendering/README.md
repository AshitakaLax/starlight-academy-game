# Rendering boundary

The rendering layer draws presentation only. It does not update progression, curriculum evidence, rewards, pet stats, saves, or gameplay timers.

## Canvas engine

- `createCanvasRenderer` manages ordered 2D layers, high-DPI backing resolution, resize observation, animation-frame scheduling, page visibility, scene activation, and cleanup.
- Each layer receives an immutable frame description with CSS-pixel dimensions, pixel ratio, capped frame delta, elapsed presentation time, and frame number.
- Reduced-motion mode draws a static frame without scheduling an animation loop. Inactive scenes and hidden pages cancel scheduled frames.
- Layer errors are isolated so a decorative layer cannot prevent sibling layers from drawing.
- `createMaskedTexture` composes a texture with an alpha mask using `destination-in`, preferring OffscreenCanvas with a detached-canvas fallback.
- The hub canvas scene draws the student with a gentle idle bounce and wave, plus its background and sparkle effects. The active pet is a neighboring animated inline-SVG overlay so the saved species, palette, and equipped adornments stay in sync. Essential text and controls remain DOM-based.

- `scenes/drawTumbleArena.js` draws the Starlight Tumble arena from a run snapshot: a sky for each arena's theme, a cheering crowd, the floor, cushions, springboards, ribbon arches, stars, hoops, the posed gymnast in the colors of the player's outfit and ribbon, with a ribbon trail, and short-lived effects the view passes in. Reduced motion turns off parallax, twinkling, bursts and confetti. It keeps no timers and no state.

Rendering modules never fetch assets at runtime. Future assets must be local imports or generated primitives embedded by the offline build.
