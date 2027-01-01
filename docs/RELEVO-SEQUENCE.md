# Relevo de Sequence (The Tidal Lock)

Idea aprobada: `docs/plan-modos-mapas.md`. Avance de la escena: `docs/arte-condicionales/esclusa-avance.webp`.

| Parte | Dónde | Estado |
|---|---|---|
| Lógica, 6 casos | `modes/sequence/` (`machine`, `plan`, `solver`, `cases`, `reel`, `session`) | Terminada. `npm run test:conditionals-sequence` |
| Oraciones y textos | `text.ts`, `story.ts` | Escritos, auditados y corregidos (`docs/auditoria-sequence-ingles.md`) |
| Escena 3D | `scene-lock/`, `physics/lock/layout.ts` | A medias: se ve y sigue la película; faltan fallos y salida |
| Interfaz | `SequenceGame.tsx` y `ui/` | **Sin empezar** |
| Música | `audio/arrange-lock.ts` + una línea en `audio/maps.ts` | Sin empezar. Las voces entran en el orden en que se ejecutan las maniobras |
| Abrir el modo | `modes.ts` | Cerrado («Coming soon») hasta que se juegue entero |

## Lógica: cómo se usa
- `touch` (gratis) da 4 tarjetas: 3 correctas y 1 rota. `answer` cuesta 1 marea; una rota atasca gratis. `pull` ejecuta: si falla, 2 mareas
  y se conserva el plan. `strike` tacha gratis sin devolver la marea; `undo` la devuelve (sin límite / 2 / 1). `hint` nunca da la oración.
- La máquina elige el **peor** orden permitido. Explicaciones: `unsaid`, `said`, `silence`, `clash`.
- `reelNow(sesión)` da la película, `momentAt(película, t)` el estado en cada instante, `rules(sesión).cues(película)` los avisos de sonido.
- `high-water` tarda ~0,2 s en su primer cálculo: precargar con `caseRules(id)`.
- Textos: `sequenceLine`, `brokenLine`, `manoeuvre` (`text.ts`); `storyOf`, `faultLine`, `reasonLine`, `hintLine`, `NOTEBOOK`, `rulesFound`,
  `UI`, `PARTS` (`story.ts`). *Until* sale siempre al final. El tipo de error `until-for-by` ahora se llama `missing-time`.
- Casos Hard: 7 oraciones es el mínimo exacto. Puede ser largo; acortarlos exige simplificar la esclusa o dar algo hecho al empezar.

## Interfaz: lo pensado
Lista de maniobras, 4 tarjetas, **plan escrito como una tira perforada de la máquina** (tachar y deshacer), palanca, reproducción con pausa y
cámara lenta, explicación del fallo con la oración que faltó, pista, cuaderno y victoria. Un esquema 2D sirve de respaldo sin WebGL.
Modelo a seguir: `modes/deduction/`.

## Escena: API (`scene-lock/index.ts`)
`createLockScene(canvas, { quality, reducedMotion, onReady })`: `setPlant(plant)` primero y `setMoment(momentAt(reel, t))` en cada cuadro;
`render(dt)`, `resize({ width, height, safe? })`, `setFocus`, `setQuality`, `setReducedMotion`, `setPaused`, `highlight`, `project`, `react`,
`stats`, `dispose`. Nombres: `load craft inner outer hook bell gauge signal fill vent pump net`; focos extra `all tower sea`.

- Cifras: media 70–80 llamadas y 240.000–253.000 triángulos (tope 120 / 300.000); baja 60 y 99.600 (tope 75 / 120.000).
- Medidas solo en `physics/lock/layout.ts`. Una unidad de agua son 1,25 m; el mar está en y = 5,3; el dintel, a 4,31: la carga se sumerge para salir.
- `Moment` no da el progreso del viaje ni de los fallos: la escena los anima con su reloj y lo reinicia al desaparecer `fault` o al volver a `chamber`.
- En `surge` el nivel pasa de golpe a 4: suavizarlo. `LAMPS` exige exactamente 10 lámparas. Los 8 grupos de luz (`LIT`) están ocupados.
- Página de prueba: `npx vite` y `/scripts/conditionals-lock-lab.html?q=medium&case=crates` (`&still` para avanzar a mano con `lab.still(dt, n)`;
  `lab.at({ inner: 0, water: 2 }, { running: ['fill'] })` pone un instante).

## Escena: qué falta
- [ ] Maniobras: manguera de carga, cuerdas de las cajas, tapa de la válvula, chorro de llenado, succión, calor gradual de la estufa; cajas que salen al mar.
- [ ] Señales rematadas: aguja, lámpara, campana, placa de marea (6) y de resorte (5).
- [ ] Regreso a la ciudad: existen `HOME`, los raíles y `buildCradle`, pero nada se mueve por ellos.
- [ ] Los 15 fallos, visibles y sin heridos (`dry-pump` y `unfinished` no ocurren en ningún caso).
- [ ] `onImpact` y `pick`.
- [ ] Salida triunfal: cámara que acompaña, burbujas, faros y cobre que no se vea verdoso.
- [ ] Operarios: girar volante, señalar, agarrarse (mover huesos de los brazos); Y sigue algo quemado.
- [ ] Dos buzos en la cabina y mantas del fallo `cold` (`buildBlanket` existe).
- [ ] Detalles por caso: campana rota, junta que gotea, agujero del casco.
- [ ] Encuadre con la consola real: pasar `safe` o bajar la zona libre a ~58 % en `freeArea` (`camera.ts`). Medir el brillo otra vez.
- [ ] `scripts/test-conditionals-lock-scene.mjs`; menos movimiento, pérdida de contexto y móvil.
- Escrito pero sin conectar ni probar: `fx.ts`, `spillMaterial`, `uWhirl`, `Hose`, `buildCradle`, `buildBlanket`.
