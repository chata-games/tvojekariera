# ADR 0003: Rebuild the career and pitch as one static browser game

Status: accepted, 2026-09-07. Supersedes the timing and scene details in ADR 0001 and ADR 0002.

The user requested a complete design and graphics rebuild from the original football career direction, with mobile, tablet, desktop, and browser tests.

Keep native Canvas 2D and DOM controls. The small scenes do not need a framework. A static runtime also keeps the parent site deployment simple and avoids CDN availability risks.

Replace the old interface and scene modules with `game/`. Keep authored clubs, position weights, and styles in `js/data.js`. Replace the old art with generated WebP assets. Draw field markings in code to match collision coordinates.

A week now contains optional preparation plus a match. This prevents training from silently skipping fixtures. Matches have four 18-second moments; drills take 45 seconds. Each league round resolves all clubs, while non-league matches stay out of the table. Season averages use a season match count. World awards require actual wins.

Save keys remain compatible. Validate imported data, migrate version 1 saves, confirm overwrites and retirement, and report blocked storage. No backend is required.

The interface uses responsive DOM elements, semantic forms and dialogs, and a Canvas scene with pointer and keyboard input. Pause owns the clock. Scene teardown removes listeners and cancels animation frames. Browser tests run at the deployed subpath.
