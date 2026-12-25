# Streets, cities and rain: how Doce Pedidos works

`examples/doce-pedidos/` is a complete second game on the same engine: a delivery rider crosses a city at night in the rain. Read it when the idea has a road, traffic, buildings, neon, rain, orders to deliver or an endless path. Learn the method and write a new place: do not hand the user this game with other colours.

| File | What to learn from it |
|---|---|
| `engine.js` | The starter engine adapted for a street. It has no `createTerrain`, `groundMaterial`, `createMarks` or `createTrail`, and its only palette is `lluvia`: copy those from the starter if you need them. `cx(z)`, `ry(z)` and their slopes `dcx`, `dry` are the whole road |
| `city.js` | Wet street, buildings, signs, lamps, halos, cables, the far hill, rain |
| `actors.js` | Rider and motorcycle, instanced traffic, people |
| `game.js` | Rules, orders, camera, engine sound, music, the end of the shift |

## The road is two functions
- One sideways curve `cx(z)` and one height `ry(z)`, written twice: in JavaScript for rules and in GLSL for pictures. The two must match to the last number, or cars sink into the road.
- Everything on the road is stored as `off` (metres from the centre line) and `z`. Rules, traffic and near misses then become simple subtraction, however much the road bends. Convert to world space only to draw.
- Travel goes toward -z, where the moon stands, so the street is backlit and the wet ground shines.
- The street is divided in lots of 18 m. `hash(lot, side)` decides the building, the parked car and the people, so an endless city needs no storage and looks the same when you return.

## Making it a city
- **Something huge far away:** a hill of lit houses with a mast. Without it the street has no scale.
- **Rooms without geometry:** the window material follows the eye's ray to the walls behind the glass. Flat walls look inhabited.
- **Wet ground:** the street is drawn a second time, upside down, at half resolution, and the ground reads it with ripples and roughness. Leave out of that pass what nobody will miss (particles, small things).
- **Lights:** very few real lights. Signs are emissive, lamps and headlights are soft discs that face the eye (`createHalos`), and light on the ground is another set of flat patches (`createPools`). The dark patch under each car is one of those too, and it is what stops cars from floating.
- **Rain:** one box of threads that travels with the camera and leans with its speed.
- **One colour owns the goal.** Red-orange is the box, the marked door and the column of light above it.

## Traffic that is fair
- Start with 13 cars and grow to 22 over the first deliveries. New ones on the road appear more than 300 m ahead. After two deliveries, cars may also cross from a side street 40 to 92 m ahead.
- Each car keeps its distance from the one ahead and brakes for the player, so a crash feels like the player's fault.
- Touching starts 30 cm from the body of a car, and the near miss band is the next 75 cm. A near miss needs a difference of speed of 7 m/s, and parked cars don't count, or players farm them.
- Oncoming cars pay more than cars going the same way. The best line is the dangerous one.
- No ramps, bumps or crossings next to a delivery door.

## Time as a story
- One bar, the heat of the food, is the clock. It drops in 40 s at first and each delivery takes 1.25 s away. A crash costs heat, so the punishment and the clock are the same thing.
- A fixed goal (12 orders) gives an ending. After the eighth delivery the sky slowly pales, more with each one: the player sees the end coming without reading anything.
- Missing a door costs that order, not the run.

## Music and engine without files
- Engine: three oscillators through a lowpass filter. Pitch rises inside each gear and drops at the next one. That drop is what makes it a motorcycle.
- Music: a scheduler that writes the next 0.2 s of notes ahead of time, at sixteenth notes. Never play music from `frame()` directly, or it stutters with the picture.

## Testing it
`__doce.auto()` steers by itself, `__doce.state()` tells what happened and `__doce.set({ done: 11 })` jumps near the end. Give every new game the same three tools under its own name: they make it possible to test the ending without playing for five minutes.
