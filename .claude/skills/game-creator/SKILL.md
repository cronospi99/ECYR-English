---
name: game-creator
description: Builds cinematic 3D browser games and game-like art as playable artifacts, with golden light, haze, soft shadows, particles, a living camera and generated sound, using a tested three.js starter engine. Use it whenever the user wants a game, a 3D world, a playable or interactive scene, an endless runner, a racing, snowboarding, flying or exploring game, or says "hazme un juego", "crea un mundo 3D", "un juego como Snowbody", "arte interactivo", "mejora mi juego", "make a game like this", "game-quality graphics", even if they never say "3D" or "engine". Also use it to improve how such a game looks, feels or runs, or to explain how one works.
---
<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com · id er-5c360d91 -->

# Game creator

Make browser games and scenes that look directed, not generated. The quality comes from four things working together: **one consistent light**, **sculpted models and real textures**, **movement that feels physical**, and **looking at the result and fixing it**. A starter engine and a set of sculpting tools cover the first three so the effort goes into the idea.

Reply in the user's language. In-game text too, unless they ask otherwise. Assume the user doesn't program: say what changed in the game, not in the code.

Paths below are relative to this skill's folder. Never write inside it: copy what you need to the working folder. On Windows use `py` instead of `python3`.

## What is here

| File | Read it when |
|---|---|
| `assets/starter/engine.js` | Always copy it. Skim the exports before using them; the comments are the manual |
| `assets/starter/game.js` + `index.html` | Making a game. A complete one (Leeward, a sand sailing game), to be used as a worked example |
| `assets/starter/scene.js` + `scene.html` | Making art, a title scene or anything without rules. The shortest full use of the engine |
| `assets/starter/models.js`, `*.webp` | Leeward's models and textures. The sand, grain, stone, weave and puffs sheets suit most outdoor games; models belong to that game, so make new ones |
| `examples/doce-pedidos/` + `references/street.md` | The idea has a road, a city, traffic, night, rain, neon or orders to deliver. A second complete game, with a wet street and fair traffic |
| `references/assets.md` + `scripts/sculpt/` | Before making the hero, rocks, buildings or ground. **Don't skip this for a finished game**: plain code shapes look like a demo |
| `references/look.md` | Before choosing colours, materials or writing any shader |
| `references/feel.md` | Before writing movement, camera, sound or rules |
| `references/anatomy.md` | Explaining how a big game such as Snowbody works, or scaling past the starter |
| `references/ship.md` | Before publishing, for phones, webcam body control, or performance |
| `scripts/shoot.py` | Every time something visible changes |
| `scripts/check.py` | Before publishing: finds leftovers of the examples, missing files, blocked hosts and no touch or mute |

## Workflow

**0. Read how the user wants to work.** If they ask to see one part first, or to wait for their answer, stop there: deliver only that step and say what comes next. If they just threw an idea, go all the way to a playable game. When they ask for a change to a game that exists, change only that, keep the rest as it was, and play up to that moment before delivering.

**1. Decide the picture and the verb.** Write two lines before any code:
- *Picture:* place, hour, one dominant colour, one support, one accent, and what is large in the distance.
- *Verb:* the one thing the player does with their hands that is pleasant even with no score (carve, glide, swing, leap).

If the user gave a loose idea, choose these yourself and say what you chose. Ask only when two readings would give different games. Don't clone a named game or its characters: take the feeling, and invent the place, the hero and the name.

**2. Copy the starter, then replace its content.** Copy `engine.js` and either the game or the scene files into the working folder; `index.html` must be the name of the page. Keep the engine; rewrite `height()`, the models, the things in the world, the hero and the rules. Start from the example nearest to the idea: open land from Leeward, a road or a city from Doce Pedidos. A desert skiff or a night courier with new colours is not a new game: change the shape of the land, the silhouette of the hero and the verb.

**3. Get one beautiful still first.** Land, sky, hero, camera. No rules yet. Photograph it and fix it until it could be a poster, because every later frame inherits this light.

Once the light works, sculpt the real hero and the main things with `references/assets.md`, and photograph them close up with `--look`. Plain cones and spheres are stand-ins only.

**4. Then the movement.** Make the verb feel good on empty ground before adding goals.

**5. Then goals, sound, title, end.** A run needs a clear start, a reason to go on, an ending that shows a result, and instant restart.

**6. Look at it.** Photograph the title, early play, mid play at speed, the ending and a phone-shaped window:

```bash
npm pack three@0.170.0 && tar xzf three-0.170.0.tgz   # only if the CDN is unreachable from here
python3 scripts/shoot.py GAME_DIR shots --at 2 6 12 20 --js "myStartFunction()" \
  --keys "4:ArrowLeft,4.8:-ArrowLeft" --three package/build/three.module.min.js
python3 scripts/shoot.py GAME_DIR phone --size 390x844 --touch --at 2
```

It stops the clock and plays the seconds unseen, so it works without a graphics card. Give the game a self-steering mode for tests (the starter's title screen steers itself; `__leeward.auto()` and `__doce.auto()` do it in play), a way to read its state and a way to jump near the end, because blind key presses mostly film a crash. Open the pictures and ask:
- Is the hero in frame and readable against the ground at a glance?
- Is there a light side and a shadow side? If everything is mid-bright, lower `exposure` or `power`.
- Do lit surfaces keep their colour? Yellow or white patches mean too much sun power.
- Is there something near, something in the middle and something huge far away?
- Does any text sit on top of the hero?
- Does it hold up beside a real game? If the hero looks like toys or the ground like a pattern, go back to `references/assets.md`.
- Hard squares, black patches, seams, floating or buried things?

Fix, photograph again. Expect several rounds; the first picture is never the one to deliver.

Then play one whole game without drawing (`__game.play(seconds, false)`) and draw a few moments late in it, past a minute. Faults that depend on time, such as a full particle buffer, never show in the first pictures.

**7. Check it.** Run `python3 scripts/check.py GAME_DIR` and fix every line that says FIX. It reads the files only, so it doesn't replace playing the game.

**8. Publish as an artifact** from files, following `references/ship.md`. Where artifacts aren't available, leave the folder and open it with `python3 -m http.server` from inside it. Then tell the user in a few lines what it is and how to play, and be plain about what was not tested: pictures made without a graphics card say nothing about frame rate, so ask them to try it on their machine.

## Engine at a glance

```js
const world = createWorld(canvas, { palette: 'dusk' });      // dusk, noon, dawn, night, or your own object
const land  = createTerrain(world, { height, mat: groundMaterial(world, { base, shade, ripples, glint }) });
const mat   = world.material(new THREE.MeshStandardMaterial({...}), { color, normal, light, vertex, uniforms });
const dust  = createParticles(world, {...});  dust.emit(x,y,z, vx,vy,vz, size, seconds, lit);  dust.update();
const marks = createMarks(world);              marks.add(line, x, z, dx, dz, on, width, depth);  marks.update(x, z);
const model = unpackModels(HEAD, DATA);       const t = world.texture('sand.webp');  await world.ready();
const rig   = createRig(world, height);       rig.follow(position, heading, { distance, up, view, lean, aside, raise }, dt);
const input = createInput(canvas);            // input.read() gives x, y, act from keys, touch or gamepad
const sound = createSound();                  // sound.layer(), sound.set(), sound.note(), sound.thud(); start() inside a click
world.run({ step(dt) { /* rules, fixed 1/120 s */ }, frame(dt, k) { /* pictures, k = how far between two steps */ } });
```

Rules that keep it working:
- **Every material goes through `world.material()`**. One that doesn't gets no haze and will look pasted on.
- **`height(x, z)` is the one truth** for mesh, physics, camera and placement. Keep it cheap: it is called hundreds of thousands of times. No loops over objects.
- **Heading 0 faces +z**, and forward is `(sin h, cos h)`. The dusk and dawn suns stand toward -z, so travelling that way (heading `Math.PI`) is backlit, the most beautiful angle.
- Call each frame: `world.shadowAt(player)`, `land.update(x, z)`, `particles.update()`.
- Colours are linear light, not screen colours. `#cc7744` is roughly `[.60, .18, .06]`.
- Repeated things are `InstancedMesh`. Aim for under 250 draw calls and about 1.5 million triangles; `shoot.py` prints both.
- Place things by `hash(cellX, cellZ)`, so an endless world is the same every time you come back to a place.

## When it isn't an outdoor 3D game

The engine also suits interiors, space, underwater and tabletop scenes: skip `createTerrain`, write a palette, keep the light, haze, finish, camera springs, input and sound. For 2D or pixel games, use only the ideas in `feel.md`, plus `createInput`, `createSound` and `Spring`, on a 2D canvas.

## Honesty

Never paste code or files out of someone else's finished game: learn the technique and write it fresh, as this engine does. Credit any library or font the game ships with. If asked to copy a protected character or brand, offer an original one.
