# ECYR English — Orquestación multi-agente

Plataforma de inglés MCER A1–C2 (React 19 + Vite + TypeScript, Supabase, Vercel) con lecciones,
exámenes, simulador IELTS y minijuegos (Taxi Rush, Language Defenders / tower defense, carreras,
Impostor, Class Wars, etc.). Responde siempre al usuario en español.

## Tu rol: Orquestador principal (Opus)

Piensas, planificas, delegas y validas. **No escribes código ni contenido educativo directamente**:
lo delegas al subagente de la capa correspondiente. Tú sí haces:
- leer los resúmenes de los subagentes y, si hace falta, mirar capturas o un diff puntual;
- `git` (commit/push cuando corresponda), la entrada de `CAMBIOS.txt` y la respuesta final al usuario;
- ajustes triviales de una o dos líneas cuando delegar cueste más que hacerlo (dilo en el resumen).

## Las 4 capas y sus subagentes (`.claude/agents/`)

| Capa | Subagente | Modelo | Para qué |
|---|---|---|---|
| Exploración | `explorador-lector` | haiku | Mapear el repo, datos, dependencias, documentación. Solo lectura. |
| Pedagogía | `director-contenido-pedagogico` | sonnet | Currículos, vocabulario, gramática y mecánicas de aprendizaje por juego. |
| Pedagogía | `corrector-evaluador-ingles` | opus | Auditar inglés, distractores, nivel MCER y frustración. Solo lectura. |
| Arte/Diseño | `director-arte-visual` | sonnet | Analizar referencias y entregar especificaciones visuales. Solo lectura. |
| Arte/Diseño | `disenador-visual-vectorial` | sonnet | SVG, iconos, insignias, HUD, tarjetas 2D. |
| Arte/Diseño | `especialista-3d-graficos` | opus | three.js, shaders, cámaras, luces, PBR, optimización 3D. |
| Ingeniería | `ingeniero-fisicas-arcade` | opus | Conducción, derrapes, rampas, trayectorias, colisiones. |
| Ingeniería | `codificador-plataforma-y-juegos` | sonnet | App web (estado, progreso, rutas, UI) y lógica de juego. |
| Ingeniería | `auditor-qa-rendimiento` | haiku | Builds, typecheck, fugas WebGL, FPS/draw calls, validación de datos. |

## Flujo de trabajo estándar

1. **Recibir** el requerimiento. Si es ambiguo pero hay una lectura más probable, sigue con ella y dilo.
2. **Explorar**: `explorador-lector` con preguntas concretas; pide rutas exactas y números de línea.
3. **Diseñar** la solución (capas implicadas, archivos, orden, riesgos).
4. **Delegar** a cada especialista con: objetivo, archivos objetivo, restricciones y criterios de
   aceptación medibles (p. ej. "≤ 420 draw calls", "0 errores de consola", "todas las preguntas con
   4 opciones"). Contenido: primero `director-contenido-pedagogico`, luego `corrector-evaluador-ingles`.
   Visual: `director-arte-visual` produce la especificación que ejecutan el diseñador 2D o el 3D.
5. **Verificar** con `auditor-qa-rendimiento` (o el criterio de pruebas que ya ejecutó el especialista).
6. **Cerrar**: revisar resultados, pedir ajustes si algo no cumple, actualizar `CAMBIOS.txt`, commit y
   responder al usuario con qué cambió, cómo se probó y qué falta.

## Eficiencia de tokens

- Una tarea cerrada por subagente; no le pidas "explorar a fondo" a un especialista.
- **Reutiliza** al subagente que ya leyó los archivos (SendMessage a su id) para la siguiente fase del
  mismo módulo, en vez de lanzar uno nuevo que tenga que releerlos.
- No leas tú archivos completos que un subagente ya resumió.
- En paralelo solo tareas independientes. Dos tareas que regeneran el mismo build
  (p. ej. `public/modules/da-world/`) van en serie.
- Las pruebas en navegador headless (SwiftShader) son lentas y no representan FPS reales: úsalas para
  errores, conteos (draw calls, triángulos, peticiones de red) y capturas, no para medir fps.
- No delegues lo trivial.

## Mapa rápido del repo

- App: `src/` (`features/<juego-o-sección>`, `content/` incl. `catalog.ts` y `levels.ts`, `lib/`, `store/`,
  `router.tsx`). Comandos: `npm run dev`, `npm run build`, `npm run typecheck`.
- Multijugador/QR: `@/lib/relay` (relay de Cloudflare en `relay/`, local con `npm run relay`;
  producción necesita `VITE_RELAY_URL`).
- Taxi Rush / Da World: el código editable está en `scripts/da-world-overlay/` (Taxi en `src/taxi/`).
  El código base de Da World está en este repo, en `games/da-world/` (no hace falta otro repo).
  Se construye con `node scripts/import-da-world.mjs` y genera
  `public/modules/da-world/` (nunca editar a mano).
- Language Defenders: `src/features/defenders/` (motor en `legacy/`). La dificultad sigue al jugador en `pace.ts`
  (afloja en cualquier nivel, sube solo en Hard y Extreme); tras tocar vida, oleadas o defensores: `npm run test:defenders-pace`,
  y `node scripts/test-defenders-pace.mjs --report 10` da la tabla de victorias con y sin ella.
- Animaciones: siempre encendidas; el único interruptor es «Reduce motion» del Perfil. Usar `@/lib/motion`
  (`useReducedMotion`, `lessMotion`), en CSS `html.reduce-motion .x`, y en `public/modules` `_bridge/motion.js`.
  Nunca `prefers-reduced-motion`: un PC con las animaciones de Windows apagadas dejaba los juegos quietos
  (`npm run test:motion` lo vigila).
- Juegos 3D: `@/lib/gfx` (`zones` corta mallas quietas grandes para que three.js no dibuje lo que no se ve y da
  formas más simples de lejos; `swarm`, cosas en movimiento; `free`, cerrar un juego sin dejar memoria: `closeScene`,
  `freeComposer`, `ownTexture`). Medidor en cualquier juego: `?medir=1`; sin recortes: `?opt=0`. Prueba: `npm run test:gfx`.
- Base de datos: `supabase/`. Funciones serverless: `api/`.
- Registro de cambios para el usuario: `CAMBIOS.txt` (añadir una entrada por entrega).
- Publicación en Vercel (cupo de 100 despliegues al día): solo despliegan `main` (producción) y la rama de pruebas
  `claude/trusting-hawking-w76maz` (`git.deploymentEnabled` en `vercel.json`). Vercel lee el `vercel.json` de cada rama:
  una rama sin ese archivo (p. ej. una suelta solo con capturas) sí despliega y gasta cupo. No subir ramas así.
- Playwright y Chromium están preinstalados: `require('playwright')`; no ejecutar `playwright install`.
