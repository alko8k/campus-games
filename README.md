# Campus Games

Quick one-on-one games to play with a friend. A computer shows the game, and each iPhone is a hand: it becomes the
paddle, the sword, the bowling ball or whatever else the game needs.

## Play

1. Put this folder on any static web host with https. iPhones only share motion with https pages.
2. Open it on a computer and scan the QR code with each iPhone.
3. Tap Join, allow motion, pick a game.

No phones? Move the pointer to aim and click to swing, against the computer.

## How it works

Plain JavaScript, with no build step.

- `screen.js` is the computer: the lobby, phone connections, and the loop that runs whichever game is picked.
- `phone.js` is the iPhone. `motion.js` turns how it is held into a hand direction and flicks.
- `play/` has the party modes for one laptop, the clothes and the winners' steps. `social/` is what a laptop remembers by itself.
- `<game>-rules.js` holds a game's rules and `<game>.js` draws and plays it. [GAMES.md](GAMES.md) explains how to add one.
- `world.js` is the 3D stage. The models are made in Blender by the scripts in `models/`, and drawn with [three.js](https://threejs.org).

Phones connect straight to the computer with [PeerJS](https://peerjs.com), which uses its free public server to introduce them.

Working on it with others? Start with [HANDOFF.md](HANDOFF.md).

## Play together on one laptop

Options has Campus Cup (first to three wins, the loser picks the next game), four phones (two semifinals and a final) and
winner stays (three or four phones). These never run online and earn no points.

On the phone, Controls sets the flick with three tries and has touch and a left-handed layout. My player changes your clothes.

## Change a model

Edit its script in `models/`, then run it with Blender's Python to rebuild the `.glb`:

    pip install bpy
    python models/pong.py

## Test

    for t in *test.mjs play/*test.mjs social/*test.mjs; do node $t; done

## Status

Eight games: ping pong, sword fight, basketball, bowling, boxing, longboat race, goose chase and wall climb.
A new one only needs its own files plus one line in `games.js`.
None of it has been tried on real iPhones yet, so flick feel (`motion.js`, and `LAG` in `pong-rules.js`) may need tuning.

## Players, friends and points

This is the only account system. "On this laptop" in the same panel is just this browser's own recent matches, badges and daily
challenge. They are gone when the tab closes unless someone ticks the box to keep them, and they never touch points.

`social.js` talks to a Supabase database set up by `supabase/schema.sql`. The page can only call the functions listed at the end
of that file. `config.js` holds the address and the public key. A player is a secret kept in one browser, so clearing it loses
the player. A win is worth 20 points and a loss costs 10, once both screens agree on the result. Only five matches a day against
the same person count.

    supabase/test.sh    # checks the database in a throwaway local Postgres

## Credits

- People, skins, hair and clothes: MakeHuman (CC0). Sky: Poly Haven (CC0).
- Canada goose: Microsoft Rocketbox (MIT, `models/geese-license.txt`).
- Font: Geist (OFL, `fonts/geist-LICENSE.txt`).
