# Anatomy of a high-end browser game

What was learned from studying the finished build of *Snowbody*, a snowboarding game in the browser (its credits name three.js, Google's MediaPipe pose models, the font Jost and FXAA). These are ideas in our own words, not its code. The starter engine uses the ones marked *; the others are the road beyond it.

## Layers
1. **First picture.** A tiny blurred image sits in the page itself, a sharp still replaces it, and the live scene fades in lined up with the still. The wait feels short.
2. **Loading by importance.** What the first view needs comes first; finer rock, crowds and village follow while you play. Unpacking runs in workers so the page never freezes.
3. **World data.** The land is stored as layers of numbers per square (height, rock, powder, groomed snow, sun, sky). Its big files end in `.wasm`, but the ones opened were only compressed data in a wasm wrapper.
4. **Stored light.*** How much sun and sky each place gets is worked out ahead. The starter does a small version: shadows of the hills are baked into each vertex, and only things near the player use a live shadow map.
5. **Snow.** Shape at several sizes, light that leaks softly through the grains*, crystals that flash only when they mirror the sun into the eye*, and tracks pressed into it as real depth*.
6. **Air.*** Haze by distance and height, coloured by the sky behind. Beyond the starter: a sea of cloud and mist calculated in 3D.
7. **Finish.*** Bright HDR picture, bloom, blur at speed that leaves the rider sharp, tone curve, grain, edge smoothing.
8. **Simulation.*** Separate from the picture. On the ground, in the air, on a rail and fallen are different states with their own rules.
9. **Rider.** Sculpted parts with their own textures (the starter has a sculpted figure in one pose, not a skeleton). Theirs is a skeleton posed by the physics, blended with a ragdoll when falling; cloth and hair react to airflow.
10. **Camera.*** Dozens of tuned numbers on critically damped springs: distance, height, lens, roll, look-ahead, and checks against land, rock and trees.
11. **Sound.*** No recordings found: noise loops through filters for wind, powder, ice, carving, plus synthesised notes.
12. **Quality ladder.*** It measures frame times and climbs or steps down a list of settings, waits longer after a failed climb, and remembers the result for next time.
13. **Body control.** Webcam at about 640x480, a worker runs two networks (find the person, find the joints), a filter steadies them (One Euro), and lean becomes the same steering number the keys give.
14. **Failure plans.** Lost graphics card, no worker, no camera, dark room: each has a quiet fallback and a human sentence.

## Lessons
- Input, rules, picture and sound are separate parts that only share a few numbers. That is why keys and a whole body can drive the same game.
- Spend on what is always on screen: ground, sky, hero.
- Measure the device; don't guess it.
- The last 20% (camera, landing, first second, failure messages) is what people call quality.

## How to study another finished game
Read the page, list the files and sizes, look for credits, unpack what is only compressed, search the code for key words (`webgl2`, `AudioContext`, `getUserMedia`, `Worker`, `uniform`), and read the parts around them. Say which parts were read. Learn the method; write your own code.
