# Writing a game

Each player sees the game through their own eyes, on their own laptop, or on half of a shared one. Each holds an iPhone in one hand, and the phone is their hand. They are sitting in a
library, so games are played with small wrist movements, rounds last under about 90 seconds, and it must be funny and
readable at a glance. `pong.js` is the example to copy. Plain JavaScript modules, no libraries, no build step.

A game is these files:

- `<id>-rules.js`: pure logic (no drawing, DOM, sound, or `Date.now()`; time is always passed in, in seconds).
- `<id>.js`: exports `TITLE`, `HOW` (one short sentence on how to play), optional `PRESS = true`, and `create(table)`.

`models/<id>.py` and `models/<id>.glb`, plus the id in `FILES` at the top of `world.js` and in `games.js`,

and one test, `<id>-test.mjs`, run with `node <id>-test.mjs`, using `node:assert`.

`create(table)` returns:

- `begin(now)`: called when play starts, and again after a dropped phone rejoins. Restart the current point, turn or
  round without losing the score. The 3-2-1 countdown has already happened. Time stops while the game is paused, so a
  game with a clock only needs to start it the first time.
- `swing(side, power, travel, now, lag)`: a flick. `power` is 0 to 1. `travel` is a unit vector [right, up, forward]
  for the direction the phone's top moved, or **null** (touch, mouse and computer players), so pick a sensible default.
  `lag` is how many seconds ago the flick happened, measured for each phone (about 0.08), and 0 for a pointer or the computer.
  Online, `delay` is added to both.
- `update(now)`: every frame. Also run the computer player here, for any `side` where `table.isCpu(side)` is true. It can
  change mid-game. It should be beatable but not a pushover.
- `result()`: null while playing, then `{ winner: 0 or 1, text: 'short score line' }`. Never a tie: play on or break it.
- `draw(x, now, view)`: draw everything on a 1600 x 900 stage. `view` {L, R, T, B} is the visible area, so fill all of it.

`table` offers:

- `hands[side]`: live unit vector [right, up, forward] for where the top of the phone points. [0,1,0] is upright, [0,0,1]
  points at the screen, [1,0,0] points right. Tilting and pointing are reliable. The phone's position in the room is not
  available. Read it fresh each frame (the array entries get replaced). Comfortable wrist range is about 0.5 either way
  from the resting pose, and people drift, so be forgiving.
- `aim(side, [r,u,f])`: moves the computer player's hand (smoothed for you). Only use it for computer sides.
- `views`: which players this screen shows. `[0]` or `[1]` fills the screen with that player's view, `[0, 1]` splits it.
- `random()`: use this, not `Math.random`, for anything that changes the result. `Math.random` is fine for looks and the computer.
- `delay`: online, how many seconds late a rival's input can arrive. Wait this much longer before you call a swing missed.
- `isCpu(side)`, `nameOf(side)`.
- `touch(side)`: true if that player swipes on their phone's screen instead of moving it. A swipe has a `travel` with no forward part,
  and a tap has none.
- `difficulty`: how good the computer player should be: 0.7, 1 or 1.3. Always 1 online.
- `call(text)`: big announcement across the upper middle of the screen, at about y = 215 to 300, for 1.3 seconds.
- `say(side, big, small, buzz)`: text on that player's phone. `big` is at most about 14 characters. Send on events only,
  never every frame.
- `sound(freq, volume 0-0.4, seconds)`: a short blip. `shake()`: a small screen shake, for big hits.

Online, both laptops run the same game from the same inputs (`sync.js`), so a game must give the same result on both: change
the state only in `swing` and `update`, use the `now` you are given, and never let `draw` change anything they read.

## Drawing

Everything in the world is real 3D: models made in Blender, drawn by `world.js` with three.js. A flat canvas sits on top
for scores, labels and timing rings only. Look at `pong.js`, `models/pong.py` and `world.js` before you start.

**Models.** Write `models/<id>.py` using the helpers in `models/kit.py` (`ball`, `box`, `cyl`, `lathe`, `tube`, `slab`, `cut`,
`join`, `group`, `mat`), and run it with Blender's Python to make `models/<id>.glb`. Real metres, Z up, facing -Y. In the game
that is Y up, facing +Z, so Blender (x, y, z) becomes (x, z, -y). Give each thing the game uses its own top-level name, with
its origin where it should turn or sit: held items start at the hand and go straight up. Build realistic things at their
real size with fine bevels, in the quiet colours at the top of `models/kit.py`. A material's name picks its texture: the list is there too. Keep a file under about 500 KB and 25,000 triangles.

**World.** In `create`, build one scene and reuse it. Never create geometry, materials or objects in `draw`.

- `newScene({ top, low, sun, focus, reach })`: sky, soft daylight and shadows. `reach` is the metres around `focus` that get shadows.
- `bay(scene, { deck, sea, turn, around, firs })`: a calm sea, hazy ridges (towards -Z) and a 12 x 9 m concrete terrace at height 0. `firs` does nothing now. `around` adds the view behind too.
- `person(side)`: the player (`people.js`), a realistic adult 1.74 m tall, facing +Z. `stand(now)` resets the pose, so call it first each
  frame, then move the handles and the body follows, with real joints:
  - `right` and `left`: where each palm is. Resting at (∓0.27, 0.8, 0.09); chest height is 1.25, the shoulder 1.43, the top of the head 1.74.
    An arm reaches about 0.6 from its shoulder. Something added to `right` goes straight up out of the fist, and the fingers close round it.
    An empty hand hangs open. A hand sent out of reach stops where the arm ends, with what it holds.
  - `body`: the hips, resting at about (0, 0.95, 0). Lower `position.y` to bend the knees or sit. `rotation` leans and turns the chest.
  - `head`: `rotation` only, from straight ahead. `footL` and `footR`: the ankles, resting at (±0.1, 0.08).
  - `face('smile' or 'ouch')`, and `worn(bone)` for something that should stay on them, such as a bib.
- `point(hand, table.hands[side])`: turns a hand, and what it holds, to match the player's real phone.
- `model(file, part)`, `paint(object, materialName, color)`.
- `eyes(side, person, fov)`: a player's own view: `{ root, cam, hand, hold }`. Make one for each side in `table.views` and pass
  that side's `person`, which hides them from themselves. Put `root` where the person's root is. Add held items to `hand`, and call
  `hold([x, y, z], table.hands[side])` each frame to place their real arm in view (x is their left, so their right hand is negative).
  Move `cam.position` (about [0, 1.62, 0.1]) and `cam.rotation.x` (up is positive) for looks, lunges and hits.
- `camera(fov, from, to)`, then `render(scene, [cam], now)`, or `render(scene, [cam0, cam1], now)` for split screen: side 0 on the
  left, side 1 on the right, each half as wide as it is tall minus a ninth (8:9). Set `object.userData.only = 0` or `1` to show something in that player's view only.
- `toStage([x, y, z], cam)`: where a 3D point lands on the flat 1600 x 900 stage, plus pixels per metre there. Call it after `render`.

**Flat layer.** `draw(x, now, view)` moves the models, calls `render`, then draws on `x`: `scoreboard` (y 20 to 80) and, from
`draw.js` too, `label` for words on a see-through white plate, `meter` for thin bars, `plate` and `text`. Words over the 3D view always sit on a plate, at size 26 or more. `split(x, view, paint, table.views)` calls `paint` for each view, and draws the divider if there are two. Keep this layer light. Do not draw scenery, people or objects on it.

Side 0 is always blue and on the left, side 1 vermilion and on the right (`COLORS`). Games are first person: you see your own arm and what it holds, and your rival across from you or beside you.
Every live phone movement should visibly move something, because that is the whole point. Keep the rival, the thing to hit and your own hand all easy to see, with sky and
mountains above. Add life: anticipation, follow-through, squash, faces that react, small camera pushes on big moments.

Wording: plain, friendly, sentence case. Never use the words UBC, Thunderbirds, Wii or Nintendo, or any logo.

Code style: the shortest code that fully works. No speculative options, wrappers or abstractions. Comment only what the
code cannot show. 
