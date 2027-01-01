# Relevo de la esclusa 3D (The Tidal Lock, modo Sequence)

Escena terminada: `src/features/conditionals/scene-lock/` y medidas en `physics/lock/layout.ts`. No toca `scene/`, `scene-lift/`,
`people/`, `Game.tsx` ni `modes/sequence/`; el río y el ascensor quedan igual. Rama `claude/consequence-esclusa`, sin publicar.

## Para unir
1. Unir la rama sobre la de integración. Solo debería chocar con quien haya editado `scene-lock/` o `physics/lock/`.
2. `npx tsc -b`, `npm run test:conditionals-sequence` y `NODE_PATH=$(npm root -g) node scripts/test-conditionals-lock-scene.mjs`
   (14 partes, tres a la vez; con el nombre de una parte corre solo esa: `acts`, `life`, `low:crates`, `medium:maiden`…).
3. Mirarla sola: `npx vite` y `/scripts/conditionals-lock-lab.html?q=medium&case=maiden&film=good` (o `&film=surge`, `sinks`…).

## API
Lo que había no cambia. Se añade a `createLockScene`:

| Nuevo | Para qué |
|---|---|
| `onImpact(hit)` en las opciones | Golpes y chapuzones, para sonido y vibración: `tipo` (`splash wood rope net dock metal steam`), `x y z`, `fuerza` 0..1. Es el mismo objeto cada vez: leerlo, no guardarlo |
| `pick(x, y)` | Nombres bajo un punto del lienzo (px de CSS), del más cercano al más lejano: `load hook inner outer bell gauge signal fill vent pump net` |
| `since` | Segundos desde que empezó el accidente o salió la carga; −1 si nada |
| `advance(dt)` | Avanza sin dibujar: para saltar o para imágenes fijas |

Hay que saber:
- `setMoment` recibe el momento del carrete en cada cuadro, como antes. Los accidentes y el viaje final tienen **reloj propio**:
  seguir dibujando cuando el carrete termina. Salir al mar dura 5,6 s (cajas, 6,2); volver a la ciudad, 6,6; un accidente se asienta en 5–7.
- Al completar un viaje bueno la escena celebra sola (`react('win')`): no hace falta repetirlo.
- Volver atrás en el carrete, o `setPlant`, lo deja todo como al principio.
- Con el encuadre `all`, la cámara acompaña a la carga cuando sale y vuelve sola. Un encuadre elegido por la interfaz no se mueve.
- Sin `safe`, se supone que la consola tapa el 42 % de abajo. Con la consola real, pasar `safe` a `resize` como en el ascensor.

## Qué se ve
- **Maniobras:** chorro de llenado y burbujas, succión y bomba, manguera de aire, cuerdas, tapa de la válvula, calor gradual de la
  estufa, cajas que flotan hasta la red, regreso sobre la cuna y los rieles.
- **Señales:** aguja que se pasa y vuelve, lámpara, campana con anillo (amordazada en `silent`), marea (6 luces), resorte (5 luces).
- **Accidentes:** los 15 que pueden ocurrir, cada uno con su imagen, en `acts.ts` (números puros, sin three.js). `dry-pump` y
  `unfinished` están previstos, pero ningún orden de los seis casos llega a ellos. Nadie sale herido: en `cold` los buzos salen con mantas.
- **Detalles por caso:** campana rota y junta que gotea (`silent`), casco roto (`homecoming`), cristales con escarcha o humo (`one-breath`).

## Para Balance: cómo heredar el batiscafo
- `buildCraft(mats, fine)` de `scene-lock/craft.ts`. Origen en el centro, proa hacia +X; escala, radio y quilla en `CRAFT` y `LOADS`.
- Materiales: `const u = createLockUniforms(); const mats = createLockMats(u, glowMaterial(u, gain))`. Las luces del casco son el grupo
  `LIT.craft` de `gain` (0 apagado, 1 normal, 2 saliendo).
- Faros: `craft.add(buildBeams(u, uOn))`, con `uOn.value` de 0 a 1. Rotura: `craft.add(buildHole(mats))`.
- También sirven sueltos: `Chains`, `buildHook`, `buildHandwheel`, `buildNeedle` y `buildWeight` (`moving.ts`), `Crates` y `Hose` (`loads.ts`).
- Bajo el agua, el cobre se apaga: acercarle una luz cálida, como hace `lamps[1]` en `index.ts`.
- Lo transparente que deba verse bajo el agua va en la capa 0 y **escribe profundidad** (ver `cabinPanes`).

## Archivos
`index.ts` arma y dibuja · `show.ts` coreografía · `acts.ts` accidentes · `pose.ts` y `ways.ts` dónde va cada cosa · `crew.ts` operarios y
buzos · `fx.ts` chorros, burbujas, humo · `water.ts` · `building.ts` y `outside.ts` lo quieto · `loads.ts`, `craft.ts`, `gates.ts`,
`moving.ts`, `details.ts` piezas · `camera.ts` encuadres.

## Comprobado y sin comprobar
Comprobado en Chromium (sin tarjeta gráfica), 1 de enero de 2027:
- Los 6 casos completos y sus 15 accidentes, en `low` y `medium`, sin errores de consola ni de shader.
- Máximos: `low` 70 dibujos y 112 mil triángulos (límites 75 y 120 mil); `medium` 90 y 261 mil (límites 120 y 300 mil).
- Cada accidente se distingue de los demás del mismo caso; al volver atrás no queda nada.
- `pick`, etiquetas, impactos, menos movimiento, pausa, cambio de calidad sin fugas, pérdida de contexto y `dispose` en cero.
- Operarios: 132 px de alto en 1080p, 73 en un celular de 390 px y 49 en horizontal.
- Brillo del área visible (p10/p50/p90/p99): 20–22 / 53–60 / 119–133 / 180–185. El p90 pasa un poco de la guía (95–115) por el mar.

Sin comprobar:
- Celulares, tabletas y computadores reales; no se midieron cuadros por segundo.
- La escena con la consola y la música reales de Sequence, que van en otra rama.
- Safari y Firefox.

Queda por limpiar: 26 referencias `refs/esclusa/*` en el remoto, con capturas y registros de estas pruebas. No son ramas ni despliegan
nada. GitHub no dejó borrarlas desde la sesión de Duet; quien tenga permiso:
`git push origin $(git ls-remote origin 'refs/esclusa/*' | awk '{print ":"$2}')`.
