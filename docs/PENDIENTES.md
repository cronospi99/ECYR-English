# Nota de relevo: qué está hecho y qué falta

Escrita el 25 de diciembre de 2026 para quien continúe el trabajo (Duet).

## Dónde está cada cosa

| Lugar | Commit | Contenido |
|---|---|---|
| `main` = producción (ecyr-english.vercel.app) | `114600e` | Todo lo terminado: You Draw, Where Is It?, Find Them! (primera versión), conducción y voces de Taxi Rush |
| Rama `claude/trusting-hawking-w76maz` | ver `git log` | Lo mismo, más dos trabajos **sin publicar**: los últimos arreglos de Find Them! y el estilo nocturno de Taxi Rush |

- Subir a `main` publica en producción de forma automática (Vercel).
- No queda ningún archivo fuera de GitHub ni ningún trabajo automático en marcha.
- Las reglas del proyecto están en `CLAUDE.md`; el historial para el usuario, en `CAMBIOS.txt`.

## 1. Find Them! y Wear Them! (casi listo para publicar)

**Hecho, sin publicar**
- Tallas creíbles: algunas personas salían hasta 2,7 veces más anchas; ahora nadie pasa de 1,33.
- Wear Them! abre con las seis primeras prendas ya dibujadas y prepara las del paso siguiente.
- En celular vertical la cámara empieza más cerca, para que la gente no se vea diminuta.
- Un doble toque sobre la persona equivocada cuenta un solo fallo.

**Probado:** typecheck; 12 partidas (6 lugares × 2 modos); 0 problemas de pantalla en 5 tamaños y 2 idiomas;
sin fuga de memoria; `node scripts/test-find-them-looks.mjs` 4640/0; pruebas e2e de Find Them!.

**Falta**
1. Fallo raro sin causa conocida: una vez respondió «No» al tocar a la persona correcta y otra vez la partida no
   avanzó. No se repitió. `scripts/test-find-them.mjs` ya anota el contexto si vuelve a pasar.
2. Revisión rápida en navegador (`npm run build` ya pasa), entrada en `CAMBIOS.txt` y publicar.

## 2. Taxi Rush: estilo nocturno con lluvia (avanzado, sin publicar)

Pedido del usuario: aplicar a Taxi Rush el estilo visual de «Doce Pedidos», el juego de ejemplo de la skill
`game-creator` (`.claude/skills/game-creator`). Se toma el método y el estilo, **no** su personaje, nombre, letreros
ni motor. Conservar el aviso «Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT» en `sky.ts`, `street.ts` y
`rain.ts`.

Comparación antes/ahora: `docs/taxi-estilo-lluvia.jpg`.

**Dónde está el código**
- Editable: `scripts/da-world-overlay/src/taxi/look/`. Tiene enganches en `boot`, `mode`, `world`, `buildings`, `city`,
  `textures`, `fx`, `faremarks`, `traffic`, `pedestrians` y `testdrive`.
- Construir: `node scripts/import-da-world.mjs`. Genera `public/modules/da-world/`, que **no se edita a mano**.
- Ver un clima concreto: `taxi.html?sky=rainy|storm|blue|dusk|dawn|clear`.

**Hecho**
- Calle mojada con reflejos, neones con vocabulario, lluvia, paraguas, faroles y escaparates.
- Centro, playa, casas y colinas, en noche lluviosa, atardecer y día claro.
- Ajuste «Weather · Clima» en Customize, menú y garaje con el mismo estilo.
- Unido a las voces sin conflictos y con el módulo reconstruido.

**Probado en la versión unida:** conducción en verde, HUD 37/37, voces en navegador 19/19, clase en vivo 28/28,
de punta a punta 17/17, cámara 5/5.

| Recorrido | Pico de draws | Pico de triángulos | Tope |
|---|---|---|---|
| Celular, calidad baja | 82 | 171.000 | 110 / 200.000 |
| Computador, calidad media | 124 | 330.000 | 180 / 450.000 |

Sin shaders preparados en ruta ni errores en ninguno de los dos.

**Falta**
1. En celular vertical, el subtítulo de las voces pisa la flecha de dirección (`taxi/caption.ts` y `ui.css.ts`).
2. En calidad alta se preparan 2 shaders durante la ruta (por ejemplo, el pelo de `business-male-02`), lo que puede
   dar un tirón. En la versión anterior eran 0 en la misma prueba.
3. Mirar con calma las capturas: OPTICIAN junto a «Fire Station», variedad de letreros verticales, color de los
   faroles y los climas `storm`, `blue` y `dawn`.
4. Comprobar con capturas que Da World a pie no cambió de aspecto (las pruebas pasan; falta mirarlo).
5. Decidir si vale la pena el reflejo plano real en calidad alta y ultra. No está hecho y es opcional.
6. Revisión en navegador (`npm run build` ya pasa), entrada en `CAMBIOS.txt` y publicar.

## 3. Referencia de jugabilidad (necesita el visto bueno del usuario)

`node scripts/ref-da-world.mjs --compare scripts/da-world-tools/ref-gameplay.json` marca DISTINTO en 4 filas:
passengers, drive, fares y traffic. El motivo es que el sonido antiguo gastaba números al azar al arrancar y el nuevo
no. Al aislar ese azar, las 12 filas de Taxi salieron iguales. El archivo **no** se actualizó: hay que preguntarle al
usuario. Si acepta:

    node scripts/ref-da-world.mjs --out scripts/da-world-tools/ref-gameplay.json

## 4. Rendimiento de Da World y Taxi Rush

Las fases 0, 1 y 3 están hechas. Las fases 2, 4 y 5 (ajuste fino) esperan mediciones reales del usuario: abrir el
juego con `?perf=1` en su Ryzen 5 3500U y en un celular, y enviar el resultado. Con esos datos hay que corregir
también la tabla de requisitos de computador que se le dio, que era una estimación.

`scripts/test-da-world-perf.mjs` falla solo en el umbral de milisegundos, porque aquí se dibuja por software.

## 5. Cosas que esperan al usuario

- **Portada de You Draw:** el prompt está en `docs/prompts-portadas.md`. Cuando envíe la imagen, exportarla a
  `public/covers/you-draw.webp` (960×600) y añadir `cover` a su entrada en LiveGames.
- **Imágenes de vocabulario:** tandas 21–27 en `docs/prompts-vocab/`.
- **Voces de Taxi Rush:** su opinión al escucharlas; nadie las ha juzgado de oído.
- **Dirección táctil de Taxi Rush:** su opinión en un celular real.
- **Border Hop:** qué bandera usar para el Sáhara Occidental.
- **Where Is It?:** si quiere el dormitorio también en el modo de personas.

## Límites conocidos

- Nada se ha probado en un celular real, en Safari ni en una tarjeta gráfica de verdad: todo fue en Chromium con
  dibujo por software. Los fps reales no se conocen.
- Where Is It?: en celulares de 740×360 o menos, cerca del 6 % de las preguntas B2 obliga a deslizar las opciones.
- Taxi Rush: bajo la marquesina de un hotel u hospital, el taxi puede quedar tapado hasta que avanza.
- La seguridad de `docs/pendiente-seguridad.md` está revertida a petición del usuario: no volver a aplicarla sin
  preguntarle.
