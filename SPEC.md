# Tvoje kariéra v2 — Design

## Direction

Build a personal football story from local youth football to the world elite. The interface is Czech. The game works in a browser with touch, mouse, or keyboard. A session can be one short match or a longer run through a season.

## Core loop

Create a 16-year-old player with one of four positions, a style, a name, and a portrait. Start at FC Kozlovice. Each week has one optional preparation action and one required match to advance. Rest gives 30 energy and five morale. A drill costs 12 energy and gives one to four attribute points based on performance and current ability. A completed match costs a net eight energy, pays salary, and changes reputation and coach trust. Poor energy slows the player.

## Playable football

Four 18-second moments form one match. Attackers beat defenders and a moving goalkeeper. Midfielders complete two passes to create an assist, with shooting moments between passing moments. Defenders move within tackling range of a dribbler. Goalkeepers follow incoming shots and move or dive sideways. Timed off-ball goals at the next moments provide an opponent lead for attacking positions or teammate support for defensive positions. They are independent of player input; all additional results come from actual play.

Tap to move; tap a teammate to pass; drag to shoot. Buttons provide alternate controls. Keyboard movement uses arrows or WASD, Space is the main action, and P passes. Pause stops time and input. Hidden browser tabs pause automatically. Leaving a scene discards that unfinished scene without changing the career.

Six 45-second drills train the six attributes. Slalom and endurance require reaching successive gates; endurance adds increasing fatigue. Passing, shooting, defending, and goalkeeping use match mechanics. Training score changes the gain; practice always gives at least one point.

## Career

Thirty weeks make a season. Twelve clubs form each tier. League rounds pair all clubs so the table remains consistent. Cup, European, and international games do not affect league points. Match totals remain across seasons; seasonal averages reset. A year is added after each season.

Offers arrive at weeks 12 and 24 and at season end. A higher tier needs reputation at least `24 × current tier` and overall at least `40 + 5 × current tier`. Each offer shows salary, role, and starting trust. A transfer starts a fresh table; the player confirms this before signing.

League champions earn a title. Three cup wins earn a domestic cup. Three European wins at tier four earn the European trophy. Four international wins in each fourth season earn the world trophy. An elite average rating of eight plus reputation 80 earns the Golden Ball. A season average of eight earns the individual award. Trust 90 earns the captain award.

Career events offer choices with visible consequences. Money buys energy and morale recovery. Career results, history, and trophies remain visible. Retirement occurs at 36 or after an explicit manual confirmation.

## Presentation

Dark emerald and navy interface, ivory text, lime controls, serif headlines. Generated journey art, four player portraits, a grass field, three player sprites, and five trophy types. Canvas draws exact pitch lines and goal geometry over the texture. Controls have large targets and visible keyboard focus. The layout supports portrait phones, tablets, desktop screens, and short landscape screens. Sound is optional and starts off.

## Saves and sharing

Three local save slots use the original `tk_save_` keys. Valid legacy saves migrate. A new career never overwrites an occupied slot without confirmation. Bad data and unavailable storage do not crash the game. A career code provides backup, friend comparison, and a stat-based friendly derby. Restore writes only into an empty slot.

## Release checks

Career rule tests, 20-season progression, browser journeys, screenshots, mobile touch events, keyboard and pause checks, local subpath asset requests, Chrome/Firefox/WebKit checks, and static Pages deployment. Browser device emulation does not claim physical-device testing.
