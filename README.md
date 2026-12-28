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
- `<game>-rules.js` holds a game's rules and `<game>.js` draws and plays it. [GAMES.md](GAMES.md) explains how to add one.
- `world.js` is the 3D stage. The models are made in Blender by the scripts in `models/`, and drawn with [three.js](https://threejs.org).

Phones connect straight to the computer with [PeerJS](https://peerjs.com), which uses its free public server to introduce them.

Working on it with others? Start with [HANDOFF.md](HANDOFF.md).

## Change a model

Edit its script in `models/`, then run it with Blender's Python to rebuild the `.glb`:

    pip install bpy
    python models/pong.py

## Test

    for t in *test.mjs; do node $t; done

## Status

The picker lists all installed titles. Original games use individual GLBs, loaded on demand.
The optional split-screen games in #75 reuse the dock. CPU difficulty and touch swipes
are read by games that support them, including the upgrades in #76.

## Play together

- **Quick match** records one result. Press Rematch to go again. Practice repeats without saving results.
- **Campus Cup** draws five games. The losing player picks the next game from the remaining pool
  on their phone or the laptop. First to three wins. At 2–2, wait for green and flick first.
- **Four-player bracket** runs two semifinals and a final. Pick the mode before connecting phones
  three and four. **King of the hill** rotates the challenger after each match with three or four phones.
  Two people play at once. Keep waiting phones connected.
- **Preview** runs a demonstration without recording a match. Try Low graphics on a slower laptop.
- **Controller settings** has a three-flick calibration, touch mode, left-handed layout and My player.
  Customize your character while on the dock. Tap Ready to signal the host. Recenter when the aim drifts.
  If a phone disconnects, reopen the same tab. The laptop can release the seat by continuing without it.
- **Clubhouse** has history, share cards, badges, rivalries and daily challenges.
  Results stay in the tab unless you choose to save them. Campus accounts, weekly rankings and online
  draws require the [optional service and school sign-in](social/README.md). Guests need no account.

## Additional checks

Use Node 24.2 or newer for the optional campus service tests. From the repository root run
`node --test *test.mjs play/*test.mjs social/*test.mjs`. For the optional games also run
`node --test extras/*test.mjs extras/*/*test.mjs`.

Real iPhone motion, campus connectivity and physical camera scanning still need hardware testing.
