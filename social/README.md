# Clubhouse

The screen calls `install(api)` from `social/index.js` once after creating the lobby. The button opens a native dialog with keyboard navigation.

Results stay in this tab by default. In Clubhouse → History, players may save up to 500 results (names, CPU flags, score, game, winner and time) in this browser. Turning storage off removes the saved copy and keeps the current tab active. Clearing history removes both. No external services are needed.

Run `node --test social/*.test.mjs` from the repository root.

Players groups results by exact nickname. People sharing a nickname on this laptop share a profile. Identical names in one match are excluded from individual stats. These guest profiles are for friendly play, not proof of identity.

Local progress uses the latest 500 retained matches. Clearing history also resets badges and rewards. On install, each result and a reset, the screen can read `api.unlocks(nickname)` when `window` fires `campus-unlocks`. Cosmetic IDs are `star` for one win, `crown` for three consecutive wins and `goose` for three Goose chase matches.

## Student accounts (optional operator setup)

The static site stays playable without a server. Clubhouse → Campus contacts the campus service only after the player asks. It does not use a typed email address as proof of student status.

1. On a Unix host use Node 24.2+ and dedicated private paths **outside the web root**. Run `node social/service.mjs /var/lib/campus/students.sqlite /run/campus/api.sock`. Pre-create both directories. Limit database access to the service and socket access to the service and gateway.
2. Route the same HTTPS origin's `/campus/` paths through the school's student-only single sign-on gateway to the private socket, keeping paths intact. Configure the gateway to enforce current student membership, drop any incoming `X-Campus-Subject` and set it itself from a stable opaque student ID. Do not expose that header or service directly to clients. Use a dedicated database per campus. Disable cross-origin access and rate-limit at the gateway.
3. Gate `GET /campus/connect` with interactive sign-in. Require the resulting school session on API requests. Return 401 for expired API sessions. Match the school's session expiration and sign-out policy on shared devices.
4. Sign in through the Campus tab, return, choose Check sign-in, and register a public nickname. Only a digest of the opaque subject and nickname are stored for an account. Opponents may remain guests. Disconnect only clears this tab's profile. Delete campus profile removes the account, separate from clearing local history.

The included tests use an in-memory database and a simulated gateway. They do not contact an identity provider. No real campus identity provider or deployment is configured in this repository.

### Weekly campus leaderboard

Both students must register in Campus and play with their registered aliases. On the laptop, one player can submit the most recent non-CPU result within a day. The opponent signs in on another device and chooses See standings to approve or decline. The server keeps the two account IDs, winner, game ID, approval and submission time. The top 50 aliases and win counts are visible to other signed-in students. Standings reset Monday at 00:00 UTC. The next standings request removes old results. Deleting an account also deletes results involving that account.

These are friendly, mutually reported standings. The server limits a pair to one confirmed game per UTC day and disallows self-approval. It does not simulate the match, so two collaborators can agree to an inaccurate result.

### Campus tournament

The optional service rotates the tournament game among the eight original titles at midnight UTC. Enter in Campus. The next four entrants form one draw. Coordinate in person, use your exact registered names, play on a signed-in laptop and report the latest result. Refresh on the opponent's device to confirm or dismiss it. The two semifinal winners meet in the final. Signed-in students can view the 20 latest champions of the day. Draws and reports expire at the next UTC midnight, with cleanup on the next tournament request. Deleting a profile also removes its draw. These friendly events rely on both players agreeing to the result.
