# Gameplay modules

This layer contains player-facing activities and orchestration:

- \`chapters/\` — data-driven chapter runtime and checkpoints.
- `activity-games/` — hands-on games that some chapter questions are played as, and the cheers, streak and star trail around every question.
- \`gymnastics/\` — Mirror Moves pose chains, beat checkpoints, independent scores, and no-failure completion; and the Starlight Tumble side arcade.
- \`pets/\` — independent pet collection state, care activities, and active-pet ability selection.
- \`coloring/\` — garment templates, paint tools, and custom design operations.
- \\`wardrobe/\\` — cosmetic item catalog, ownership sources, saved inventory, equipment slots, and wardrobe service.
- \\`coloring/\\` — validated garment masks, clipped brush/eraser/stamp operations, design history, and compressed saved textures.

Gameplay modules own activity rules but not global persistence, currency balances, or DOM presentation. They request those capabilities through injected system interfaces and named actions.
