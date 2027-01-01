# Relevo de Testimony (The Records Room)

Actualizado por Duet el 1 de enero de 2027. Rama `claude/consequence-testimony`. **Terminado: se juega de principio a fin en 6 casos.**
Es el último modo del plan. Sin publicar. Sale de `claude/consequence-balance`, así que ya trae Sequence, la esclusa, los menús y Balance.

Para verlo: `npx vite` y `/scripts/conditionals-testimony-game.html` (`?case=key`, `?view=2d` sin 3D). La sala sola:
`/scripts/conditionals-testimony-lab.html?case=key&focus=booths&q=medium`.

## Cómo se juega
1. **Preguntar** cuesta 1 marea. El testigo habla por su tubo, en estilo directo. Oír otra vez es gratis.
2. **Escribir la ficha:** cuatro tarjetas en estilo indirecto. Una tiene un error de gramática; de las otras tres, solo una dice lo mismo que
   el testigo. Las demás están bien escritas y entran tal cual: el expediente pasa a decir otra cosa.
3. **Atar dos fichas** que no pueden ser verdad a la vez. El nudo abre preguntas y grabaciones nuevas.
4. **Marcar a cada testigo** (verdad, mentira o reloj atrasado) y **sellar**. El sello solo baja si el expediente lo prueba.

Quien dice la verdad siempre la dice; quien miente nunca dice nada cierto. Las grabaciones siempre son verdad.

## Casos

| Caso | Nivel | Idea | Mínimo | Qué se practica |
|---|---|---|---|---|
| `bell` | Easy (B1) | 3 testigos, una mentira | 3 | *said / told me*, pasado perfecto |
| `cake` | Easy | 4 testigos, una mentira que se prueba cruzando horas | 4 | igual, con *before / after* |
| `key` | Medium | no se sabe cuántos mienten; grabaciones | 5 | *asked whether / where*, *told / asked him to* |
| `valve` | Medium | 4 testigos, dos coartadas que se pisan | 6 | igual, con órdenes |
| `compass` | Hard (B2) | hablaron otro día y en otro lugar | 6 | *admitted, denied, warned, offered*; *here, yesterday* |
| `watch` | Hard | una persona miente y otra tiene el reloj una hora atrasado | 5 | todo junto |

## Reglas decididas
1. **Error de gramática:** la máquina se atasca, se explica y se elige otra vez. No cuesta mareas.
2. **Atar lo que encaja:** el cordón se cae y se muestra un ejemplo donde las dos son verdad (1 marea).
3. **Atar con una ficha falsa:** el testigo protesta, el cajón se traba y se ve lo que dijo de verdad (2 mareas).
4. **Sellar sin prueba:** se enseña otra historia posible (1 marea), sin decir si las marcas estaban bien. Con una ficha falsa que no cambia
   el resultado, el sello se queda a medio camino (2 mareas) y se señala.
5. **Cambiar una ficha** cuesta 1. Deshacer: sin límite en Easy, 2 en Medium, 1 en Hard.
6. Tres estrellas: el mínimo o 1 más. Dos: hasta 4 más.
7. **El sonido no delata:** archivar una ficha correcta y una falsa suena igual (lo comprueba una prueba).
8. Inglés: `docs/auditoria-testimony-ingles.md`.

## Archivos (`src/features/conditionals/modes/testimony/`)
`cases.ts` casos · `solver.ts` mínimo y contradicciones (sobre `modes/worlds.ts`) · `people.ts` (nombres solo desde `crew.ts`) · `text.ts` y
`story.ts` textos · `session.ts` partida · `scene/` sala 3D · `ui/` pantallas · `TestimonyGame.tsx` · `testimony.css` (prefijo `tes-`).
- **Voces:** `ui/voice.ts`, el motor de la plataforma con una voz distinta por testigo. Sin sesión o sin sonido la frase se lee en pantalla.
- **Guía:** `ui/Guide.tsx`, cinco pasos cortos con dibujo. Se abre sola la primera vez y vuelve desde «How to play» y el cuaderno.
- **Música:** `audio/arrange-records.ts`. Máquina de escribir, aire, metales con sordina y guitarra; cada testigo tiene su instrumento.
- **Portadas:** `public/images/conditionals/testimony/`, sacadas de la escena con `scripts/shot-conditionals-testimony.mjs`.
- **Líneas en archivos compartidos:** la fila `testimony` de `modes.ts`, dos en `audio/maps.ts` y una en `package.json`.
- De `scene/`, `people/`, `vault/`, `scene-lock/` y del motor de voz solo se importa. No se cambió nada ahí.

## La sala 3D (`scene/`)
Segunda versión del modelado, del 1 de enero de 2027. Las reglas, los textos, la interfaz, la API y los lugares del juego son los mismos.
- `booths.ts` **cabinas:** paredes de madera, respaldo de cuero con botones, cortinas recogidas, lámpara propia, boquilla, auricular y garrafa.
  Vidrio claro, grabado solo en los bordes; se empaña si el testigo aún no habla. La cabina vacía lleva una
  persiana con «CLOSED».
- `archive.ts` **archivo:** cajones con moldura, portaetiqueta y tirador; ocho entreabiertos; nicho con luz y legajos; celosías con planos;
  estantes, pasarela con baranda, escalera, cajas y un carro. `layout.ts` dice qué celdas son cajones (`isDrawer`); las que reciben fichas, siempre.
- `tubes.ts` **correo neumático:** vidrio por tramos, codos de cobre con bridas, dos estaciones con puerta y palanca, y las cápsulas.
- `desk.ts` **escritorio:** máquina de escribir con tipos, carretes, carro y palanca; prensa con tornillo, guías y volante (más baja, para no tapar
  la cuarta cabina); lámpara de banquero, tinteros, sellos, bandejas y legajos.
- `hall.ts` **edificio:** columnas estriadas, pilastras junto a la ventana y el reloj grande. Marca las 4:40, que no sale en ningún caso.
- `life.ts` polvo, vapor, segundero y rótulos. Con «menos movimiento» no hay polvo, ni titileo, ni la cápsula que pasa sola cada 14 s.
- **Luz de cabina** (`materials.ts`): va dentro de los materiales, no suma luces. Es igual para todos; solo cambia si alguien habla, calla o está cerrado.

## Pruebas
- `npm run test:conditionals-testimony`: reglas, mínimos, 1.500 partidas al azar, todos los textos y la música.
- `node scripts/test-conditionals-testimony-ui.mjs`: los 6 casos en 1366×768, 390×844 y 844×390 por la mejor ruta hasta 3
  estrellas; tableta y teclado; todos los fallos a propósito (atasco, cordón suelto, protesta, sello sin prueba, sello a medio camino);
  partidas sobre la sala 3D en computador y celular; pérdida de la tarjeta gráfica; entrada y salida desde el menú del juego. Mide botones
  de 44 px, recortes y errores de consola. Necesita el Chromium de Playwright o `CHROME=<ruta>`. Conviene por partes: `desktop:bell,cake`.

Medido en Chromium sin tarjeta gráfica:
- `medium`: hasta 59 dibujos y 245 mil triángulos (límites 120 y 300 mil). `low`: hasta 56 y 115 mil (75 y 120 mil). Es el peor caso: cuatro
  testigos, uno hablando, seis fichas, cuatro cordones y una cápsula en camino, en todos los encuadres y cuatro tamaños. En `low` quedan 5 mil
  triángulos libres: lo nuevo que se agregue ahí tiene que reemplazar algo.
- Brillo de la sala (p10/p50/p90/p99): 24 / 55 / 120 / 183. De cerca, con un testigo hablando, el p90 llega a 142 (antes 162). Las zonas claras
  siguen por encima de la meta de la guía (95–115) por el latón y las lámparas.

También pasaron `build`, tipos, `test:conditionals-names`, la música de todos los mapas y la lógica de Sequence. La unión con
`claude/trusting-hawking-w76maz` (`7794b98`) se probó y no da choques.

**Sin comprobar:** celulares, tabletas y computadores reales; cuadros por segundo; Safari y Firefox; las voces con una sesión abierta (en las
pruebas solo se vio el texto en pantalla); cómo suena la música, que se revisó por programa y nadie la ha oído; una clase real.

## Unir
1. Unir primero lo que falte de Balance, o directamente esta rama, que ya la contiene:
   `git merge origin/claude/consequence-testimony` en `claude/trusting-hawking-w76maz`.
2. Choques posibles: `modes.ts`, `audio/maps.ts` y `package.json`, donde cada rama agrega su línea. Se quedan todas.
3. `npm install`, `npm run build`, `npm run test:conditionals-testimony`, `node scripts/test-conditionals-names.mjs`,
   `node scripts/test-conditionals-audio.mjs` y las pruebas de pantalla.
4. Abrir el modo desde el menú y volver con «Modes», en computador y en celular.
5. No publicar: Esteban quiere que el juego salga completo, con su permiso.

## Para Claude Code
- Con este, los cinco modos del plan están listos. Queda la revisión general, los equipos reales y el permiso de Esteban.
- El tutorial general del juego no menciona este modo; trae su propia guía.
- Para cambiar un caso: `cases.ts`, y luego `node scripts/print-conditionals-testimony.mjs <caso>` enseña todas sus oraciones.
