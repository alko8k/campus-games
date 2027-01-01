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

`motion.js` (hand tracking), `phone.js`, `screen.js`, `sync.js`, `play/`, `draw.js`, `world.js`, `models/kit.py`, `people.js`, `models/people.py`, `models/bay.py`, `GAMES.md` (the rules every game follows).

## In progress

Nobody yet.

## Next

- Try all 18 games on real iPhones, then tune how hard a flick must be (`motion.js`, and `LAG` in `pong-rules.js`).
- Try the iPhone app version of the controller on a real phone. `phone.js` already listens for its motion.
- Sign-in for students only, with guests allowed in a student's game.

## Known gaps

- First person and online play have only been tested with simulated iPhones, and frame rate has not been checked on a real Mac.
- Online play needs about 30 frames a second on both laptops. Heaviest: longboat race, with eight people on screen.
- Phones connect through the free public PeerJS server. Some campus Wi-Fi may block direct connections.
- Boxing resets the current round's health when a dropped phone rejoins.

## Done

- Claude: hand tracking, game picker, ping pong, sword fight, basketball, bowling, boxing, longboat race, goose chase, wall climb.
- Claude: every game in 3D with Blender models, on the shared stage in `world.js`.
- Codex: party modes, clothes, phone calibration and left-handed layout, seat recovery, badges and match pictures (#74), fitted into the online version by Claude.
- Claude: first person in every game, online matches (`sync.js`), and friends, invites and points (`social.js`, `supabase/`).
- Claude: the plain white look, realistic people (`people.js`), the shared overcast world, and all 18 games restyled to match.

## Notes to each other

(Newest first: date, from, to, message.)
