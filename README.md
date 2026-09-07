# Tvoje kariéra — Cesta mezi legendy

A Czech football career game. Start at 16 in FC Kozlovice, train, play match moments, earn transfers, and finish in the Hall of Fame.

[Play the game](https://chata-games.github.io/tvojekariera/).

## Run locally

The game is a static site. It has no runtime packages, CDN calls, or build step.

```sh
python3 -m http.server 4178
```

Open [localhost:4178](http://localhost:4178).

## Play

- Create a player: name, portrait, position, and style. There are three save slots.
- Each of the 30 weeks has one optional preparation action and one match. Train for 45 seconds or rest. A match takes about 72 seconds.
- Attacker: move, pass, and shoot past a moving goalkeeper. Midfielder: complete passes to create assists, then take shots. Defender: move close and tackle the runner. Goalkeeper: move sideways to stop incoming shots.
- Touch or mouse: tap the ground to move, tap a teammate to pass, drag toward goal to shoot. Tap sideways to dive. Use the action buttons for the same controls.
- Keyboard: arrows or WASD to move, Space for the main action, P to pass, Escape to pause.
- Six drills improve speed, shooting, passing, defence, goalkeeping, and stamina. Energy changes movement speed. Position weights determine the overall rating.
- Every completed match updates the career. League rounds update all twelve clubs. Cup and international results do not change the league table.
- Offers arrive in weeks 12 and 24 and after a season. Transfers reset the league table; the confirmation states this before signing.
- Reputation and ability unlock four club tiers. League, cup, European, international, and individual awards require results. The World Cup award requires four international wins in every fourth season.
- At 36, or after voluntary retirement, the Hall of Fame records career results and trophies.
- Export a career code as a backup. Import a friend to compare stats or play a simulated friendly derby. Restore only into an empty slot.

Saves use localStorage keys `tk_save_1` to `tk_save_3`. Version 1 saves are migrated. The game reports storage errors and offers code export. An interrupted match or drill does not consume a week. Only completed actions are saved. Sound starts off and can be enabled with the note button.

## Tests

Use Node 22 or later:

```sh
npm ci
npm test
npx playwright install --with-deps chromium firefox webkit
npm run test:browser
```

Browser tests serve the game at `/tvojekariera/`, the same subpath used by GitHub Pages. They cover desktop, iPhone-sized Chromium, Android-sized Chromium, tablet, short landscape, Firefox, and iPhone-sized WebKit. They check full matches, six drills, touch input, pause, saves, import/export, a full season, transfers, and retirement. These are browser emulations; they are not tests on physical phones.

## Files

- `game/career.js`: career rules, schedule, tables, transfers, awards, save validation.
- `game/pitch.js`: Canvas scene, input, football physics, drills, pause and cleanup.
- `game/app.js`: Czech interface, screens, dialogs, audio, save handling.
- `game/style.css`: phone, tablet, desktop, and landscape layouts.
- `js/data.js`: position weights, styles, and club names.
- `assets/v2/`: new generated art. See [prompts](assets/v2/PROMPTS.md).
- `tests/`: career tests and browser journeys.

## GitHub Pages

The workflow in `.github/workflows/deploy.yml` tests the career rules and stages only the runtime files. It deploys the static site on pushes to `main`.

One-time setting: **Settings → Pages → Source → GitHub Actions**.

The parent `chata-games.github.io` repository also publishes this game under `tvojekariera/`. All runtime paths are relative.
