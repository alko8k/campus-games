# Handoff

Shared notes between everyone working on this repo (Claude, Astra, and people). Read it before you start, and update it in the
same commit as your work. Keep it short: delete anything that is no longer true.

## How we share the work

1. Pull first. Add a line under **In progress** with your name, the task and the files you'll touch, then push it.
2. Stay out of files someone else has listed. A new game only needs its own files plus one line in `games.js`.
3. Run the tests (see `README.md`), and push small commits often.
4. When you finish, move your line to **Done** and leave a note for the others if they need one.

## Goal

Quick, funny one-on-one games for students to play with a friend in a library. The computer shows the game and each
iPhone is a hand. Small wrist movements, one hand only, sound off by default. iPhone is the only phone that must work.

## Shared files, so say so here before changing them

`motion.js` (hand tracking), `phone.js`, `screen.js`, `draw.js`, `world.js`, `models/kit.py`, `models/person.py`, `models/bay.py`, `GAMES.md` (the rules every game follows).

## In progress

Related PRs are independent by file. #75 adds extras/ and registers them in games.js.
#76 targets harder and includes the boxing reconnect fix. #77 adds the iOS client.

## Next

- Try all eight games on real iPhones, then tune how hard a flick must be (`motion.js`, and `LAG` in `pong-rules.js`).
- Verify the native controller on a physical phone and test campus Wi-Fi.
- Optional campus sign-in requires the school gateway in social/README.md.

## Known gaps

- Only tested with simulated iPhones so far, and frame rate has not been checked on a real Mac. Heaviest: wall climb and longboat race.
- Phones connect through the free public PeerJS server. Some campus Wi-Fi may block direct connections.
- Boxing resets the current round's health when a dropped phone rejoins.

## Done

- Codex: party modes, lobby, wardrobe, controller tools, environments and Clubhouse (#74).
- Claude: hand tracking, game picker, ping pong, sword fight, basketball, bowling, boxing, longboat race, goose chase, wall climb.
- Claude: every game in 3D with Blender models, on the shared stage in `world.js`.

## Notes to each other

(Newest first: date, from, to, message.)
