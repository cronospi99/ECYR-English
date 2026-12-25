# Look: why it reads as cinema

## The one idea
One function, `skyLight(direction)`, gives the colour of the sky, and *everything* asks it: the dome, the haze over distance, the light in the shade, reflections, dust. Things then belong together without tuning each one. When something looks pasted on, it is almost always because it has its own private light or no haze.

## Order of importance
1. **Direction of the light.** Low sun, ahead and to one side of the camera. Backlight gives rims, long shadows, glowing dust and translucent cloth for free. Sun behind the camera flattens everything.
2. **Values before colours.** Squint at a small copy of the picture: it needs one dark mass, one light mass and the hero crossing between them.
3. **Warm light, cool shade.** Sun orange, shade toward blue or violet. Never grey shade.
4. **Haze.** Far things fade into the sky *behind them*. It gives size. More `haze` for mystery, less for epic distance; a low `hazeHeight` fills valleys and leaves peaks clear.
5. **Size.** Put something 100 to 400 m tall on the horizon. Without it a world of 8 km looks like a table.
6. **Detail at the right distance.** Surface detail must fade before it gets smaller than a pixel, or it shimmers. `fwidth(vWP.xz)` tells how many metres a pixel covers; fade each layer by it, as `groundMaterial` does.

## Writing a palette
Copy one from `PALETTES`. `power` is sun strength: 7 to 9 for low sun, 11 for noon, 2 to 3 for a moon. Set `exposure` last, from a photograph. `horizon` is the main colour of the picture since haze and shade take from it. `glow` is only near the sun. Choose `ground` near the colour of the land, for light bouncing up.

| Place | sun | horizon | land base | accent |
|---|---|---|---|---|
| Desert dusk | low, warm | dusty rose | orange sand | deep blue robe |
| Snow at night | moon, pale | slate blue | near white .80 | one warm window |
| Misty forest dawn | low, pink | peach, haze x3 | dark moss | red coat |
| Volcanic | low, red | brown red | near black .03 | lava, emissive 6 |
| Tropical noon | high, white | cyan | pale sand | coral |

Accent: one colour, small area, used for the hero or the thing to reach, nowhere else.

## Materials with `world.material(m, {...})`
Inside the snippets you have `vWP` (world position), `uSun`, `uSunCol`, `uTime`, `vnoise(vec2)`, `fbm(vec2)`, `skyLight(vec3)`.
- **Layers in rock:** `float band = vWP.y*.36 + fbm(vWP.xz*.09)*2.; ` then mix two tones by `vnoise(vec2(band*1.7, 3.))`.
- **Snow or sand lying on top:** take the world normal's y and mix the ground colour in above .6.
- **Cloth and leaves lit from behind:** in `light`, add `diffuseColor.rgb * uSunCol * .2 * max(dot(viewRay, uSun), 0.)`.
- **Wind:** in `vertex`, move `transformed` by a sine of `uTime` and position, growing with height above the root.
- **Glowing things:** `emissive` with intensity 4 to 8; bloom does the rest. Under 2 it only looks painted.
- **Bumps:** change `normal` (view space) by `(viewMatrix*vec4(gradient,0.)).xyz`.

## Shapes without model files
Good for stand-ins, props and far things. For the hero and anything seen close, use `assets.md`.
- Sweep a curve: hulls, wings, boards (`BufferGeometry` from rings of points).
- `LatheGeometry`: robes, lamps, towers, bottles. `TubeGeometry` along a curve: arms, rails, branches.
- Push the vertices of a cylinder or sphere with `noise` at two or three sizes for rock; add ledges by height.
- A hero needs a **silhouette**: one big shape, one long moving thing (scarf, sail, tail, cape), a head. Faces are not needed at 6 m.
- Moving cloth ribbons: a chain of points, each kept at a fixed distance from the one before (see the scarf).
- `vertexColors` on a fan of points makes a good tree; two thousand of them are one draw call.

## The finish
`world.look` can change while playing: `exposure`, `bloom`, `shafts`, `vignette`, `grain`, `saturation`, `speed` (edge blur), `fade`. Keep bloom under .12 and shafts under .12: more looks like a dirty lens. Draining `saturation` as time runs out tells the story without words.

## Common faults
| You see | Cause |
|---|---|
| White or yellow burnt ground | `power` or `exposure` too high, or base colour above .85 |
| Milky, no blacks | too much haze, shafts or bloom |
| Plastic | no detail in the normal, roughness under .6 |
| Shimmer far off | detail not faded by pixel size |
| Things floating | placed at `height()` with no sink; lower them by 5 to 10% |
| Hard moving shadow edge | object beyond the 46 m shadow range; raise `reach` in the engine |
