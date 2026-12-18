# Hilo de la clase · Clase mezclada con tema central

Pantalla por defecto de `/teacher/thread` (solo docentes). Pensada para clases donde cada
estudiante trae un tema distinto (y a veces un nivel distinto): una sola historia, una frase y
una pregunta central atraviesan toda la clase, y cada tema entra en la historia con su papel.

Los otros modos siguen disponibles: `?modo=ppp` (plan por etapas de un nivel, v2) y `?v=1` (clásico).

## Qué produce

1. **Tema central**: historia con personajes, una frase que se repite y una pregunta central.
2. **Gancho**: cada estudiante responde la pregunta central con su tema (respuesta modelo).
3. **Historia por escenas**: aperturas y giros para todos, y una escena por estudiante en el
   momento de la trama que le corresponde a su tema (p. ej. el verbo *to be* presenta a los
   personajes; las preposiciones aparecen en la búsqueda; *would you like* en la celebración).
   Cada escena trae su versión fácil y una pregunta «para todos».
4. **Rutas en paralelo**: escalera de 4 pasos por estudiante (Reconoce → Responde → Produce →
   Pregunta), frases modelo, apuntes de tablero y criterio de logro.
5. **Cadena de preguntas**: relevo con la historia y una ronda en la que cada uno pregunta a otro
   con su tema.
6. **Misión conjunta** y **cierre** que vuelve a la pregunta central.
7. **Flujo** con minutos que suman la duración elegida.

Se puede copiar como texto, imprimir, guardar en el dispositivo, proyectar (←/→, A = respuestas,
Esc) y pedir «Otro tema central» o elegir una historia.

## Código

- `src/lib/thread/central/themes.ts`: 8 historias completas (formas verbales escritas a mano).
- `src/lib/thread/central/families.ts`: 38 tipos de tema reconocidos por el nombre del punto
  de gramática o el texto libre (español o inglés). Lo que no encaja usa `GENERIC`: entra con
  los ejemplos del libro y se puede afinar con IA.
- `src/lib/thread/central/engine.ts`: elige la historia (gustos del grupo + afinidad), arma
  escenas en el orden de la trama, rutas, cadena, flujo y la exportación de texto.
- `src/lib/thread/central/ai.ts`: «Mejorar con IA» (función `gemini`), una llamada por tema
  propio; si la respuesta no tiene la forma esperada, se conserva el borrador local.
- `src/lib/thread/central/storage.ts`: borrador, guardadas y preferencias (localStorage,
  claves `ecyr.thread.central.*`).
- UI: `src/features/teacher/thread/central/` (`CentralApp`, `CentralView`, `CentralPresent`).

## Pruebas

`node scripts/validate-central.mjs` revisa todas las historias con todos los tipos de tema,
todos los puntos de gramática del libro (A1–C2) agrupados de a 4, el ejemplo de cuatro temas
(to be, in/on, would you like, WH questions) y un caso de niveles mezclados. `--print` imprime
las dos clases de ejemplo.
