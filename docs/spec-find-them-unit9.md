# Find Them! — Preset "A1 · Clases 37–38 (Unit 9: What do they look like?)"

Fuente: `public/modules/books/a1-units.js:434` (unidad n:9). Esta spec es el contrato pedagógico; el
código sigue `traits.ts` / `describe.ts` (ids de cláusula existentes entre comillas invertidas).
Idioma de glosas: español neutro latinoamericano.

## 1. Activación y diferencias con A1 normal

- URL: `/findthem?unit=a1-9` (implica `level=A1`). Parámetro opcional `&mode=who|describe|guess`.
- Botón "Practicar clases 37–38" en la pantalla de selección de nivel A1 y enlace "Jugar Find Them!"
  desde la ficha de la unidad 9 (apunta a la URL anterior).
- Cambios con respecto a A1 normal:
  - Se usa una lista CERRADA de cláusulas (sección 2); cualquier id fuera de la lista se descarta
    (`ALLOWED_UNIT9: Set<string>`), sin importar su rank CEFR.
  - Rasgos permitidos únicamente: los de las tablas 2 y 4. Se desactivan piel, sombrero-tipo, patrones,
    pecas, cicatriz, tatuaje, pendientes, reloj, bufanda, bottoms-color, negativas de barba.
  - Escenas con objetos y posturas (sección 4) y plantillas de frase de la unidad (sección 3).
  - Tarjeta de consejo previa a cada partida (sección 5) y feedback en español (sección 6).
  - Progreso se guarda con clave `findthem:a1-9` (no afecta al progreso A1 normal).
- Modos: `who` (se lee la descripción y se toca a la persona), `describe` (se ve a la persona y se
  construye la descripción), `guess` (Guess who: preguntas sí/no). Los tres disponibles.

## 2. Rasgos y cláusulas permitidos (lista cerrada)

Todas las formas van sin artículo inicial; el compositor añade a/an. Rank = A1 dentro del preset.

| Rasgo | id de cláusula | Forma inglesa exacta | Glosa ES |
|---|---|---|---|
| Altura | `height:tall` / `height:short` | tall / short | alto(a) / bajo(a) (de estatura) |
| Altura | `height:average` | of average height | de estatura media |
| Complexión | `build:slim` | slim | delgado(a) |
| Complexión | `build:wellbuilt` | well-built | de complexión fuerte |
| Complexión | `build:medium` | of medium build | de complexión media |
| Edad | `age:child` | a child (boy / girl) | niño(a) |
| Edad | `age:young` | young | joven |
| Edad | `age:middle` | middle-aged | de mediana edad |
| Edad | `age:old` | old | mayor / anciano(a) |
| Pelo largo/corto | `hairStyle:long` / `hairStyle:short` | long hair / short hair | pelo largo / corto |
| Pelo forma | `hairStyle:straight` / `hairStyle:curly` | straight hair / curly hair | pelo liso / rizado |
| Pelo color | `hairColor:black/brown/blond/red/grey` | black / brown / blond / red / grey hair | negro / castaño / rubio / pelirrojo / canoso |
| Pelo oscuro | (nuevo) `hairColor:dark` | dark hair | pelo oscuro (negro o castaño oscuro) |
| Calvo | `hairStyle:bald` | bald | calvo |
| Vello facial | `facial:beard` / `facial:moustache` | a beard / a moustache | barba / bigote |
| Gafas | `glasses:any` | glasses (is wearing glasses) | gafas / lentes |
| Ojos | (nuevo) `eyes:brown/blue/green` | brown / blue / green eyes | ojos cafés / azules / verdes |
| Parte de arriba | `topType:tshirt/shirt/jacket/dress/sweater` + `topColor:*` | a red jacket, a blue T-shirt... | chaqueta roja, camiseta azul... |
| Parte de abajo | `bottoms:jeans/trousers/shorts/skirt` (sin color) | jeans / trousers / shorts / a skirt | jeans / pantalón / shorts / falda |
| Sombrero | `hat:any`, `hat:cap` | a hat / a cap | sombrero / gorra |
| Accesorio | `acc:backpack`, `acc:umbrella` | a backpack / an umbrella | mochila / paraguas |

Decisiones:
- Complexión: solo slim, well-built y medium. `muscular`, `stocky`, `lanky`, `overweight`, `broad-shouldered`,
  `slender` quedan fuera (no se enseñan; `stocky/lanky` son C1). La persona stocky/lanky/muscular del
  generador se mapea a: muscular y stocky -> well-built; lanky -> slim. Así la regla de unicidad no deja
  huecos (se prueba con `test()` del preset, no el de A1).
- Edad: `age:teen`, `age:twenties` fuera. Teen se trata como "young". Child solo en la ronda de familia
  y en la escena parque/playa; en el resto de las rondas, 0 niños.
- Orden de adjetivos: tamaño + edad + forma + color (`tall`, `young`, `curly`, `black`) -> "a tall young
  woman with long curly black hair". Se mantiene el orden del compositor `describeClauses`:
  `[height] [age] [build] (man|woman|boy|girl) with [long|short] [straight|curly] [color] hair`.
  Regla extra: "dark hair" nunca se combina con otro color en la misma frase.
- Color de ojos: solo es pista donde se ve (sec. 6, guess y zoom). Ver abajo.
  - Modo `who`: NUNCA es cláusula de solución (en el retrato pequeño no se ve). Solo aparece al
    hacer zoom máximo (x3): el sprite muestra el iris; entonces puede usarse como cláusula opcional
    en 1 de cada 4 rondas, siempre acompañada de otra cláusula visible.
  - Modo `guess`: se muestra "retrato ampliado" de la persona sospechosa al hacer clic ("Look closer")
    y ahí se ven los ojos; permitido preguntar "Has she got green eyes?".
  - Modo `describe`: pista opcional solo en el retrato ampliado.
  - Ojos se cuentan como cláusula en el solver SOLO si `zoomLevel === max`; si no, se ignora.

## 3. Plantillas de la descripción objetivo

Cada ronda = 1 plantilla. Selección por rotación para cubrir todas en cada partida de 10 rondas.

| Id | Plantilla | Ejemplo | Cláusulas |
|---|---|---|---|
| T1 What-look-like | Pregunta: "What does {she/he} look like?" -> respuesta: "{Subj} is {adj}, with {hair}." | "She is tall and slim, with long curly black hair." | 3 |
| T2 Adjective order | "Find {a/an} {height} {age} {man/woman} with {hair phrase}." | "Find a tall young woman with long black hair." | 3 |
| T3 The-one-wearing | "Which one is {name}? — The one wearing {a color item}." | "The one wearing a red jacket." | 1 ropa + 1 rasgo |
| T4 Noun + participle | "Find the {man/woman/boy/girl} {-ing phrase}." | "the man standing next to the bin" | 1 postura+objeto + 1 rasgo |
| T5 Combo | "the {tall/short} one wearing {item}" | "the tall one wearing glasses" | 2 |
| T6 With-feature | "the {man/woman} with {a beard / glasses}" | "the man with the beard" | 1–2 |

- Cláusulas por ronda: 2 (rondas 1–4), 3 (5–8), 3–4 (9–10). T3, T4, T5 siempre con postura u objeto
  de escena (sec. 4) cuando la escena los tiene.
- Multitud: 8 personas (rondas 1–3), 10 (4–7), 12 (8–10). Máx. 2 niños por multitud en la escena
  familiar; 0 en el resto.
- Unicidad: `makePuzzle` ejecuta el solver con `ALLOWED_UNIT9`: para cada descripción, el número de
  personas que cumplen TODAS las cláusulas (incluida postura/objeto) debe ser exactamente 1; si no,
  se añade una cláusula extra o se regenera. Las cláusulas con "the one" exigen que el rasgo principal
  sea verdad solo para 1 en el grupo implícito. Con ojos solo se evalúan en zoom máximo.
- Tras un acierto con T1, mostrar la frase completa con la pregunta y la respuesta (refuerzo).

## 4. Escenas: objetos, posturas y verbos

Lista cerrada de objetos (A1): bench, tree, lamppost, bin, fountain, bus stop, ticket machine, kiosk,
stage, umbrella (de playa), sun lounger, door, flag, table, bag, phone, book, ice cream.
Preposiciones permitidas: next to, near, on, under, in front of, behind. (Prohibidas: beside, opposite,
by, against, in the middle of.)

Verbos -ing: standing, sitting, leaning on, waiting, talking to, reading, holding, eating.
Estructuras: "standing next to the bin", "sitting on the bench", "leaning on the lamppost",
"waiting at the bus stop" (at = única excepción, solo con bus stop y ticket machine), "talking to {a woman}",
"reading a book", "holding an umbrella", "eating an ice cream", "wearing a red jacket".

| Escena | Objetos | Posturas / cláusulas posibles |
|---|---|---|
| Park | bench, tree, lamppost, bin, fountain | sitting on the bench; standing under the tree; leaning on the lamppost; standing next to the bin; reading a book; eating an ice cream |
| Station | bus stop, ticket machine, kiosk, bench, lamppost | waiting at the bus stop; standing in front of the ticket machine; sitting on the bench; standing near the kiosk; holding a bag; talking to a woman |
| Festival | stage, flag, tree, table, lamppost | standing in front of the stage; standing behind the table; standing under the flag; talking to a man; holding an umbrella |
| Beach | sun lounger, umbrella, tree (palma), bin | sitting on the sun lounger; standing under the umbrella; reading a book; eating an ice cream; standing next to the bin |

Reglas: máx. 1 persona por postura+objeto por ronda objetivo (puede haber otras con el mismo objeto
solo si difieren en otro rasgo ya incluido en la frase). Los glosarios ES: sitting = sentado(a),
standing = de pie, leaning on = apoyado(a) en, waiting = esperando, talking to = hablando con,
reading = leyendo, holding = sosteniendo, eating = comiendo; bench = banca, lamppost = poste de luz /
farola, bin = papelera / caneca, fountain = fuente, bus stop = parada de autobús, ticket machine =
máquina de boletos, stage = escenario, sun lounger = tumbona, kiosk = quiosco.

## 5. Lo no visual (tarjetas de consejo antes de la partida)

- **look like vs be like (calentamiento):** tarjeta al empezar: "What does she look like?" / "What is she
  like?" y mini pregunta de 1 clic (2 por partida, 3 opciones, una correcta):
  "___ does he look like? — He is tall with a beard." Opciones: What / How / Who (What). Y "What is she
  like? — Very friendly." -> elegir si se refiere a aspecto o personalidad. Se muestra antes de la
  ronda 1 y antes de la ronda 6; puntaje separado (no resta vidas).
- **good-looking:** NO es pista (no identifica a nadie). Aparece solo en el glosario/tarjeta con el
  texto: "good-looking = guapo(a) / atractivo(a). Es una opinión, no una descripción objetiva: no
  ayuda a encontrar a una persona. Usa datos que se vean (hair, glasses, clothes)." No se usa en
  descripciones objetivo; solo en el modo guess, si el jugador pregunta "Is he good-looking?", la
  respuesta del juego es "I can't say! Use a feature you can see." (sin penalización).
- **take after (ronda "Family resemblance"):** SÍ va, como ronda bonus opcional (ronda 10, solo
  `mode=who`, escena park o festival). Es extensión (la unidad no lo enseña en el libro; usa
  "look like someone"). Mantener A1: familias de 2 personas con el mismo pelo; enunciado:
  "Find the boy who looks like his mother: curly red hair." (look like, no take after).
  `take after` se muestra solo en la tarjeta como nota "take after = parecerse a (rasgo heredado), B1:
  no entra en las rondas". Esto evita meter vocabulario B1 y reutiliza "look like" de la unidad.
  Solver: el niño y su madre comparten `hairColor` + `hairStyle`; los otros pares no coinciden.

## 6. Modos describe, guess y feedback

**describe / parejas:** frases modelo con huecos (arrastrar chips): "She is [tall] and [slim]. She has
[long curly] [black] hair." / "He is wearing [a blue jacket] and [jeans]." / "The one [sitting on the
bench]." Orden fijo de chips por tipo (tamaño, edad, forma, color). Modo pareja (2 jugadores, QR):
A describe a la persona en pantalla; B la encuentra en su multitud (T1/T3/T4).

**guess (Guess who):** el jugador hace preguntas sí/no; solo estas plantillas:
- "Has he/she got {a beard / a moustache / long hair / short hair / curly hair / straight hair / glasses / {color} eyes}?"
- "Is he/she {tall / short / slim / well-built / young / middle-aged / old / bald}?"
- "Is he/she wearing {glasses / a hat / a cap / a {color} {top}}?"
- "Is he/she {sitting on the bench / standing next to the bin / leaning on the lamppost / waiting at
  the bus stop / reading a book / talking to a woman}?"
Máximo 5 preguntas (igual que el drill "Guess who": five questions or fewer). Preguntas fuera de la
plantilla no se aceptan: botón "Choose a question".

**Feedback ES (errores típicos):**

| Error del jugador (opción o texto) | Mensaje en español |
|---|---|
| "She looks like tall" | Después de "look like" no va un adjetivo. Para describir di directamente: "She is tall". "Look like" se usa con sustantivo: "She looks like her mother". |
| "What is she look like?" | La pregunta correcta es "What does she look like?": usamos does + verbo base, sin "is". |
| "What does she like?" / "What is she look like" | "What does she like?" pregunta por gustos. Para aspecto: "What does she look like?". Para personalidad: "What is she like?". |
| "The man is standing there is my father" | No uses "is" dentro de la frase con -ing: "the man standing there". |
| "The one wears a red jacket" / "The one is wearing…" | Después de "the one" va el participio: "the one wearing a red jacket". |
| "She has a dark long hair" | El pelo es incontable: sin "a". Y el orden es tamaño → forma → color: "long dark hair" (o "long curly black hair"). |
| "a young tall woman" | Orden: tamaño + edad: "a tall young woman". |
| "She has blue eye" | "Eyes" va en plural: "blue eyes". |
| "He is wearing a glasses" | "Glasses" siempre es plural: "wearing glasses". |
| "The woman in the bench" | Sobre una banca: "sitting on the bench". |
| "He has a moustache beard" | Son rasgos distintos: "a beard" o "a moustache" (barba / bigote). |
| Tocó a la persona equivocada | "Not this one. Check: {primera cláusula que falla}", con la glosa ES y la pista concreta ("Mira el pelo: ella tiene pelo liso, no rizado"). |

## 7. Ajuste de rangos CEFR

Solo dentro del preset (sin tocar `rank` global): `unit9Rank(id) => 0` para los ids de la sección 2.
Cambiar el rank global es innecesario y rompe A2–C1 (menos cláusulas para su filtro "A1 no lo tiene").
Cambios en `ALL` solo para añadir `hairColor:dark`, `eyes:*` y las posturas (nuevos ids `posture:*`),
definidos con `rank: 0` y marcados `unit: 'a1-9'` para que el modo A1 normal no los use.
Excepción recomendada para el glosario global: `middle-aged` pasa de C1 a A2 (aparece en la unidad
y es una palabra de uso común); el resto (beard, moustache, straight, curly, slim, well-built) queda en
su rank y se eleva solo con el preset.
Sin cambios en `makePuzzle` para niveles A2–C1 (filtro `c.unit && preset !== c.unit` descarta).

## 8. Criterios de aceptación

1. 100 % de estos términos aparecen en al menos una ronda en una partida de 10 rondas o en el glosario:
   tall, short, slim, well-built, young, middle-aged, old, long, short, straight, curly, dark, beard,
   moustache, glasses, eyes, wear, look like, be like, the one wearing, el patrón "noun + -ing".
2. Cada descripción identifica EXACTAMENTE 1 persona (test automático sobre 500 rondas generadas por
   escena y modo: `solutions.length === 1`).
3. 0 cláusulas fuera de `ALLOWED_UNIT9` (assert en tests; 500 rondas).
4. 0 frases con preposiciones fuera de {next to, near, on, under, in front of, behind, at (bus stop)}.
5. T1, T3 y T4 aparecen al menos 2 veces en cada partida de 10 rondas; T2, T5, T6 al menos 1.
6. Cada escena usa al menos 3 de sus objetos y 3 de sus posturas en 10 rondas.
7. El color de ojos nunca decide la solución salvo en zoom máximo o guess/ retrato ampliado.
8. Cada error de la tabla de feedback (sec. 6) tiene mensaje ES y se cubre con una prueba de unidad
   (mapeo errorId -> texto no vacío).
9. Ningún texto contiene "good-looking" como pista objetivo.
10. A1 normal y A2–C1 generan los mismos puzzles que antes (regresión con seed fijo).
