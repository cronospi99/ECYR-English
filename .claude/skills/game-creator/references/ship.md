# Shipping it

## Publish as an artifact
- Publish from files: `index.html`, `engine.js`, `game.js`, with readable code, not minified. Paths are relative.
- three.js loads from `cdn.jsdelivr.net` through the import map in `index.html`, pinned to 0.170.0. Newer versions split the file in two, so change the version only after testing.
- No other host works: fetch to other sites, remote images and remote audio are blocked. Ship textures as WebP and sounds as MP3 beside the page, or generate them.
- Sound, fullscreen and pointer lock only from a click or key press. No `alert`, no `window.open`.
- Wrap `localStorage` in try/catch. For scores shared between people, look up the page's database capability first.
- Update the title and the `claude:search` description, and remove every trace of the example you started from (Leeward or Doce Pedidos). `scripts/check.py` finds what is left.
- If someone wants the code itself, send the folder; opening `index.html` from disk needs a small local server, because browsers block modules on `file://`.

## Performance
The engine lowers its own resolution, edge smoothing and shadow size when frames come late. It can't fix the scene, so:
- Fewer triangles in anything repeated; check counts with `shoot.py`.
- A heavy `height()` shows as hitches while moving. Simplify the noise before anything else.
- No new objects inside `step` or `frame`: reuse vectors.
- Large see-through sprites are the most expensive thing on phones. Smaller and fewer.
- Up to 2 point lights. Sun and emissive light cover the rest.
- Headless pictures are drawn by the processor. Their timing means nothing for a real graphics card.

## Phones
Portrait needs a wider lens (the rig adds it) and the hero above the words (`raise`). One finger steers, a second one acts. Buttons 44 px or more, nothing under the notch.

## Body control with the webcam (optional, not in the starter, not tested here)
1. The page must declare the camera capability, and should ask only after a click. It is not available in every view, the Claude phone apps included, so keys and touch must always work.
2. Use Google's MediaPipe Pose Landmarker (Apache 2.0). Its model and wasm files must ship with the page, since other hosts are blocked. Check that the page can serve those file types before building on it.
3. Run it in a worker at 25 to 30 pictures a second, on a 640x480 image. Never send or store video, and say so on screen.
4. Turn joints into the same `x`, `y`, `act` that `createInput` gives: lean is the hip-to-shoulder angle, minus the angle while standing still during the first second; crouch is hip height against leg length; a jump is a quick rise of the hips.
5. Smooth with a One Euro filter: steady when still, quick when moving. Leave a dead zone of about 4 degrees.
6. Say what is wrong in human words: too dark, step back, nobody in view.
