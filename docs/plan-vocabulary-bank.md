# Plan: Vocabulary Bank (Banco de Vocabulario) Pre-A1 a C2

Documento de planificación para la docente. No contiene código de la app. El vocabulario está en inglés; el resto, en español.

Petición: "crear lecciones nuevas donde haga falta para que TODO el vocabulario de la app se use por completo, de Pre-A1 a C2; comparar con otros libros de ESL".

Decisión ya tomada: las lecciones nuevas van a una pista **Vocabulary Bank** por nivel, cada una enlazada a una unidad existente ("estudia con la Unidad N"). La numeración de clases no cambia y las unidades conservan su `vocab`.

---

## 0. Resumen y hallazgos que corrigen el inventario

| Concepto | Cifra |
|---|---|
| Lecciones Bank nuevas | **268** (13 Pre-A1, 34 A1, 36 A2, 57 B1, 56 B2, 48 C1, 24 C2) |
| Palabras cubiertas por las lecciones | **6.325** (4.890 ya existentes referenciadas + 1.435 nuevas) |
| Palabras nuevas a escribir (huecos de libro) | **1.435** |
| Frases de ejemplo nuevas a escribir | **≈ 2.211** (776 para fuentes sin `ex` + 1.435 de palabras nuevas) |

Hallazgos tras leer los datos (no coinciden con el inventario previo):

1. **Fast Match = 269 palabras**, no 263 (animals 30, food 30, jobs 26, house 27, clothes 25, feelings 23, verbs 30, adjectives 30, travel 26, body 22). Contadas una a una.
2. **Los verbos son ≈ 3.185, no ≈ 1.370.** `verb-lab.json` ≈ 1.019 (±2), `verb-lab-extra.json` 507, `academic-verbs.json` 384, `phrasal-verbs.json` ≈ 1.275 (±25; 1.250 < n < 1.300 por sondeo). `verb-lab` + `verb-lab-extra` ≈ 1.526, que coincide con "Verb Lab 1.526" de `CAMBIOS.txt`. `verb-lab.json` y `phrasal-verbs.json` están minificados en una línea, por eso no pude dar el conteo exacto sin ejecutar código: el script de auditoría (sección 7) lo fija.
3. **Taxi Rush: hay más de 56 tipos de lugar distintos.** `places.ts` tiene 111 entradas en `NEW_PLACES`. Estimo ≈ 95 tipos únicos (un tipo = "a bakery", "a gym"…). El plan asigna ≈ 95; el script confirma el número exacto.
4. **Adjetivos (831), adverbios (266) y conectores (194) no tienen nada en C2.** Los niveles de los datos llegan hasta C1. El C2 se cubre con palabras nuevas (lecciones c2-vb-22 y c2-vb-23).
5. **No son huérfanos del todo:** `cityHealthHomes.ts` (PLACES), `themesData.ts` (COUNTRIES, tiempo) y `frequencyFamilyData.ts` ya se usan en inserts (A1-1, A1-14, A2-2, A1-6). Se reutilizan como datos de actividad; no suman palabras nuevas.
6. **Verbos sin nivel:** `verb-lab`, `verb-lab-extra` y `academic-verbs` no traen campo `level` (los de `academic-verbs` son C1 según CAMBIOS). Hay que etiquetarlos (sección 5.3). `phrasal-verbs` sí trae `level` (A1…C2).
7. **Palabras repetidas entre fuentes** (p. ej. "clean" en Fast Match y en adjetivos; un verbo en `verb-lab` y en `academic-verbs`): se enseñan una sola vez, en la primera lección que las contiene, y las otras apariciones enlazan a ella. Por eso "palabras únicas" será entre 5 % y 12 % menor que las cifras de este plan; los conteos de abajo son por fuente (sin deduplicar).

Exactitud de las cifras de este documento:

| Marca | Significado |
|---|---|
| (sin marca) | Contado: Fast Match, adjetivos total/por nivel/por categoría, adverbios y conectores por nivel, `academic-verbs` 384, `verb-lab-extra` 507 |
| ≈ | Estimado: `verb-lab`, `phrasal-verbs` (total y reparto por nivel), tipos de Taxi, `countries`/`weather` A1, reparto categoría×nivel de los adjetivos |

---

## 1. Cómo encaja la lección Bank en el juego

- Pestaña "Vocabulary Bank" dentro de cada unidad ("Estudia con la Unidad N") y lista propia por nivel en Práctica. No cambia la numeración de clases.
- Cada lección tiene de 12 a 30 palabras. Si pasa de 20, la interfaz la divide en rondas de 10 (la lección no se parte en el catálogo).
- Bucle: **ver** (tarjetas con imagen/emoji) → **oír y repetir** → **emparejar EN-ES** → **completar en contexto** (la oración `ex` con hueco) → **hablar** (prompt de 1 frase) → **mini quiz** de 8 preguntas. Las palabras falladas vuelven al final de la ronda (misma lógica de repaso que los otros juegos).
- Las lecciones de Taxi Rush reutilizan las frases del pasajero de `places.ts` como "completar en contexto". Las de verbos usan `ex.base/past/part`.
- Progreso: se guarda por id (`a1-vb-03`) en el store existente de progreso de lecciones. Una lección cuenta como hecha con el quiz ≥ 70 %.

Códigos de actividad en las tablas: **C** tarjetas con imagen, **L** oír y repetir, **M** emparejar, **G** completar en contexto, **S** prompt de habla, **Q** mini quiz, **O** clasificar (arrastrar a categorías), **F** formación de palabra (verbos: base/pasado/participio).

---

## 2. Benchmark de temario frente a otros cursos

Referencias (se citan por áreas temáticas, sin páginas): Cambridge YLE Starters/Movers y Kid's Box 1–2 (Pre-A1 a A1); English File (Beginner a Advanced), Headway, Cambridge Empower, Interchange (A1 a C1); Oxford Solutions y Gold Experience (A2 a C1); listas Cambridge A2 Key y B1 Preliminary; English Vocabulary Profile (EVP) para el nivel de cada palabra.

Leyenda de "App hoy": ✔ cubierto, ◐ parcial/disperso, ✘ ausente (según `src/content`, inserts y fuentes sin lección). "Bank" = lección que lo cubre en este plan.

| # | Tema | Dónde lo cubren los libros (nivel) | App hoy | Hueco | Bank |
|---|---|---|---|---|---|
| 1 | Alfabeto, saludos, datos personales | Starters, Kid's Box 1, EF Beginner/Elementary, Interchange 1 (Pre-A1/A1) | ✔ Pre-A1 p1–p2, visual `alphabet` | No | – |
| 2 | Números 0–100, ordinales | Starters, Kid's Box 1, todos los A1 | ◐ Pre-A1 p3 | Ordinales y 0–100 sistemático | pre-vb-09 |
| 3 | Colores y formas | Starters, Kid's Box 1 | ◐ solo dentro de ropa | Colores y formas como lección | pre-vb-08 |
| 4 | Días, meses, estaciones, fecha | Starters, EF Elementary, Headway Elementary | ◐ aparecen sueltos | Lección propia | pre-vb-10 |
| 5 | Familia | Starters, EF Elementary, A2 Key | ✔ visual `family` | No | – |
| 6 | Animales | Starters, Movers, Kid's Box 1–2 | ✘ solo Fast Match | Sin lección | pre-vb-01, 02 |
| 7 | Comida y bebida (frutas, verduras, comidas) | Starters, EF Elementary, Interchange 1, A2 Key | ✘ solo Fast Match | Sin lección + menú y restaurante | pre-vb-03, 04; a1-vb-26 |
| 8 | Cuerpo | Starters, Movers | ✘ solo Fast Match | Sin lección | pre-vb-05 |
| 9 | La casa y objetos | Starters, EF Elementary, Interchange 1 | ◐ visual `house` | Objetos y muebles | pre-vb-06, 07; a2-vb-31 |
| 10 | Aula y materias escolares | Starters, Kid's Box 1, A2 Key | ✘ | Sin lección | pre-vb-11; a2-vb-32 |
| 11 | Juguetes y juegos | Starters, Movers, Kid's Box | ✘ | Sin lección | pre-vb-12 |
| 12 | Deportes y pasatiempos | Movers, EF Elementary, Interchange 1, A2 Key | ✘ | Sin lección | pre-vb-13; a1-vb-25; a2-vb-35 |
| 13 | Ropa | Starters, EF Elementary, A2 Key | ✔ visual `clothes`, Pre-A1 clothing | Fast Match extras | a1-vb-03 |
| 14 | Profesiones | Movers, EF Elementary, Interchange 1 | ◐ juego `jobs` en A1-1 | Pack Fast Match sin lección | a1-vb-01; a2-vb-26 |
| 15 | Países y nacionalidades | EF Elementary, Interchange 1, Headway | ◐ `CountriesNationalities`; visual `countries` sin enlazar | Enlazar | a1-vb-02 |
| 16 | Clima y estaciones | Movers, EF Elementary, Interchange 1 | ◐ `WeatherLesson` A1-14; visual `weather` sin enlazar | Tarjetas | a1-vb-11 |
| 17 | Ciudad, lugares, tiendas, direcciones | Movers, EF Elementary, Headway, A2 Key | ◐ visual `city`, `shops-services`, `CityPlaces` | Taxi (≈ 95 tipos) sin lección | a1-vb-10; a2-vb-24, 25; b1-vb-45 |
| 18 | Transporte y viajes | Movers, EF Elementary, A2 Key | ◐ Fast Match `travel` | Sin lección | a1-vb-09; a2-vb-27 |
| 19 | Sentimientos y salud | Movers, EF Elementary, A2 Key, Empower A2 | ◐ visual `health` A2 | Sentimientos básicos | a1-vb-08; a2-vb-02, 34 |
| 20 | Rutina diaria y tareas del hogar | EF Elementary, Interchange 1, Headway Elementary | ◐ gramática A1-2 | Léxico de tareas | a1-vb-19, 28 |
| 21 | Compras, dinero, precios | EF Elementary, A2 Key, Interchange 1 | ◐ visual `shops-services` | Dinero, banco, precios | a1-vb-27; a2-vb-28 |
| 22 | Tecnología e internet | EF Elementary → B2, Empower, A2 Key (teléfono, email) | ✘ | Sin lección | a1-vb-30; a2-vb-29; b1-vb-50; b2-vb-48 |
| 23 | Música, cine, TV, medios | EF A2–B2, Solutions, Gold Experience | ◐ C1 unidades 5–6 | A1–B2 | a1-vb-32; a2-vb-30; b1-vb-46, 56 |
| 24 | Vacaciones, alojamiento, turismo | A2 Key, EF Pre-Int, Empower B1 | ◐ visual `travel-geography` B1 | Alojamiento y turismo | a2-vb-27; b1-vb-53 |
| 25 | Educación y exámenes | A2 Key, PET, Solutions | ✘ | Sin lección | a2-vb-32; b1-vb-51 |
| 26 | Trabajo y carrera | PET, EF Pre-Int/Int, Headway | ◐ unidades C1-12 | Léxico B1–B2 | a2-vb-26; b1-vb-54; c1-vb-41 |
| 27 | Salud, estilo de vida, medicina | PET, EF Int, Gold Experience | ◐ visual `health` | B1–B2 | b1-vb-52; b2-vb-52 |
| 28 | Medio ambiente y clima | PET, EF Int/Upper-Int, Solutions | ◐ visual `climate-change` B2 | B1 y C1 | b1-vb-47; c1-vb-48 |
| 29 | Delito y ley | PET, EF Int, Gold Experience | ✘ | Sin lección | b1-vb-48; b2-vb-51; c1-vb-42 |
| 30 | Relaciones y eventos de vida | EF Pre-Int/Int, Headway, Solutions | ◐ B2-1, C1-1 | B1 | b1-vb-55; c1-vb-45 |
| 31 | Ciencia, negocios, política, sociedad | EF Upper-Int/Adv, Gold Experience B2/C1, Empower B2/C1 | ◐ C1-3, C1-12 | B2 y C1 | b2-vb-48–56; c1-vb-41–48 |
| 32 | Adjetivos por campos (carácter, aspecto, opinión, extremos…) | EF/Headway/Empower en todos los niveles | ✘ 831 en `vocab-adjectives` | Sin lección | a1-vb-12–15 … b2-vb-01–12 |
| 33 | Adverbios (modo, frecuencia, grado, comentario) | EF, Headway (A1–C1), EVP | ◐ `FrequencyTools` solo frecuencia | 266 sin lección | a1-vb-16, 17 … c1-vb-06, 07 |
| 34 | Conectores y discurso (linking words) | PET, FCE, CAE (Use of English y Writing), Empower | ✘ 194 en `vocab-linking` | Sin lección | a1-vb-18 … c1-vb-08 |
| 35 | Phrasal verbs | Headway, Solutions, EF Int+, FCE/CAE | ◐ A2-6 gramática | ≈ 1.275 sin lección | a1-vb-23 … c2-vb-18 |
| 36 | Verbos de uso frecuente y académicos | EVP (todos los niveles), CAE/CPE | ◐ Verb Lab como herramienta | ≈ 1.910 sin lección | a1-vb-19 … c2-vb-11 |
| 37 | Idiomas y frases hechas (idioms, proverbios) | CAE, CPE, Gold Experience C1 | ◐ visual `weather-idioms`, `nature-idioms` | C2 | c2-vb-19–21 |
| 38 | Discurso y registro académico (hedging, nominalización) | CAE, CPE, EF Advanced | ✘ | Sin lección | c1-vb-47; c2-vb-21–24 |

Conclusión del benchmark: la app es fuerte en gramática y en vocabulario por unidad, pero le faltan los **campos léxicos "de libro"** de A1–A2 (colores, días, deportes, dinero, tecnología, tareas) y los de B1–C1 (delito, medios, ciencia, negocios, ley). Por eso las lecciones nuevas añaden 1.435 palabras y reutilizan 4.890.

---

## 3. Asignación de TODAS las fuentes

La suma de cada fila por nivel es igual al total de la fuente. Los totales de adjetivos, adverbios, conectores y Fast Match están contados; los de verbos y phrasal verbs son estimados (≈) y el reparto es objetivo de etiquetado.

### 3.1 Resumen por fuente y nivel

| Fuente | Total | Pre-A1 | A1 | A2 | B1 | B2 | C1 | C2 |
|---|---|---|---|---|---|---|---|---|
| Fast Match (10 packs) | 269 | 109 | 127 | 33 | – | – | – | – |
| Visual A1 `countries` + `weather` | ≈ 50 | – | ≈ 50 | – | – | – | – | – |
| Adjetivos (`vocab-adjectives`) | 831 | – | 84 | 124 | 243 | 268 | 112 | 0 |
| Adverbios (`vocab-adverbs`) | 266 | – | 40 | 62 | 90 | 45 | 29 | 0 |
| Conectores (`vocab-linking`) | 194 | – | 15 | 27 | 83 | 52 | 17 | 0 |
| Verbos (3 archivos) | ≈ 1.910 | – | ≈ 100 | ≈ 200 | ≈ 370 | ≈ 450 | ≈ 520 | ≈ 270 |
| Phrasal verbs | ≈ 1.275 | – | ≈ 40 | ≈ 140 | ≈ 270 | ≈ 330 | ≈ 300 | ≈ 195 |
| Taxi Rush (tipos de lugar) | ≈ 95 | – | ≈ 30 | ≈ 35 | ≈ 20 | ≈ 10 | – | – |
| **Existentes referenciados** | **≈ 4.890** | 109 | 486 | 621 | 1.076 | 1.155 | 978 | 465 |
| Palabras nuevas (huecos) | 1.435 | 134 | 188 | 223 | 300 | 240 | 200 | 150 |
| **Total por nivel** | **≈ 6.325** | **243** | **674** | **844** | **1.376** | **1.395** | **1.178** | **615** |

Comprobación por nivel (suma de las filas de fuente): A1 = 127 + 50 + 84 + 40 + 15 + 100 + 40 + 30 = 486 existentes, más 188 nuevas = 674.

Suma de existentes: 109 + 486 + 621 + 1.076 + 1.155 + 978 + 465 = **4.890**. Por fuente: 269 + 50 + 831 + 266 + 194 + 1.910 + 1.275 + 95 = 4.890. ✔

### 3.2 Fast Match: los 269, uno por uno

| Pack | n | Destino |
|---|---|---|
| animals | 30 | pre-vb-01 (15: dog, cat, horse, cow, pig, sheep, chicken, duck, rabbit, mouse, frog, fish, bee, butterfly, spider) y pre-vb-02 (15: lion, tiger, elephant, monkey, bear, snake, whale, shark, turtle, owl, giraffe, zebra, camel, penguin, octopus) |
| food | 30 | pre-vb-03 fruta y verdura (17: apple, banana, grapes, strawberry, watermelon, pineapple, lemon, avocado, cherries, pear, peach, carrot, tomato, potato, corn, onion, mushroom) y pre-vb-04 comidas y bebidas (13: bread, cheese, egg, rice, meat, soup, cake, ice cream, cookie, milk, coffee, salad, honey) |
| body | 22 | pre-vb-05 (22) |
| house | 27 | pre-vb-06 muebles y partes (14: bed, chair, door, window, sofa, bathtub, shower, toilet, key, clock, mirror, television, picture, house) y pre-vb-07 objetos (13: light bulb, candle, broom, soap, basket, plate, cup, telephone, computer, scissors, bucket, sponge, box) |
| clothes | 25 | a1-vb-03 (25) |
| feelings | 23 | a1-vb-08 básicos (12: happy, sad, angry, scared, surprised, tired, sleepy, bored, sick, worried, excited, nervous) y a2-vb-02 (11: confused, embarrassed, relaxed, in love, cold, hot, disgusted, silly, thoughtful, furious, disappointed) |
| jobs | 26 | a1-vb-01 básicos (14: doctor, teacher, police officer, firefighter, cook, farmer, pilot, mechanic, waiter, dentist, taxi driver, cashier, builder, vet) y a2-vb-26 (12: astronaut, scientist, painter, singer, judge, photographer, programmer, mail carrier, hairdresser, detective, guard, fisherman) |
| verbs | 30 | a1-vb-04 (15: run, swim, read, write, sleep, cook, dance, sing, drink, drive, cry, laugh, climb, ride a bike, paint) y a1-vb-05 (15: listen, look, think, call, buy, walk, study, play, surf, lift, fish, clean, wave, hug, pray) |
| adjectives | 30 | a1-vb-06 (15: big, small, hot, cold, fast, slow, old, young, tall, strong, heavy, new, clean, wet, dry) y a1-vb-07 (15: beautiful, scary, rich, loud, quiet, sweet, sour, sharp, dark, bright, broken, spicy, round, soft, expensive) |
| travel | 26 | a1-vb-09 transporte (16: plane, train, bus, ship, bicycle, car, airport, passport, ticket, suitcase, map, motorcycle, station, traffic light, gas station, bridge) y a2-vb-27 (10: beach, mountain, tent, camera, compass, island, helicopter, volcano, castle, desert) |
| **Total** | **269** | Pre-A1 109 · A1 127 · A2 33 |

Fast Match no trae frases de ejemplo: hay que escribir 269 (una por palabra) para la actividad G. Las palabras del pack que ya existan en adjetivos o verbos se enseñan una vez y se enlazan.

### 3.3 Adjetivos: 18 categorías (831)

Total por categoría (contado) y reparto de lecciones por nivel. Cada lección toma los ítems con `category ∈ grupo` y `level = L` (consulta, no copia).

| Categoría | n | Categoría | n |
|---|---|---|---|
| personality | 69 | food-taste | 48 |
| feelings | 46 | weather | 33 |
| ed-ing | 54 | texture-touch | 42 |
| appearance | 47 | sound | 32 |
| size-shape | 38 | materials | 40 |
| colour-pattern | 39 | places-cities | 47 |
| age-condition | 40 | work-skills | 48 |
| opinion | 51 | quantity-time | 47 |
| extreme | 40 | academic | 70 |
| | | **Total** | **831** |

Por nivel (contado): A1 84 · A2 124 · B1 243 · B2 268 · C1 112 · C2 0 = 831. Los reparto categoría × nivel exactos los emite el script (el plan fija solo los grupos de lección).

### 3.4 Adverbios (266) y conectores (194)

Adverbios: 9 tipos (manner, frequency, time, place, degree, certainty, comment, focusing, conjunctive). Conectores: 14 categorías (addition, compare, emphasis, contrast, conclusion, example, condition, sequence, reason, clarification, result, time, restatement, choice; ≈ 14 por categoría).

| Nivel | Adverbios | Lecciones | Conectores | Lecciones |
|---|---|---|---|---|
| A1 | 40 | 2 × 20 | 15 | 1 |
| A2 | 62 | 3 (21, 21, 20) | 27 | 1 |
| B1 | 90 | 4 (23, 23, 22, 22) | 83 | 4 (21, 21, 21, 20) |
| B2 | 45 | 2 (23, 22) | 52 | 2 × 26 |
| C1 | 29 | 2 (15, 14) | 17 | 1 |
| C2 | 0 | – | 0 | – (hueco, ver c2-vb-22/23) |
| **Total** | **266** | 13 | **194** | 9 |

### 3.5 Verbos y phrasal verbs

| Fuente | n | Tiene `level` | Regla |
|---|---|---|---|
| `verb-lab.json` | ≈ 1.019 | No | Etiquetar con EVP |
| `verb-lab-extra.json` | 507 | No | Etiquetar con EVP; sin `ex` (escribir 507 frases) |
| `academic-verbs.json` | 384 | No (C1 en CAMBIOS) | C1 por defecto; los que EVP marque C2 pasan a C2; tienen `group` (trends…) y `informal` |
| `phrasal-verbs.json` | ≈ 1.275 | **Sí** | Se usa el campo `level`; clave `pv`, con `def` y `ex` |

Reparto objetivo de verbos (≈ 1.910): A1 100 · A2 200 · B1 370 · B2 450 · C1 520 · C2 270. Phrasal (≈ 1.275): A1 40 · A2 140 · B1 270 · B2 330 · C1 300 · C2 195 (estimado; manda el campo `level`). Si los conteos reales difieren, **lecciones por nivel = techo(n / 28)** y el último ocupa el resto.

### 3.6 Taxi Rush, ilustraciones extra y datos de inserts

| Fuente | n | Destino |
|---|---|---|
| Taxi Rush: tipos de lugar | ≈ 95 | a1-vb-10 (≈ 30), a2-vb-24 y 25 (≈ 35), b1-vb-45 (≈ 20), b2-vb-47 (≈ 10). Reparto por función (secciones 4.x). |
| Ilustraciones extra (zoo, beach, gas station, church, cinema, market, gym, swimming pool, mountains, river, bus, dentist, doctor) | 13 | **0 palabras nuevas**: 10 lugares → a1-vb-10; bus → a1-vb-09; dentist y doctor → a1-vb-01. Solo vinculan el arte de `art-map.js`. |
| Visual A1 `countries` | ≈ 30 | a1-vb-02 |
| Visual A1 `weather` | ≈ 20 | a1-vb-11 (incluye spring/summer/autumn/winter) |
| `cityHealthHomes.ts`, `themesData.ts`, `frequencyFamilyData.ts` | – | Datos de actividad (frases de pasajero, escala de frecuencia, síntomas); no suman palabras. |

---

## 4. Lecciones del Vocabulary Bank por nivel

Columnas: id · título EN / ES · unidad enlazada · fuentes y palabras · actividades. "nuevo" = palabras a escribir. Actividades por defecto: **C L M G S Q** (A1 y menores) y **L M G S Q** más **C** si hay arte. Todos los números son por lección.

### 4.1 Pre-A1 (13 lecciones, 243 palabras: 109 existentes + 134 nuevas)

Unidades: p1 First Steps · p2 Me and Mine · p3 Numbers & Symbols · p4 Pointing & Asking · p5 Clothes & Owners.

| id | Título EN / ES | Unidad | Fuente y palabras | Actividades |
|---|---|---|---|---|
| pre-vb-01 | Pets and farm animals / Mascotas y animales de granja | p2 | FM animals 15 | C L M G Q |
| pre-vb-02 | Wild animals / Animales salvajes | p4 | FM animals 15 | C L M G Q |
| pre-vb-03 | Fruit and vegetables / Frutas y verduras | p4 | FM food 17 | C L M G Q |
| pre-vb-04 | Meals and drinks / Comidas y bebidas | p2 | FM food 13 | C L M G S Q |
| pre-vb-05 | My body / Mi cuerpo | p2 | FM body 22 | C L M O G Q |
| pre-vb-06 | Furniture and rooms / Muebles y partes de la casa | p4 | FM house 14 | C L M G Q |
| pre-vb-07 | Things at home / Objetos de la casa | p4 | FM house 13 | C L M G Q |
| pre-vb-08 | Colours and shapes / Colores y formas | p5 | nuevo 20 (12 colores + 8 formas) | C L M G S Q |
| pre-vb-09 | Numbers 0–100 and ordinals / Números 0–100 y ordinales | p3 | nuevo 30 | L M G S Q |
| pre-vb-10 | Days, months and seasons / Días, meses y estaciones | p1 | nuevo 23 (7 + 12 + 4) | L M O G S Q |
| pre-vb-11 | Classroom and school subjects / El aula y las materias | p1 | nuevo 30 (20 + 10) | C L M G S Q |
| pre-vb-12 | Toys and games / Juguetes y juegos | p4 | nuevo 15 | C L M G Q |
| pre-vb-13 | Sports and hobbies, first words / Deportes y pasatiempos | p2 | nuevo 16 | C L M S Q |
| **Total** | | | FM 109 + nuevo 134 = **243** | |

### 4.2 A1 (34 lecciones, 674 palabras: 486 existentes + 188 nuevas)

Unidades: 1 Hello, who are you? · 2 My day, my routine · 3 This, that and better · 4 Asking and offering · 5 Right now, at home · 6 How often, how good · 7 Yesterday's story · 8 My town, my place · 9 What do they look like? · 10 Done and not done yet · 11 Really good advice · 12 What should we do? · 13 Me too, me neither · 14 Biggest and farthest · 15 Plans and messages · 16 How life changes.

| id | Título EN / ES | Unidad | Fuente y palabras | Act. |
|---|---|---|---|---|
| a1-vb-01 | Jobs / Profesiones | 1 | FM jobs 14 (+ arte dentist, doctor) | C L M G S Q |
| a1-vb-02 | Countries and nationalities / Países y nacionalidades | 1 | visual `countries` ≈ 30 | C L M G Q |
| a1-vb-03 | Clothes and accessories / Ropa y accesorios | 9 | FM clothes 25 | C L M G Q |
| a1-vb-04 | Everyday actions 1 / Acciones cotidianas 1 | 2 | FM verbs 15 | C L M F G Q |
| a1-vb-05 | Everyday actions 2 / Acciones cotidianas 2 | 6 | FM verbs 15 | C L M F G Q |
| a1-vb-06 | Opposites 1 / Opuestos 1 | 3 | FM adjectives 15 | C L M G S Q |
| a1-vb-07 | Opposites 2 / Opuestos 2 | 11 | FM adjectives 15 | C L M G S Q |
| a1-vb-08 | How do you feel? / ¿Cómo te sientes? | 5 | FM feelings 12 | C L M G S Q |
| a1-vb-09 | Transport and travel / Transporte y viajes | 8 | FM travel 16 (+ arte bus) | C L M G Q |
| a1-vb-10 | Places in town / Lugares de la ciudad | 8 | Taxi ≈ 30 (+ 10 con arte: zoo, beach, church, cinema, market, gym, swimming pool, mountains, river, gas station) | C L M G S Q |
| a1-vb-11 | Weather and seasons / Clima y estaciones | 14 | visual `weather` ≈ 20 | C L M G S Q |
| a1-vb-12 | Adjectives: people and character / Adjetivos: personas y carácter | 9 | adjectives A1 ≈ 21 (personality, appearance) | L M G O S Q |
| a1-vb-13 | Adjectives: size, colour, shape / Tamaño, color y forma | 3 | adjectives A1 ≈ 21 (size-shape, colour-pattern) | C L M G Q |
| a1-vb-14 | Adjectives: food, weather, opinion / Comida, clima y opinión | 11 | adjectives A1 ≈ 21 (food-taste, weather, opinion) | L M G S Q |
| a1-vb-15 | Adjectives: feelings, health, everyday / Sentimientos, salud, diario | 5 | adjectives A1 ≈ 21 (feelings, age-condition, quantity-time, resto) | L M G S Q |
| a1-vb-16 | Adverbs: how often, when / Adverbios de frecuencia y tiempo | 6 | adverbs A1 20 | L M G O S Q |
| a1-vb-17 | Adverbs: how, how much / Adverbios de modo y grado | 11 | adverbs A1 20 | L M G S Q |
| a1-vb-18 | Linking words: and, but, because, so / Conectores básicos | 7 | linking A1 15 | L M G S Q |
| a1-vb-19 | Verbs: daily routine / Verbos: rutina diaria | 2 | verbs A1 25 | L M F G S Q |
| a1-vb-20 | Verbs: home and family / Verbos: casa y familia | 5 | verbs A1 25 | L M F G Q |
| a1-vb-21 | Verbs: town and shopping / Verbos: ciudad y compras | 8 | verbs A1 25 | L M F G Q |
| a1-vb-22 | Verbs: talking and past stories / Verbos: hablar y contar | 7 | verbs A1 25 | L M F G S Q |
| a1-vb-23 | Phrasal verbs 1: routine / Phrasal verbs: rutina | 2 | phrasal A1 20 | L M G S Q |
| a1-vb-24 | Phrasal verbs 2: going out / Phrasal verbs: salir | 15 | phrasal A1 20 | L M G S Q |
| a1-vb-25 | Sports and hobbies / Deportes y pasatiempos | 6 | nuevo 20 | C L M G S Q |
| a1-vb-26 | Food and the restaurant / Comida y restaurante (menú, pedir) | 4 | nuevo 25 | C L M G S Q |
| a1-vb-27 | Shopping, money and prices / Compras, dinero y precios | 4 | nuevo 20 | L M G S Q |
| a1-vb-28 | Household chores / Tareas del hogar | 2 | nuevo 20 | C L M G Q |
| a1-vb-29 | Nature and landscape / Naturaleza y paisaje | 14 | nuevo 20 | C L M G Q |
| a1-vb-30 | Phone and technology / Teléfono y tecnología | 15 | nuevo 18 | C L M G S Q |
| a1-vb-31 | Big numbers and measurements / Números grandes y medidas | 14 | nuevo 20 | L M G S Q |
| a1-vb-32 | Music and instruments / Música e instrumentos | 6 | nuevo 15 | C L M G Q |
| a1-vb-33 | Parties and celebrations / Fiestas y celebraciones | 12 | nuevo 15 | C L M G S Q |
| a1-vb-34 | Hair, face and appearance / Cabello, cara y aspecto | 9 | nuevo 15 | C L M G S Q |
| **Total** | | | FM 127 + visual 50 + Taxi 30 + adj 84 + adv 40 + link 15 + verbos 100 + phrasal 40 = 486; nuevo 188 | **674** |

### 4.3 A2 (36 lecciones, 844 palabras: 621 existentes + 223 nuevas)

Unidades: 1 Cold Boot (hábitos pasados) · 2 Inventory (cantidades, tiendas) · 3 Mirror (juzgar, deseos) · 4 Timeline (orden de historia) · 5 Forecast (planes, consejos) · 6 Handshake (phrasal verbs, peticiones) · 7 Payload (propósito, instrucciones) · 8 Sync (tiempo) · 9 Contrast (then, now, next, if) · 10 Preference (gustos) · 11 Black Box (voz pasiva) · 12 Trace (pasado continuo) · 13 Signature (participios, relativos) · 14 Permissions (modales) · 15 Rollback (condicionales) · 16 Relay (estilo indirecto).

| id | Título EN / ES | Unidad | Fuente y palabras | Act. |
|---|---|---|---|---|
| a2-vb-01 | Adjectives: personality and character | 3 | adjectives A2 ≈ 22 | L M G O S Q |
| a2-vb-02 | Adjectives: feelings and reactions / Sentimientos y reacciones | 10 | FM feelings 11 + adjectives (feelings, ed-ing) ≈ 11 = 22 | C L M G S Q |
| a2-vb-03 | Adjectives: appearance, age, condition | 13 | adjectives A2 ≈ 23 | L M G Q |
| a2-vb-04 | Adjectives: weather, food and taste | 5 | adjectives A2 ≈ 23 | C L M G Q |
| a2-vb-05 | Adjectives: places and cities | 2 | adjectives A2 ≈ 22 | L M G Q |
| a2-vb-06 | Adjectives: size, quantity, time, opinion | 9 | adjectives A2 ≈ 23 | L M G S Q |
| a2-vb-07 | Adverbs: manner and degree | 3 | adverbs A2 21 | L M G S Q |
| a2-vb-08 | Adverbs: time and frequency | 8 | adverbs A2 21 | L M G O Q |
| a2-vb-09 | Adverbs: place, certainty, comment | 14 | adverbs A2 20 | L M G S Q |
| a2-vb-10 | Linking words: order, reason, contrast | 4 | linking A2 27 | L M G S Q |
| a2-vb-11 … 18 | Verbs (8 × 25 = 200): 11 Movement → u7 · 12 Communication → u16 · 13 Thinking and feeling → u10 · 14 Home and daily life → u1 · 15 Work and study → u12 · 16 Money and shopping → u2 · 17 Body and health → u14 · 18 Leisure and creativity → u10 | | verbs A2 200 | L M F G Q |
| a2-vb-19 … 23 | Phrasal verbs (5 × 28 = 140): 19 get / go / come → u6 · 20 take / put / turn → u6 · 21 look / find / work out → u6 · 22 people and feelings → u12 · 23 travel and technology → u16 | | phrasal A2 140 | L M G S Q |
| a2-vb-24 | Shops and services / Tiendas y servicios | 2 | Taxi ≈ 18 | C L M G S Q |
| a2-vb-25 | Food and drink places / Dónde comer y beber | 10 | Taxi ≈ 17 | C L M G S Q |
| a2-vb-26 | Work and workplaces / Trabajo y lugares de trabajo | 4 | FM jobs 12 + nuevo 18 = 30 | C L M G S Q |
| a2-vb-27 | Holidays and accommodation / Vacaciones y alojamiento | 5 | FM travel 10 + nuevo 15 = 25 | C L M G S Q |
| a2-vb-28 | Money and banking / Dinero y banco | 2 | nuevo 25 | L M G S Q |
| a2-vb-29 | Technology and the internet / Tecnología e internet | 7 | nuevo 25 | C L M G S Q |
| a2-vb-30 | Media and entertainment / Medios y entretenimiento | 10 | nuevo 20 | C L M G S Q |
| a2-vb-31 | Furniture and household / Muebles y hogar | 12 | nuevo 25 | C L M G Q |
| a2-vb-32 | School and education / Escuela y educación | 1 | nuevo 20 | L M G S Q |
| a2-vb-33 | Cooking and recipes / Cocinar y recetas | 7 | nuevo 25 | C L M G S Q |
| a2-vb-34 | Health and medicine / Salud y medicinas | 14 | nuevo 15 | C L M G S Q |
| a2-vb-35 | Sport and fitness / Deporte y forma física | 10 | nuevo 20 | C L M G S Q |
| a2-vb-36 | Festivals and traditions / Festivales y tradiciones | 4 | nuevo 15 | C L M G S Q |
| **Total** | | | FM 33 + adj 124 + adv 62 + link 27 + verbos 200 + phrasal 140 + Taxi 35 = 621; nuevo 223 | **844** |

### 4.4 B1 (57 lecciones, 1.376 palabras: 1.076 existentes + 300 nuevas)

Unidades B1 (tema de gramática): 1 Outer Rim · 2 Cargo Bay · 3 Docking Ring (pedir) · 4 Black Box (secuencia pasada) · 5 Protocol (descripciones) · 6 Malfunction (qué está roto) · 7 Impact (causa) · 8 Course Change (preferencia) · 9 Refit (encargar cosas) · 10 Trajectory (predecir) · 11 Reroute (arrepentirse) · 12 Manifest (propósito) · 13 Forensics (deducir) · 14 Assembly Line (procesos) · 15 Briefing (recomendar) · 16 Logbook (logros).

| id | Título EN / ES | Unidad | Fuente y palabras | Act. |
|---|---|---|---|---|
| b1-vb-01 … 11 | **Adjetivos (11 lecciones, 243: diez de 22 y una de 23).** 01 Personality → u5 · 02 Feelings and -ed/-ing → u11 · 03 Appearance → u5 · 04 Size, shape, colour → u2 · 05 Age, condition, materials → u6 · 06 Opinion and evaluation → u8 · 07 Extreme adjectives → u7 · 08 Food, taste, texture, sound → u9 · 09 Weather, places, cities → u10 · 10 Work, skills, quantity, time → u14 · 11 Academic and mixed → u15 | | adjectives B1 243 | L M G O S Q |
| b1-vb-12 … 15 | **Adverbios (4: 23, 23, 22, 22 = 90).** 12 Manner → u8 · 13 Time and frequency → u4 · 14 Degree and place → u2 · 15 Certainty, comment, focusing → u15 | | adverbs B1 90 | L M G S Q |
| b1-vb-16 … 19 | **Conectores (4: 21, 21, 21, 20 = 83).** 16 Addition and comparison → u14 · 17 Contrast and concession → u5 · 18 Reason, result, condition → u12 · 19 Sequence, time, example, conclusion → u4 | | linking B1 83 | L M G S Q |
| b1-vb-20 … 34 | **Verbos (15: 14 × 25 + 1 × 20 = 370).** 20 Communication → u3 · 21 Thinking and opinion → u2 · 22 Movement and change → u10 · 23 Work and business → u9 · 24 Technology and machines → u6 · 25 Money and trade → u12 · 26 Law and rules → u15 · 27 Health and body → u13 · 28 Emotions and relationships → u11 · 29 Making and creating → u14 · 30 Travel and transport → u8 · 31 Environment and nature → u7 · 32 Learning and study → u4 · 33 Conflict and problems → u16 · 34 Everyday actions (20) → u1 | | verbs B1 370 | L M F G Q |
| b1-vb-35 … 44 | **Phrasal verbs (10 × 27 = 270).** 35 get / go → u1 · 36 take / put → u2 · 37 look / turn → u3 · 38 give / set → u5 · 39 come / break → u6 · 40 make / bring / keep → u9 · 41 work / carry / run → u11 · 42 people and relationships → u12 · 43 technology and travel → u14 · 44 informal / spoken → u16 | | phrasal B1 270 | L M G S Q |
| b1-vb-45 | Services and institutions / Servicios e instituciones (courthouse, city hall, recycling center, customs office, travel agency, tourist office, observatory…) | 3 | Taxi ≈ 20 | C L M G S Q |
| b1-vb-46 | Media and news / Medios y noticias | 15 | nuevo 25 | L M G S Q |
| b1-vb-47 | Environment and pollution / Medio ambiente y contaminación | 7 | nuevo 25 | C L M G S Q |
| b1-vb-48 | Crime and law / Delito y ley | 13 | nuevo 25 | L M G S Q |
| b1-vb-49 | Money and finance / Dinero y finanzas | 9 | nuevo 25 | L M G S Q |
| b1-vb-50 | Social media and technology / Redes y tecnología | 6 | nuevo 25 | L M G S Q |
| b1-vb-51 | Education and exams / Educación y exámenes | 16 | nuevo 25 | L M G S Q |
| b1-vb-52 | Health and lifestyle / Salud y estilo de vida | 8 | nuevo 25 | C L M G S Q |
| b1-vb-53 | Travel and tourism / Viajes y turismo | 10 | nuevo 25 | C L M G S Q |
| b1-vb-54 | Work and careers / Trabajo y carrera | 12 | nuevo 25 | L M G S Q |
| b1-vb-55 | Relationships and life events / Relaciones y eventos de vida | 11 | nuevo 25 | L M G S Q |
| b1-vb-56 | Arts and entertainment / Arte y espectáculos | 4 | nuevo 25 | L M G S Q |
| b1-vb-57 | Housing and property / Vivienda y propiedad | 9 | nuevo 25 | C L M G S Q |
| **Total** | | | 243 + 90 + 83 + 370 + 270 + 20 = 1.076; nuevo 300 | **1.376** |

### 4.5 B2 (56 lecciones, 1.395 palabras: 1.155 existentes + 240 nuevas)

Unidades: 1 Friends and Family · 2 Mistakes and Mysteries · 3 Exploring New Cities · 4 Early Birds and Night Owls · 5 Communication · 6 What's the Real Story? · 7 The Information Age · 8 Putting the Mind to Work · 9 Generally Speaking · 10 The Art of Complaining · 11 Values · 12 Moving Around.

| id | Título EN / ES | Unidad | Fuente y palabras | Act. |
|---|---|---|---|---|
| b2-vb-01 … 12 | **Adjetivos (12: 4 × 23 + 8 × 22 = 268).** 01 Personality → u1 · 02 Feelings and -ed/-ing → u4 · 03 Appearance and body → u1 · 04 Size, shape, colour, pattern → u3 · 05 Age and condition → u12 · 06 Opinion and evaluation → u9 · 07 Extreme adjectives → u10 · 08 Food, taste, texture → u3 · 09 Senses: sound and touch → u5 · 10 Weather and places → u12 · 11 Work, skills, materials → u8 · 12 Quantity, time, academic → u7 | | adjectives B2 268 | L M G O S Q |
| b2-vb-13 / 14 | Adverbs: manner, degree, certainty (23) → u9 · time, frequency, place, focusing, comment (22) → u5 | | adverbs B2 45 | L M G S Q |
| b2-vb-15 / 16 | Linking: addition, comparison, emphasis, contrast (26) → u10 · reason, result, condition, sequence, clarification (26) → u6 | | linking B2 52 | L M G S Q |
| b2-vb-17 … 34 | **Verbos (18 × 25 = 450).** 17 Communication → u5 · 18 Reasoning and opinion → u9 · 19 Change and movement → u12 · 20 Work and management → u8 · 21 Technology → u7 · 22 Finance → u11 · 23 Law and order → u10 · 24 Health → u4 · 25 Emotion and behaviour → u1 · 26 Creating and building → u3 · 27 Travel → u12 · 28 Environment → u6 · 29 Study and research → u8 · 30 Conflict → u2 · 31 Social interaction → u1 · 32 Perception and senses → u2 · 33 Control and decision → u11 · 34 Time and process → u4 | | verbs B2 450 | L M F G Q |
| b2-vb-35 … 46 | **Phrasal verbs (12: 6 × 28 + 6 × 27 = 330).** 35 get → u1 · 36 go / come → u3 · 37 take / bring → u4 · 38 put / set → u8 · 39 look / see → u2 · 40 turn / run → u7 · 41 make / give → u9 · 42 break / cut → u10 · 43 keep / hold → u11 · 44 work / carry → u8 · 45 people and emotions → u5 · 46 informal and spoken → u6 | | phrasal B2 330 | L M G S Q |
| b2-vb-47 | Institutions and civic life / Instituciones y vida cívica | 3 | Taxi ≈ 10 + nuevo 15 = 25 | C L M G S Q |
| b2-vb-48 | Science and technology / Ciencia y tecnología | 7 | nuevo 25 | L M G S Q |
| b2-vb-49 | Business and economy / Negocios y economía | 8 | nuevo 25 | L M G S Q |
| b2-vb-50 | Politics and government / Política y gobierno | 11 | nuevo 25 | L M G S Q |
| b2-vb-51 | Law and justice / Ley y justicia | 10 | nuevo 25 | L M G S Q |
| b2-vb-52 | Health and medicine / Salud y medicina | 4 | nuevo 25 | L M G S Q |
| b2-vb-53 | Media and journalism / Medios y periodismo | 6 | nuevo 25 | L M G S Q |
| b2-vb-54 | Environment and sustainability / Medio ambiente y sostenibilidad | 12 | nuevo 25 | C L M G S Q |
| b2-vb-55 | Psychology and behaviour / Psicología y comportamiento | 2 | nuevo 25 | L M G S Q |
| b2-vb-56 | Society and social issues / Sociedad y problemas sociales | 11 | nuevo 25 | L M G S Q |
| **Total** | | | 268 + 45 + 52 + 450 + 330 + 10 = 1.155; nuevo 240 | **1.395** |

### 4.6 C1 (48 lecciones, 1.178 palabras: 978 existentes + 200 nuevas)

Unidades: 1 Relationships · 2 Clothes & Appearance · 3 Science & Technology · 4 Superstitions & Beliefs · 5 Movies & Television · 6 Musicians & Music · 7 Changing Times · 8 Consumer Culture · 9 Nature · 10 Language · 11 Exceptional People · 12 Business Matters.

| id | Título EN / ES | Unidad | Fuente y palabras | Act. |
|---|---|---|---|---|
| c1-vb-01 … 05 | **Adjetivos (5: 23, 23, 22, 22, 22 = 112).** 01 Personality and feelings → u1 · 02 Appearance and size → u2 · 03 Opinion and extreme → u5 · 04 Senses, materials, weather → u9 · 05 Work, quantity, academic → u12 | | adjectives C1 112 | L M G O S Q |
| c1-vb-06 / 07 | Adverbs: manner and degree (15) → u10 · certainty, comment, focusing, conjunctive (14) → u10 | | adverbs C1 29 | L M G S Q |
| c1-vb-08 | Linking words for formal writing / Conectores para escritura formal | 10 | linking C1 17 | L M G S Q |
| c1-vb-09 … 29 | **Verbos (21: 20 × 25 + 1 × 20 = 520, incluye 384 académicos).** 09 Trends and change (accelerate…) → u7 · 10 Analysis and evaluation → u3 · 11 Argument and persuasion → u10 · 12 Cause and effect → u3 · 13 Research and method → u3 · 14 Expression and communication → u10 · 15 Social and political → u11 · 16 Economics and commerce → u8 · 17 Law and ethics → u11 · 18 Science and technology → u3 · 19 Emotion and attitude → u1 · 20 Art and creation → u6 · 21 Conflict and resolution → u12 · 22 Control and influence → u12 · 23 Reduction and loss → u7 · 24 Increase and growth → u7 · 25 Support and opposition → u11 · 26 Perception and cognition → u4 · 27 Movement and transport → u9 · 28 Daily life, C1 → u2 · 29 Formal / informal pairs (`informal`, 20) → u10 | | verbs C1 520 | L M F G Q |
| c1-vb-30 … 40 | **Phrasal verbs (11: 3 × 28 + 8 × 27 = 300).** 30 get / go → u1 · 31 take / bring → u8 · 32 put / set → u12 · 33 look / see → u5 · 34 turn / run → u7 · 35 make / give → u11 · 36 break / cut → u4 · 37 keep / hold → u2 · 38 work / carry → u12 · 39 people and emotions → u1 · 40 informal and slang → u6 | | phrasal C1 300 | L M G S Q |
| c1-vb-41 | Advanced business and finance / Negocios y finanzas avanzados | 12 | nuevo 25 | L M G S Q |
| c1-vb-42 | Law and ethics / Ley y ética | 11 | nuevo 25 | L M G S Q |
| c1-vb-43 | Science and biotechnology / Ciencia y biotecnología | 3 | nuevo 25 | L M G S Q |
| c1-vb-44 | Arts and literature / Artes y literatura | 5 | nuevo 25 | L M G S Q |
| c1-vb-45 | Psychology and relationships / Psicología y relaciones | 1 | nuevo 25 | L M G S Q |
| c1-vb-46 | Politics and global issues / Política y asuntos globales | 7 | nuevo 25 | L M G S Q |
| c1-vb-47 | Register and formal collocations / Registro y colocaciones formales | 10 | nuevo 25 | L M G S Q |
| c1-vb-48 | Environment and sustainability / Medio ambiente y sostenibilidad | 9 | nuevo 25 | C L M G S Q |
| **Total** | | | 112 + 29 + 17 + 520 + 300 = 978; nuevo 200 | **1.178** |

### 4.7 C2 (24 lecciones, 615 palabras: 465 existentes + 150 nuevas)

Unidades: 1 Identity and Belonging · 2 The Power of Words · 3 Mind and Perception · 4 Ambition and Achievement · 5 Science, Technology and Ethics · 6 The Natural World · 7 Arts, Culture and Criticism · 8 Power, Justice and Society · 9 Body, Risk and Wellbeing · 10 Time, Change and Legacy.

| id | Título EN / ES | Unidad | Fuente y palabras | Act. |
|---|---|---|---|---|
| c2-vb-01 … 11 | **Verbos (11: 10 × 25 + 20 = 270).** 01 Nuance in communication → u2 · 02 Perception and cognition → u3 · 03 Ambition and effort → u4 · 04 Ethics and technology → u5 · 05 Nature and environment → u6 · 06 Arts and criticism → u7 · 07 Power and control → u8 · 08 Body and risk → u9 · 09 Time and change → u10 · 10 Identity and belonging → u1 · 11 Formal and literary (20) → u2 | | verbs C2 270 | L M F G Q |
| c2-vb-12 … 18 | **Phrasal verbs (7: 6 × 28 + 27 = 195).** 12 get / go → u1 · 13 take / bring → u4 · 14 put / set → u8 · 15 look / turn → u3 · 16 make / give → u2 · 17 break / cut / keep → u10 · 18 informal, idiomatic → u9 | | phrasal C2 195 | L M G S Q |
| c2-vb-19 | Idioms and proverbs / Modismos y proverbios | 2 | nuevo 25 | L M G S Q |
| c2-vb-20 | Literary and rhetorical devices / Recursos literarios y retóricos | 7 | nuevo 25 | L M G S Q |
| c2-vb-21 | Sophisticated collocations / Colocaciones sofisticadas | 2 | nuevo 25 | L M G S Q |
| c2-vb-22 | Low-frequency adjectives and adverbs (C2 gap) / Adjetivos y adverbios C2 | 3 | nuevo 25 | L M G S Q |
| c2-vb-23 | Discourse markers and hedging (C2 gap) / Marcadores del discurso y atenuación | 8 | nuevo 25 | L M G S Q |
| c2-vb-24 | Humanities and abstract nouns / Humanidades y sustantivos abstractos | 10 | nuevo 25 | L M G S Q |
| **Total** | | | 270 + 195 = 465; nuevo 150 | **615** |

### 4.8 Palabras nuevas: criterios de selección

- No se escribe ninguna palabra que ya exista en cualquier `vocab` de unidad, en `vocab-visual-*` o en las fuentes de la sección 3. El script de auditoría rechaza duplicados.
- Nivel por EVP; si una palabra baja o sube de nivel respecto a Cambridge A2 Key / B1 Preliminary, prima la lista de Cambridge para A2 y B1.
- Contenido apto para escolares; sin referencias culturales opacas en A1–A2; ejemplos de 8–14 palabras en A1–A2.
- Las 1.435 palabras nuevas se entregan por nivel (sección 6). Los temas son los de las tablas; el director de contenido puede reducir una lección a 12 palabras si el tema ya está cubierto en las unidades.

---

## 5. Esquema JSON propuesto: `src/content/generated/vocab-bank-<lvl>.json`

### 5.1 Principios

- **Referencias, no copias.** Las lecciones apuntan a ítems existentes con `refs`; solo las palabras nuevas y los ejemplos nuevos se guardan en `words`.
- Clave estable de una palabra: `"<source>:<grupo>:<lema>"`, p. ej. `adjectives:personality:generous`, `fastmatch:animals:dog`, `verbs:verb-lab:accelerate`, `phrasal:get on`.
- Un `ref` puede ser una consulta (`source` + `category`/`type` + `level`) o una lista de claves (`keys`). La consulta es lo normal en adjetivos, adverbios, conectores y phrasal verbs; las listas se usan para Fast Match y verbos.
- El nivel de los verbos sin campo `level` se resuelve con el archivo auxiliar `vocab-bank-levels.json` (`{ "verbs:verb-lab:accelerate": "C1" }`).

### 5.2 Tipos

```ts
type Cefr = 'Pre-A1' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
type Activity = 'cards' | 'listen' | 'match' | 'gap' | 'speak' | 'quiz' | 'sort' | 'forms';

type Ref =
  | { source: 'adjectives'; category: string; level: Cefr; limit?: number; offset?: number }
  | { source: 'adverbs'; type: string; level: Cefr; limit?: number; offset?: number }
  | { source: 'linking'; category: string; level: Cefr; limit?: number; offset?: number }
  | { source: 'phrasal'; level: Cefr; particle?: string; limit?: number; offset?: number }
  | { source: 'verbs'; file: 'verb-lab' | 'verb-lab-extra' | 'academic-verbs'; keys: string[] }
  | { source: 'fastmatch'; pack: string; keys: string[] }
  | { source: 'places'; types: string[] }
  | { source: 'visual'; level: Cefr; topic: string; keys?: string[] };

interface BankWord {                 // solo palabras NUEVAS
  id: string;                        // 'a1-vb-25:football'
  w: string; es: string; pos: 'n'|'v'|'adj'|'adv'|'prep'|'phr';
  emoji?: string; art?: string;      // clave de vocabArt / art-map si existe
  ex: string; exEs?: string;         // frase obligatoria
  level: Cefr; tags?: string[];
}

interface BankExample {              // frases nuevas para palabras existentes sin 'ex'
  key: string; ex: string; exEs?: string;
}

interface BankLesson {
  id: string;                        // 'a1-vb-03'
  order: number;
  cefr: Cefr;
  title: { en: string; es: string };
  theme: string;                     // 'clothes'
  unit: { level: Cefr; n: number; section?: 'vocab' }; // "Estudia con la Unidad N"
  refs: Ref[];
  words?: BankWord[];
  examples?: BankExample[];
  activities: Activity[];
  size: number;                      // total de palabras (lo valida el script)
  roundSize?: number;                // por defecto 10
  tip_es?: string;
}

interface BankFile { level: Cefr; version: 1; lessons: BankLesson[] }
```

### 5.3 Ejemplo

```json
{
  "level": "B1",
  "version": 1,
  "lessons": [
    {
      "id": "b1-vb-01", "order": 1, "cefr": "B1",
      "title": { "en": "Adjectives: personality", "es": "Adjetivos: personalidad" },
      "theme": "personality",
      "unit": { "level": "B1", "n": 5 },
      "refs": [{ "source": "adjectives", "category": "personality", "level": "B1" }],
      "activities": ["listen", "match", "gap", "sort", "speak", "quiz"],
      "size": 22
    },
    {
      "id": "b1-vb-48", "order": 48, "cefr": "B1",
      "title": { "en": "Crime and law", "es": "Delito y ley" },
      "theme": "crime-law",
      "unit": { "level": "B1", "n": 13 },
      "refs": [],
      "words": [
        { "id": "b1-vb-48:burglar", "w": "burglar", "es": "ladrón (de casas)", "pos": "n",
          "ex": "A burglar broke into the house while the family was away.", "level": "B1" }
      ],
      "activities": ["listen", "match", "gap", "speak", "quiz"],
      "size": 25
    }
  ]
}
```

### 5.4 Reglas de validación (las ejecuta el script)

1. `id` único en todos los archivos; formato `^(pre|a1|a2|b1|b2|c1|c2)-vb-\d{2}$`.
2. `unit.n` existe en el nivel; `title.en`, `title.es`, `ex` y `es` no vacíos.
3. `size` entre 12 y 30; coincide con (palabras resueltas de `refs` sin duplicar) + `words`.
4. Cada clave de las fuentes aparece en **una** lección (sin huérfanas); si aparece en más, es solo un enlace explícito.
5. Las palabras nuevas no existen en unidades, visual ni otras fuentes.
6. Las oraciones `ex` contienen el lema o una forma flexionada (sirven para G).
7. Vocabulario y estructura de `ex` dentro del nivel.

---

## 6. Números finales y trabajo de escritura

| Nivel | Lecciones | Existentes referenciadas | Nuevas | Total palabras |
|---|---|---|---|---|
| Pre-A1 | 13 | 109 | 134 | 243 |
| A1 | 34 | 486 | 188 | 674 |
| A2 | 36 | 621 | 223 | 844 |
| B1 | 57 | 1.076 | 300 | 1.376 |
| B2 | 56 | 1.155 | 240 | 1.395 |
| C1 | 48 | 978 | 200 | 1.178 |
| C2 | 24 | 465 | 150 | 615 |
| **Total** | **268** | **4.890** | **1.435** | **6.325** |

Suma de existentes: 109 + 486 + 621 + 1.076 + 1.155 + 978 + 465 = 4.890; por fuente: Fast Match 269 + visual A1 ≈ 50 + adjetivos 831 + adverbios 266 + conectores 194 + verbos ≈ 1.910 + phrasal ≈ 1.275 + Taxi ≈ 95 = ≈ 4.890. ✔ (Los ≈ dependen del conteo real de verbos, phrasal y Taxi.)

Trabajo de escritura:

| Tarea | Cantidad |
|---|---|
| Palabras nuevas con ejemplo | 1.435 |
| Ejemplos para Fast Match | 269 |
| Ejemplos para `verb-lab-extra` | 507 |
| Etiquetas de nivel para verbos (`vocab-bank-levels.json`) | ≈ 1.910 |
| Títulos y tip_es de lección | 268 |
| Traducciones al español de las palabras nuevas | 1.435 |
| **Frases de ejemplo nuevas** | **≈ 2.211** |

### Orden de entrega sugerido

| Fase | Contenido | Lecciones |
|---|---|---|
| 1 | Pre-A1 y A1 (todo lo con imágenes) + esquema + script de auditoría | 47 |
| 2 | A2 | 36 |
| 3 | B1 | 57 |
| 4 | B2 | 56 |
| 5 | C1 | 48 |
| 6 | C2 | 24 |

Cada fase: `director-contenido-pedagogico` escribe el JSON del nivel → `corrector-evaluador-ingles` audita inglés y nivel → `auditor-qa-rendimiento` ejecuta el script. En la primera fase también hay que programar el visor de lecciones Bank (`codificador-plataforma-y-juegos`), con actividades reutilizando `VisualVocabInsert`.

---

## 7. Cómo comprobar que no queda nada fuera

El script `scripts/audit-vocab-bank.mjs` (por escribir en la fase 1) debe imprimir esta tabla y fallar si algún "faltan" no es 0.

| Fuente | Total fuente | En lecciones | Faltan | Repetidas |
|---|---|---|---|---|
| fastmatch (10 packs) | 269 | n | 0 | n |
| adjectives (18 categorías) | 831 | n | 0 | n |
| adverbs | 266 | n | 0 | n |
| linking | 194 | n | 0 | n |
| verb-lab / verb-lab-extra / academic-verbs | n exactos | n | 0 | n |
| phrasal-verbs | n exacto | n | 0 | n |
| places (tipos únicos) | n exacto | n | 0 | n |
| visual A1 countries, weather | n | n | 0 | n |

Además: ids duplicados, campos vacíos, `size` 12–30, `unit.n` válido, palabras nuevas repetidas y sustantivos con artículo.

---

## 8. Dudas para la docente y riesgos

1. **Tamaño.** 268 lecciones y ≈ 6.300 palabras es una pista grande. Si prefiere menos lecciones, se puede subir el tope a 30 en verbos y phrasal verbs (bajaría de 124 a ≈ 105 lecciones) o dejar verbos y phrasal verbs de B2 a C2 como "banco de consulta" sin quiz. Hágamelo saber antes de la fase 3.
2. **Verbos y phrasal verbs sin nivel (verbos) o con nivel generado (phrasal).** Conviene que `corrector-evaluador-ingles` revise una muestra del 10 % del etiquetado EVP antes de generar las lecciones.
3. **Solapes con unidades.** Algunas unidades ya enseñan ciertos temas (clima, ropa, salud, ciudad). Las lecciones Bank repiten solo con otro enfoque (tarjetas y práctica), y las palabras nuevas se filtran contra el `vocab` de cada unidad.
4. **A2 y B1 con títulos de "nave espacial".** Enlazo por el tema de gramática de cada unidad, no por el título; revisar que la pareja unidad–lección tenga sentido pedagógico.
5. **Tipos de Taxi.** Confirmar con el script si son 56 o ≈ 95 antes de cerrar a1-vb-10, a2-vb-24/25, b1-vb-45 y b2-vb-47.
6. **C2.** No hay adjetivos, adverbios ni conectores C2 en las fuentes; se escriben 150 palabras para cubrirlo (lecciones 19–24). ¿Quiere más?
7. **Audio.** Escuchar y repetir usa la voz del navegador; 6.300 palabras no requieren archivos de audio nuevos.
