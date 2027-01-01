# Relevo de Balance (The Ballast Room)

Idea y gramática: `docs/plan-modos-mapas.md`. **A medias:** hay motor y solucionador; faltan frases, partida, casos y pruebas.

## Qué hay (`src/features/conditionals/modes/balance/`)
- `room.ts`: piezas, balanza, lecturas, estantes, casco y accidentes (`jammed`, `gives-way`, `bobs`, `crooked`).
- `solver.ts`: mínimo exacto de medidas, mejor jugada y respuesta de la balanza.
- Sin pruebas propias. Los buscadores de casos están en `scripts/conditionals-balance-search/` (herramienta de trabajo, no del juego).

## Reglas decididas
1. **Balanza terca:** no hay pesos escritos. Responde la lectura posible que más trabajo deja; a igualdad, «nivelada» primero. Así no
   existe la suerte y el mínimo es exacto.
2. **Coste:** pesar o probar en un estante cuesta 1 marea y da derecho a una sola oración.
3. **Pizarra:** contiene lo dicho, no lo visto. Una oración no demostrada la contamina.
4. **Al bajar:** si la pizarra no demuestra el reparto, el escribano se niega y enseña un contraejemplo (1 marea) sin revelar si era
   correcto. Si lo demuestra con un dato falso, falla a la vista (2 mareas) y se señala la oración culpable.
5. **Sin pistas gratis:** estantes y casco van calzados hasta bajar; la aguja muestra la lectura, no el peso.
6. **Corregir:** tachar es gratis, reescribir cuesta 1. Deshacer devuelve la oración, nunca lo ya visto.
7. **Significados:** *as…as* = igual; *not as…as* = más ligera; *slightly* = diferencia de 1–2; *far* = más de 2, por colores de la
   aguja; *twice* = exactamente el doble (gancho largo); *isn't twice as heavy as* = menos del doble; *more than twice* = más;
   *the bigger…, the heavier* vale para todo un lote.
8. **No ofrecer como falsas** frases defendibles: *as heavy as* si pesa más, *twice as* si pesa más del doble, *the heaviest* con empate.

## Casos

| Nivel | Idea | Mínimo | Pesando una a una | Estado |
|---|---|---|---|---|
| Easy | 4 piezas de 1 a 4, dos aletas iguales | 2 | 4 | Válido |
| Easy | 9 barriles, uno más pesado; hasta 4 por plato | 2 | 4 | Válido |
| Medium | 9 piezas, una distinta; hasta 3 por plato | 3 | 5 | Válido |
| Medium | 5 paquetes envueltos y manifiesto | 4 | 5 | Candidato |
| Hard | Gancho largo y botavara, pesos 1, 2, 4, 5, 8, dos colores | 4 | 5 | Candidato |
| Hard | Lotes de barriles, *the bigger…, the heavier* | 3 | 3 | Flojo: cambiarlo |

- **Paquetes** (peso, tamaño): (1,1) (1,2) (2,1) (5,3) (6,1). Estante alto: 1 pieza, máximo 2, abertura 1. Medio: 2 piezas, máximo 6.
  Quilla: 2 piezas, mínimo 5. Una pieza por plato y dos al probar. Quitar balanza, carga o abertura sube el mínimo a 5, así que
  *too / enough* hace falta.
- **Gancho largo:** 2 piezas a la izquierda, 1 a la derecha que cuenta doble y 2 en la quilla. Falta comprobar que sea imprescindible.
- En los candidatos, pesar una a una cuesta solo 1 más: las 3 estrellas deben exigir el mínimo exacto.

## Falta
- [ ] Confirmar o cambiar los casos candidatos y el flojo.
- [ ] `say.ts` (oraciones, significado y formas rotas), `cases.ts`, `reel.ts`, `session.ts`, `index.ts`.
- [ ] `scripts/test-conditionals-balance.mjs` y su entrada en `package.json`.
- [ ] Textos, auditoría, escena (hereda el batiscafo de Sequence), interfaz y música.

## Ideas descartadas
- Pesos fijos por caso: una pesada con suerte lo resolvía casi todo. Zona intermedia en la aguja: ninguna oración la describe.
- Estantes con balanza de dos piezas por plato: nunca hacía falta *too / enough*. Cargas que ceden al colocarlas: era pesar gratis.

## Formas rotas
- Previstas: *more heavy than, heavier that, as heavy than, enough light for, too much heavy for, the most heavy, very heavier than*.
  Antes de usarlas, buscar si un nativo las diría en algún contexto: si existe, no vale.
- Descartadas por defendibles: *twice heavier than, two times heavier, is heaviest*.
