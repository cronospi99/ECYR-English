# Models and textures: what lifts a scene from "demo" to "game"

Code-only shapes and sine-wave ground stay looking like a demo however good the light is. Sculpted models, simulated textures and pressed tracks made the biggest jump in quality of anything tried here. All of it can be made in the workspace, with no paid generation.

## Tools (`scripts/sculpt/`)
Setup, in a folder of its own so it never touches the user's Python (bpy is Blender as a Python module, it takes a few minutes to install and current releases ask for Python 3.13):

```
python3.13 -m venv .sculpt && .sculpt/bin/pip install bpy scikit-image scipy trimesh embreex
```

On Windows the folder is `.sculpt\Scripts`. On the user's own computer, say what you will install and wait for a yes. In a throwaway cloud machine with no venv, `pip install --break-system-packages` is fine. Keep `.sculpt` out of what gets published.

| File | Makes |
|---|---|
| `sdf.py` | Shapes from soft-joined capsules, ellipsoids and boxes, turned into a mesh |
| `sailor.py` | A person: body, then robe and hood dropped on it with Blender's cloth simulation, plus hands, boots, belt |
| `things.py` | Rocks (layers, joints, cracks), broken columns, gate, wall, colossal head |
| `boat.py` | Planked boat, ropes, cargo, lantern, mast, palm, tent, by sweeping curves |
| `ripple.c` | Wind moving sand grains until ripples appear: `gcc -O3 -march=native -ffast-math ripple.c -lm -o ripple && ./ripple > ripple.raw` |
| `tex.py` | Tileable sheets: sand, grain, stone, weave, and lit puffs of dust. `GAME=folder python3 tex.py` |
| `export.py` | Works out soft shade at every point and packs all models in `models.js`. `GAME=folder python3 export.py` |
| `view.py` | Quick render of a model: `python3 view.py sailor.pkl out.jpg "[(-1.6,-3,1.6)]" "(0,0,.9)"` |

Order: sculpt, `view.py`, correct, `export.py`, then `unpackModels(HEAD, DATA)` in the game and `world.material(mat, { shaded: true })`, which gives `vTone` (colour and soft shade) and `vOwn` (position in the model).

## Lessons already paid for
- **Cloth:** start from an offset of the body, let it grow 4 to 6%, bending stiffness about 9, mesh cells near 19 mm. Softer or finer turns into crumpled wool. Pin the belt and collar. Pleat the skirt before simulating.
- **Rock:** smooth noise looks like wax. Use sharp steps in height (layers) plus blocks from nearest-point cells at three sizes, each pushed in or out, and almost no smoothing. Colour in level bands does half the work.
- **Ground:** take one ripple sheet at two sizes and trade between them by noise, wipe ripples from steep faces, let small forms shade each other when the sun is low.
- **Tracks:** `createMarks` draws them from above into a height picture; the ground bends its light and shade by it. Keep them narrower than feels right.
- **Dust:** sprites that hold side light and top light, drawn slightly nearer than they are so the ground doesn't slice them. Few and soft; add tiny hard grains for the spray.
- **Shade at every point** (ambient occlusion) is cheap and makes models sit in the light.
- **Budget:** hero 55k triangles, craft 36k, near rock 10k, far rock 900, palm 15k. Keep the whole picture under 1.5 million. Things that throw live shadows count twice.
- **Set pieces** go on the highest ground nearby, facing the way the player comes. Fix the first two or three by hand so everyone meets them in the first 20 seconds.

## Paid generation (Higgsfield, Magnific)
Useful for faces, animals or anything hard to describe with shapes. Read the current price with the tool's own estimate, tell the user the total, and wait for their yes. Text or image to 3D gives a textured GLB: cut it to budget, and check that its light isn't painted into the texture, or it will fight the scene's sun.
