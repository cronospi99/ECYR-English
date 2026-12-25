# Plan futuro: nuevos juegos

Estado: **guardado para después**. Nada de esto está construido todavía.

---

## 1. "Where Is It?": juego de preposiciones de lugar

### Objetivo pedagógico

El alumno usa **todas** las preposiciones de lugar de forma precisa y escucha la diferencia entre las parecidas (*in front of / opposite*, *between / among*, *above / over*, *below / under*):

| Nivel | Preposiciones |
|---|---|
| A1 | in, on, under, next to, behind, in front of, between |
| A2 | near, opposite, above, below, inside, outside, at, by |
| B1 | among, beside, beneath, on top of, against, across from, in the middle of, in the corner of |
| B2–C1 | over, underneath, alongside, adjacent to, facing, beyond, within, amid, at the back of, on either side of |

### Mecánica propuesta (muy interactiva)

1. **Escena viva.** Una habitación, cocina, calle o aula ilustrada, con 15–25 objetos que se pueden arrastrar.
2. **Modo A: "Follow the instructions"** (escuchar o leer → actuar).
   - La pantalla dice "Put the cat **under** the table, **between** the chair and the lamp".
   - El alumno arrastra el objeto, y el sistema comprueba la posición por zonas: debajo, encima, a la izquierda, etc.
3. **Modo B: "Describe it"** (mirar → producir).
   - Un objeto parpadea y el alumno elige o escribe "The ball is **behind** the sofa".
   - Si se equivoca, el objeto se mueve para mostrar lo que significa la preposición que eligió.
4. **Modo C: "Hidden objects"**, por equipos y con QR.
   - El profe esconde objetos en la escena de la pantalla grande.
   - Los equipos, desde el móvil, envían "It's **on top of** the fridge".
   - Gana el primer equipo que dé la preposición exacta. Usa el mismo relay y QR que Clue Hunt y Bingo.
5. **Modo D: "Spot the difference"** (dos escenas).
   - "In picture A the keys are **on** the table; in picture B they are **under** it."

### Técnica

- Escenas en SVG o capas PNG con objetos sueltos y zonas de colisión simples (rectángulos o polígonos) por relación espacial.
- Arte: cada objeto en PNG transparente (ver el plan de vocabulario visual) y el fondo de la escena aparte.
- Contenido: `director-contenido-pedagogico` crea las instrucciones por nivel y `corrector-evaluador-ingles` las revisa. Hay que vigilar especialmente *in front of* frente a *opposite* y *above* frente a *over*.

---

## 2. "Find Them!": buscar personajes por sus rasgos físicos

> Plan original (2026), solo como referencia. El juego actual son tres modos con personas 3D realistas: qué hacen,
> cómo son y Wear Them! (ver `docs/rocketbox.md`). Los personajes de dibujo y los equipos con QR se retiraron.

Inspirado en los juegos de periódico de "busca al personaje entre la multitud". Será un juego **original**: personajes, estilo y nombre propios. No copiará personajes, ropa ni escenas de ningún libro o marca existente.

### Objetivo pedagógico

Vocabulario de descripción física, comprendido y producido:

| Nivel | Vocabulario |
|---|---|
| A1–A2 | tall/short, young/old, long/short hair, curly/straight, blond/dark, glasses, beard, hat, colours of clothes |
| B1 | slim, well-built, overweight, bald, freckles, ponytail, moustache, striped/spotted/checked, in his/her twenties |
| B2–C1 | stocky, lanky, muscular, broad-shouldered, receding hairline, wavy, olive/fair/dark skin, scar, tattoo, middle-aged, slender |

### Mecánica propuesta

1. **Escena multitudinaria** (parque, estación, festival, playa) con 80–200 personajes de caricatura, todos distintos: estatura, complexión, musculatura, piel, pelo, ropa y accesorios.
2. **Modo "Who is it?"**
   - La pantalla grande lee una descripción: "She's tall and slim, with curly red hair, glasses and a striped scarf".
   - Los equipos buscan y tocan a la persona, en la pantalla o en el móvil con zoom. Gana el más rápido.
3. **Modo "Describe to find"** (por parejas).
   - Un alumno ve a quién hay que encontrar y se lo describe en inglés a su compañero, que busca.
4. **Modo "Odd one out" / "Guess who"**, para preguntas de sí o no: "Has he got a beard?"
5. **Niveles de dificultad:** más gente, rasgos más finos (*wavy* frente a *curly*) y descripciones con negaciones ("he isn't wearing a hat").

### El reto: el arte

Necesitamos muchos personajes coherentes. Hay dos caminos, y conviene probar los dos:

- **A) Generados por código, recomendado como base.**
  - Un generador de personajes en SVG por capas: cuerpo según estatura y complexión, tono de piel, cara, pelo (estilo y color), vello facial, gafas, ropa con patrones y accesorios.
  - Ventaja: cada personaje **sabe sus rasgos**, así el juego puede crear descripciones y comprobar respuestas automáticamente, con miles de combinaciones sin dibujar nada a mano.
  - La calidad depende de un buen diseño de piezas, que haría `director-arte-visual` → `disenador-visual-vectorial`.
- **B) Escena ilustrada por IA, con ChatGPT o Canva.**
  - Más bonita, pero la IA no sabe qué rasgos tiene cada personaje. Habría que etiquetarlos a mano: zona del clic y rasgos de cada uno.
  - Sirve para escenas especiales, no para generar partidas infinitas.
- **Híbrido:** fondo de escena hecho con IA y personajes generados por código encima.

### Primeros pasos cuando lo retomemos

1. `director-arte-visual`: estilo de caricatura (proporciones, paleta de pieles diversa, grosor de línea), con 3 referencias.
2. Prototipo del generador con 6 rasgos y 30 personajes, para ver la calidad antes de invertir más.
3. Banco de descripciones por nivel (`director-contenido-pedagogico`) y revisión (`corrector-evaluador-ingles`).
