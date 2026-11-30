# Plan: vocabulario visual propio (adiós a los emojis)

Objetivo: reemplazar poco a poco los emojis que hacen de "imagen" de una palabra por ilustraciones propias, coherentes entre sí y más didácticas.

Lo decorativo (botones, títulos y el catálogo) queda para el final o se mantiene.

---

## 1. Qué tenemos hoy (inventario, 29 nov 2026)

### Vocabulario visual (`src/content/generated/vocab-visual-*.json`)

- **Total:** 29 temas y 549 palabras.
- **Con imagen propia:** **321**. Están en `public/visuals/vocab/<tema>/` y `public/visuals/clothing/`.
- **Solo con emoji:** **228**.

Temas 100 % emoji:
- *family* (A1, 18)
- *alphabet* (A1, 26)
- *shops-services* (A2, 20)
- *city-problems* (B1, 18)
- *arts-criticism* (C2, 16)

Temas a medias:
- *travel-geography*
- *fashion-style*
- *climate-change*
- *urban-planning*
- *geopolitics*
- *architecture*
- *identity*
- *nature-idioms*
- los demás de B1–C2

Problema de estilo: las 321 imágenes actuales **mezclan fotos de catálogo y dibujos planos**. Por ejemplo, la chaqueta es una foto y "cough" es una ilustración. Si definimos un estilo único, conviene rehacer también esas imágenes al final, para que todo se vea igual.

### Otros lugares que usan emoji como imagen de palabra

| Fuente | Palabras | Grupos |
|---|---|---|
| Fast Match (`public/modules/fast-match/data.js`) | 263 | animals, food, verbs, adjectives, jobs, house, travel, clothes, feelings, body |
| Ciudad/Salud/Casas (`src/features/learn/inserts/cityHealthHomes.ts`) | 51 | lugares, síntomas, salud |
| Taxi Rush (`scripts/da-world-overlay/src/taxi/places.ts`) | 56 | edificios destino |
| Adjetivos (`vocab-adjectives.json`) | 831 | 18 categorías |
| Verb Lab (verbos, académicos, phrasal verbs) | ≈ 1.370 | verbos |

Quitando duplicados, el **núcleo útil** (todo menos adjetivos y verbos) son unas **500–550 palabras**. Los adjetivos y los verbos son el gran volumen y van al final.

### Cómo se pintan hoy

- No hay un componente único. El que más se acerca es `Picture` en `src/features/vocabulary/VisualLesson.tsx:42`, que muestra la imagen si existe y si no el emoji.
- El resto de pantallas pinta el emoji directamente.

---

## 2. Cómo lo haríamos

### Paso técnico único (una vez, antes de la primera tanda)

1. **Un componente `<VocabPic>`** para toda la app: muestra la imagen propia si existe y, si no, el emoji como respaldo. Iremos cambiando cada pantalla para que lo use. A partir de ahí, cada imagen nueva aparece sola en todos los sitios donde sale esa palabra.
2. **Un registro central** (`src/content/vocabArt.ts`) que relaciona cada palabra con su imagen, por ejemplo `"grandmother" → /visuals/vocab/family/grandmother.webp`. Así una misma ilustración sirve en Fast Match, en Vocabulario visual y en el Taxi.
3. **Un script `scripts/slice-vocab-sheet.mjs`** que recibe una hoja con varias ilustraciones y hace lo siguiente:
   - la corta en piezas;
   - quita el fondo blanco;
   - recorta los márgenes;
   - exporta cada pieza en WebP de 512×512 con el nombre correcto;
   - actualiza el registro.

### Flujo de cada tanda (el trabajo progresivo)

1. Yo te doy un prompt listo para la tanda, con la lista exacta de palabras en orden.
2. Tú se lo das a ChatGPT (modelo de imagen) y me pasas la imagen resultante. Si una pieza sale mal, pides solo esa.
3. Yo la corto, la reviso y la inserto. Te muestro el antes y el después, y lo subo.

**Hojas de 3×3 (9 dibujos por imagen) en vez de uno por uno.** Así salen más coherentes entre sí, tú haces 9 veces menos peticiones y yo las corto automáticamente. Para tandas de 18–20 palabras son dos o tres imágenes.

**Alternativa con Canva:** el conector de Canva solo genera imágenes usando literalmente tus palabras como prompt. Si prefieres Canva, me dictas el prompt («genera en Canva: …») y lo lanzo yo. Para estas tandas recomiendo ChatGPT, que respeta mejor una cuadrícula y un estilo fijo.

### Guía de estilo (igual para todas las tandas)

- **Ilustración plana de libro de texto moderno:**
  - contorno suave oscuro, de 2–3 px;
  - colores cálidos y saturados, pero no chillones;
  - sombreado mínimo;
  - sin texturas fotográficas.
- **Un objeto o una persona por dibujo**, centrado y de cuerpo entero si es una persona. Fondo blanco liso, **sin texto, letras ni números**.
- **Personas:** caricatura amable, con diversidad de pieles, edades y cuerpos. Es un elenco fijo: siempre los mismos personajes para la familia, los trabajos, etc.
- **Ideas abstractas** (idioms, arte, geopolítica): una mini escena-metáfora en vez de un objeto. Por ejemplo, "tip of the iceberg" es un iceberg con la parte sumergida enorme.

### Orden recomendado de las tandas

| # | Tanda | Palabras | Por qué primero |
|---|---|---|---|
| 1 | Family (A1) | 18 | 100 % emoji y es de lo primero que ve un alumno |
| 2 | Shops & services (A2) | 20 | 100 % emoji |
| 3–12 | Fast Match: food, animals, jobs, house, clothes, body, feelings, travel, verbs, adjectives | 263 | Juego muy usado; cubre el vocabulario básico de A1–A2 |
| 13 | City places + Health (Ciudad/Salud/Casas) | 51 | Lecciones A1–A2 |
| 14 | Taxi Rush: edificios | 56 | Juego estrella |
| 15–20 | Palabras sin imagen de B1–C2 (city problems, travel, fashion, climate, urban, geopolitics, idioms, arts) | ≈ 140 | Escenas-metáfora |
| 21 | Alphabet A–Z | 26 | Casi todo reutiliza dibujos de tandas anteriores |
| 22+ | Rehacer las fotos actuales en el estilo nuevo | 321 | Uniformidad |
| 30+ | Adjetivos y verbos (≈ 2.200) | — | Volumen grande; los verbos necesitan un personaje fijo haciendo acciones |

---

## 3. Prompt plantilla (en inglés: los modelos de imagen responden mejor)

```
Create ONE image: a 3×3 grid of 9 separate illustrations on a plain pure-white background,
evenly spaced, each centred in its own square cell, with generous white margin between cells.
No text, no letters, no numbers, no labels, no borders, no shadows on the background.
Style: friendly flat vector illustration for an English textbook for teenagers and adults,
soft dark outline (2–3 px), warm saturated colours, minimal shading, consistent proportions
and line weight across all 9 drawings. Diverse skin tones and body types.
Order (left to right, top to bottom):
1. …
2. …
…
9. …
```

## 4. Tanda 1: Family (A1), 18 palabras en 2 imágenes

Para la familia usamos **un mismo elenco de personajes**, siempre con la misma ropa y los mismos colores, para que se reconozca quién es quién en todas las tarjetas.

**Imagen 1 de 2**

```
Create ONE image: a 3×3 grid of 9 separate illustrations on a plain pure-white background,
evenly spaced, each centred in its own square cell, with generous white margin between cells.
No text, no letters, no numbers, no labels, no borders.
Style: friendly flat vector illustration for an English textbook, soft dark outline,
warm saturated colours, minimal shading, consistent line weight. These are members of ONE
Latin-American family; keep each character's face, hair and clothes identical wherever they appear.
Order (left to right, top to bottom):
1. MOTHER – a woman about 40, shoulder-length dark wavy hair, green blouse, smiling, full body.
2. FATHER – a man about 42, short black hair, light beard, blue shirt, full body.
3. PARENTS – the same mother and father standing together, arm in arm.
4. SON – a boy about 12, curly brown hair, red T-shirt, jeans, full body.
5. DAUGHTER – a girl about 9, two braids, yellow dress, full body.
6. BABY – a baby sitting, in a light-blue onesie, happy.
7. BROTHER – two boys side by side: the son from image 4 and a younger boy about 6, the younger
   one pointing up at the older one (the older one is "his brother").
8. SISTER – the daughter from image 5 holding hands with the son from image 4, she is highlighted
   with a soft yellow glow.
9. TWINS – two identical girls about 7, same face, same purple outfits, standing side by side.
```

**Imagen 2 de 2**

```
Create ONE image: a 3×3 grid of 9 separate illustrations on a plain pure-white background,
evenly spaced, each centred in its own square cell, with generous white margin between cells.
No text, no letters, no numbers, no labels, no borders.
Same style and same family characters as the previous image (friendly flat vector, soft dark
outline, warm saturated colours).
Order (left to right, top to bottom):
1. GRANDMOTHER – a woman about 70, short white hair, glasses, lilac cardigan, full body.
2. GRANDFATHER – a man about 72, grey hair, moustache, brown vest, walking stick, full body.
3. GRANDCHILDREN – the grandmother and grandfather hugging three children (the boy, the girl and the baby).
4. AUNT – a woman about 35, long straight black hair, orange jacket, full body.
5. UNCLE – a man about 38, bald, friendly smile, green sweater, full body.
6. COUSIN – a teenager about 14, ponytail, headphones around the neck, hoodie, full body.
7. HUSBAND – the father from before, holding a wedding ring box, the mother half visible next to him.
8. WIFE – the mother from before, showing her wedding ring, the father half visible next to her.
9. PET – a friendly brown family dog sitting, with a red collar.
```

Las tandas siguientes las preparo una a una cuando me pases las imágenes de esta, para ajustar el estilo según lo que salga.
