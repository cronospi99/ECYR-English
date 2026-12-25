# Feel: movement, camera, sound, rules

## Loop
Rules run in fixed steps of 1/120 s and pictures fall between two of them (`k`). So the game plays the same on a 60 Hz phone and a 144 Hz screen. Never put physics in `frame`. For anything that eases, use `damp(a, b, rate, dt)` or `Spring`, never `a += (b-a)*.1`.

## Movement on land
1. Take the slope normal. Apply gravity, then remove the part that pushes into the slope: what remains pulls downhill.
2. Split speed into forward and sideways. Kill sideways speed with *grip*, less of it when fast: that is carving and sliding.
3. Drag grows with speed, so there is a natural top speed instead of a hard cap.
4. Leave the ground when the land falls away faster than you do. On landing, remove only the speed into the slope: a landing that matches the slope keeps its speed. This is the whole joy of downhill games.
5. Be generous: collect radius bigger than the thing, obstacles smaller than they look, and presses remembered for about .15 s.

Good numbers: turning 1 to 2 rad/s, less when fast; gravity 12 to 15 on the ground and 10 to 13 in the air (real 9.8 feels floaty); top speed 30 to 45 m/s.

## The camera is half the feel
- Look where the player is *going* (velocity), not where the hero points.
- With speed: further back, lower, wider lens (58 to 76 degrees). In the air: back off a little.
- Springs of different speeds: yaw slow, height quick. Roll into turns by a few degrees.
- Never inside the land, and never let the hero leave the frame. `createRig` handles both.
- Bump it on landings, gates and crashes. Respect reduced motion (the rig does).
- The title is a different shot: longer lens, lower, hero to one side (`aside`) with the game running behind the words.

## Every action answers three ways
Something moves, something is seen (dust, sparks, a mark in the ground), something is heard. Scale all three by how hard it was.

## Sound without files
- Loops of filtered noise that follow the game: wind (lowpass, 260 to 1200 Hz with speed), ground (bandpass), carving (higher, by sideways speed). Silence the ground in the air: that hush sells the jump.
- Notes from a pentatonic scale can't clash. Climb it with the chain.
- `sound.start()` must be called inside a click or key press. Always offer mute.

## Rules worth playing
- One verb, one risk, one reward. The best line should also be the dangerous one.
- Show the way with things to collect, in curves that the verb likes to follow. They teach the game better than text.
- Time as fuel: collecting buys time, and each gate buys less than the last, so a run always ends.
- Losing costs speed and the chain, not the run, unless the game is about precision.
- Under 20 words of instruction. Restart in one press.

## Turning this into other games
| Idea | Change |
|---|---|
| Snow, surf, skate | same movement; shape of `height()` and the marks left behind |
| Flying, gliding | no ground contact; lift by speed and pitch; rings; land far below |
| Racing | road as a curve; flatten `height()` near it; more grip |
| Walking, exploring | slower, camera 4 m, look freely; places instead of points |
| Boat on water | `height()` with time in it (moving waves; add the same in `vertex`); glossy material |
| Pure art | no input, slow camera path, weather, one warm light |
