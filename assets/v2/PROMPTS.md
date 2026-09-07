# Image generation prompts

Mode: built-in `image_gen` tool. Created 2026-09-07. Final art is in `assets/v2/`.

Post-processing: WebP conversion; crop portrait quadrants and sprite/trophy tiles; resize with transparent padding. Preserve generated alpha. Pitch markings and goal geometry are drawn by Canvas so rendering and collision share coordinates.

## Journey background

```text
Use case: stylized-concept
Asset type: football career browser game menu background, landscape 1536x1024
Primary request: Premium illustrated football game key art. A young footballer seen from behind wearing dark teal jersey number 10, carrying football under arm, standing at the edge of a small Czech village football pitch that visually opens toward a magnificent floodlit stadium in the distance. A journey from local football to world glory.
Style/medium: sophisticated painterly 3D game illustration, tactile grass, cinematic sports game art, no photographic faces.
Composition/framing: player in right third, stadium in middle distance; left half mostly atmospheric dark navy sky and pitch with space for HTML title overlay. Full bleed.
Lighting/mood: blue hour, warm ivory floodlights, emerald grass, ambitious and hopeful.
Constraints: no words, no logos, no watermark; jersey number 10 only.
```

## Player portraits

```text
Use case: stylized-concept
Asset type: four portrait tiles for a Czech football career video game character selector
Primary request: a single square image divided into an exact 2 by 2 grid of four equal square portrait illustrations with no gaps or borders. Each tile shows a different young male football academy player, head and upper chest, centered, entire head inside its tile, wearing the same dark emerald football jersey with ivory collar. Top left: fair skin short brown hair. Top right: dark skin short textured black hair. Bottom left: light olive skin dark wavy hair. Bottom right: medium brown skin short black curls.
Style/medium: polished stylized 3D sports game character art, attractive expressive faces, painterly detail, warm rim lighting.
Scene/backdrop: each tile has a plain dark blue green background.
Constraints: exactly four individual portraits in equal quadrants; no text, no numbers, no brand marks, no watermark.
```

## Pitch source

```text
Use case: stylized-concept
Asset type: portrait top-down football pitch texture for actual browser gameplay
Primary request: a beautiful professional football pitch seen from an exact orthographic bird's-eye view, symmetrical, entire rectangular field visible with a little border. Portrait 1024x1536 composition. Dark emerald grass with alternating subtle mowing stripes. Crisp ivory regulation football field markings. Top and bottom goals centered, small realistic white nets outside end lines. Pitch boundaries at x=8% and 92%, y=8% and 92%. Touchlines straight vertical, halfway line horizontal at center, center circle and two penalty areas. Narrow dark navy stadium track around edges, no audience detail.
Style/medium: premium stylized sports video game environment, finely textured grass, soft floodlight illumination, slightly illustrated realistic material.
Constraints: no people, no ball, no lettering, no logos, no UI, no perspective, no watermark. Perfect straight down camera.
```

## Pitch final edit

```text
Use case: precise-object-edit
Edit the attached top-down football pitch environment. Keep the exact composition, emerald grass, straight-down camera, dark blue edge track, and texture. Remove every single white field marking, every white line and circle, and both goal structures. Replace removed markings with continuous matching green grass. The game engine will draw the exact lines and goals itself. No words, no people. Output portrait 1024x1536.
```

## Player sprites source

```text
Use case: stylized-concept
Asset type: transparent football game sprite strip
Primary request: exactly three small full-body footballer game sprites arranged evenly in a single horizontal row, each entirely inside its own equal-width third of the image. First player wears bright lime green jersey and dark teal shorts, second player wears coral red jersey and dark navy shorts, third goalkeeper wears golden yellow jersey and shorts with gloves. All viewed from high above and slightly behind, facing up toward the top of the image, running pose. Same proportions and scale, clear rounded forms, brown hair, small athletic figures.
Style/medium: polished painterly 3D sports game miniatures, simple readable shapes.
Composition: wide landscape 1536x1024. Each full body centered at x=16.67%,50%,83.33%, y=50%, with generous padding. Three isolated figures only. Genuinely transparent background.
Constraints: no pitch, no floor, no text, no numbers, no extra items, no frames, no watermark. Preserve transparent alpha.
```

## Player sprites final edit

```text
Use case: background-extraction
Remove the entire background from this three-player football sprite strip. Keep exactly the three players, same positions, proportions, colors and full-body poses. Remove ALL dark black backdrop and ALL colored glow around players. Output genuinely transparent alpha everywhere outside each player's silhouette. Do not replace background with black, white, a checkerboard, or a solid color. Preserve each figure precisely. Keep the exact 1536x1024 dimensions and three equal tile layout.
```

## Trophies

```text
Use case: stylized-concept
Asset type: transparent trophy icon atlas for football career game
Primary request: a single wide row of FIVE individual football award icons, equally spaced, each centered in its own equal-width tile. From left to right: silver league shield with gold rim; gold domestic cup with handles; tall silver European trophy with large curved handles; golden globe World Cup trophy; golden football on a small dark pedestal. Each full object contained inside its tile, centered, generous padding. High quality polished 3D illustrated metal, readable silhouette at small size, consistent warm studio light, elegant sports video game art. Transparent alpha background. No text, no lettering, no logos, no watermark. Exactly five objects, no overlaps.
```
