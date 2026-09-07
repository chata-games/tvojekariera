# Release verification — 2026-09-07

## Results

- 13 Node rule tests passed. They cover all positions, preparation limits, league accounting, separate cup results, season averages, awards, transfers, save validation and migration, storage failures, and all twenty career seasons through retirement.
- All 28 applicable browser cases passed across the final suite and targeted reruns. The final match rerun passed in Chromium, Firefox, and WebKit. The other project combinations are skipped because the same mechanics are already checked on desktop.
- Screen profiles: desktop 1440 × 1000, iPhone 13 size, Pixel 7 size, iPad size, 844 × 390 landscape, Firefox desktop, and iPhone-sized WebKit.
- Extra visual checks passed at 320 × 568, 768 × 1024, and 1440 × 1000. A running 320-pixel phone scene rotated to 844 × 390 and kept its controls visible.
- Browser journeys cover creation, navigation, training, all four match positions, all six drills, pause and resume, match abandonment, real touch gestures, keyboard shots, save/load, invalid and valid imports, backup, derby, a full 30-week season, transfers, purchases, and retirement.
- Screenshots were inspected for menu, career hub, trophy shelf, and pitch. Runtime requests had no missing files in the checked flows. All runtime paths work under `/tvojekariera/`.
- A first-frame timing error found during visual inspection was fixed. A regression test prevents negative time and large steps after a suspended tab.
- The art consists of twelve WebP files, approximately 508 KiB on disk. It uses generated alpha for sprites and trophies. No CDN or external runtime package is required.

## Commands

```sh
node tests/career.test.js
npm run test:browser
npx playwright test --project=desktop --project=webkit --project=firefox --grep 'play a complete' --workers=1
```

WebKit on this Fedora host needed its Ubuntu ICU 74 and JPEG 8 libraries. They were extracted into `/tmp`; system packages were not changed. A temporary launcher was selected with `TK_WEBKIT_EXEC`. The default configuration uses the standard Playwright browser on supported CI hosts.

These checks used browser device emulation. They do not claim testing on physical iPhone, Android, or tablet hardware.
