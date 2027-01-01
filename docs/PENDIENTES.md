# Nota de relevo: qué está hecho y qué falta

Escrita el 25 de diciembre de 2026 y puesta al día el 26, al publicar Find Them!, Wear Them! y el estilo nocturno de
Taxi Rush.

**Juego de condicionales (en construcción, fuera de `main`):** ver `docs/RELEVO-CONDICIONALES.md`.

## Dónde está cada cosa

- Todo está en `main`, que es producción (ecyr-english.vercel.app). Subir a `main` publica de forma automática (Vercel).
- Las reglas del proyecto están en `CLAUDE.md`; el historial para el usuario, en `CAMBIOS.txt`.

## 1. Find Them! y Wear Them! (publicado)

- **El «No» a la persona correcta:** el toque era de la pregunta anterior y un equipo lento lo atendía cuando ya había
  cambiado. Ahora un toque que empezó antes de la pregunta no cuenta (`Play.tsx`: `shownAt`), y se perdona un toque de
  más sobre quien se acaba de encontrar (`lastFound`, 1,2 s). Prueba: `scripts/test-find-them.mjs --only=late`.
- La partida que «no avanzaba» era la propia prueba, que tocaba otra vez mientras la respuesta tardaba en dibujarse.

- **Personajes deformes (captura del usuario, iPhone):** la talla estiraba la raíz entera. `Character.setBodyScale` sube o
  baja todo por igual y engrosa por huesos (matrices de unión, sin coste por cuadro): cabeza, manos y pies no cambian.
  Topes en `looks.ts` (`FIT_H`, `FIT_W`); después se vuelve a medir y se describe a la persona como quedó.
- El clip `f_sitLook` va doblado hasta las rodillas: en Find Them! solo lo usan los hombres. Where Is It? (modo personas)
  todavía lo usa con mujeres.

## 2. Taxi Rush: estilo nocturno con lluvia (publicado)

Se aplicó a Taxi Rush el estilo visual de «Doce Pedidos», el juego de ejemplo de la skill `game-creator`
(`.claude/skills/game-creator`): el método y el estilo, **no** su personaje, nombre, letreros ni motor. Conservar el
aviso «Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT» en `sky.ts`, `street.ts` y `rain.ts`.
Comparación antes/ahora: `docs/taxi-estilo-lluvia.jpg`.

- Editable: `scripts/da-world-overlay/src/taxi/look/`, con enganches en `boot`, `mode`, `world`, `buildings`, `city`,
  `textures`, `fx`, `faremarks`, `traffic`, `pedestrians` y `testdrive`.
- Construir: `node scripts/import-da-world.mjs`. Genera `public/modules/da-world/`, que **no se edita a mano**.
- Ver un clima concreto: `taxi.html?sky=rainy|storm|blue|dusk|dawn|clear`.
- Celular vertical: el subtítulo va en su columna; la flecha 3D se achica o espera (`mode.ts`: `arrowRoom`) y el combo
  le cede el sitio (`caption.ts`: `over`).
- Tirones en calidad alta: los shaders se preparaban para el reflejo pintado (256) y la sonda real es de 128, así que
  todo se volvía a preparar. `environment.ts` pinta ahora el provisional al tamaño de la sonda.
- Reflejo plano real en calidad alta y ultra: no se hizo. Es opcional y la calle mojada ya se ve bien sin él.

## 3. Referencia de jugabilidad (resuelto)

`scripts/da-world-tools/ref-gameplay.json` se regeneró el 26 de diciembre con el visto bueno del usuario, porque el
sonido nuevo cambió el sorteo de pasajeros. Lo publicado coincide con ella en las 16 filas. Si una fila vuelve a salir DISTINTO, es un cambio real de jugabilidad y hay que revisarlo:

    node scripts/ref-da-world.mjs --compare scripts/da-world-tools/ref-gameplay.json

## 4. Rendimiento de Da World y Taxi Rush

Las fases 0, 1 y 3 están hechas. Las fases 2, 4 y 5 (ajuste fino) esperan mediciones reales del usuario: abrir el
juego con `?perf=1` en su Ryzen 5 3500U y en un celular, y enviar el resultado. Con esos datos hay que corregir
también la tabla de requisitos de computador que se le dio, que era una estimación.

`scripts/test-da-world-perf.mjs` falla solo en el umbral de milisegundos, porque aquí se dibuja por software.

## 5. Cosas que esperan al usuario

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

- `npm run test:whereisit3d` no termina en GitHub Actions: al pasar de una escena a la siguiente la página no carga (120 s), también con el código que ya estaba en main. Falta correrla en un equipo con tarjeta gráfica para saber si es solo la lentitud de esa máquina.
