# Relevo de Sequence (The Tidal Lock)

Idea aprobada: `docs/plan-modos-mapas.md`. 
**Estado: se juega completo, abierto en el menú, sin publicar.** Rama `claude/consequence-sequence`, hecha sobre
`claude/trusting-hawking-w76maz` (6e8d8ea) y con `claude/consequence-esclusa` ya unida. La escena tiene su nota: `docs/RELEVO-ESCLUSA.md`.

| Parte | Dónde | Estado |
|---|---|---|
| Lógica, 6 casos | `modes/sequence/` (`machine`, `plan`, `solver`, `cases`, `reel`, `session`) | Terminada |
| Oraciones y textos | `text.ts`, `story.ts` | Terminados. Nuevo `orderOf(line)`: la explicación cita la oración en el mismo orden que la tira |
| Interfaz | `SequenceGame.tsx`, `sequence.css`, `ui/` | Terminada |
| Música | `audio/arrange-lock.ts`, `audio/lock-time.ts` | Terminada |
| Escena 3D | `scene-lock/`, `physics/lock/` | Terminada por su hilo y unida aquí en su versión final (56b511ef) |
| Portadas de los casos | `public/images/conditionals/sequence/` | Sacadas de la escena con `scripts/shot-conditionals-sequence.mjs` |
| Abrir el modo | `modes.ts` | Abierto (`ready`) |

## Para unir
1. Unir `claude/consequence-sequence` (ya trae la esclusa) sobre la rama de integración. Antes, si el clon es parcial:
   `git fetch --unshallow`.
2. Fuera de `modes/sequence/` solo hay líneas añadidas: `modes.ts` (la entrada `sequence`), `package.json` (una orden),
   `audio/maps.ts`, `audio/score.ts` (6 acordes), `audio/synth.ts` (instrumento `marimba` y un cierre más seguro de las notas),
   `audio/engine.ts` (`lock` en el estado, golpe `steam`) y la descripción en `scripts/build-conditionals-standalone.mjs`. Si chocan
   con otro modo, se quedan las dos líneas.
3. Si cambió `scene-lock/`, repetir las portadas: `node scripts/shot-conditionals-sequence.mjs`.
4. Pasar las pruebas de abajo y `npm run build`. No publicar hasta que el usuario lo diga: el juego sale completo.

## Pruebas
| Orden | Qué mira |
|---|---|
| `npm run test:conditionals-sequence` | Lógica, 15 partes |
| `node scripts/check-conditionals-sequence-text.mjs` | 333 oraciones y 718 rotas |
| `npm run test:conditionals-sequence-ui` | La partida en el navegador. `desktop phone side tablet`: los 6 casos hasta las 3 estrellas; `keyboard`: solo teclado; `accident`: fallo, repetición y arreglo; `scene`: con la escena 3D; `lost`: se pierde WebGL y sigue el dibujo. Ninguna admite errores de consola, botones menores de 44 px ni textos cortados |
| `node scripts/test-conditionals-audio.mjs` | Apartado `lock:`: las voces entran en el orden de las maniobras, planear suena igual acierte o no, 40 voces como tope, todo se libera al salir |

Página de trabajo: `npx vite` y `/scripts/conditionals-sequence-lab.html?case=maiden` (`&view=2d` sin WebGL, `&fps=1` contador).

## Interfaz: cómo está hecha
- `SequenceGame.tsx` guarda la sesión y los paneles. Toda jugada pasa por `act`, que avisa al sonido (`ui/cues.ts`).
- `ui/usePlayer.ts` es el reloj de la película: pausa, lento, saltar, repetir y rebobinar. Un paso dura `LOCK_BEAT`, medio compás de la música.
- `ui/Stage.tsx` pone la escena; si no hay WebGL o se pierde, `ui/Schematic.tsx` dibuja la misma esclusa en 2D. `ui/callouts.ts` reparte los
  marcadores en dos columnas para que no tapen la cámara.
- `ui/Board.tsx` es la consola: trabajos, cuatro tarjetas o película con explicación. `Tape.tsx` es la tira perforada del plan y `Lever.tsx` la palanca.
- `ui/words.ts` une cada trabajo con su pieza de la escena y guarda el glosario que se toca dentro de las oraciones.
- Se guarda en `conditionals:sequence:stars:<caso>` y `conditionals:sequence:rules`.

## Música: cómo está hecha
Mi dórico a 116. La marimba hace tic tac y las cuerdas suben como la marea. Al planear, cada oración da una vuelta más al resorte, sea buena o
mala. Con la palanca, cada trabajo es una voz (`LOCK_VOICE`) que entra en canon al empezar, así que el orden se oye. Un accidente arrastra el reloj.

## Sin comprobar
- Ningún celular, tableta ni computador real: ni fluidez, ni tacto, ni cómo suena. La música se midió (volumen parejo con el río y el muelle), nadie la ha oído.
- Firefox y Safari. Todo se probó en Chromium sin tarjeta gráfica.

Comprobado el 1 de enero de 2027 con la escena final: las 8 partidas de navegador, la lógica, el audio, los nombres, los tipos, la compilación y la
entrada y salida desde el menú de la versión compilada.

## Lógica: cómo se usa
- `touch` (gratis) da 4 tarjetas: 3 correctas y 1 rota. `answer` cuesta 1 marea; una rota atasca gratis. `pull` ejecuta: si falla, 2 mareas
  y se conserva el plan. `strike` tacha gratis sin devolver la marea; `undo` la devuelve (sin límite / 2 / 1). `hint` nunca da la oración.
- La máquina elige el **peor** orden permitido. Explicaciones: `unsaid`, `said`, `silence`, `clash`.
- `reelNow(sesión)` da la película, `momentAt(película, t)` el estado en cada instante, `rules(sesión).cues(película)` los avisos de sonido.
- `high-water` tarda ~0,2 s en su primer cálculo: precargar con `caseRules(id)`.
- Textos: `sequenceLine`, `brokenLine`, `manoeuvre` (`text.ts`); `storyOf`, `faultLine`, `reasonLine`, `hintLine`, `NOTEBOOK`, `rulesFound`,
  `UI`, `PARTS` (`story.ts`). *Until* sale siempre al final. El tipo de error `until-for-by` ahora se llama `missing-time`.
- Casos Hard: 7 oraciones es el mínimo exacto. Puede ser largo; acortarlos exige simplificar la esclusa o dar algo hecho al empezar.
