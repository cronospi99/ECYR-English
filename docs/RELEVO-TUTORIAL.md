# Relevo: tutorial animado de Consequence Engine

**Lo hizo Duet** en la rama `claude/consequence-tutorial` (sale de `claude/trusting-hawking-w76maz`, commit 10c95f9).
Pedido del usuario: un tutorial muy detallado, pero corto y conciso, como los de los otros juegos. **No está en `main` y no se
publica sin su permiso.**

## Qué es

Diez capítulos y 26 frases cortas, cerca de 1:20, con la voz de Ava y subtítulos en inglés o español. Cuenta el mapa del río:

| Capítulo | Qué enseña |
|---|---|
| The goal | El puente está roto: todos deben cruzar, y las oraciones mueven el mundo |
| Your move | Elegir una condición |
| The result | Elegir el resultado: de las tres placas, una es correcta |
| A grammar mistake | La máquina se atasca, explica por qué y no cuesta mareas |
| It happens | Con la predicción falsa la acción se hace igual y la oración sale corregida |
| Think ahead | Cada acción cuesta mareas; la balsa echada muy pronto se pierde; menos mareas, más estrellas |
| Who can cross? | Lámpara y combustible nunca juntos; solo dos grupos reman |
| The crossing | Elegir quién sube, completar la oración nueva y devolver la balsa |
| Extra help | Cuaderno, «What if…?» (Medio y Difícil) y volver atrás en el tiempo (Difícil) |
| You win | Estrellas y otras formas de ganar |

Nada está escrito a mano que el juego pueda contradecir: placas, oraciones y números salen de una partida real (`tutorial/story.ts`,
con `session.ts`), y los nombres, de `crew.ts`. El fondo son diez clips de la escena real del juego, grabados ya con la ciudad nueva de
`claude/consequence-ciudad`: conviene unir las dos ramas juntas.

## Archivos: todos nuevos

| Archivo | Qué es |
|---|---|
| `src/features/conditionals/tutorial/` | El tutorial: guion (`script.ts`), partida (`story.ts`), dibujo (`scenes.tsx`, `parts.tsx`, `tutorial.css`), clips (`film/`) y botón (`Button.tsx`) |
| `scripts/test-conditionals-tutorial.mjs` | Compara cada frase con las reglas, sin navegador |
| `scripts/shoot-conditionals-tutorial.mjs` | Lo recorre en un navegador y toma fotos; `--voice yes` lo reproduce entero con voz de prueba |
| `scripts/film-conditionals-tutorial.mjs` y `.html` | Vuelve a grabar los clips |
| `scripts/conditionals-tutorial-lab.html` | El tutorial suelto: `npx vite` y abrir esa página (`?lang=es`) |

No se editó ningún archivo que ya existía. El reproductor común (`src/features/tutorials`) se usa tal como está.

## Para unirlo

```
git fetch origin claude/consequence-tutorial
git merge origin/claude/consequence-tutorial
```

Entra sin conflictos. Falta **el botón del menú**, que es de quien lleva los menús. Son dos líneas en
`src/features/conditionals/ui/Menu.tsx`:

```tsx
import TutorialButton from '../tutorial/Button';
```

y en la pantalla de título, dentro de `cnd-menu-foot`, antes de `Settings`:

```tsx
<TutorialButton />
```

- El botón trae todo: carga el tutorial solo cuando hace falta y baja la música mientras está abierto (como en la pausa).
- No se abre solo. `Escape` lo cierra y no llega al juego.
- Acepta `className`, por si va en otro lugar. Está pensado para el título; dentro de una partida ya en pausa, al cerrarlo sonaría «resume».
- Mirar que el pie del menú quepa en 844×390 y 390×844 con un botón más.

Después: `npx tsc -b --noEmit`, `npm run build`, `npm run test:conditionals`, `npm run test:tutorials` y
`node scripts/test-conditionals-tutorial.mjs` (se puede sumar a `test:conditionals` en `package.json`).

## Si algo cambia en el juego

- **Una regla, un texto o un nombre del río**: correr `node scripts/test-conditionals-tutorial.mjs`. Dice qué frase del guion ya no es verdad.
- **El aspecto de la escena**: `node scripts/film-conditionals-tutorial.mjs` graba de nuevo los diez clips, o solo los que se nombren
  (`… river win`). Necesita Chromium y ffmpeg. Cada clip tarda de 6 a 13 minutos sin tarjeta gráfica.
- **Un mapa o modo nuevo** (compuerta, ascensor, Deduction): un capítulo más en `CHAPTERS` y su dibujo en `scenes.tsx` con el mismo `id`.
  `consequenceSteps(['goal', …])` cuenta solo los capítulos pedidos, para hacer un tutorial por modo.

## Comprobado

- `tsc`, `npm run build`, `test:conditionals` y `test:tutorials`: bien. `test-conditionals-tutorial.mjs`: 63 comprobaciones, 0 fallos.
- En navegador, completo y sin errores de consola: 1366×768, 1920×1080, 844×390 y 390×844, en inglés y en español, y con «menos
  movimiento». Abre con el botón, avanza, se detiene, se adelanta con la barra, se reinicia y se cierra.
- De principio a fin con grabaciones de prueba en lugar de la voz: subtítulo, voz y clip van juntos (el clip, a 0,02 s de su sitio).
- Los dos tutoriales anteriores: `e2e/tutorials.spec.ts`, 13 de 13.
- Une sin conflictos con `claude/consequence-ciudad` y `claude/consequence-deduction` (a 1 de enero).

**Sin comprobar**: la voz real de Ava diciendo estas frases (pide una cuenta con sesión), un celular o iPhone de verdad (ahí se usa el
`.mp4`, que no se pudo ver en navegador) y el botón puesto en el menú.

## Mensaje para Claude Code

> El tutorial de Consequence Engine está listo en `claude/consequence-tutorial`, solo con archivos nuevos. Une esa rama a la tuya,
> pon `<TutorialButton />` en el pie del menú de título como dice `docs/RELEVO-TUTORIAL.md` y revisa que quepa en el celular.
> Si cambiaste alguna regla o texto del río, corre `node scripts/test-conditionals-tutorial.mjs`. No publiques sin permiso del usuario.
