# Find Them! — Preset "A1 · Clases 37–38 (Unit 9: What do they look like?)"

Fuente real: la app carga `src/content/generated/level-a1.json` = `public/modules/books/a1-units.js:434-486`
(unidad n:9) + `a1-enrich-b.js` (hair, eyes, good-looking, be like / look like) + `plus-a1.js:341-382`
(slim / well-built, take after, diálogos, drills "Point without pointing", "Guess who, board edition",
"Airport pick-up", "Family resemblance", "The one wearing…", quiz con "takes after", línea 381).
Esta spec es el contrato pedagógico; los ids de cláusula son los de `describe.ts`. Glosas en español neutro
latinoamericano.

## 1. Activación y diferencias con A1 normal

- URL: `/findthem?unit=a1-9` (implica `level=A1`); opcional `&mode=who|describe|guess|challenge`.
- Botón "Practicar clases 37–38" en el selector de nivel A1 y enlace "Jugar Find Them!" en la ficha de la unidad 9.
- Cambios: lista CERRADA `ALLOWED_UNIT9` (secc. 2); cláusulas nuevas `eyes:*`, `hairColor:dark`, `posture:*` con
  `unit:'a1-9'` (A1 normal y A2–C1 no las usan; regresión con seed fijo igual que antes); escenas con objetos
  (secc. 4 y 9); plantillas T1–T6 (secc. 3); tarjetas de consejo (secc. 5); feedback ES (secc. 6);
  progreso propio `findthem:a1-9`.
- Rasgos desactivados: piel, tipo de sombrero distinto de hat/cap, patrones, pecas, cicatriz, tatuaje, pendientes,
  reloj, bufanda, color de pantalón, negativas, paraguas de mano.
- Modos: `who` (se lee y se toca), `describe` (se ve y se construye), `guess` (Guess who), `challenge` (20–30 personas).

## 2. Rasgos y cláusulas (lista cerrada)

Cada adjetivo cuenta como 1 cláusula. Formas exactas inglesas / glosa ES.

| Rasgo | id | Forma | Glosa ES |
|---|---|---|---|
| Altura | `height:tall` / `height:short` | tall / short | alto(a) / bajo(a) |
| Complexión | `build:slim` / `build:wellbuilt` | slim / well-built | delgado(a) / fornido(a), de complexión fuerte |
| Edad | `age:young` / `age:middle` / `age:old` | young / middle-aged / old | joven / de mediana edad / mayor |
| Niño | `age:child` | boy / girl | niño(a) (solo ronda familiar y escenas parque/playa) |
| Pelo largo/corto | `hairStyle:long` / `short` | long hair / short hair | pelo largo / corto |
| Pelo forma | `hairStyle:straight` / `curly` | straight / curly | liso / rizado (chino) |
| Pelo color | `hairColor:black/brown/blond/red/grey` | black / brown / blond(e) / red / grey (gray) hair | negro / castaño / rubio / rojo (pelirrojo/a) / canoso (gris) |
| Pelo oscuro | `hairColor:dark` (nuevo) | dark hair | pelo oscuro |
| Calvo | `hairStyle:bald` | bald | calvo |
| Vello facial | `facial:beard` / `facial:moustache` | a beard / a moustache | barba / bigote |
| Gafas | `glasses:any` | glasses | lentes / anteojos / gafas |
| Ojos (solo guess) | `eyes:brown/blue/green` | brown / blue / green eyes | ojos cafés (marrones) / azules / verdes |
| Arriba | `topType:tshirt/shirt/jacket/dress/sweater` + `topColor:*` | a red jacket | chaqueta roja |
| Abajo | `bottoms:jeans/trousers/shorts/skirt` (sin color) | jeans / trousers / shorts / a skirt | jeans / pantalón / shorts / falda |
| Sombrero | `hat:any`, `hat:cap` | a hat / a cap | sombrero / gorra |
| Mochila | `acc:backpack` | a backpack | mochila |
| Postura | `posture:*` | secc. 4 | secc. 4 |

Reglas del solver y del generador en el preset:
- Mapeos del generador: hairColor white -> grey; hairStyle wavy -> curly; ponytail/bun -> long; spiky/receding -> short;
  `trousers` y `jeans` son distintos (ya no se unen); teen -> adult (young); NO se generan stocky ni lanky;
  slim/medium/muscular -> well-built SOLO en hombres adultos (mujeres: slim o medium).
- `medium build` y `average height` nunca son cláusula solución (solo existen como valor del generador).
- Rasgos graduables (age, height, build) descartan solo a >= 2 escalones: young vs old, tall vs short, slim vs
  well-built. middle-aged no tiene canas; old siempre tiene pelo gris o es calvo.
- `dark` = black ∪ brown oscuro; nunca se contrasta dark con brown en la misma multitud ni en la misma frase.
  Paleta de pelo bien separada: black, brown, blond, red, grey.
- Con hat/cap el solver NO usa hairStyle (no se ve); las personas calvas nunca llevan sombrero.
- Ojos: SOLO en modo `guess`, en el retrato ampliado ("Look closer"). Sin zoom x3 en `who`. Nunca son solución
  en `who`/`describe`.
- Aceptar variantes: blond/blonde, grey/gray, glasses/lentes (solo UI ES).

## 3. Plantillas de la descripción objetivo

Los enunciados son frases completas. T1 sin coma ("with …") y admite "with a beard / glasses".

| Id | Plantilla | Ejemplo | Cláusulas |
|---|---|---|---|
| T1 | "What does {she/he} look like?" -> "{Subj} is {adj} and {adj} with {hair|a beard|glasses}." | "She is tall and slim with long black hair." | 3 |
| T2 | "Find the {height} {age} {man/woman} with {hair}." (build NUNCA atributivo) | "Find the tall young woman with curly hair." | 3 |
| T3 | "Which one is {Name}? — The one wearing the red jacket." (acepta a/the) | "The one wearing the red jacket." | 1 ropa (+ 1) |
| T4 | "Find the {man/woman/boy/girl} {-ing phrase}." | "the man standing next to the bin" | postura + 1 rasgo |
| T5 | "the {tall/short} one wearing {item}" (rasgo físico va por aquí) | "the tall one wearing glasses" | 2 |
| T6 | "the {man/woman} with {a beard / glasses}" | "the man with a beard" | 1–2 |
| TF | Bonus familiar (secc. 5) | "This is Mrs Lee. Find her son. He takes after her: he has curly red hair too." | 4 |

- Orden: tamaño + edad + forma + color; hair = largo -> forma -> color ("long curly black hair"); máx. 2 adjetivos de pelo por frase.
- Build solo como predicado ("She is tall and slim"), nunca "a slim woman".
- Cláusulas por ronda: 2 (rondas 1–3), 3 (4–10); 4 solo en bonus familiar.
- Multitud: 12 (rondas 1–3), 16 (4–7), 20 (8–10). `challenge`: 20–30. `guess`: 8–12 personas, 6 preguntas.
- Unicidad: `makePuzzle` ejecuta el solver con `ALLOWED_UNIT9`; exactamente 1 solución; >= 50 % de los señuelos
  fallan exactamente 1 cláusula (señuelos "casi iguales").
- Toques: 3 intentos y luego se revela; bonus por tiempo. Toque erróneo: mensaje EN + ES con la primera cláusula que falla:
  "Not this one: she isn't wearing glasses. / Ella no lleva lentes."

## 4. Objetos de escena, posturas y verbos

Preposiciones permitidas: next to, near, on, under, in front of. "at" solo con bus stop (máx. 1 persona en la
parada por ronda). Prohibidas: beside, opposite, by, against, behind, in the middle of.
Verbos -ing: standing, sitting, waiting, talking to, reading, holding, eating (leaning on queda fuera; se usa
"standing next to the lamppost").

| Postura (`posture:*`) | Frase | Ancla |
|---|---|---|
| sitting_on | sitting on the bench / the sun lounger | bench, sun_lounger |
| standing_next_to | standing next to the bin / tree / lamppost / flag / kiosk / fountain / beach umbrella | cualquier |
| waiting_at | waiting at the bus stop | bus_stop |
| standing_in_front_of | standing in front of the stage / ticket machine / table | stage, ticket_machine, table |
| sin ancla | reading a book; eating an ice cream; holding a bag; talking to a woman/man | propiedad de la persona |

Por escena: Park (bench, tree, lamppost, bin, fountain); Station (bus stop, ticket machine, kiosk, bench, lamppost);
Festival (stage, flag, table, tree, lamppost; "standing next to the flag", no "under"); Beach (sun lounger,
beach umbrella, palm tree, bin; sin paraguas de mano). Máx. 1 persona objetivo por ancla por ronda; otras personas
en el mismo ancla solo si difieren en una cláusula ya incluida en la frase.
Glosa ES: sitting = sentado(a); standing = de pie; waiting = esperando; talking to = hablando con; reading =
leyendo; holding = sosteniendo; eating = comiendo; bench = banca; lamppost = poste de luz; bin = bote de basura (caneca);
fountain = fuente; bus stop = parada de autobús; ticket machine = máquina de boletos; kiosk = quiosco; stage =
escenario; flag = bandera; sun lounger = silla de playa (tumbona); beach umbrella = sombrilla de playa.

## 5. Lo no visual

- **look like vs be like:** tarjeta de consejo antes de las rondas 1 y 6, con 2 microítems (puntaje aparte, no resta vidas):
  "___ does he look like? — He is tall with a beard." (What / Where / Who). Feedback específico de "Who": "Who pregunta por la
  identidad (¿quién es?), no por el aspecto." Y "What is she like? — Very friendly." (aspecto o personalidad).
- **good-looking** (= atractivo(a), lindo(a)): no es pista. Botón "trampa" en guess: no gasta pregunta; respuesta "I can't say! Ask
  about something you can see." En el glosario: opinión, no descripción objetiva.
- **take after:** SÍ entra (plus-a1.js:346 y test 381). Ronda bonus familiar (TF) en la ronda 10, solo `who`, escenas park/festival:
  la madre/padre resaltado ("This is Mrs Lee. Find her son. He takes after her: he has curly red hair too."), alternando con
  "He looks like his mother." Los hijos comparten hairColor + hairStyle con el progenitor; los otros pares no.
  Microítem de calentamiento: "He ___ his father — same eyes, same voice." (takes after / looks after / takes like).
  Feedback ES: "take after = parecerse a un familiar mayor; look after = cuidar." "takes like" no existe.

## 6. Modos describe y guess; feedback ES

**describe:** chips separados, orden libre con validación de orden gramatical; frases modelo: "She is [tall] and [slim] with
[long] [curly] [black] hair." / "He is wearing [a blue jacket] and [jeans]." / "The one [sitting on the bench]." Modo pareja (QR):
A describe, B encuentra en su multitud.

**guess:** preguntas sí/no, solo estas plantillas (6 máx.): principal "Does he/she have {a beard / a moustache / long hair / short hair /
curly hair / straight hair / glasses / {color} eyes}?"; se acepta "Has he/she got …?". Además: "Is he/she {tall / short / slim / well-built /
young / middle-aged / old / bald}?" (middle-aged ok; atenuar descartados), "Is he/she wearing {glasses / a hat / a cap / a {color} {top}}?",
"Is he/she {sitting on the bench / standing next to the bin / waiting at the bus stop / reading a book / talking to a woman}?".

| Error | Mensaje ES |
|---|---|
| She looks like tall | Después de "look like" va un sustantivo: "She looks like her mother". Para un adjetivo: "She is tall". |
| What is she look like? / How is she look like? | "What does she look like?": does + verbo base; la palabra para aspecto es what. |
| How is she? / How is she like? | "How is she?" pregunta por el estado ahora. Aspecto: "What does she look like?" |
| What does she like? | Eso pregunta por gustos. Aspecto: "What does she look like?"; personalidad: "What is she like?" |
| The man is standing there is my uncle | La frase con -ing no lleva "is": "the man standing there". |
| The one who wearing a hat / The one wears a hat | Forma -ing sin "who": "the one wearing a hat". Se acepta "the one who is wearing". |
| The one with the red is my sister | El color necesita su sustantivo: "the one in the red jacket". Se aceptan "the one in the red jacket / with glasses". |
| She has a dark long hair | "Hair" no lleva "a". Orden: largo -> forma -> color: "long dark hair". |
| She has the hair long / He has beard | "She has long hair" (adjetivo antes del sustantivo). "He has a beard" (con "a"). |
| a young tall woman | Sugerencia suave: el orden natural es tamaño + edad: "a tall young woman". |
| She has blue eye | "Eyes" va en plural: "blue eyes". |
| He is wearing a glasses | "Glasses" es plural: "wearing glasses". |
| The woman in the bench | Sobre una banca: "sitting on the bench". |
| Toque erróneo | Mensaje EN + ES con la primera cláusula que falla. |

## 7. Ajuste de rangos CEFR

No se tocan los ranks globales. Dentro del preset `unit9Rank(id) = 0`. Si acaso, solo glosario global: `middle-aged` C1 -> B1.
Ids nuevos con `unit:'a1-9'`; `makePuzzle` los descarta cuando `preset !== c.unit` (A1 normal y A2–C1 no cambian).

## 8. Criterios de aceptación

1. 100 % de estos términos aparecen en al menos una ronda o en el glosario de una partida: tall, short, slim, well-built, young,
   middle-aged, old, long, short, straight, curly, dark, beard, moustache, glasses, eyes (guess), wear, look like, be like, take after,
   good-looking (glosario), "the one wearing", patrón "noun + -ing".
2. 500 rondas generadas por escena y modo: `solutions.length === 1`.
3. 0 cláusulas fuera de `ALLOWED_UNIT9` y 0 preposiciones fuera de la lista (secc. 4).
4. >= 50 % de señuelos fallan exactamente 1 cláusula; los rasgos graduables nunca descartan a un solo escalón.
5. T1, T3, T4 al menos 2 veces por partida de 10 rondas; T2, T5, T6 al menos 1; TF en ronda 10.
6. Cada escena usa >= 3 objetos y >= 3 posturas en 10 rondas; máx. 1 persona objetivo por ancla.
7. Ojos nunca deciden en `who`/`describe`; 0 apariciones de stocky/lanky/medium build/average height como cláusula.
8. Cada error de la secc. 6 tiene mensaje ES no vacío (prueba errorId -> texto).
9. A1 normal y A2–C1 generan los mismos puzzles (seed fijo).

## 9. Contrato para 3D / layout (anclas por escena)

Cada ancla: `id`, nombre EN, glosa ES, posturas admitidas, cantidad aproximada. El layout asigna personas a las anclas
(sentadas en `sitting_on`; de pie en un punto marcado alrededor para las demás); cada ancla expone `slots` (posiciones) con
`facing`. Las posturas del 3D deben coincidir con `posture:*`.

| Escena | id | EN | ES | Postura admitida | Cant. |
|---|---|---|---|---|---|
| park | `bench` | bench | banca | sitting_on | 4 |
| park | `tree` | tree | árbol | standing_next_to | 4 |
| park | `lamppost` | lamppost | poste de luz | standing_next_to | 3 |
| park | `bin` | bin | bote de basura | standing_next_to | 2 |
| park | `fountain` | fountain | fuente | standing_next_to, standing_in_front_of | 1 |
| station | `bus_stop` | bus stop | parada de autobús | waiting_at | 1 |
| station | `ticket_machine` | ticket machine | máquina de boletos | standing_in_front_of | 2 |
| station | `kiosk` | kiosk | quiosco | standing_next_to | 1 |
| station | `bench` | bench | banca | sitting_on | 3 |
| station | `lamppost` | lamppost | poste de luz | standing_next_to | 2 |
| festival | `stage` | stage | escenario | standing_in_front_of | 1 |
| festival | `flag` | flag | bandera | standing_next_to | 3 |
| festival | `table` | table | mesa | standing_in_front_of, standing_next_to | 2 |
| festival | `tree` | tree | árbol | standing_next_to | 2 |
| festival | `lamppost` | lamppost | poste de luz | standing_next_to | 2 |
| beach | `sun_lounger` | sun lounger | silla de playa | sitting_on | 4 |
| beach | `beach_umbrella` | beach umbrella | sombrilla de playa | standing_next_to | 3 |
| beach | `palm_tree` | palm tree | palmera | standing_next_to | 2 |
| beach | `bin` | bin | bote de basura | standing_next_to | 1 |

Reglas: separación mínima entre anclas para que un ancla no quede tapada por otra; las anclas son visibles a tamaño de HUD
(>= 48 px de alto en la vista por defecto); cada slot de `sitting_on` mide una persona sentada; la multitud (12–20, `challenge`
hasta 30) debe tener >= 60 % de personas sin ancla de pie en el suelo. Personas sin ancla pueden tener "reading / eating / holding /
talking to" (propiedades, no objetos 3D salvo bolsa e helado, que son props pequeños opcionales).
