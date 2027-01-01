# Relevo para Duet: juego de condicionales (el río)

**Estado al 1 de enero de 2027, 07:06 UTC.** El mapa del río ya se juega completo con la escena final. Se actualiza en cada avance; el último commit que toca este archivo dice qué
tan reciente es. Si una sesión se corta por el límite de uso, lo que haya sin guardar se pierde, pero lo de aquí no.

## Empieza aquí

1. Rama `claude/trusting-hawking-w76maz`. **El juego no está en `main` y no se publica sin permiso del usuario.**
   Si no puedes subir a esa rama, crea la tuya a partir de ella.
2. `git fetch` y `git log --oneline -15`. Puede haber otra sesión trabajando: integra antes de subir y no reescribas historia.
3. Lee en este orden: `CLAUDE.md`, `docs/arte-condicionales/GUIA.md` (arte y sonido; **manda sobre lo visual**),
   `docs/plan-juego-condicionales.md` (reglas y plan) y este archivo.
4. `npm install`, `npm run dev` y abre `/games/conditionals` (ruta sin enlace en la app).
5. Haz la lista «Qué falta» de arriba abajo. Responde siempre al usuario en español.

## Quién hace qué

Actualizado por Claude Code el 1 de enero de 2027, 07:06 UTC. **Las cuatro ramas de Duet (nombres, tutorial, Deduction y ciudad) ya
están unidas aquí.** El reparto sirve tal como lo propuso Duet.

| Quién | Qué | Archivos que toca |
|---|---|---|
| Claude Code | Menús, compuerta 3D, botón del tutorial, entrada de Deduction en la barra de modos | `Game.tsx`, `menus.css`, `conditionals.css`, `modes.ts`, `feedback.ts`, `vault/`, `ui/` (`Menu`, `Overlays`, `Victory`, `Stage`, `Door`, `Fade`, `Deco`, `Art`, `bits`, `flow`, `progress`, `useScore`) |
| Claude Code | The Pressure Lift: escena, personas y física | `scene-lift/`, `physics/lift/`, `ui/liftAdapter.ts`, `ui/liftPeople.ts` |
| Claude Code | Partida para los dos mapas y registro de mapas; que suba a la balsa la persona que se toca | `session.ts`, `rules.ts`, `maps/index.ts`, `ui/text.tsx`, `ui/scenePeople.ts`, `ui/Crossing.tsx`, `ui/Who.tsx` |
| Duet | Lo que ya hizo: `modes/deduction/` (pantalla y escena), `tutorial/`, `scene/sea.ts`, `crew.ts`. Claude Code no los edita; si hace falta un cambio, lo anota aquí | |
| Claude Code | **Sequence, The Tidal Lock** (plan aprobado por el usuario): lógica y escena 3D en curso | `modes/sequence/`, `scene-lock/`, `physics/lock/` |
| Sin empezar | Balance (The Ballast Room) y Testimony (The Records Room), aprobados: `docs/plan-modos-mapas.md`. Quien tome uno lo anota aquí antes | `modes/<modo>/` |

- Lógica y oraciones de `modes/deduction/`: sin cambios después de `10c95f9`.
- `audio/synth.ts`: corregido el error al cerrar el juego a mitad de una nota.

## Qué pidió el usuario

- Juego de lógica para practicar condicionales (zero a mixed), fácil, medio y difícil. Primer mapa: cruzar el río.
- X, Y y Z: X y Z nunca juntos en la balsa. Todos deben cruzar. Cada decisión tiene consecuencias.
- Acabado fotorrealista inspirado en la época y atmósfera de BioShock 1 y 2, **con diseño propio**. Sus tres ilustraciones
  de referencia están descritas en la guía (sección 3). No están en el repositorio porque es público; si las necesitas,
  pídeselas.
- Todo lo aprobado se conserva y las referencias se suman.
- Respuesta visual, sonora y háptica a cada acción. Meta de 60 FPS. Cero errores de consola y de tipos.
- Estados que deben funcionar: inicio, pausa, reinicio, victoria, cambio de nivel y varios tamaños de pantalla.
- Personajes hechos con la skill `game-creator` y los cuerpos Rocketbox.
- Música: eligió la **versión B, «Máquina en marcha»**. La primera le pareció aburrida y demasiado calmada.
- **Nombres de los personajes** (pedidos por el usuario): X, Catherine y Jessica; Y, Patrick y Simon; Z, Thomas y Henry (estos dos,
  propuesta de Duet). Salen solo de `crew.ts`; los ids internos X/Y/Z no cambian.
- Un tutorial detallado pero corto, y más vida en la ciudad de fondo: hechos por Duet. El agua del río le gustó: no se toca.
- El nombre del juego es **Consequence Engine**. Está en una sola constante, `GAME_TITLE` en `ui/Menu.tsx`.

## Qué está hecho

Todo en `src/features/conditionals/`.

| Parte | Dónde | Estado |
|---|---|---|
| Reglas, mapa y oraciones | `rules.ts`, `maps/river.ts`, `sentences.ts`, `session.ts` | Terminado. Inglés auditado dos veces. No tocar salvo error |
| Música y efectos | `audio/` | Terminado. `createScore()` da la B; `{ style: 'swing' }`, la A |
| Física | `physics/` | Terminado. Jolt con respaldo cinemático. `physics/layout.ts` es la **única fuente de medidas** |
| Escena 3D | `scene/` | Terminada |
| Interfaz | `Game.tsx`, `ui/`, `feedback.ts` | Terminada; quedan detalles |
| Unión escena + física | `ui/sceneAdapter.ts`, `ui/Stage.tsx`, `ui/flags.ts` | Es la vista por defecto; sin WebGL cae a la vista simple |
| Personajes | `people/`, `public/models/conditionals/`, `scripts/conditionals-people/` | Terminados y unidos al juego |

Principio que no se rompe: **la lógica decide, la física actúa.** La física y la escena solo representan el estado.

## Qué falta, en orden

### 1. Escena (`scene/`)
- [x] Segunda ronda aceptada: encuadre, ventanal, puente roto, color, agua, materiales y `setFocus` para celular.
- [x] Retoques de suelo, ciudad, luz de las personas y brillo en vertical.
- **Conectar** `view.lightPerson(personaje)` una vez por persona (y otra si se clona su material).
- En celular empieza en `setFocus('near')`: con `'all'` las personas miden 23 px.
- Límites de la escena sola: media ≤120 llamadas de dibujo y 300.000 triángulos; baja ≤75 y 120.000. Brillo: tabla de la
  guía, sección 5.

### 2. Interfaz (`ui/`, `conditionals.css`)
- [x] Tamaños para proyectar, menú, estandartes, consola de cobre, HUD, pausa y celulares pequeños.
- [x] Nombres en una sola tabla: `crew.ts` (uno por persona) y `ui/crewText.ts`. Los oficios (lamp, guard, fuel) están escritos
      en unas 26 líneas de `sentences.ts`.
- [ ] Cifras modernas (`lining-nums`): el 0 parece una «o».
- [ ] Puntos suspensivos que quedan solos en una línea.

- [ ] **Pasada de precisión gráfica** pedida por el usuario: pausa, ajustes y cuaderno se ven planos; material real (latón con
      bisel, mármol, remaches), jerarquía e iconos en los botones, cinco estados con relieve, perillas en vez de deslizadores
      genéricos y título grabado.
- [ ] **Más cobre, ámbar y verde en todos los menús:** cobre rojizo con óxido en las juntas, ámbar como luz (bombillas,
      filamentos) y verde de líquido y esmalte. Paneles con función: manómetros, tubos, perillas.
- Propuesta de otros temas, segundo mapa y acertijos: `docs/ideas-mapas-logica.md` (sin aprobar).

### 2b. Menú en 3D y paso entre mapas (pedido del usuario)
- Título elegido: **Consequence Engine**.
- [x] `vault/`: compuerta, agua, cobre y fondo del menú en 3D (`createVaultView`), pulidos y probados con `scripts/test-conditionals-vault.mjs`. Apertura rehecha desde cero y **aprobada por el usuario**: no cambiarla sin preguntarle.
      Página de prueba: `scripts/conditionals-vault-lab.html`. Falta conectarla en `ui/`.
- **Ojo:** `vault/wet.ts` adapta textos de `scene/materials.ts` y `scene/sea.ts`; si cambian, revisar óxido, vetas y reflejos.
- [ ] Al pulsar **Play**: gira el volante, salen los cerrojos, se abre la puerta, el agua inunda la pantalla, fundido a negro y
      aparece el mapa. Se puede saltar. Liberar la escena del menú antes de crear la del mapa.
- [x] Sonido de la apertura en `audio/door.ts` (`score.doorPlan()` da los tiempos). Falta conectarlo en `ui/Menu.tsx`.
- [ ] Play entra en la primera dificultad sin completar; «Levels» aparte para elegir.
- [x] Registro de mapas (`maps/index.ts`): río → fundido a negro → ascensor → despedida. Los dos se juegan desde el menú; enlace privado del usuario actualizado el 1 de enero a las 08:25 UTC con esta versión.
- [ ] Retoques pedidos: botones de la victoria siempre a la vista, ascensor en móvil (gente pegada a los bordes), balanza más grande.
- [ ] Barra de modos en «Levels» (`modes.ts`): Conditions abierto; Deduction, Testimony, Balance y Sequence con «Coming soon»
      hasta que se puedan jugar completos.

### 2c. Segundo mapa: The Pressure Lift (aprobado)
- Diseño, orden y casillas en **`docs/plan-ascensor.md`**. En curso: `scene-lift/` (a medias) y correcciones de inglés en
  `sentences-lift.ts`. Página de prueba: `scripts/conditionals-lift-lab.html`.
- **Al conectarlo en `session.ts`:** rebobinar «stranded» debe volver a *antes del viaje* que dejó a una sola persona arriba; si
  vuelve a antes del cabrestante, habría que pagar otra vez las 5 mareas.

### 2d. Otros modos (aprobados)
- Diseño y orden en **`docs/plan-modos.md`**. Van después del río jugable y del ascensor, uno por uno, empezando por Deduction.
- [x] Lógica de Deduction: `modes/worlds.ts` y `modes/deduction/` (6 casos); prueba `npm run test:conditionals-deduction`.
- [x] Deduction: oraciones (`modes/deduction/sentences.ts`) escritas, auditadas y corregidas.
- [x] Deduction: interfaz y escena, hechas por Duet (`docs/RELEVO-DEDUCTION.md`).
- [ ] Deduction: abrirlo desde la barra de modos.

### 2e. Portada
- [x] Portada aprobada por el usuario: `public/covers/consequence-engine.webp` y `-2x.webp`. Sirve de referencia de color y de
      acabado para el menú (cobre rojizo, óxido verde, tubos esmeralda, letras de latón).
- [ ] Ponerla en la sección de juegos, solo cuando el usuario autorice publicar el juego.

### 3. Personajes
- [x] Módulo `people/` (`loadPeople`, `create`, `play`, `lampPosition`, `dispose`) y los tres grupos con variantes.
- [ ] Revisar dentro del juego que el amarillo de Y no se vea ocre (`fill` en `people/looks.ts`).
- Las dos personas de cada grupo comparten cara; cambian barba, gorro, tono de piel, talla y color.
- Al acabar `step`, mover `root` los 0,8 m de `travel`; Z pasa después a `rest`. El farol no crea luz: la pone quien integra.

### 4. Unir y validar
- [x] Escena, física, personas, sonido y cámara unidos (`ui/sceneAdapter.ts`, `ui/scenePeople.ts`).
- [ ] La capa de X se ve pálida dentro del juego: revisar `lightPerson` y la luz del farol.
- [ ] Victoria con la escena montada y festejo visible; medallones sobre las personas; rutas a pie que no atraviesen objetos.
- [x] En celular, el foco `near` incluye la balsa.
- [x] Carpeta empaquetada (`scripts/build-conditionals-standalone.mjs <carpeta>`) y contador de FPS en Settings.
- [x] Escena real por defecto, con vista simple como respaldo si no hay WebGL.
- [ ] Topes del juego completo con 6 personas: media ≤180 llamadas y 450.000 triángulos; baja ≤110 y 200.000.
- [ ] Partidas completas de los tres niveles y los tres casos con Jolt y con el respaldo; pausa, reinicio, recarga, Esc,
      teclado, español, texto grande; 1920x1080, 1366x768, 820x1180, 844x390, 390x844 y 360x640.
- [ ] 0 errores y avisos de consola; `npm run build`; memoria liberada al salir.
- [ ] Auditar los textos nuevos en inglés con `corrector-evaluador-ingles`.
- [x] Enlace privado entregado al usuario. Faltan sus cifras de FPS en computador y celular: **la fluidez solo se puede medir ahí.**
      No afirmes FPS que no se hayan medido en un equipo real.

### 5. Solo con permiso del usuario
- [x] Nombres propios de los personajes (`docs/RELEVO-NOMBRES.md`).
- [ ] Enlazarlo en la sección de juegos, portada y nombre, entrada en `CAMBIOS.txt` y subir a `main` (publica solo).

## Comprobaciones

```
npx tsc -b --noEmit
npm run test:conditionals                                   # reglas, oraciones y pantallas
npm run test:conditionals-physics                           # ~20 s
node scripts/test-conditionals-audio.mjs                    # música
NODE_PATH=$(npm root -g) node scripts/test-conditionals-scene.mjs   # escena, ~45 s
node scripts/build-conditionals-standalone.mjs salida.html  # todo en un HTML para probar
```

- Páginas de prueba con `npm run dev`: `/scripts/conditionals-scene-lab.html`, `/scripts/conditionals-people/preview.html` y
  `/src/features/conditionals/physics/dev.html`.
- En un servidor sin tarjeta gráfica, Chromium necesita `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`.

## Detalles que ahorran tiempo

- **Música:** `state()` debe recibir siempre `actions` (ids en orden) y `aboard`. No vacíes `aboard` al lanzar el cruce, solo
  al desembarcar. `unlock()` va dentro de un toque. `onLamps` no se llama si el audio está bloqueado.
- **Física:** usa `playTo(estado)`. `transforms()` tiene `BODIES` filas de `STRIDE` números: no escribas esas cifras a mano.
  `onImpact` reutiliza el mismo objeto: léelo, no lo guardes. Dibuja el agua con `phys.time`.
- **Blender (bpy) para regenerar personajes:** no está en el repositorio. Crea un entorno con Python 3.13 y las librerías de
  la primera línea de `scripts/conditionals-people/run.sh`. Revisa ese archivo: los nombres de los pasos están cambiando.
- **Recargar a mitad de partida** vuelve al menú y pierde el avance. El usuario lo sabe y no ha pedido cambiarlo.
- **Gemini / Nano Banana:** el usuario no dio la clave. No la pidas de nuevo ni la dejes escrita en ningún archivo.

## Reglas que no se saltan

- Diseño original: nada de nombres, personajes, logotipos, melodías o piezas de juegos existentes, ni rótulos «Claude Code».
- Conservar «Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT» en lo que adapte código de la skill, y
  `public/models/conditionals/LICENSE.md`.
- El repositorio es público: no subas las ilustraciones del usuario, su correo ni claves.

## Mensaje para pegar en Duet

> Continúa el juego de condicionales. Trabaja en la rama `claude/trusting-hawking-w76maz`, lee
> `docs/RELEVO-CONDICIONALES.md` y sigue la lista «Qué falta» desde el primer punto sin marcar. Marca lo que termines en ese
> mismo archivo. No publiques en producción sin preguntarme.
