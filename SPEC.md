# Tvoje kariéra — Game Spec

Fotbalová kariérní hra pro web. **Celé UI česky.** Mobile/tablet-first (touch), desktop works too.

## Tech constraints
- Pure static site: `index.html` + ES modules in `js/`, styles in `css/`. **No build step, no external CDNs, no frameworks.** Must run from any static file server.
- Save/load via `localStorage` (multiple save slots, key prefix `tk_save_`).
- Touch-first: big tap targets (min 48px), bottom navigation bar, no hover-dependent UI, `viewport-fit=cover`, works portrait 375×812 up to desktop.
- All art assets live in `assets/` as PNG (manifest below). Code must reference exactly these paths and degrade gracefully (colored placeholder div) if an image is missing.

## Game overview
Player creates a young footballer starting from nothing and climbs to world-class legend status.

### 1. Character creation
- Name (text input), age starts 16.
- Position: `GK` (brankář), `DEF` (obránce), `MID` (záložník), `ATT` (útočník).
- Herní styl per position (e.g. ATT: Sniper/Rychlík/Bomber; MID: Tvůrce hry/Box-to-box; DEF: Stoper/Ofenzivní bek; GK: Reflexy/Hra nohama) — gives small stat bonuses.
- Appearance: pick 1 of 4 avatar portraits (`assets/avatar_1..4.png`) + kit color accent.

### 2. Attributes (0–99)
`rychlost, střelba, přihrávky, obrana, chytání, fyzička` + derived **celkové hodnocení (OVR)** weighted by position. Also `energie` (0–100) and `morálka` (0–100), `reputace` (0–100 drives transfer offers), peníze (plat).

### 3. Career loop (week-based)
Each week the player chooses ONE main action:
- **Trénink**: pick attribute focus → mini tap-timing game (moving marker on a bar, tap in green zone; 3 rounds) determines gain. Costs energy.
- **Odpočinek**: restores energy/morale.
- **Zápas** (when scheduled that week — league/cup/international): interactive match, see below.
Random events between weeks (interview, injury risk if low energy, teammate friendship, sponsor offer…) presented as choice cards with consequences.

### 4. Match engine
- Simulated minute-by-minute text ticker with 3–5 **interactive moments** based on position (ATT: shot timing bar; MID: pass target choice under time; DEF: tackle timing; GK: dive direction guess vs shooter with visual cue). Tap-based, generous timing on mobile.
- Result blends team strengths + player performance. Player gets match rating 1–10 → affects reputation, morale, coach trust, place in lineup.
- Season: 30-week league (simplified table of 12 fictional clubs per tier), domestic cup knockout, from tier 3 upward European cups (**Liga mistrů** at top tier), national team call-ups from reputation ≥60 (kvalifikace + **Mistrovství světa** every 4th season).

### 5. Clubs & transfers
Fictional clubs in 4 tiers (tier 4 youth/village → tier 1 world elite), Czech-flavored + parody European names (e.g. „FC Kozlovice", „Sparta Praha B" style for low tiers; „Real Madrigal", „Manchester Modrý", „Bayern Mnichovsko" style parodies for elite). Transfer windows twice per season: offers appear based on reputation/OVR; player chooses (dilemma: big club less playing time vs small club star role — model **koučova důvěra**/lineup chance). Contracts have salary; money buys lifestyle items that boost morale/training.

### 6. Progression & endgame
- Trophies: liga, pohár, Liga mistrů, MS, **Zlatý míč** (annual, needs elite season stats at top club), kapitán týmu (coach trust + reputation), individual awards (nejlepší střelec…).
- Famous fictional stars appear in events/matches (parody names).
- Career ends at age 36 or by choice → **Síň slávy** summary screen with legacy score, trophies collected, career stats, shareable summary text.

### 7. Kamarádi (local, no backend)
- Export career as a compact base64 "kód kariéry" string; friend imports it on their device.
- Compare screen: side-by-side stats/trophies.
- **Přátelské derby**: simulate a duel between the two players (position-aware mini-narrative + result).
- Local hot-seat: multiple save slots so friends can each run a career on one device.

### 8. Screens
Hlavní menu (logo, pokračovat/nová kariéra/kamarádi) → Tvorba postavy → Hub (bottom nav: **Přehled | Trénink | Zápas | Přestupy | Kariéra | Kamarádi**) → Match screen → Season summary → Síň slávy. Persistent top bar: week/season, energy, morale, money.

## Asset manifest (assets/)
| file | use |
|---|---|
| `logo.png` | game logo, main menu |
| `bg_stadium.png` | main menu background |
| `bg_pitch.png` | match screen background |
| `bg_training.png` | training screen background |
| `avatar_1.png` … `avatar_4.png` | selectable player portraits (transparent bg) |
| `ball.png` | ball icon (transparent) |
| `trophy_league.png`, `trophy_cup.png`, `trophy_cl.png`, `trophy_ws.png`, `trophy_ballon.png` | trophies (transparent) |
| `scout.png` | scout/manager character for transfer events (transparent) |

## Visual style
Vibrant cartoon/flat football style, night-match teal-green pitch tones + gold accents, dark UI (#0d1b2a-ish) with high contrast, rounded cards, chunky buttons. Czech diacritics everywhere in UI text.
