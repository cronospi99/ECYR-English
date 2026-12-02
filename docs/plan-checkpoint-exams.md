# Plan: Checkpoint exams (A1, A2, B1)

Documento de diseño (blueprint) para la profesora. No incluye código de la app. Las instrucciones y ejemplos de las tareas están en inglés porque es lo que verá el estudiante; la explicación es en español.

Marcas usadas en el documento:
- **[VERIFICAR]** = dato de un examen externo que recuerdo pero no pude confirmar en la fuente oficial. Conviene revisarlo contra el handbook de Cambridge antes de citarlo públicamente.
- **[SUPUESTO]** = decisión de diseño propuesta, que la profesora puede cambiar.

---

## 0. Resumen ejecutivo

| | Hoy (parcial) | Propuesto (Checkpoint exam) |
|---|---|---|
| Nombre | Parcial / midterm | **Checkpoint exam** (solo A1, A2, B1) |
| Cantidad por nivel | 4 (unidades 1–4, 5–8, 9–12, 13–16) + final | **8** (1–2, 3–4, 5–6, 7–8, 9–10, 11–12, 13–14, 15–16) + final |
| Cuándo aparece | tras la unidad 4, 8, 12, 16 | tras la unidad 2, 4, 6, … 16 (clases 5–6, 14–15, 23–24, 32–33, 41–42, 50–51, 59–60, 68–69) |
| Ítems objetivos | 32 (10 + 10 + 6 + 6) | **54–57** (A1 54, A2 57, B1 56) |
| Speaking | 3 respuestas largas | **5 partes** guiadas (entrevista, lectura en voz alta, descripción de imagen, turno largo, juego de roles) |
| Peso del speaking | 1/6 (16,7 %) | **30 %** |
| Rúbrica de producción | 1 puntaje 0–100 con 4 criterios mezclados | **Rúbrica analítica 0–5 por criterio** estilo Cambridge |
| Final | 1 por nivel | 1 por nivel, mismas partes, **76–84 ítems**, 2 tareas de writing |

B2, C1, C2 y Pre-A1 **no cambian** (siguen con `kind: "midterm"`, 4 por nivel).

Hallazgo útil: la numeración de clases que dio la profesora coincide exactamente con el campo `classes` de las unidades pares en `level-a1.json`, `level-a2.json` y `level-b1.json` (unidad 2 = "5–6", unidad 4 = "14–15", unidad 6 = "23–24", unidad 8 = "32–33", unidad 10 = "41–42", unidad 12 = "50–51", unidad 14 = "59–60", unidad 16 = "68–69"). Los tres niveles tienen 16 unidades.

---

## 1. Cómo evalúan los modelos de referencia

### 1.1 Cambridge A2 Key (Cambridge English Qualifications, formato actualizado 2020) [VERIFICAR conteos exactos]

- **Reading & Writing** (un solo papel, aprox. 1 h 10 min, 7 partes):
  - P1: 6 textos cortos (avisos, mensajes, etiquetas), elegir A/B/C = "qué significa".
  - P2: unir 7 preguntas con 3 textos cortos (matching).
  - P3: un texto más largo, 5 preguntas de opción múltiple (3 opciones).
  - P4: texto con 6 huecos, opción múltiple (cloze mc, 3 opciones).
  - P5: texto con 6 huecos, una palabra abierta (open cloze).
  - P6 (Writing): mensaje/correo de **25 palabras o más** respondiendo a 3 puntos de contenido.
  - P7 (Writing): historia corta de **35 palabras o más** a partir de 3 imágenes.
- **Listening** (aprox. 30 min, 5 partes, 25 preguntas, cada audio se oye **dos veces**): mc con imágenes (5 diálogos cortos), matching, mc de 3 opciones sobre un diálogo, completar notas/mensaje con una palabra o número. [VERIFICAR el orden exacto de las partes; el patrón de tipos es el correcto.]
- **Speaking** (8–10 min, en pareja, 2 examinadores: uno interlocutor y otro evaluador):
  - P1 Entrevista (5–6 min): preguntas personales sobre vida diaria, gustos, experiencias, planes.
  - P2 Intercambio de información (3–4 min): tarjetas con palabras/imágenes; un candidato **pregunta** y el otro **responde** (y al revés). [VERIFICAR: antes de 2020 era una tarea colaborativa con imágenes.]
- **Criterios de speaking** (0–5 cada uno): *Grammar and Vocabulary*, *Pronunciation*, *Interactive Communication*; el interlocutor da además un *Global Achievement*.
- **Criterios de writing** (0–5 cada uno): *Content*, *Communicative Achievement*, *Organisation*, *Language*.
- Sin puntos negativos; respuestas abiertas aceptan ortografía menor si el significado es claro. [VERIFICAR]

### 1.2 Cambridge B1 Preliminary (formato 2020) [VERIFICAR conteos exactos]

- **Reading** (aprox. 45 min): P1 5 mensajes/avisos con mc de 3 opciones; P2 unir 5 personas con 8 textos cortos; P3 texto largo con 10 afirmaciones *right / wrong / doesn't say*; P4 texto con 5 frases quitadas (gapped text) o mc de 4 opciones; P5 cloze mc de 4 opciones (huecos de gramática y vocabulario) y/o cloze abierto. [VERIFICAR]
- **Writing** (aprox. 45 min): P1 **correo de ~100 palabras** que responde a un mensaje con 4 puntos obligatorios; P2 a elegir entre **artículo** o **historia** de ~100 palabras.
- **Listening** (aprox. 30 min, 4 partes, 25 preguntas, audio dos veces): 7 extractos cortos con imágenes; 6 mc sobre un diálogo/monólogo; 6 huecos con una palabra; 6 mc o right/wrong sobre una entrevista/conversación. [VERIFICAR]
- **Speaking** (12 min, en pareja): P1 entrevista (2 min); P2 turno largo describiendo una foto (1 min cada uno); P3 tarea colaborativa con imágenes (2–3 min); P4 discusión relacionada (3 min).
- **Criterios de speaking** (0–5): *Grammar and Vocabulary*, *Discourse Management*, *Pronunciation*, *Interactive Communication* + *Global Achievement*. Writing: los mismos 4 criterios de Key.

### 1.3 Cambridge Pre A1 Starters y A1 Movers (Young Learners) [VERIFICAR]

- Muy visuales: Listening con dibujos (unir, colorear, marcar), Reading & Writing con imágenes y copiado/completado de palabras y frases cortas. Speaking de 3–7 min con el examinador: señalar y nombrar objetos en una escena, preguntas personales, "encuentra las diferencias" entre dos dibujos (Movers) y contar una historia de 4 imágenes (Movers). Puntúan en "escudos" por habilidad. Es la inspiración para nuestros ítems **A1 con imágenes** y para la parte *picture description*.

### 1.4 Linguaskill (Cambridge English, en línea y adaptativo) [VERIFICAR duraciones y puntajes]

- **Reading**: *read & select* (avisos y textos breves, elegir la opción que significa lo mismo), *gapped sentences* (elegir la palabra que completa), *multiple-choice gap-fill* (texto con huecos y opciones), *open gap-fill* (escribir la palabra), *extended reading* (texto largo con preguntas mc).
- **Listening**: *listen & select* (grabaciones cortas, elegir) y *extended listening* (grabación larga, preguntas mc).
- **Writing** (2 tareas): un correo/mensaje breve y un texto más largo (ensayo, informe o artículo). [VERIFICAR las longitudes exactas]
- **Speaking** (en computador, ~15 min, 5 partes, calificado por IA): entrevista (preguntas sobre uno mismo), *read aloud* (leer frases en voz alta), *long turn* (hablar un minuto sobre un tema), *long turn with graphic* (interpretar un gráfico o imagen), *communication activity* (responder 5 preguntas relacionadas con un tema, ~20 s cada una).
- Informa en la escala Cambridge English (CEFR), no en aprobado/reprobado. Es la base de nuestro modelo de speaking **guiado con tiempo de preparación y respuesta**, ya que nuestro evaluador es una IA y no hay compañero de pareja.

### 1.5 Examen de progreso de un instituto colombiano tipo "Smart Academia de Idiomas" [SUPUESTO]

No pude consultar documentos oficiales de Smart. Lo que sigue es la estructura típica de institutos de idiomas colombianos y debe confirmarla la profesora (idealmente enviando un examen real de Smart como modelo):
- Prueba escrita (grammar + vocabulary + reading + writing corto) y prueba oral con el profesor por separado (entrevista y role-play), a veces con listening con audio del libro.
- Nota 0.0–5.0, aprobado en 3.0 (coincide con `PASS_PCT = 60` en `src/content/exams.ts:110`).
- El oral pesa 20–30 % de la nota y es lo que más se practica: encaja con el 30 % propuesto.
- Ítems de gramática de huecos, orden de palabras, corrección de errores; vocabulario por imagen y por contexto.

### 1.6 Conclusión de diseño

Tomamos de cada modelo: de **Cambridge** la estructura en *partes* con instrucciones explícitas y criterios analíticos 0–5; de **Linguaskill** los tipos de tarea de lectura/escucha (read & select, gapped, cloze, open gap-fill, listen & select) y las 5 partes de speaking en pantalla; de **Starters/Movers** el uso de imágenes en A1; del **instituto tipo Smart** la escala 0–5.0 y el peso alto del oral.

---

## 2. Blueprint por nivel

### 2.1 Pesos por sección (iguales en A1, A2, B1; checkpoint y final) [SUPUESTO]

| Sección | Peso |
|---|---|
| **Speaking** | **30 %** |
| Writing | 15 % |
| Listening | 15 % |
| Reading | 15 % |
| Grammar | 15 % |
| Vocabulary | 10 % |
| **Total** | 100 % |

Si una sección queda pendiente (la IA no pudo calificarla, `sections[s] = null`), la nota se calcula con los pesos restantes renormalizados, igual que hoy se promedia solo lo calificado (`ExamPage.tsx:157-158`).

### 2.2 Checkpoint: ítems y tiempo

| Sección / parte | A1 | A2 | B1 | Modelo del tipo de tarea |
|---|---|---|---|---|
| **Listening** | **15** | **15** | **16** | |
| L1 Listen & select (clips cortos, 1 pregunta por clip) | 5 (mc 3 op., con imágenes) | 5 (mc 3 op.) | 5 (mc 3 op.) | Key P1 / Linguaskill listen & select |
| L2 Completar notas o formulario (1 palabra/número) | 5 | 5 | 5 | Key P2-P4 / B1 P3 |
| L3 Diálogo largo (mc y tf) | 5 | 5 | 6 | Key P3 / Linguaskill extended listening |
| **Reading** | **15** | **16** | **17** | |
| R1 Read & select (aviso, mensaje, etiqueta) | 5 | 5 | 5 | Key P1 / B1 P1 / Linguaskill read & select |
| R2 Cloze mc (texto con huecos) | 5 | 6 | 6 | Key P4 / B1 P5 / Linguaskill mc gap-fill |
| R3 Lectura extendida | 5 (mc + tf) | 5 (mc + tf) | 6 (mc + right/wrong/doesn't say) | Key P3 / B1 P3 / Linguaskill extended reading |
| **Grammar** | **12** | **14** | **13** | |
| Mc | 6 | 6 | 4 | Linguaskill gapped sentences |
| Open gap-fill (escribir la palabra) | 3 | 4 | 4 | Key P5 / Linguaskill open gap-fill |
| Corregir error / ordenar / reescribir | 3 | 4 | 5 | Tipos que ya tenemos (`error`, `order`, `transform`) |
| **Vocabulary** | **12** | **12** | **10** | |
| Imagen + palabra (mc o escribir) | 3 | 3 | 0 | Starters / Movers |
| Mc en contexto | 5 | 4 | 4 | |
| Hueco con primera letra / colocación / palabra intrusa | 4 | 5 | 6 | |
| **Total objetivo** | **54** | **57** | **56** | hoy: 32 |
| **Writing** (1 tarea, IA) | mensaje 25–45 palabras | correo 35–45 palabras (se acepta hasta 60) | correo 90–110 palabras (se acepta 80–130) | Key P6 / B1 P1 |
| **Speaking** (5 partes, IA) | ver 2.4 | ver 2.4 | ver 2.4 | Key P1-P2 / Linguaskill 5 partes |
| **Tiempo sugerido (campo `minutes`)** | **65 min** | **75 min** | **85 min** | hoy: 50-55 |

Tiempos por sección: A1 = L 15 + R 15 + G/V 15 + W 10 + S 10; A2 = L 20 + R 20 + G/V 15 + W 10 + S 10; B1 = L 20 + R 25 + G/V 15 + W 15 + S 10. El audio de cada parte se puede oír **2 veces** (hoy `MAX_PLAYS = 2`, `ExamPage.tsx:26`; pasará a ser por parte).

Número de opciones: A1 = 3 en listening/reading y 3–4 en grammar/vocabulary; A2 = 3 en listening/reading (como Key) y 4 en grammar/vocabulary; B1 = 3 en mensajes cortos y 4 en el resto.

### 2.3 Final exam (todo el nivel)

Mismas partes y mismos tipos que el checkpoint, más ítems y más cobertura:

| | A1 | A2 | B1 |
|---|---|---|---|
| Listening | 20 (5+5+5+5, 4 partes) | 20 | 24 |
| Reading | 20 | 22 | 24 |
| Grammar | 20 | 20 | 20 |
| Vocabulary | 16 | 18 | 16 |
| **Total objetivo** | **76** | **80** | **84** |
| Writing | 2 tareas: mensaje 25–40 + historia de 3 imágenes 35–60 | 2 tareas: correo 35–45 + historia 3 imágenes 50–70 | 2 tareas: correo ~100 + historia **o** artículo ~100 |
| Speaking | 5 partes, entrevista 6 preguntas, lectura de 5 frases, 2 imágenes, 2 temas a elegir (1), role-play 6 turnos | ídem | ídem + discusión |
| Minutos | 110 | 120 | 135 |

Hoy el final de A2 sugiere 125 min (`exams-a2.json:2028`); los finales propuestos no son más largos de lo que ya son. Los 8 pares de unidades aportan ≥ 1/8 de los ítems de grammar y vocabulary cada uno (se verifica en la auditoría). Se recomienda permitir hacer el **speaking en otra sesión** (el examen ya se navega por pestañas; ver §3.4).

### 2.4 Diseño del speaking (5 partes guiadas, calificadas por IA)

Todas las partes se graban de principio a fin con un solo `MediaRecorder` por parte. El **examinador es la voz de la app** (TTS, `speakSequence` ya se usa en `ExamPage.tsx`). Cada parte tiene tiempo de **preparación** (`prepSeconds`, en silencio, con cuenta regresiva) y de **respuesta** (`seconds`, tope de la grabación).

| Parte | Tipo | Modelo | A1 | A2 | B1 | Peso dentro del speaking |
|---|---|---|---|---|---|---|
| S1 | `interview` Preguntas personales | Key P1 / B1 P1 / Linguaskill interview | 4 preguntas × 12 s, prep 0 | 5 × 15 s, prep 0 | 5 × 20 s (3 conocidas + 2 de opinión), prep 0 | 15 % |
| S2 | `readAloud` Leer un texto en voz alta | Linguaskill read aloud | 3–4 frases (30–40 palabras), prep 20 s, resp. 30 s | 4–5 frases (50–60 palabras), prep 20 s, resp. 40 s | 5–6 frases (70–90 palabras), prep 30 s, resp. 50 s | 10 % |
| S3 | `picture` Describir imagen(es) de nuestra colección | Starters/Movers / B1 P2 | collage de 4–6 dibujos, prep 15 s, resp. 30 s | 1–2 dibujos + 2 preguntas, prep 20 s, resp. 45 s | 2 dibujos (comparar), prep 30 s, resp. 60 s | 20 % |
| S4 | `longTurn` Turno largo con 3 puntos (y gráfico/dibujos opcionales) | Linguaskill long turn / long turn with graphic | prep 30 s, resp. 45 s | prep 40 s, resp. 60 s | prep 60 s, resp. 90 s | 25 % |
| S5 | `roleplay` Tarea de comunicación con turnos | Key P2 info exchange / Linguaskill communication activity | 4–5 turnos × 12 s | 5–6 turnos × 15 s | 6 turnos × 20 s | 30 % |
| | | Tiempo total de grabación | ≈ 3,5 min | ≈ 5 min | ≈ 6,5 min | |

Detalle de las partes:
- **S1 interview**: el examinador lee una pregunta, aparece una barra de tiempo, graba, pasa a la siguiente sola. Todas las preguntas salen **de las 2 unidades cubiertas** (A1 CP1: nombre, procedencia, familia, rutina).
- **S2 readAloud**: el texto está escrito a la vista; solo se evalúa la **pronunciación** y la fluidez de lectura. Sin gramática ni vocabulario (el texto es dado).
- **S3 picture**: usa claves de `vocabArt` (p. ej. `mother`, `father`, `bus`, `clock`). La parte muestra las imágenes en una cuadrícula y 1–2 preguntas guía. Ver §4.5 para las reglas de imágenes.
- **S4 longTurn**: tema + 3 puntos (*bullets*). Ejemplo A2: "Talk about your last weekend: where you went, who with, what you liked."
- **S5 roleplay**: el examinador (TTS) pregunta y el estudiante responde (`kind: "answer"`) o el estudiante **debe preguntar** a partir de una pista (`kind: "ask"`) y la app responde con una respuesta fija (`reply`) por TTS. Simula la P2 de Key sin necesidad de un compañero. Evalúa Interactive Communication.

**Rúbrica analítica de speaking (0–5 por criterio)**. La IA entrega las bandas; **el código calcula el porcentaje** (no la IA):

| Criterio | Qué mide | Partes donde se aplica |
|---|---|---|
| `gv` Grammar & Vocabulary | Corrección y rango de estructuras y léxico para el nivel | S1, S3, S4, S5 |
| `pron` Pronunciation | Sonidos, acento de palabra, entonación, inteligibilidad | todas (en S2 pesa 50 %) |
| `ic` Interactive Communication | Responde a lo que se pregunta, mantiene el turno, pide/da información | S1, S5 (S3 y S4 no) |
| `ga` Global Achievement / Discourse | Cumple la tarea, se hace entender, conecta ideas, fluidez | S2 (fluidez de lectura), S3, S4, S5 |

Pesos de criterios dentro de cada parte: S1 = gv 35, pron 25, ic 40 · S2 = pron 50, ga 50 · S3 = gv 35, pron 25, ga 40 · S4 = gv 35, pron 25, ga 40 · S5 = gv 25, pron 20, ic 40, ga 15. Puntaje de la parte = Σ (peso × banda / 5). Puntaje del speaking = Σ (peso de parte × puntaje de parte).

Descriptores de banda (resumen; la versión completa por nivel va en el prompt de la IA):

| Banda | Descripción (A1 / A2 / B1 se ajustan con el nivel) |
|---|---|
| 5 | Cumple el nivel con claridad: errores raros, se entiende sin esfuerzo. |
| 4 | Entre 3 y 5. |
| 3 | Cumple el nivel con errores notables que no impiden entender; algunas pausas. |
| 2 | Entre 1 y 3. |
| 1 | Entendible solo con esfuerzo; muchas pausas o tarea parcial. |
| 0 | Sin respuesta, fuera de tema, en español, o ininteligible. |

Reglas: se evalúa contra el **nivel del examen**, no contra un nativo. Un error repetido solo cuenta una vez en `gv`. Si solo hay transcripción del navegador (sin audio) no se evalúa `pron` y se renormalizan los pesos (hoy ya se informa "do not judge pronunciation", `examAi.ts:100`).

### 2.5 Diseño del writing

| | Tarea checkpoint | Palabras | Modelo | Puntos de contenido |
|---|---|---|---|---|
| A1 | Mensaje o correo corto a un amigo | 25–45 | Key P6 / Movers | 3 puntos |
| A2 | Correo (o historia corta) | 35–45 (acepta hasta 60) | Key P6 y P7 | 3 puntos |
| B1 | Correo respondiendo a un mensaje | 90–110 (acepta 80–130) | B1 P1 | 4 puntos |

Finales: dos tareas (ver 2.3). El checkpoint alterna entre correo e historia/artículo a lo largo de los 8 checkpoints (p. ej. CP impares = correo, CP pares = historia corta o descripción), para practicar más géneros.

**Rúbrica de writing (0–5 por criterio, 25 % cada una)**: `content` (cubre los puntos pedidos), `communicative` (tono y formato adecuados: saludo, cierre, registro), `organisation` (conectores del nivel, orden), `language` (gramática y vocabulario de las unidades cubiertas). Puntaje = suma / 20 × 100. Penalización por longitud: menos de 70 % del mínimo = `content` máximo 2. Un texto vacío, en español o ajeno al tema = 0.

### 2.6 Corrección y nota

- Nota = `toGrade(pct)` = pct × 5 / 100 (ya existe, `exams.ts:109`); aprobado 3,0 (60 %). Sin cambios.
- Se sugiere mostrar al estudiante un **perfil por habilidad** (Listening, Reading, Grammar, Vocabulary, Writing y Speaking por criterio) y dos consejos de práctica; hoy solo muestra el porcentaje por sección.
- Intentos: se conserva el mejor (ya existe, `store/exams.ts`).

---

## 3. Cambios de esquema y de la app

Principio: **solo añadir**, todo opcional. Los exámenes de B2–C2 y Pre-A1 (formato actual) siguen funcionando sin tocar su JSON.

### 3.1 Tipos nuevos en `src/content/exams.ts`

Hoy `Exam` (`:45-61`) tiene `kind: 'midterm' | 'final'` y las secciones planas (`grammar: LibQuestion[]`, `listening.questions`, `speaking.prompts`). Propuesta: un formato **v2** para los exámenes nuevos y una función `normalizeExam()` que convierte el formato antiguo a v2 al cargar (`loadExams`, `:84-93`). Así el UI solo maneja una forma.

```ts
export type ExamKind = 'midterm' | 'checkpoint' | 'final';       // + 'checkpoint'

export interface ExamBase {
  id: string;                    // "a1-cp1" … "a1-cp8", "a1-final"  (levelOfExam :96-101 ya funciona: parte por '-')
  level: ExamLevel;
  kind: ExamKind;
  n: number;                     // checkpoint 1…8; 0 = final
  units: number[];               // [1,2]  (ExamCards :49 usa Math.max(units) → sigue funcionando)
  covers?: [number, number];     // [1,2] explícito para el UI
  after?: number;                // 2 = se muestra tras la unidad 2
  classes?: string;              // "5–6", solo informativo
  title: string;                 // "Checkpoint exam 1 · Units 1–2"
  intro_es: string;
  minutes: number;
  weights?: Partial<Record<ExamSection, number>>;   // por defecto: iguales (comportamiento actual)
}

export interface ExamPart<Q> {
  id: string;                    // "l1", "r2", "g1"…
  type: string;                  // ver 3.2
  title: string;                 // "Part 1 · Listen and choose"
  instructions: string;          // inglés, lo que ve el estudiante
  instructions_es?: string;
  questions: Q[];
}

export interface ListeningPart extends ExamPart<LibQuestion> {
  plays?: number;                // por defecto 2
  clips: { title?: string; speakers: LibTrack['speakers']; lines: { s: number; text: string }[] }[];
  // cada pregunta apunta a su clip con question.clip (por defecto 0)
}
export interface ReadingPart extends ExamPart<LibQuestion> {
  text?: { title: string; genre: string; paragraphs: string[]; glossary: [string, string][] };
  bank?: string[];               // opciones compartidas (matching, fase 2)
}

export interface SpeakingPart {
  id: string;
  type: 'interview' | 'readAloud' | 'picture' | 'longTurn' | 'roleplay';
  title: string; instructions: string; instructions_es?: string;
  prepSeconds: number;           // 0 si no hay preparación
  seconds: number;               // tope de grabación de la parte
  weight: number;                // dentro de speaking, suma 100
  questions?: { text: string; seconds: number }[];                 // interview
  text?: string;                                                   // readAloud
  images?: string[]; scope?: string; prompts?: string[];           // picture/longTurn: claves de vocabArt
  topic?: string; bullets?: string[];                              // longTurn
  situation?: string;
  turns?: { say?: string; kind: 'answer' | 'ask'; cue?: string; expect?: string; reply?: string; seconds: number }[]; // roleplay
  tips?: string[]; model_es?: string;
}

export interface WritingTask {
  id: string; prompt: string; prompt_es: string; genre_es: string;
  contentPoints: string[];       // los 3–4 puntos obligatorios (Cambridge)
  minWords: number; maxWords: number; criteria: string[]; model: string;
}

export interface ExamV2 extends ExamBase {
  version: 2;
  listening: { parts: ListeningPart[] };
  reading: { parts: ReadingPart[] };
  grammar: { parts: ExamPart<LibQuestion>[] };
  vocabulary: { parts: ExamPart<LibQuestion>[] };
  writing: { tasks: WritingTask[] };
  speaking: { parts: SpeakingPart[] };
}
```

El `Exam` actual pasa a llamarse `ExamLegacy`; `Exam = ExamLegacy | ExamV2`; `loadExams()` devuelve siempre `ExamV2[]` tras `normalizeExam` (legacy: 1 parte por sección; `speaking.prompts` → 1 parte `longTurn` por prompt; los pesos por defecto = iguales).

Otras constantes: `EXAM_SECTION_WEIGHTS` (los de §2.1), `examLabel(e)` ("Checkpoint exam 3" / "Final exam" / "Parcial 2" para legacy) para no repetir el ternario de `ExamPage.tsx:179` y `:247`.

### 3.2 Tipos de pregunta nuevos o ampliados (`src/content/library.ts:11-14`)

Todos opcionales sobre `LibQuestion`; los datos actuales no cambian.

| Cambio | Para qué | Ejemplo |
|---|---|---|
| `notice?: { text: string; style?: 'sign' \| 'message' \| 'label' }` en `mc` | **Read & select**: se muestra el aviso en una tarjeta con aspecto de cartel o mensaje y la pregunta "What does it say?" | `{"type":"mc","notice":{"text":"LIBRARY: Open until 6 p.m. on Fridays.","style":"sign"},...}` |
| `image?: string` en `mc`/`gap` (clave de `vocabArt`) | Pregunta con dibujo ("What is her job?") | `"image":"teacher"` |
| `optionImages?: string[]` en `mc` | Opciones en dibujo (listen & select de Key P1 y Starters) | `["mother","sister","grandmother"]`; `options` sigue siendo el texto accesible (alt/respuesta) |
| `clip?: number` | En listening, a qué clip pertenece | `"clip": 2` |
| `type: 'match'` (fase 2, opcional) | Matching de Key/B1 (personas ↔ textos) con `part.bank` | `{"type":"match","q":"Ana wants a cheap hotel.","answer":3}` |
| TF con `NG` en B1 | `right / wrong / doesn't say` ya existe como `tf` con `NG` | sin cambio |

`grade()` (`QuestionSet.tsx:43-69`) y `rightAnswer()` (`:71-72`) no cambian para `notice`, `image`, `optionImages` ni `clip` (solo el render). `match` necesita un caso nuevo (igual a `mc`). `KIND_TITLE` (`:15-24`) no cambia.

### 3.3 Cambios de IA (`src/lib/examAi.ts`)

- `ExamMark` (`:10-18`) añade `bands?: Record<string, number>` (0–5 por criterio).
- `SHAPE` (`:58`) y `RUBRIC` (`:60-62`) se sustituyen por rúbricas por tarea: la IA devuelve **solo bandas 0–5**, `summary`, `corrections` y `transcript`; el código calcula `score` (§2.4–2.5). Hoy la IA da el score total con pesos fijos (30/30/25/15).
- `markWriting` (`:64-78`): recibir `contentPoints` y el nivel; devolver bandas `content, communicative, organisation, language`.
- `markSpeaking` (`:80-106`): recibir `part` (tipo, texto de la tarjeta, preguntas/turnos, segundos) y devolver bandas de los criterios que aplican a esa parte. El prompt dice qué parte es (p. ej. "readAloud: judge only pronunciation and reading fluency; the text was given").
- **Coste**: un checkpoint pasa de 4 llamadas a la IA (1 writing + 3 speaking) a 6 (1 + 5). Opción recomendada: una sola llamada de speaking con las 5 grabaciones (`inline_data` múltiples) que devuelve un arreglo de bandas. [SUPUESTO: depende del límite de audio y tokens de la función `gemini`.]
- `markMarkdown` (`:117-125`): mostrar las bandas ("Grammar & Vocabulary 4/5 · Pronunciation 3/5 …").

### 3.4 Componentes de interfaz

| Archivo | Cambio |
|---|---|
| `src/content/exams.ts` | Tipos v2, `normalizeExam`, `examLabel`, pesos (ver 3.1). Actualizar el comentario de cabecera `:1-6` ("un parcial cada cuatro unidades"). |
| `src/features/exams/ExamPage.tsx` | **El más grande.** (a) `Draft` y `blankDraft` (`:28-44`) pasan a respuestas por parte y `plays` por parte. (b) `MAX_PLAYS` (`:26`, `:203`, `:395`, `:426`) se lee de `part.plays`. (c) Listening/Reading (`:275-286`) recorren `parts` con su `instructions` y su texto o clips. (d) Speaking (`:291-305`, `SpeakingPrompt :507`) pasa a un **asistente por partes** con cuenta regresiva de preparación, voz del examinador, barra de tiempo y una grabación por parte (`takes[]` por parte). (e) `submit` (`:120-171`): `objectiveScore` por sección sumando partes; el promedio simple de `:157-158` pasa a **promedio ponderado** con `exam.weights`; `sections.speaking` = promedio ponderado de las 5 partes. (f) La introducción (`:179`, `:190-206`) cambia el texto "Each skill is worth the same (1/6)" por la tabla de pesos y muestra "Units 1–2". (g) `sectionSize` (`:358-373`) cuenta ítems de todas las partes y dice "5 speaking parts". (h) Eyebrow (`:179`, `:247`) usa `examLabel`. (i) `Results` (`:622`) muestra bandas. (j) `sendToTeacher` (`:740`) incluye bandas y la parte del speaking. |
| `src/components/learning/QuestionSet.tsx` | Render de `notice`, `image` y `optionImages` (usar `vocabArt()` de `src/content/vocabArt.ts:196`). `QuestionList` ya recibe `questions[]` por parte. `KIND_TITLE` sin cambios. |
| `src/features/exams/ExamCards.tsx` | `useLevelExams` (`:42-51`) **funciona sin cambios** (agrupa por `Math.max(...e.units)`: [1,2] → unidad 2). `ExamRow` (`:10-40`): el subtítulo (`:27-29`) debería decir "Units 1–2 · … · 65 min". |
| `src/features/learn/LevelPage.tsx` | `:56` el texto `midterm every 4 units` pasa a ser condicional: para A1, A2 y B1 → `Checkpoint exam every 2 units`; para B2–C2 → sin cambios. Las filas (`:59`, `:86`, `:96`) ya funcionan. |
| `src/features/foundations/FoundationsPage.tsx:97` | Pre-A1 **no cambia** (sigue con "midterm"). |
| `src/features/teacher/WorkList.tsx:46` | La expresión regular `(m(\d)|final)` debe aceptar `cp(\d)` y mostrar "Checkpoint N" (se mantiene `m\d` para entregas viejas). |
| `src/store/exams.ts:10-16` | `ExamResult` añade `bands?` opcional (los resultados guardados no se rompen). |

Datos y migración: se **reemplazan** `exams-a1.json`, `exams-a2.json`, `exams-b1.json` (ids `a1-cp1…cp8` y `a1-final`; ya no existen `a1-m1…m4`). Los resultados antiguos con id `a1-m1` quedan huérfanos en `localStorage` y en `WorkList` (se siguen mostrando como "Parcial N" gracias a la regex). El final conserva su id. [SUPUESTO: no se migran notas antiguas.]

---

## 4. Guía para quienes redactan el contenido

### 4.1 Mezcla de ítems por checkpoint

Ver tabla de §2.2. Cada checkpoint se escribe **una sola vez por nivel y par de unidades** (24 checkpoints + 3 finales). Orden de trabajo: A1 (CP1 de ejemplo en §5), corrección por `corrector-evaluador-ingles`, luego A2 y B1.

### 4.2 Cómo sacar contenido de las 2 unidades (y reciclar)

1. Abrir `src/content/generated/level-<nivel>.json` y copiar de **las 2 unidades**: `vocab[].term`, `vocab[].examples`, `grammar[].name` / `short` / `rule`, `speaking[]`, `writing`.
2. **Reparto**: cada unidad aporta 40–60 % de los ítems de grammar y vocabulary. Anotar de qué unidad viene cada ítem en una hoja de trabajo (no en el JSON).
3. **Reciclaje**: hasta **10 %** de los ítems objetivos puede recuperar contenido de unidades anteriores (solo en CP2–CP8). El CP1 no recicla. Las preguntas de la cabecera `Pre-A1` básica (números, días, saludos, familia, colores) siempre se permiten.
4. **Prohibido** usar gramática de unidades posteriores. Ejemplo A1 CP1: nada de comparativos, pasado ni *can*. Se permiten "have/has" y "like" porque aparecen en los ejemplos de las unidades.
5. Los textos de lectura y audio solo usan el vocabulario de las unidades cubiertas, Pre-A1 y a lo sumo **5 %** de palabras nuevas explicadas en `glossary` (A1) o **8 %** (A2/B1). Palabras de identidad culturales (Pasto, Manizales) se permiten; nada que requiera conocer cultura anglosajona en A1–A2.
6. **Escritura y speaking**: el `criteria` y las `bullets` mencionan las estructuras de las unidades (p. ej. "use at + time").

### 4.3 Límites CEFR

| | A1 | A2 | B1 |
|---|---|---|---|
| Frases | ≤ 12 palabras (promedio 7) | ≤ 16 (prom. 10) | ≤ 22 |
| Texto R3 | 80–120 palabras | 150–200 | 220–300 |
| Clip de L1 | 15–30 palabras | 20–40 | 30–50 |
| Diálogo L3 | 90–130 palabras | 150–200 | 200–260 |
| Aviso R1 | ≤ 25 palabras | ≤ 35 | ≤ 45 |
| Velocidad del audio | lenta y clara | natural-clara | natural |
| Tiempos verbales | los de las unidades cubiertas | ídem | ídem |
| Léxico | lista de las unidades + Pre-A1 | ídem + A1 | ídem + A2 |

### 4.4 Reglas de distractores y calidad

- **Una sola respuesta correcta**, verificada por un segundo lector. Prohibido "all of the above".
- Distractores **plausibles y claramente incorrectos**: los tres tipos de error típicos del hispanohablante (calcos: `I have 20 years`, orden de pregunta, omisión del sujeto/auxiliar) y confusiones de léxico (`wake up / get up`, `make / do`, `say / tell`). Nunca un distractor que también sea gramaticalmente posible.
- En comprensión, los distractores se basan en información del texto/audio que **aparece** pero no responde (p. ej. otra hora mencionada), no en información inventada.
- **Posición de la clave variada**: en cada parte, ninguna letra más de 40 %.
- **Sin pistas lingüísticas** en el enunciado (a/an ante el hueco, concordancia que delate la respuesta), salvo que sea parte del contenido evaluado.
- **Gap abierto**: una sola palabra; `accept[]` lista todas las variantes razonables (contracciones, mayúsculas, "7", "seven"). Evitar huecos con varias respuestas válidas no previstas.
- **tf/ng**: ≥ 30 % falsos; `NG` solo en B1 y solo si el texto realmente no lo dice.
- Cada ítem lleva `explain_es` de una línea que cita la regla o el fragmento.
- Sin contenido ofensivo, sin política ni temas sensibles; ejemplos escolares neutros.
- Imágenes: usar solo claves existentes en `vocabArt` (ver 4.5).
- Ítems de *listening*: la información clave se dice **una vez** y no se repite literal en el audio; los números/horas se dicen en palabras (no leer "6:30" como "six three zero").

### 4.5 Imágenes

- Las claves válidas están en `src/content/vocabArt.ts:11-30` (family, shops, animals, food, adjectives, body, clothes, feelings, house, jobs, travel, verbs, city, health, weather, problems…) y en `public/visuals/vocab/art-map.js`. Se resuelven con `vocabArt(key, scope)`; usar `scope` si la palabra es ambigua (`fish` verbo/animal).
- **Un dibujo = una palabra clara.** No pedir al estudiante que "describa lo que hace" un dibujo de objeto aislado. En S3 se muestran 4–6 dibujos relacionados (collage) y se pide nombrar y decir algo de cada uno.
- Ninguna pregunta debe depender de una palabra que no tiene dibujo: el script de auditoría valida que cada `image`/`optionImages`/`images` exista en `VOCAB_ART`. Los dibujos son de palabras sueltas; para historias de 3 imágenes (finales) usar 3 claves relacionadas con una situación del nivel (p. ej. `bus`, `school`, `bakery`).
- Revisar visualmente que el dibujo `sister`, `teacher`, `taxi-driver` y los otros usados en el ejemplo no sean ambiguos (puede pasar entre `sister`/`daughter`).

### 4.6 Verificación automática (script a construir en una segunda fase)

`scripts/check-exams.mjs` debe fallar si: ids duplicados; algún campo vacío; `answer` fuera de rango; opciones ≠ 3 o 4 donde corresponde; recuento de ítems distinto del blueprint; clave de imagen inexistente; `weights` ≠ 100; `speaking.parts[].weight` ≠ 100; `units` no coincide con la tabla de §0; texto fuera del rango de palabras de §4.3; palabra que no existe en las unidades cubiertas ni en la lista de reciclaje (aviso, no error).

### 4.7 Plan de trabajo sugerido

1. `codificador-plataforma-y-juegos`: esquema v2, normalización, UI, pesos y rúbricas (la parte de código).
2. `director-contenido-pedagogico`: A1 CP1–CP8 + final → `corrector-evaluador-ingles` → A2 → B1.
3. `auditor-qa-rendimiento`: `check-exams.mjs`, typecheck, prueba de un examen completo con micrófono simulado.

---

## 5. Ejemplo completo: A1 Checkpoint 1 (unidades 1–2)

Material de las unidades (de `level-a1.json`):
- **Unidad 1 "Hello, who are you?"** — gramática: *Verb "to be" + possessive adjectives*; *Wh- and yes/no questions with "to be"*. Vocabulario: name, friend, country, student, nice, family, to be from, married / single, neighbour, job, nickname, single / married.
- **Unidad 2 "My day, my routine"** — gramática: *Present simple wh-questions with do/does*; *Time expressions* (at, around, early, late, until, before, after, on, in). Vocabulario: to wake up, breakfast, always, to finish, weekend, early / late, to get up, usually, to take (a bus / an hour), lunch / dinner, weekday / weekend.

Recuento del ejemplo: Listening 15, Reading 15, Grammar 12, Vocabulary 12 = **54 objetivos**, 1 tarea de writing, 5 partes de speaking.

Notas para el corrector (`corrector-evaluador-ingles`):
- Las imágenes `mother`, `sister`, `grandmother`, `teacher`, `taxi-driver`, `father`, `brother`, `baby`, `grandfather`, `bed`, `bus`, `clock` existen en `vocabArt.ts` (líneas 12, 21, 20, 22). Revisar que el dibujo `sister` no se confunda con `mother`.
- En el listening, los nombres de ciudad (Peru, Mexico) son países de las unidades. `Pasto` y `Cali` aparecen en el material existente.

```json
{
  "id": "a1-cp1",
  "version": 2,
  "level": "A1",
  "kind": "checkpoint",
  "n": 1,
  "units": [1, 2],
  "covers": [1, 2],
  "after": 2,
  "classes": "5–6",
  "title": "Checkpoint exam 1 · Units 1–2",
  "intro_es": "Evalúa las unidades 1 y 2: el verbo to be con adjetivos posesivos, las preguntas con to be, las preguntas del presente simple con do/does y las expresiones de tiempo. Tiene 54 preguntas de escucha, lectura, gramática y vocabulario, una escritura corta y 5 partes de speaking (30 % de la nota).",
  "minutes": 65,
  "weights": { "speaking": 30, "writing": 15, "listening": 15, "reading": 15, "grammar": 15, "vocabulary": 10 },

  "listening": {
    "parts": [
      {
        "id": "l1", "type": "listenSelect", "plays": 2,
        "title": "Part 1 · Listen and choose",
        "instructions": "You will hear five short conversations. Choose the right answer, A, B or C.",
        "instructions_es": "Escucharás 5 conversaciones cortas. Elige la respuesta correcta.",
        "clips": [
          { "speakers": [{ "name": "Paul", "voice": "male", "accent": "uk" }, { "name": "Ana", "voice": "female", "accent": "us" }],
            "lines": [{ "s": 1, "text": "Who is the woman in the photo, Paul?" }, { "s": 0, "text": "That's my mother. Her name is Rosa." }] },
          { "speakers": [{ "name": "Sam", "voice": "male", "accent": "us" }, { "name": "Ana", "voice": "female", "accent": "uk" }],
            "lines": [{ "s": 0, "text": "What's your job, Ana?" }, { "s": 1, "text": "I'm a teacher. I work at a school near here." }] },
          { "speakers": [{ "name": "Mia", "voice": "female", "accent": "us" }, { "name": "Luis", "voice": "male", "accent": "uk" }],
            "lines": [{ "s": 0, "text": "Are you from Mexico, Luis?" }, { "s": 1, "text": "No, I'm from Peru. My wife is from Mexico." }] },
          { "speakers": [{ "name": "Tom", "voice": "male", "accent": "uk" }, { "name": "Eva", "voice": "female", "accent": "us" }],
            "lines": [{ "s": 0, "text": "What time do you get up on weekdays?" }, { "s": 1, "text": "At half past six. On Sundays I get up late." }] },
          { "speakers": [{ "name": "Kim", "voice": "female", "accent": "us" }, { "name": "Dan", "voice": "male", "accent": "uk" }],
            "lines": [{ "s": 0, "text": "Is Mr Lopez your neighbour?" }, { "s": 1, "text": "No, he's my teacher. My neighbour is Mrs Cruz." }] }
        ],
        "questions": [
          { "type": "mc", "clip": 0, "q": "Who is Rosa?", "options": ["mother", "sister", "grandmother"], "optionImages": ["mother", "sister", "grandmother"], "answer": 0, "explain_es": "Paul dice: «That's my mother. Her name is Rosa»." },
          { "type": "mc", "clip": 1, "q": "What is Ana's job?", "options": ["teacher", "doctor", "cook"], "optionImages": ["teacher", "doctor", "cook"], "answer": 0, "explain_es": "Ana dice: «I'm a teacher»." },
          { "type": "mc", "clip": 2, "q": "Where is Luis from?", "options": ["Mexico", "Peru", "Colombia"], "answer": 1, "explain_es": "Luis dice «I'm from Peru». Mexico es de su esposa." },
          { "type": "mc", "clip": 3, "q": "What time does Eva get up on weekdays?", "options": ["6:00", "6:30", "7:30"], "answer": 1, "explain_es": "«Half past six» = 6:30." },
          { "type": "mc", "clip": 4, "q": "Who is Mrs Cruz?", "options": ["a neighbour", "a teacher", "a nurse"], "answer": 0, "explain_es": "Dan dice: «My neighbour is Mrs Cruz». Mr Lopez es el profesor." }
        ]
      },
      {
        "id": "l2", "type": "listenNotes", "plays": 2,
        "title": "Part 2 · Complete the form",
        "instructions": "You will hear a woman at a language school. Write ONE word or number in each gap.",
        "instructions_es": "Escucharás a una mujer en una escuela de idiomas. Escribe UNA palabra o un número en cada espacio.",
        "clips": [
          { "title": "At the school office",
            "speakers": [{ "name": "Receptionist", "voice": "female", "accent": "us" }, { "name": "Marta", "voice": "female", "accent": "uk" }],
            "lines": [
              { "s": 0, "text": "Good morning. What's your name, please?" },
              { "s": 1, "text": "Marta Quintero." },
              { "s": 0, "text": "How do you spell your last name?" },
              { "s": 1, "text": "Q-U-I-N-T-E-R-O." },
              { "s": 0, "text": "Thank you. And where are you from, Marta?" },
              { "s": 1, "text": "I'm from Ecuador." },
              { "s": 0, "text": "What's your job?" },
              { "s": 1, "text": "I'm a nurse." },
              { "s": 0, "text": "What time do you finish work?" },
              { "s": 1, "text": "At half past five. But on Fridays I finish early, at three." },
              { "s": 0, "text": "Good. The classes are on Tuesday and Thursday." }
            ] }
        ],
        "questions": [
          { "type": "gap", "q": "Last name: ___", "answer": "Quintero", "explain_es": "Marta deletrea Q-U-I-N-T-E-R-O." },
          { "type": "gap", "q": "Country: ___", "answer": "Ecuador", "explain_es": "«I'm from Ecuador»." },
          { "type": "gap", "q": "Job: ___", "answer": "nurse", "accept": ["a nurse"], "explain_es": "«I'm a nurse»." },
          { "type": "gap", "q": "Finishes work on weekdays at: ___", "answer": "5:30", "accept": ["5.30", "half past five", "five thirty", "530"], "explain_es": "«At half past five» = 5:30." },
          { "type": "gap", "q": "Finishes work on Fridays at: ___", "answer": "3:00", "accept": ["3", "three", "3.00", "three o'clock", "3 o'clock"], "explain_es": "«On Fridays I finish early, at three»." }
        ]
      },
      {
        "id": "l3", "type": "listenLong", "plays": 2,
        "title": "Part 3 · Listen to Tom and Sofía",
        "instructions": "You will hear two friends talking about a photo. Choose the right answer or say True (T) or False (F).",
        "instructions_es": "Escucharás a dos amigos hablando de una foto. Elige la respuesta correcta o di si es verdadero o falso.",
        "clips": [
          { "title": "A family photo",
            "speakers": [{ "name": "Tom", "voice": "male", "accent": "uk" }, { "name": "Sofía", "voice": "female", "accent": "us" }],
            "lines": [
              { "s": 0, "text": "Hi, Sofía! Is this your family in the photo?" },
              { "s": 1, "text": "Yes, it is. This is my father, Carlos. He's a taxi driver." },
              { "s": 0, "text": "And who is the girl?" },
              { "s": 1, "text": "She's my sister, Lucía. She's a student, like me." },
              { "s": 0, "text": "Where are your parents from?" },
              { "s": 1, "text": "My mother is from Cali, but my father is from Pasto." },
              { "s": 0, "text": "Nice! What time do you get up on weekdays?" },
              { "s": 1, "text": "I wake up at six, but I usually get up at six thirty. I always have breakfast with my sister." },
              { "s": 0, "text": "And at the weekend?" },
              { "s": 1, "text": "At the weekend I get up late, at nine." }
            ] }
        ],
        "questions": [
          { "type": "mc", "q": "What is Sofía's father's job?", "options": ["taxi driver", "teacher", "doctor"], "answer": 0, "explain_es": "«He's a taxi driver»." },
          { "type": "tf", "q": "Lucía is a teacher.", "answer": "F", "explain_es": "Falso. Lucía es estudiante." },
          { "type": "mc", "q": "Where is Sofía's mother from?", "options": ["Cali", "Pasto", "Bogotá"], "answer": 0, "explain_es": "«My mother is from Cali»; el padre es de Pasto." },
          { "type": "mc", "q": "What time does Sofía get up on weekdays?", "options": ["at six", "at six thirty", "at nine"], "answer": 1, "explain_es": "Se despierta a las seis (wake up), pero se levanta a las seis y media (get up)." },
          { "type": "tf", "q": "At the weekend, Sofía gets up early.", "answer": "F", "explain_es": "Falso. «I get up late, at nine»." }
        ]
      }
    ]
  },

  "reading": {
    "parts": [
      {
        "id": "r1", "type": "readSelect",
        "title": "Part 1 · What does it say?",
        "instructions": "Read the notices and messages. Choose the correct answer, A, B or C.",
        "instructions_es": "Lee los avisos y mensajes. Elige la respuesta correcta.",
        "questions": [
          { "type": "mc", "notice": { "text": "NEW STUDENTS: Please see Ms Ruiz in Room 4 before 9 a.m.", "style": "sign" }, "q": "What must new students do?", "options": ["Go to Room 4 before nine.", "Meet Ms Ruiz at nine.", "Wait in the café."], "answer": 0, "explain_es": "«Before 9 a.m.» = antes de las nueve; deben ir a la sala 4." },
          { "type": "mc", "notice": { "text": "CAFÉ: Open on weekdays from 7:00 to 5:00. Closed at the weekend.", "style": "sign" }, "q": "When can you go to the café?", "options": ["On Saturday.", "On Monday at 8:00.", "On Sunday at 7:00."], "answer": 1, "explain_es": "Abre de lunes a viernes; sábado y domingo cierra." },
          { "type": "mc", "notice": { "text": "Hi Dad. I'm at lunch with my friend Camila. I finish class at 2. See you at home!", "style": "message" }, "q": "Where is the writer now?", "options": ["At home.", "At lunch.", "In class."], "answer": 1, "explain_es": "«I'm at lunch». La clase termina a las 2." },
          { "type": "mc", "notice": { "text": "LIBRARY: Open until 6 p.m. on Fridays.", "style": "sign" }, "q": "What does the notice say?", "options": ["The library closes at six on Fridays.", "The library opens at six on Fridays.", "The library is closed on Fridays."], "answer": 0, "explain_es": "«Until 6 p.m.» = hasta las 6 de la tarde." },
          { "type": "mc", "notice": { "text": "Hello! My name is JORGE. Call me «Jorgito».", "style": "label" }, "q": "What do Jorge's friends call him?", "options": ["Jorge", "Jorgito", "Mr Jorge"], "answer": 1, "explain_es": "Jorgito es su apodo (nickname)." }
        ]
      },
      {
        "id": "r2", "type": "clozeMc",
        "title": "Part 2 · Complete the email",
        "instructions": "Read the email. Choose the correct word for each gap.",
        "instructions_es": "Lee el correo. Elige la palabra correcta para cada espacio.",
        "text": {
          "title": "A message from Mariana", "genre": "email",
          "paragraphs": [
            "Hi Sam,",
            "My name (1) ___ Mariana. I (2) ___ from Cali, but now I live in Medellín. (3) ___ job is in a hospital: I'm a nurse. On weekdays I (4) ___ up at six. I have breakfast (5) ___ seven.",
            "Write soon!",
            "Mariana"
          ],
          "glossary": [["live", "vivir"], ["hospital", "hospital"], ["write soon", "escríbeme pronto"]]
        },
        "questions": [
          { "type": "mc", "q": "(1)", "options": ["am", "is", "are"], "answer": 1, "explain_es": "My name is …: con name usamos is." },
          { "type": "mc", "q": "(2)", "options": ["am", "is", "are"], "answer": 0, "explain_es": "Con I usamos am: I am from Cali." },
          { "type": "mc", "q": "(3)", "options": ["My", "Her", "His"], "answer": 0, "explain_es": "Mariana habla de su propio trabajo: my job." },
          { "type": "mc", "q": "(4)", "options": ["get", "gets", "getting"], "answer": 0, "explain_es": "Con I el presente simple no lleva -s: I get up." },
          { "type": "mc", "q": "(5)", "options": ["at", "on", "in"], "answer": 0, "explain_es": "Con horas usamos at: at seven." }
        ]
      },
      {
        "id": "r3", "type": "readExtended",
        "title": "Part 3 · My neighbour",
        "instructions": "Read Hugo's email. Choose the correct answer or say True (T) or False (F).",
        "instructions_es": "Lee el correo de Hugo. Elige la respuesta correcta o di si es verdadero o falso.",
        "text": {
          "title": "My neighbour, Mr Gómez", "genre": "email",
          "paragraphs": [
            "Hi Rachel,",
            "My neighbour is Mr Gómez. He is sixty and he's married. His wife, Elena, is a teacher. They have two children, a son and a daughter.",
            "Mr Gómez is a taxi driver. He gets up very early: he wakes up at four and starts work at five. He usually finishes at two in the afternoon. Then he has lunch at home with his wife. On weekdays they always have dinner at seven.",
            "At the weekend, they visit their daughter. She lives in Armenia. Mr Gómez is a very nice man, and he is my friend too!",
            "Best,",
            "Hugo"
          ],
          "glossary": [["visit", "visitar"], ["son / daughter", "hijo / hija"], ["afternoon", "tarde"]]
        },
        "questions": [
          { "type": "mc", "q": "What is Mr Gómez's job?", "options": ["He is a teacher.", "He is a taxi driver.", "He is a nurse."], "answer": 1, "explain_es": "«Mr Gómez is a taxi driver»." },
          { "type": "tf", "q": "Mrs Gómez is a nurse.", "answer": "F", "explain_es": "Falso. «His wife, Elena, is a teacher»." },
          { "type": "mc", "q": "What time does Mr Gómez start work?", "options": ["At four.", "At five.", "At two."], "answer": 1, "explain_es": "Despierta a las cuatro, empieza a las cinco." },
          { "type": "tf", "q": "Mr Gómez finishes work in the evening.", "answer": "F", "explain_es": "Falso. Termina «at two in the afternoon»." },
          { "type": "mc", "q": "When do they visit their daughter?", "options": ["On weekdays.", "At the weekend.", "Every night."], "answer": 1, "explain_es": "«At the weekend, they visit their daughter»." }
        ]
      }
    ]
  },

  "grammar": {
    "parts": [
      {
        "id": "g1", "type": "useOfEnglish",
        "title": "Part 1 · Grammar",
        "instructions": "Choose, write or correct. Use the grammar of Units 1 and 2.",
        "instructions_es": "Elige, escribe o corrige. Usa la gramática de las unidades 1 y 2.",
        "questions": [
          { "type": "mc", "q": "My sister ___ a student.", "options": ["am", "is", "are"], "answer": 1, "explain_es": "Con he/she/it (my sister) usamos is." },
          { "type": "mc", "q": "We are from Colombia. ___ house is in Cali.", "options": ["Our", "My", "Her", "His"], "answer": 0, "explain_es": "El sujeto es we, así que el posesivo es our." },
          { "type": "mc", "q": "___ is your teacher? — Mr Brown.", "options": ["Who", "Where", "What"], "answer": 0, "explain_es": "Preguntamos por una persona: Who." },
          { "type": "mc", "q": "Where ___ your brother work?", "options": ["do", "does", "is"], "answer": 1, "explain_es": "Con he/she/it el auxiliar es does." },
          { "type": "mc", "q": "She ___ lunch at one.", "options": ["have", "has", "haves"], "answer": 1, "explain_es": "Con she, have cambia a has." },
          { "type": "mc", "q": "I start work ___ eight ___ the morning.", "options": ["at / in", "in / at", "on / in"], "answer": 0, "explain_es": "Hora → at; parte del día → in the morning." },
          { "type": "gap", "q": "Hello! I ___ Pablo. Nice to meet you.", "answer": "am", "explain_es": "Con I usamos am." },
          { "type": "gap", "q": "What time ___ you finish work?", "answer": "do", "explain_es": "Con you el auxiliar es do." },
          { "type": "gap", "q": "Carlos is my brother. ___ wife is a doctor.", "answer": "His", "accept": ["his"], "explain_es": "El dueño es Carlos (he): his." },
          { "type": "error", "q": "Where you are from?", "answer": "Where are you from?", "explain_es": "En una pregunta con to be, el verbo va antes del sujeto: are you." },
          { "type": "order", "q": "does / what / start / time / class / your / ?", "answer": "What time does your class start?", "explain_es": "Wh + auxiliar + sujeto + verbo: What time does your class start?" },
          { "type": "transform", "q": "Write a question with the word in brackets: She works in a bank. (Where)", "answer": "Where does she work?", "accept": ["Where does she work"], "explain_es": "Where + does + sujeto + verbo base." }
        ]
      }
    ]
  },

  "vocabulary": {
    "parts": [
      {
        "id": "v1", "type": "vocabMixed",
        "title": "Part 1 · Words",
        "instructions": "Look, read and choose or write the word.",
        "instructions_es": "Mira, lee y elige o escribe la palabra.",
        "questions": [
          { "type": "mc", "image": "sister", "q": "She is my ___.", "options": ["sister", "brother", "father"], "answer": 0, "explain_es": "El dibujo muestra a una hermana (sister)." },
          { "type": "mc", "image": "teacher", "q": "What is her job?", "options": ["She is a teacher.", "She is a nurse.", "She is a cook."], "answer": 0, "explain_es": "El dibujo es una profesora." },
          { "type": "gap", "image": "taxi-driver", "q": "He is a taxi ___.", "answer": "driver", "explain_es": "Taxi driver = taxista." },
          { "type": "mc", "q": "Monday to Friday are the ___.", "options": ["weekend", "weekdays", "lunch"], "answer": 1, "explain_es": "Weekdays = días entre semana." },
          { "type": "mc", "q": "I wake up at six, but I ___ up at six thirty.", "options": ["get", "take", "have"], "answer": 0, "explain_es": "Wake up = abrir los ojos; get up = levantarse." },
          { "type": "mc", "q": "My ___ lives in the house next to mine.", "options": ["neighbour", "nickname", "country"], "answer": 0, "explain_es": "Neighbour = vecino." },
          { "type": "mc", "q": "Maria is not married. She is ___.", "options": ["single", "early", "late"], "answer": 0, "explain_es": "Single = soltero/a." },
          { "type": "mc", "q": "I always have ___ at one o'clock in the afternoon.", "options": ["lunch", "breakfast", "dinner"], "answer": 0, "explain_es": "Lunch es la comida del mediodía." },
          { "type": "gap", "q": "My bus is slow. It ___ an hour to get to school.", "answer": "takes", "explain_es": "It takes + tiempo = demora." },
          { "type": "gap", "q": "I'm from Colombia. Colombia is my ___.", "answer": "country", "explain_es": "Country = país." },
          { "type": "mc", "q": "Which word is NOT a meal?", "options": ["lunch", "early", "dinner"], "answer": 1, "explain_es": "Early = temprano (adverbio); lunch y dinner son comidas." },
          { "type": "mc", "q": "My name is Alexander, but my ___ is Alex.", "options": ["nickname", "neighbour", "family"], "answer": 0, "explain_es": "Nickname = apodo." }
        ]
      }
    ]
  },

  "writing": {
    "tasks": [
      {
        "id": "w1",
        "prompt": "You have a new friend in your online English class. Write a message to your friend. Say: 1) your name and where you are from; 2) one person in your family and his or her job; 3) what time you get up on weekdays.",
        "prompt_es": "Tienes una nueva amiga o amigo en tu clase de inglés en línea. Escríbele un mensaje: 1) tu nombre y de dónde eres; 2) una persona de tu familia y su trabajo; 3) a qué hora te levantas entre semana.",
        "genre_es": "Mensaje informal",
        "contentPoints": ["name and country", "one family member and his/her job", "time you get up on weekdays"],
        "minWords": 25,
        "maxWords": 45,
        "criteria": [
          "Answer the three points.",
          "Use am / is / are and my, his, her.",
          "Use at + a time (at six, at half past six).",
          "Start with Hi … and finish with your name."
        ],
        "model": "Hi Anna,\nMy name is Daniel and I'm from Bucaramanga. My brother is a nurse. His name is Jorge. On weekdays I get up at six thirty and I have breakfast at seven.\nBye,\nDaniel"
      }
    ]
  },

  "speaking": {
    "parts": [
      {
        "id": "s1", "type": "interview", "weight": 15, "prepSeconds": 0, "seconds": 60,
        "title": "Part 1 · Questions about you",
        "instructions": "Listen to each question and answer it. You have about 12 seconds for each answer.",
        "instructions_es": "Escucha cada pregunta y respóndela. Tienes unos 12 segundos por respuesta.",
        "questions": [
          { "text": "What's your name? How do you spell it?", "seconds": 12 },
          { "text": "Where are you from?", "seconds": 12 },
          { "text": "Who is in your family?", "seconds": 12 },
          { "text": "What time do you get up on weekdays?", "seconds": 12 }
        ],
        "tips": ["My name is … It's spelled …", "I'm from …", "I get up at …"]
      },
      {
        "id": "s2", "type": "readAloud", "weight": 10, "prepSeconds": 20, "seconds": 30,
        "title": "Part 2 · Read aloud",
        "instructions": "Read the text out loud. Speak clearly. You have 20 seconds to read it silently first.",
        "instructions_es": "Lee el texto en voz alta con claridad. Primero tienes 20 segundos para leerlo en silencio.",
        "text": "My name is Carla and I am from Cali. My brother is a student. He gets up at seven on weekdays. At the weekend, he gets up late."
      },
      {
        "id": "s3", "type": "picture", "weight": 20, "prepSeconds": 15, "seconds": 30,
        "title": "Part 3 · Talk about the pictures",
        "instructions": "Look at the pictures. Say who the people are. Then tell me about one person in your family.",
        "instructions_es": "Mira los dibujos. Di quiénes son las personas. Después cuéntame de una persona de tu familia.",
        "images": ["mother", "father", "brother", "sister", "baby", "grandfather"],
        "scope": "family",
        "prompts": ["Who are these people?", "Tell me about one person in your family: name, job, where he or she is from."],
        "tips": ["This is a … / These are …", "My … is …", "He / She is from …"]
      },
      {
        "id": "s4", "type": "longTurn", "weight": 25, "prepSeconds": 30, "seconds": 45,
        "title": "Part 4 · My day",
        "instructions": "Talk about your usual weekday. Use the pictures and the three points. You have 30 seconds to think.",
        "instructions_es": "Habla de tu día normal entre semana. Usa los dibujos y los tres puntos. Tienes 30 segundos para pensar.",
        "topic": "My usual weekday",
        "bullets": ["What time do you wake up and get up?", "What do you have for breakfast?", "How do you go to school or work, and how long does it take?"],
        "images": ["bed", "bus", "clock"],
        "tips": ["I wake up at … and I get up at …", "I always have …", "I take the bus. It takes … minutes."]
      },
      {
        "id": "s5", "type": "roleplay", "weight": 30, "prepSeconds": 10, "seconds": 60,
        "title": "Part 5 · At the school office",
        "instructions": "You are at the office of a language school. The receptionist asks you questions. Sometimes YOU must ask a question. Use the words on the card.",
        "instructions_es": "Estás en la oficina de una escuela de idiomas. La recepcionista te hace preguntas. A veces TÚ debes preguntar. Usa las palabras de la tarjeta.",
        "situation": "Language school office. The examiner is the receptionist.",
        "turns": [
          { "say": "Good morning! What's your name?", "kind": "answer", "seconds": 12, "expect": "My name is …" },
          { "say": "Where are you from?", "kind": "answer", "seconds": 12, "expect": "I'm from …" },
          { "kind": "ask", "cue": "time / English class", "expect": "What time is the English class?", "reply": "It's at six in the evening.", "seconds": 12 },
          { "kind": "ask", "cue": "your teacher / name", "expect": "What is your teacher's name?", "reply": "Her name is Ms Torres.", "seconds": 12 },
          { "say": "Do you work or study?", "kind": "answer", "seconds": 12, "expect": "I'm a … / I study …" }
        ],
        "tips": ["What time …?", "What is … name?"]
      }
    ]
  }
}
```

Comprobación del ejemplo (manual, el script de §4.6 la hará automática):
- Ítems objetivos: L 5 + 5 + 5 = 15; R 5 + 5 + 5 = 15; G 12; V 12 → **54**.
- Pesos: sections 30 + 15 + 15 + 15 + 15 + 10 = 100; partes de speaking 15 + 10 + 20 + 25 + 30 = 100.
- Clave de respuesta por posición (mc): variada (0, 1 y 2 aparecen en cada parte; en L1 hay dos 0 seguidos que el corrector puede reordenar).
- Gramática y vocabulario solo de las unidades 1 y 2: sin comparativos, pasado, *can*, *would*; `like` y `have/has` solo aparecen como en los ejemplos de las unidades.

---

## 6. Preguntas abiertas para la profesora

1. ¿Puede enviar un examen real de Smart Academia de Idiomas para ajustar los pesos y tipos de ítem (ver §1.5)?
2. ¿Aprueba 30 % para speaking y 3,0 como mínimo? ¿Debe haber un mínimo en speaking para aprobar?
3. ¿El speaking puede hacerse en otra sesión que el resto del examen?
4. ¿Se descartan los resultados de los parciales antiguos (`a1-m1…`) o hay que migrarlos?
5. ¿Pre-A1 se mantiene con parcial cada 4 unidades, o también pasa a checkpoint (aquí no se tocó)?
6. Cantidad de llamadas a la IA por intento (6 en vez de 4): ¿hay límite de cuota o se agrupa el speaking en una sola llamada (§3.3)?
7. Los dibujos de `vocabArt` ¿son aceptables como "fotos" en S3, o prefieren que se encarguen ilustraciones nuevas por escena?
