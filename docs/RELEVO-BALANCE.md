# Relevo de Balance (The Ballast Room)

Actualizado por Duet el 1 de enero de 2027. Rama `claude/consequence-balance`. **Terminado: se juega de principio a fin en 6 casos.**
Sin publicar. La rama ya trae unidas `claude/consequence-sequence`, `-esclusa` y `-pulido` sobre `claude/trusting-hawking-w76maz`
(`197f490`), sin cambiar sus archivos.

Para verlo: `npx vite` y `/scripts/conditionals-balance-game.html` (`?case=law`, `?view=2d` sin 3D). La sala sola:
`/scripts/conditionals-balance-lab.html?case=law&focus=bench&q=medium`.

## Cómo se juega
Pesar cuesta 1 marea. Después se elige la oración que dice lo que se vio; esa oración, no la aguja, entra en el tablero. Cuando el
tablero alcanza, se cuelgan las piezas del batiscafo y se baja la palanca. Tres estrellas solo con el mínimo exacto.

## Casos

| Caso | Nivel | Idea | Mínimo | Pesando una a una |
|---|---|---|---|---|
| `lead` | Easy | 9 barriles, uno con plomo; 4 por plato | 2 | 4 |
| `straight` | Easy | 4 bronces de 1 a 4, dos lados iguales | 2 | 4 |
| `odd` | Medium | 9 cajas, una distinta, no se sabe si pesa más o menos; 3 por plato | 3 | 5 |
| `shelves` | Medium | 5 equipajes, dos estantes que ceden y la quilla: *too / enough* | 3 | 4 |
| `law` | Hard | 3 barriles que siguen una ley (*the bigger…, the heavier*) y aguja de dos colores | 3 | 5 |
| `arm` | Hard | 5 bronces; lo que cuelga del brazo largo cuenta doble: *twice as* | 4 | 5 |

`shelves`, `law` y `arm` sustituyen a los tres candidatos de la nota anterior.

## Reglas decididas
1. **Balanza terca:** responde la lectura posible que más trabajo deja; a igualdad, «nivelada» primero. No hay suerte y el mínimo es exacto.
2. **Pizarra:** contiene lo dicho, no lo visto. Una oración verdadera pero pobre deja menos; una falsa la contamina.
3. **Error de gramática:** no cuesta mareas; se explica y se elige otra vez.
4. **Al bajar:** si la pizarra no demuestra el reparto, el escribano se niega y enseña un ejemplo que lo impide (1 marea), sin decir si era
   correcto. Si lo demuestra con un dato falso, el batiscafo falla a la vista (2 mareas) y se señala la oración.
5. **Corregir:** tachar es gratis, reescribir cuesta 1. Deshacer devuelve la oración, nunca lo ya visto ni lo gastado.
6. Inglés y significados: `docs/auditoria-balance-ingles.md`.

## Archivos (`src/features/conditionals/modes/balance/`)
`room.ts` piezas y accidentes · `solver.ts` mínimo y respuestas · `cases.ts` · `say.ts` qué se puede decir y cuánto vale · `text.ts` y
`story.ts` textos · `session.ts` partida · `physics/motion.ts` balancín y bajada · `scene/` sala 3D · `ui/` pantallas · `BalanceGame.tsx` ·
`balance.css` (todo con prefijo `bal-`).
- Música: `audio/arrange-ballast.ts`, un vals. Cada plato suena por su lado: el que pesa más baja y, nivelados, tocan la misma nota.
- Portadas: `public/images/conditionals/balance/`, sacadas de la propia escena con `scripts/shot-conditionals-balance.mjs`.
- Líneas en archivos compartidos: la fila `balance` de `modes.ts`, dos en `audio/maps.ts` y una en `package.json`.
- De `scene-lock/` solo se importa (`buildCraft`, `buildHandwheel`). Del resto, `scene/`, `people/` y `vault/`, igual. Las cadenas ya no
  vienen de ahí: son las de `scene/links.ts`.

### La sala 3D (`scene/`), remodelada el 1 de enero de 2027
- `scale.ts` balanza: columna estriada, cabeza abierta con la cuchilla de acero, brazo calado, platos con cuatro cadenas y el tren de
  engranajes que une el brazo con la aguja (los dientes encajan: sector de 31, rueda doble 10/12 y piñón de 7). También el bastidor de prueba
  y el mostrador, que ahora es un vagón sobre rieles.
- `rig.ts` batiscafo *Patience*: ojo de buey abierto con aro atornillado, cabina iluminada al fondo, yugo, polipasto, bandejas de tablas.
- `tank.ts` tanque: sol de vidrio emplomado, arena, rocas, algas, escalera, compuerta, regla de profundidad, lámparas y la grúa de celosía.
- `hall.ts` ventanas, pilares con capitel, cornisa, techo de costillas, tuberías, panel de presión y el rótulo de la sala.
- `stock.ts` rieles, canaleta, estante de pesas patrón, pizarra, dos carteles, barriles, cajas, lingotes, cuerdas y herramientas. Es
  decorado: nada de ahí cambia con el caso ni dice nada de la respuesta.
- `fx.ts` burbujas, goteras, polvo y vapor; se quedan quietos con movimiento reducido. `materials.ts` añade los charcos del piso.
- `links.ts` todas las cadenas en un solo dibujo. `letters.ts` letras de trazo. `solids.ts` formas propias (ruedas dentadas, rocas, pernos).
- `puppet.ts` cose todo lo que se mueve en unas pocas mallas con huesos. Los grupos originales siguen ahí, sin dibujarse: se mueven, se
  señalan y se resaltan igual que antes. Si se añade una pieza móvil, hay que pasarla a uno de los dos `Puppet` de `index.ts`.

## Pruebas
- `npm run test:conditionals-balance`: motor, mínimos, 2.400 partidas al azar, textos y música.
- `CHROME=<chromium> node scripts/test-conditionals-balance-ui.mjs`: los 6 casos en 1366×768, 390×844 y 844×390 por la mejor ruta hasta 3
  estrellas; teclado; fallos a propósito; sala 3D; pérdida de la tarjeta gráfica. Mide botones de 44 px, recortes y errores de consola.
  Conviene por partes: `desktop:lead,straight`, `scene:shelves`. `sink` carga con un dato falso y ve fallar el batiscafo.

Medido en Chromium sin tarjeta gráfica:
Medido en Chromium sin tarjeta gráfica, en los 13 encuadres y los 6 casos, con el área real del juego y a pantalla completa:
- `medium`: hasta 51 dibujos y 277 mil triángulos (límites 120 y 300 mil; antes 110 y 181 mil). `high`: 53 dibujos, con la misma geometría.
- `low`: hasta 46 y 119 mil (límites 75 y 120 mil; antes 84 y 84 mil). Queda poco margen de triángulos: si se añade algo, hay que quitar algo.
- Resaltar una pieza suma unos pocos dibujos. Cambiar de caso y de calidad no acumula memoria; al cerrar quedan 0 geometrías y 0 texturas.
- Brillo en computador (p10/p50/p90/p99): balanza 24 / 56 / 133 / 184 (antes 26 / 55 / 140 / 184); carga 28 / 59 / 144 / 186. El p90 sigue por
  encima de la guía (95–115), como antes, por las ventanas y el cobre de cerca; no hay zonas quemadas.

Con las ramas unidas se repitieron tipos, `build`, la música de todos los mapas, la lógica de Balance y de Sequence, la entrada desde el menú
y un caso de Balance por tamaño de pantalla. El resto de las pruebas de pantalla se pasó antes de unir.

**Sin comprobar:** celulares, tabletas y computadores reales; cuadros por segundo; Safari y Firefox; cómo suena el vals (se revisó por
programa, nadie lo ha oído); una clase real.

## Unir
Esta rama es la suma de las cuatro de Duet, así que basta una unión.
1. `git merge origin/claude/consequence-balance` en `claude/trusting-hawking-w76maz`.
2. Si Sequence, la esclusa o los menús cambiaron después, unir su rama encima. Los únicos choques que hubo fueron en `modes.ts` y
   `audio/maps.ts`, donde cada rama agrega su línea: se quedan todas.
3. `npm install`, `npm run build`, `npm run test:conditionals-balance`, `npm run test:conditionals-sequence`,
   `node scripts/test-conditionals-audio.mjs` y las pruebas de pantalla.
4. Abrir cada modo desde el menú y volver con «Modes», una vez en computador y otra en celular.
5. No publicar: Esteban quiere que el juego salga completo, con su permiso.

## Para Claude Code
- Balance está cerrado; no hace falta rehacer nada. Sigue Testimony (`docs/plan-modos-mapas.md`).
- El tutorial general no menciona Balance. Si cada modo llega a tener el suyo, este modo ya trae su hoja de caso y sus reglas en «Notebook».
