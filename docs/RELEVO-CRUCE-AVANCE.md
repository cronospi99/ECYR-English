# Relevo: cruce lento, ascensor y cámara interactiva (Consequence Engine)

Base: commit `a7c6670`. Carpeta: `src/features/conditionals/`. Orden: 1) río, 2) ascensor, 3) cámara interactiva. Sin git (commits: coordinador).

## Estado (compila)
- [x] 0. Arreglo del coordinador en los dos adaptadores.
- [x] 1. Río escrito y probado en el lab: physics/voyage.ts (nuevo), river.ts, tuning.ts, landing.ts, walk.ts, scenePeople.ts, sceneAdapter.ts, camera.ts,
  scene/index.ts, water.ts (estela), Stage.tsx, Console.tsx, Hud.tsx, Game.tsx, conditionals.css, scripts/conditionals-tour/drive.mjs.
  `test-conditionals-physics` 13.283 ok; `test-conditionals-landing` 40 ok (pies <= 3 cm, tambien en viaje; sin exclusion).
  Medido: 6.4 s (5.4 s en movimiento), vel. max 2.16 m/s, acel. max 2.45 m/s2, camara max 0.28 m por cuadro a 30 fps.
  Visto en el juego real a 1366x768 y 390x844 (hojas en el scratchpad `cruce/`). Video en el scratchpad `cruce/cruce.mp4`.
- [x] 2. Ascensor escrito: lift.ts (ride 6.45-6.8 s, 4.8-5.2 s de cabina en marcha, winch 6.8 s (4.3 s); max 2.56 m/s y 2.79 m/s2), liftPeople.ts (paso 1.2, espera), liftAdapter.ts (`sail`, `voyage`),
  scene-lift/index.ts (foco cabina con filtro). `test-conditionals-lift` 48.811 ok. Visto en el juego en 1366x768 y 390x844, 0 errores.
  En vertical la consola baja a 40dvh durante el viaje (`--tall`, `.k-sail`) para que la escena crezca: visto en 390x844.
- [x] 3. Cámara interactiva: scene/orbit.ts (MapView: ventana sobre la toma más amplia; no puede atravesar nada), ui/mapView.ts (gestos y teclas),
  ui/MapButtons.tsx, `hands` en view.ts y en los dos adaptadores, Stage.tsx, CSS. Límites del ascensor: `HOUSE` en scene-lift/camera.ts.
  `LAB=http://localhost:5173 node scripts/test-conditionals-view.mjs [river|lift] [desk|phone]`: 34 + 35 + 37 + 38 ok.
  Dibujos con la vista normal, cerca y lejos: media <= 93, baja <= 74. Partida dibujada Easy -> Medium -> Try another way bien en los dos mapas, PC y teléfono.
- [x] 4. Fase 3, punto 1 (ascensor sin vacío): paredes laterales `flanks()` en scene-lift/building.ts, `FLANK` en layout.ts, `HOUSE` en camera.ts.
  Mismos dibujos (media 95, baja 75). `test-conditionals-lift` mide todas las tomas en 6 tamaños (49.084 ok).
- [x] 5. Fase 3, punto 2 (consola «Who crosses?»): final de conditionals.css, persona al lado del medallón si la pantalla mide 600-880 px de alto.
  `test-conditionals-view.mjs` lo mide a 1280x720, 1024x600 y 1366x768, también con letra grande.
- [x] 6. Fase 3, punto 3 (cámara en Deduction, Sequence, Balance, Testimony): `handsOf`, `sameFrame`, `close` en scene/orbit.ts; `room`/`ROOM`
  (o `section`/`HALL`) en la cámara de cada sala; los cuatro `ui/Stage.tsx`. Probar: `LAB=... node scripts/test-conditionals-rooms-view.mjs [modo] [desk|phone|side]`.
  «Otra vez» y «Siguiente caso»: `CHROME=/opt/pw-browsers/chromium node scripts/test-conditionals-<modo>-ui.mjs again`.
- [x] 7. Fase 3, punto 4: clips `board` y `cross` a ritmo real (`speed` 1) en tutorial/film-recipes.ts; finales dentro de los pesos.
- [x] 8. Calidad baja <= 75 dibujos en partidas enteras: en baja la sombra de la gente la da el abrigo (liftPeople.ts, deduction/scene/index.ts), cuerdas, polea,
  manivela y piezas metidas en su marco sin sombra (scene-lift/index.ts, scene/index.ts); las luces del freno van en el hotel (`brakeLamps`); un solo cristal en el farol.
- [x] 9. Rótulos: ui/tags.ts (río y ascensor) y `hang` en modes/deduction/ui/Stage.tsx buscan el hueco libre más cercano; «Gauges» en una fila (final de conditionals.css).
  `LAB=... node scripts/test-conditionals-labels.mjs [lift|river|deduction] [ANCHOxALTO ...]` lo mide en las 6 medidas.

## Diseño decidido (río)
- `physics/tuning.ts`: `cross` 1.2 -> ~5.8 s (balsa vacía: 1.2 como antes). `physics/river.ts` `raftRail`: posición = integral de una velocidad
  con arranque y frenado suaves (C2) más un empuje por remada (3 remadas); exponer la fase de la remada para el clip `row`.
- Vigilante `watch()`: mide reloj real y cortaba el viaje en equipos lentos; debe rearmarse si `update()` sigue avanzando (igual en `physics/lift/lift.ts`).
- `reverse()`: con cinta de 1.4 s un cruce de 6 s saltaría; usar toda la cinta (8 s) y hasta ~1.8 s de duración si cambia de orilla.
- `ui/sceneAdapter.ts`: secuencia `sail`: esperar a los que suben -> pasarela arriba y remeros en postura (~0.9 s) -> `playTo` -> pasarela abajo -> bajan.
- `scene/landing.ts` `Gangways`: bandera para recoger la pasarela antes de que la balsa se mueva.
- `ui/scenePeople.ts`: HURRY 2.15 -> ~1.2, RUSH 3 -> 1.25; remeros al borde de estribor (remo a 0.8 m a la derecha del cuerpo: hoy la pala atraviesa la cubierta);
  hueso `Oar` deslizado hasta entrar al agua; clip movido con `person.seek(fase)`.
- `scene/camera.ts`/`index.ts`: foco nuevo `sail` que sigue a la balsa con filtro; `resize` sin corte cuando solo cambia el alto de la consola.
- `Game.tsx` + `ui/Stage.tsx`: `sailing` termina cuando la escena avisa que atracó (no a los 1200 ms); mientras, la consola muestra «en camino»,
  foco 'raft' y victoria en espera; botón «Tap to skip / Toca para saltar», Espacio/Enter, con 500 ms de gracia.
- `scripts/conditionals-tour/drive.mjs` debe entender la pantalla de viaje. `WAIT` de `Stage.tsx` 14 s -> 30 s.
## Ascensor
- `physics/lift/lift.ts`: `ride` ~6 s (4 s de cabina en movimiento), `winch` ~5 s, rebote sin tirón; `ui/liftPeople.ts` HURRY 1.9 -> 1.2.
## Cómo probar
- `npx vite --port 5341 --strictPort`; lab `/scripts/conditionals-landing-lab.html`; `LAB=http://localhost:5341 node scripts/test-conditionals-landing.mjs`.
- `npm run test:conditionals`, `-physics`, `-lift`, `-lift-flow`, `-deduction`, `npm run test:motion`, `npx tsc -b --noEmit`.
- Los scripts con `@playwright/test` necesitan `executablePath: '/opt/pw-browsers/chromium'`.

## Batería sin navegador (hoy, todo en verde)
tsc 0; conditionals 14.008 + flow 113.646; physics 13.283; lift 48.811; lift-flow 446.190; deduction 159.394; motion ok.
## Tutorial: cómo regrabar un clip
- Receta en tutorial/film-recipes.ts (pasos con `at` negativo = antes del primer fotograma; `warm` los cubre). Mirar con `--still <carpeta> --every 0.5`; grabar con
  `NODE_PATH=/opt/node22/lib/node_modules node scripts/film-conditionals-tutorial.mjs board cross --master <carpeta>` y pasar a final con `--from <carpeta> board cross`.
- Topes: board webm 1.140.381, mp4 915.724, webp 28.494; cross webm 984.315, mp4 787.686, webp 40.710. Prueba: `node scripts/test-conditionals-tutorial.mjs`.
