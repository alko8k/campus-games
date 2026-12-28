# Clubhouse

The screen calls `install(api)` from `social/index.js` once after creating the lobby. This folder can merge before the shared integration PR. Its button appears when both land.

Results stay in this tab by default. In Clubhouse → History, players may save up to 500 results (names, CPU flags, score, game, winner and time) in this browser. Turning storage off removes the saved copy and keeps the current tab active. Clearing history removes both. No external services are needed.

Run `node --test social/*.test.mjs` from the repository root.

Players groups results by exact nickname. People sharing a nickname on this laptop share a profile. Identical names in one match are excluded from individual stats. These guest profiles are for friendly play, not proof of identity.

Local progress uses the latest 500 retained matches. Clearing history also resets badges and rewards. On install, each result and a reset, the screen can read `api.unlocks(nickname)` when `window` fires `campus-unlocks`. Cosmetic IDs are `star` for one win, `crown` for three consecutive wins and `goose` for three Goose chase matches.
