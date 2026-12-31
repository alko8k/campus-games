# Split-screen games

Each folder exports a standard game from `index.js` and isolated scoring rules from `rules.js`.
The shared stage uses the bay model and builds reusable 3D props at scene creation.
Use `node --test extras/*test.mjs extras/*/*test.mjs` with games installed.
The host sets `table.difficulty` optionally. With no setting, the opponent plays at normal strength.
Ties continue until either side leads. A resumed countdown preserves elapsed time and both scores.
