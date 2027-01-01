# Relevo: cruce lento, ascensor y cámara interactiva (Consequence Engine)

Base: commit `a7c6670`. Carpeta: `src/features/conditionals/`. Orden: 1) río, 2) ascensor, 3) cámara interactiva. Sin git (commits: coordinador).

## Estado
- [x] 0. Arreglo del coordinador: `party` vuelve a false en `ui/sceneAdapter.ts` y `ui/liftAdapter.ts`
- [ ] 1. Río  - [ ] 2. Ascensor  - [ ] 3. Cámara interactiva
(escrito: solo el punto 0; el árbol compila)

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
