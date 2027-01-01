# Relevo para Duet: juego de condicionales (el río)

**Estado al 1 de enero de 2027, 02:20 UTC.** Se actualiza en cada avance; el último commit que toca este archivo dice qué
tan reciente es. Si una sesión se corta por el límite de uso, lo que haya sin guardar se pierde, pero lo de aquí no.

## Empieza aquí

1. Rama `claude/trusting-hawking-w76maz`. **El juego no está en `main` y no se publica sin permiso del usuario.**
   Si no puedes subir a esa rama, crea la tuya a partir de ella.
2. `git fetch` y `git log --oneline -15`. Puede haber otra sesión trabajando: integra antes de subir y no reescribas historia.
3. Lee en este orden: `CLAUDE.md`, `docs/arte-condicionales/GUIA.md` (arte y sonido; **manda sobre lo visual**),
   `docs/plan-juego-condicionales.md` (reglas y plan) y este archivo.
4. `npm install`, `npm run dev` y abre `/games/conditionals` (ruta sin enlace en la app).
5. Haz la lista «Qué falta» de arriba abajo. Responde siempre al usuario en español.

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
- **X, Y y Z son provisionales:** tendrán nombres propios, que el usuario dará más adelante. Primero se pule el juego; no
  inventes nombres. Lo visible debe salir de una sola tabla; los ids internos X/Y/Z no cambian.
- El nombre del juego lo dará después: está en una sola constante, `GAME_TITLE` en `ui/Menu.tsx`.

## Qué está hecho

Todo en `src/features/conditionals/`.

| Parte | Dónde | Estado |
|---|---|---|
| Reglas, mapa y oraciones | `rules.ts`, `maps/river.ts`, `sentences.ts`, `session.ts` | Terminado. Inglés auditado dos veces. No tocar salvo error |
| Música y efectos | `audio/` | Terminado. `createScore()` da la B; `{ style: 'swing' }`, la A |
| Física | `physics/` | Terminado. Jolt con respaldo cinemático. `physics/layout.ts` es la **única fuente de medidas** |
| Escena 3D | `scene/` | Aceptada y en segunda ronda de mejoras |
| Interfaz | `Game.tsx`, `ui/`, `feedback.ts` | Funciona completa; faltan ajustes visuales |
| Unión escena + física | `ui/sceneAdapter.ts`, `ui/Stage.tsx`, `ui/flags.ts` | Empezada. Se ve con `?scene=real`; por defecto sale la vista de bloques |
| Personaje Y | `public/models/conditionals/`, `scripts/conditionals-people/` | Terminado, con retoques pendientes |
| Personajes X y Z | `scripts/conditionals-people/wear_x.py`, `wear_z.py` | Modelos generados, sin revisar |

Principio que no se rompe: **la lógica decide, la física actúa.** La física y la escena solo representan el estado.

## Qué falta, en orden

### 1. Escena (`scene/`)
- [ ] Encuadre en PC: que se vea el ventanal con la ciudad, leve tres cuartos, personas y balsa ~25 % más grandes, red
      justo encima de la consola (tapa hasta el 24 % inferior).
- [ ] Celular: `setFocus('near'|'raft'|'far'|'all'|nombre)`; personas de 48 px o más (ahora ~23).
- [ ] El puente debe verse roto: tablas partidas y ladeadas, cuerda deshilachada, sin cambiar los cuerpos de la física.
- [ ] Menos turquesa; más oliva, marrón y latón. El óxido rojo de la izquierda, a marrón.
- [ ] Espuma de los muros discontinua y fina; agua más oscura con reflejos verticales largos.
- [ ] Madera y piedra más mojadas y gastadas; más tubos y piezas en la compuerta; estandartes propios.
- Límites de la escena sola: media ≤120 llamadas de dibujo y 300.000 triángulos; baja ≤75 y 120.000. Brillo: tabla de la
  guía, sección 5.

### 2. Interfaz (`ui/`, `conditionals.css`)
- [ ] A 1920x1080: frases ≥24 px, ranuras ≥26, CONDITION/RESULT ≥30 en letra déco, botones ≥22, etiquetas ≥20.
- [ ] Panel del menú al tamaño de la lámina 2 (~680 px) y título en relieve sobre placa remachada.
- [ ] Niveles como tres estandartes grandes colgados de una barra de latón.
- [ ] Consola con cobre y volumen, remate de abanico, manómetros y tubos con brillo. Fondo liso detrás del texto.
- [ ] «Ayuda en español» y «Words» en la placa superior, sin quitar ancho a las frases.
- [ ] Pausa con fondo al ~45 %. Sin deslizamiento interno en 360x640 en el caso normal.

### 3. Personajes
- [ ] Módulo del juego en `people/` (cargar, clonar compartiendo malla, tinte, clips, farol, liberar memoria).
- [ ] X: mujer adulta, capa oscura y farol ámbar; rema. Z: hombre, delantal de cuero y bidón rojo; no rema.
- [ ] Nadie gemelo: variante de barba, pelo o sombrero por persona. Un cuerpo distinto por grupo.
- [ ] Y: amarillo estable (`#d9b23a`–`#e0bd4a`) con luz cálida y fría; un pie baja 16 mm; compresión en el pecho.
- Por persona: ≤8.000 triángulos en media, ≤3.000 en baja, 2 materiales, ≤700 KB.

### 4. Unir y validar
- [ ] Escena real por defecto, con la vista de bloques o 2D como respaldo si no hay WebGL.
- [ ] Topes del juego completo con 6 personas: media ≤180 llamadas y 450.000 triángulos; baja ≤110 y 200.000.
- [ ] Partidas completas de los tres niveles y los tres casos con Jolt y con el respaldo; pausa, reinicio, recarga, Esc,
      teclado, español, texto grande; 1920x1080, 1366x768, 820x1180, 844x390, 390x844 y 360x640.
- [ ] 0 errores y avisos de consola; `npm run build`; memoria liberada al salir.
- [ ] Auditar los textos nuevos en inglés con `corrector-evaluador-ingles`.
- [ ] Enlace privado para que el usuario lo juegue en su computador y su celular: **la fluidez solo se puede medir ahí.**
      No afirmes FPS que no se hayan medido en un equipo real.

### 5. Solo con permiso del usuario
- [ ] Nombres propios de los personajes y del juego, y volver a auditar las oraciones donde aparezcan.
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
