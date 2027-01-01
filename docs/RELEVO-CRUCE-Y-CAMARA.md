# Relevo para Duet: cruce suave, cámara interactiva y nivel trabado

Actualizado el 1 de enero de 2027. Claude Code puede quedarse sin límite en cualquier momento; este archivo
dice qué falta para que Duet lo termine. Lee antes `CLAUDE.md` y `docs/RELEVO-CONDICIONALES.md`.

## Cómo está cada cosa

| Pedido de Esteban | Estado | Dónde |
|---|---|---|
| Al pasar de nivel la pantalla queda en la orilla y «nada sucede» | **Terminado, probado y en producción**; ver «1» | `ui/sceneAdapter.ts`, `ui/liftAdapter.ts` |
| El cruce parece cámara rápida: verlo lento y suave | **Terminado** (río y ascensor) | ver «2» y `docs/RELEVO-CRUCE-AVANCE.md` |
| Poder hacer zoom, alejar y mover la vista del mapa | **Terminado** en río y ascensor; faltan las salas de Deduction, Sequence, Balance y Testimony | `scene/orbit.ts`, `ui/mapView.ts`, `ui/MapButtons.tsx` |
| Clips `cross` y `board` del tutorial | **Falta** regrabarlos: muestran el cruce anterior | `film-recipes.ts` (ampliar `steps` y `speed`) |
| Detalles menores | **Falta**: a 1280x720 se corta la última línea bajo los nombres en «Who crosses?»; en PC el ascensor deja ver una franja fina fuera del hotel | `conditionals.css`, `scene-lift/camera.ts` |

Lo que esté a medias se guarda en la rama `claude/trusting-hawking-w76maz` con un commit que empieza por
«EN CURSO:». `main` (producción) solo lleva lo terminado y probado.
Si no hay ningún commit «EN CURSO:», empieza los puntos 2 y 3 desde `main`.

## 1. Nivel trabado (causa y arreglo)

Al ganar, `celebrate()` ponía `party = true` y nunca volvía a `false`. `Stage` no se vuelve a montar al pasar de
nivel (su clave es el mapa), así que la cámara quedaba fija en la orilla de la celebración: las jugadas ocurrían
fuera de la pantalla. Pasaba en el río y en el ascensor, con «Next level» y con «Try another way».
Arreglo: cuando las mareas bajan (partida nueva) termina la celebración y la cámara vuelve a lo que pide la pantalla.

**Comprobar:** ganar Easy → «Next level» → jugar Medium completo, en los dos mapas; y «Try another way».
En los otros cuatro modos, pasar de un caso al siguiente y confirmar que la escena cambia.

## 2. Cruce lento y suave

Palabras de Esteban: «Quiero que la animación de cuando se mueve el raft o ellos cruzan sea más progresivo, más
suave. Siento que como en cámara rápida pasan al otro lado y ya. Quiero ver cómo cruzan.»

Causa: `physics/tuning.ts` da 1,2 s al viaje y `physics/river.ts` lo topa en 1,2; `folk.hurry(true)` acelera a
quien sigue en la escalera; `Game.tsx` tiene un temporizador fijo de 1200 ms.

- Suben a paso normal (≤ 1,25×) y la balsa los espera. Sube la pasarela, pausa corta y arranca despacio.
- Viaje de 5–6 s con aceleración y frenado suaves, varias remadas completas, balanceo leve y estela.
- Frena, toca el muelle con suavidad, baja la pasarela y bajan de a uno.
- La cámara acompaña de orilla a orilla, cerca, también en computador, sin cortes.
- La siguiente pregunta espera. Un toque en la escena (o Espacio/Enter) salta el viaje, con una indicación discreta
  «Tap to skip». No debe dispararse con el mismo toque de «Cross».
- Ascensor: viaje de 4–5 s con el mismo cuidado (`physics/lift/lift.ts`, `winch`).
- Pies a menos de 4 cm del suelo también durante el viaje (`scripts/test-conditionals-landing.mjs` excluía ese
  momento en la balsa reforzada: quitar la exclusión).
- No cambiar reglas, mareas, estrellas, el aspecto del agua ni la apertura de la compuerta (`vault/`).

## 3. Cámara interactiva

Palabras de Esteban: «que me permitas hacer zoom o alejar, ver diferentes partes, que yo pueda interactuar con el mapa».

- Rueda, arrastrar, pellizcar, doble toque; botones acercar / alejar / volver a la vista (≥ 44 px); teclado + − 0 y flechas.
- Límites: no atravesar paredes ni agua ni ver el vacío detrás del decorado.
- Un toque sigue eligiendo personas y saltando el viaje: distinguir toque de arrastre (~8 px).
- Las etiquetas y medallones siguen en su lugar con la vista movida.
- La vista del jugador se respeta mientras elige o lee; al cruzar, en accidentes, al ganar o al cambiar de nivel,
  vuelve suavemente la cámara automática. Nunca una vista perdida al pasar de nivel.
- Con «Reduce motion» (`@/lib/motion`), sin inercia ni vuelos.
- Dejar la lógica en un módulo reutilizable. Primero río y ascensor; después las salas de Deduction, Sequence,
  Balance y Testimony.

## Antes de subir a producción

Esteban ya autorizó subir este juego directo a producción cuando esté terminado y probado.

1. `npx tsc -b --noEmit`, `npm run test:conditionals`, `-physics`, `-lift`, `-lift-flow`, `-deduction`, `-sequence`,
   `-balance`, `-testimony`, `npm run test:motion`, `node scripts/test-conditionals-landing.mjs`.
2. Partida completa en los dos mapas a 1366×768 y 390×844, sin errores de consola.
3. Presupuesto: media ≤ 120 dibujos y 300 mil triángulos; baja ≤ 75 dibujos.
4. Regrabar los clips del tutorial si cambian los tiempos o el aspecto: `node scripts/film-conditionals-tutorial.mjs`
   (tarda cerca de 30 min con dos procesos) y revisar con `scripts/shoot-conditionals-tutorial.mjs`.
5. Entrada en `CAMBIOS.txt`, `git fetch`, unir `main` sin forzar ni reescribir, `npm run build` y push a `main`.
6. El enlace privado de Esteban se arma con `node scripts/build-conditionals-standalone.mjs <carpeta>`; si Duet no puede
   actualizar el mismo enlace, avisarle que lo nuevo está en la plataforma.

Nota para quien pruebe en esta máquina: Chromium está en `/opt/pw-browsers/chromium`; un navegador a la vez.
