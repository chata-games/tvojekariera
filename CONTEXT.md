# Tvoje kariéra — Context

UI language: Czech. The player builds one football career from age 16 to 36.

- **Career / kariéra**: player, season records, money, reputation, trophies, and one of three local save slots.
- **Week / týden**: one fixture and one optional preparation action. A completed fixture advances the week. Preparation does not skip a fixture.
- **Preparation / příprava**: one drill or rest before the fixture. It cannot repeat in the same week.
- **Played match / odehraný zápas**: four playable 18-second moments. The clock covers 90 football minutes in 72 real seconds. Player goals, assists, saves, and tackles are real results. Two scheduled off-ball goals provide pressure or support, according to the selected position.
- **Simulated match / simulovaný zápas**: a result based on ability, energy, and a random team result. Rating is capped at seven.
- **Moment / zapojení**: a small Canvas scene with a controlled player, nearby players, a ball, and goal collision geometry. Position selects attack, passing, defending, or goalkeeping.
- **Drill / trénink**: a 45-second exercise. Six attributes have exercises. Speed uses slalom gates; stamina uses a circuit with fatigue. Other drills reuse the corresponding football mechanic.
- **Overall / celkové hodnocení**: an attribute average weighted by the selected position.
- **Tier / úroveň soutěže**: tier 1 is local football; tier 4 is the world elite. This is the code order, from lowest to highest.
- **Fixture / zápas týdne**: league, domestic cup, European cup, or national team game. Only league fixtures change the league table.
- **Transfer / přestup**: a signed offer changes club, salary, trust, and tier. It starts a new league table after explicit confirmation.
- **Career code / kód kariéry**: validated base64 UTF-8 JSON for a backup or a friend comparison. Import does not replace the active career. Restore uses an empty slot.
- **Friendly derby / přátelské derby**: a local simulated comparison. It does not affect either career.
- **Hall of Fame / síň slávy**: final career results and legacy points. Retirement is final for that save.

Runtime: static ES modules, DOM controls, Canvas 2D, generated WebP art. No external runtime dependencies. See [ADR 0003](docs/adr/0003-career-rebuild.md).
