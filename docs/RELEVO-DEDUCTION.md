# Relevo: interfaz y escena del modo Deduction

**Terminado para unir (Duet), 1 de enero de 2027.** Rama `claude/consequence-deduction`, creada desde `10c95f9` de
`claude/trusting-hawking-w76maz`. No está en `main`, no se publica y no está enlazada en ninguna parte: falta el permiso de Esteban.

## Quién hace qué

| Quién | Qué | Archivos |
|---|---|---|
| Duet, en esta rama | Interfaz y escena de Deduction | Solo archivos **nuevos** (lista abajo) y este documento |
| Duet, en `claude/consequence-tutorial` | Tutorial del juego | Archivos nuevos, en su propia rama |
| Duet, en `claude/consequence-ciudad` | Ciudad de fondo | `scene/sea.ts`, en su propia rama; su interfaz exportada no cambia |
| Claude Code, en su rama | Menús, compuerta, registro de mapas y The Pressure Lift | `ui/`, `vault/`, `session.ts`, `rules.ts`, `scene-lift/`, `physics/lift/`, `modes.ts` y lo demás |

- Aquí **no se editó** ningún archivo que ya existiera: `cases.ts`, `session.ts` y `sentences.ts` de Deduction solo se importan.
- Si Claude Code cambia la lógica o las oraciones de Deduction, manda su versión; `ui/words.ts` y `scene/sets.ts` son los que dependen de los ids.

## Qué está hecho

Los 6 casos se juegan de principio a fin: lista de casos, expediente, pistas en la escena, «¿qué tan seguro es?», cuaderno, conclusión y estrellas.

- **Escena** (`modes/deduction/scene/`): el muelle del río de noche con su propia cámara. Cada una de las 27 pistas muestra lo que dice su oración.
  `sets.ts` es el decorado de cada caso (dónde está cada pista y cómo se mira), `kit.ts` los materiales y objetos, `hold.ts` las dos manos en el bidón,
  `index.ts` la escena. Reutiliza `scene/`, `people/` y sus luces sin tocarlos.
- **Pantalla** (`modes/deduction/DeductionGame.tsx`, `deduction.css` y `ui/`): `Board` es la máquina, `Stage` el muelle con sus marcadores, `Grid` lo que
  todavía es posible, `Panels` expediente, cuaderno, pausa y confirmación, `Cases` la lista, `Ending` el final. Usa los botones, paneles, ajustes, música y vibración del juego.
- **Ayuda**: español a petición en cada oración, «Pista» gratis (dice dónde mirar y en qué pensar, nunca qué tan seguro es), deshacer según el nivel,
  cuaderno con notas, el caso, reglas descubiertas (must, might, can't y cómo se forman) y repaso.
- **Sin WebGL**, o si se pierde el contexto a mitad del caso: el mismo muelle en imágenes (`public/images/conditionals/deduction/`, 1,3 MB), sin perder la partida.
- Progreso en el dispositivo: claves `conditionals:deduction:stars:<caso>` y `conditionals:deduction:rules`.

## Cómo probarlo

- `npm run dev` y abrir `/scripts/conditionals-deduction-lab.html`. Parámetros: `?case=crank|lamp|raft|oar|rope|can`, `?view=2d` (sin WebGL), `?fps=1`.
- `node scripts/test-conditionals-deduction-ui.mjs [desktop phone side keyboard scene lost]`: juega los 6 casos por la mejor ruta en 1366×768, 390×844, 844×390,
  solo con teclado y sobre la escena 3D, y quita el contexto gráfico a mitad de un caso. Revisa que nada se corte ni quede fuera, botones de 44 px y consola sin errores.
- `npm run test:conditionals-deduction` (lógica y oraciones, sin cambios).
- `node scripts/shot-conditionals-deduction.mjs [caso …]`: vuelve a tomar las imágenes y las posiciones de `ui/stills.ts` después de cambiar la escena.

Medido en la escena, calidad media: entre 48 y 87 llamadas de dibujo y hasta 226 mil triángulos. **Los 60 FPS no están comprobados en un equipo real.**

## Para unirlo

1. Traer la rama: `git merge origin/claude/consequence-deduction`. Solo agrega archivos, no debería haber conflictos.
2. En `modes.ts`, la entrada de Deduction:
   ```ts
   { id: 'deduction', title: ['Deduction', 'Deducción'], topic: 'must / might / can\'t', level: 'B1–C1', state: 'ready',
     maps: ['crank', 'lamp', 'raft', 'oar', 'rope', 'can'], load: () => import('./modes/deduction/DeductionGame') },
   ```
3. En la barra de modos (`ui/Menu.tsx`): que el botón de un modo `ready` con `load` se pueda pulsar, lo cargue con `lazy` y lo muestre en lugar del menú.
   El componente pide una sola prop, `onExit`, para volver a los modos. Es pantalla completa (`.cnd`, `position: fixed`) y trae sus estilos.
   **Desmontar `Game` o su escena mientras Deduction está abierto**: cada uno crea su contexto WebGL y su música.
4. `scripts/build-conditionals-standalone.mjs` ya copia la carpeta de imágenes; con el paso 2 el modo entra en el paquete.
5. Añadir `node scripts/test-conditionals-deduction-ui.mjs` al `package.json` si se quiere correr con los demás.

## Para Claude Code: un fallo del sonido que ya estaba

Al salir del juego mientras suena una nota con trémolo, `audio/synth.ts` lanza `InvalidAccessError: … the given AudioParam is not connected`
(línea 286: `untie = () => tremolo.disconnect(am.gain)`, cuando `dispose` ya desconectó el trémolo). No se nota al jugar, pero deja un error en la consola.
Basta con protegerlo con `try { … } catch { /* already gone */ }`. No lo toqué porque el archivo es tuyo; la prueba de la pantalla lo ignora a propósito.

## Qué falta

- El permiso de Esteban para publicarlo.
- Verlo en un celular y un computador reales: fluidez, sonido y vibración.
- Los nombres definitivos de X, Y y Z (salen de `crew.ts`, no hay que cambiar nada aquí).
- Que un profesor lo juegue completo y diga si la dificultad está bien.

## Mensaje para pegarle a Claude Code

> El modo Deduction ya se juega completo en la rama `claude/consequence-deduction` (interfaz, escena y pruebas). Lee `docs/RELEVO-DEDUCTION.md` de esa rama,
> tráela a la tuya y haz los pasos de «Para unirlo»: la entrada en `modes.ts` y el botón en la barra de modos. Corrige también el fallo de `audio/synth.ts`
> que está anotado ahí. No cambies textos ni audios, y no lo publiques hasta que yo te diga.
