# ADR-0002: Attribute-specific playable drills replace tap-timing training

## Status

Accepted (2026-07-12)

## Context

Training was a generic "hit the spot" tap-timing bar (3 rounds) regardless of the attribute trained. It should feel like playing football. Options: reuse the match scenes wholesale, a practice-match sim, or dedicated drills per attribute.

## Decision

Each of the six attributes gets its own ~60-second continuous playable **drill**, rendered with the same Canvas 2D scene engine and gesture vocabulary as match involvements:

| Attribute | Drill |
|---|---|
| rychlost | sprint/slalom run — tap gates in rhythm |
| střelba | shooting drill vs GK — swipe placement/power |
| přihrávky | passing gates to moving teammates — tap targets |
| obrana | tackle/intercept vs dribbling opponent — tap timing |
| chytání | shot-stopping — swipe dives |
| fyzička | endurance circuit — sustained rhythm taps |

Drill score maps to attribute gain, scaled by age/current level (as before) and **weighted by position** (higher gains for position-relevant attributes, matching OVR weights). No hard position restrictions. Energy cost unchanged. The 3-round structure and the tap-timing minigame are removed.

## Consequences

- Drills for střelba, chytání and obrana reuse match-scene mechanics, so training doubles as match practice and shares code/assets.
- Six distinct mechanics is more build/asset work than one bar — accepted for variety.
- Position weighting keeps builds sane without blocking off-meta training.
- Needs training-ground art (cones, gates, training pitch background) via codex-imagegen.
