# ADR-0001: Replace the ticker match engine with a playable accelerated match

## Status

Accepted (2026-07-12)

## Context

The original match engine was a minute-by-minute text ticker interrupted by 3–5 tap-based "interactive moments". The game should instead let the user actually *play* football in the position they chose. Options considered:

1. Keep the ticker, upgrade moments to arcade scenes.
2. Fully playable continuous 11v11 match.
3. **Whole match, accelerated**: no ticker; a 90-minute match compressed to 1–2 real minutes alternating fast-forward stretches with zoomed playable involvements.

## Decision

Option 3. A played match is a sequence of **fast-forwards** (lightweight sim generating off-ball events, shown as scoreboard/mini-commentary) and **involvements** (Canvas 2D zoomed scenes, ~3–6 sprites, tap/swipe controls). Involvement outcomes are **real match events** — a goal scored in a scene is a goal in the match; the match rating derives from involvement performance. GK involvements are shot-stopping (swipe dive) plus distribution (tap teammate). Player attributes modify scene physics (speed, power, reach, timing windows); low energy degrades them further. Any match can instead be **simulated** with the pure stat engine (small rating cap). The old ticker and tap-timing interactive moments are removed, not kept as a fallback. Rendering is Canvas 2D with sprite sheets — no frameworks, no build step, per repo constraints.

## Consequences

- Matches take 1–2 minutes; a 30-week season stays playable, and "Simulovat" keeps the grind optional.
- Full-pitch 11v11 AI is never needed; only zone-level scenes with a handful of sprites.
- Career progression stays meaningful because attributes shape gameplay, not just sim odds.
- Removing the ticker means simulated matches have no interactivity at all — accepted trade-off for a simpler codebase.
- New art is required: top-down tintable player/GK sprite sheets, ball, pitch-zone backgrounds (generated via codex-imagegen).
