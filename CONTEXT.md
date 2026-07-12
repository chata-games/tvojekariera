# Tvoje kariéra — Context

Domain glossary for the football career game. UI language is Czech; canonical terms below give the Czech UI term and the code/docs term.

## Glossary

- **Played match (odehraný zápas)** — a career match the user plays interactively via the accelerated match engine. Contrast with *simulated match*.
- **Simulated match (simulovaný zápas)** — a career match resolved purely by the stat-based simulation with no interactivity. Any match may be simulated at the user's choice ("Simulovat" vs "Odehrát"); simulated matches carry a small match-rating cap.
- **Accelerated match** — the played-match wrapper: a whole 90-minute match compressed to 1–2 real minutes, alternating *fast-forward* stretches with playable *involvements*. There is no text ticker.
- **Involvement (zapojení)** — a playable sequence that starts when the ball enters the player's zone of influence. Rendered as a *scene*. Roughly 3–4 per match. Events produced in an involvement (goals, saves, tackles, assists) are real match events, not probability modifiers.
- **Fast-forward (rychloposun)** — the auto-played stretch between involvements; a lightweight simulation generates off-ball events (opponent goals, ticking clock) shown as scoreboard/mini-commentary.
- **Scene (scéna)** — a Canvas 2D–rendered, zoomed view of one pitch zone with ~3–6 sprites (the player, nearby teammates/opponents, GK). Used by both involvements and drills.
- **Drill** — an attribute-specific playable training exercise (~60s, single continuous run). One drill per attribute; drill score maps to attribute gain, scaled by age/current level and by position weighting. Replaces the former tap-timing minigame. Not restricted by position — any attribute is trainable, but gains follow the position's OVR weights.
- **Gesture controls** — the only input vocabulary in scenes: tap ground = run there, tap teammate = pass, tap opponent = press/tackle, swipe toward goal = shoot (length = power), swipe in goal view = dive (GK).
- **Attribute-modified gameplay** — player attributes alter scene physics (sprite speed, shot power, dive reach, timing-window width). Low *energie* additionally degrades these in-scene abilities on top of its existing injury-risk effect.
- **Přátelské derby** — friend-vs-friend duel; remains a stat-based mini-narrative simulation, NOT playable.
