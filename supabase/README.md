# Backend (Supabase)

Un solo proyecto de Supabase para toda la plataforma: **ECYR English** y el
**IELTS Simulator** integrado (`src/features/ielts`) comparten usuarios, perfiles,
clases, sesión y el mismo cliente.

## Puesta en marcha en un proyecto nuevo

### 1. Base de datos — una sola pegada

Supabase → **SQL Editor → New query** → pega **todo** [`setup.sql`](setup.sql) → **Run**.

Incluye todas las migraciones en orden y se puede re-ejecutar sin perder datos.
(Si prefieres hacerlo por partes, ejecuta `migrations/01` … `20` **en orden** (no hay `10`):
`05` y de `07` a `20` dependen de la tabla `profiles` que crea `01`.)

> **¿Ya tenías la base creada?** Ejecuta las que te falten de `07_portfolio.sql` a `21_shared_students.sql` (las nuevas: `13_c2_level.sql` a `21_shared_students.sql`)
> (o volver a pegar `setup.sql` completo: es seguro re-ejecutarlo).

| Migración | Qué hace |
|---|---|
| `01_schema.sql` | Perfiles, progreso IELTS, entregas, feedback, tareas, RLS y trigger de alta. *(IELTS)* |
| `02_roles_and_tasks.sql` | Límites de escritura estudiante/docente; `join_class`, `leave_class`, etc. *(IELTS)* |
| `03_history_visibility.sql` | Quién puede leer su propio historial. *(IELTS)* |
| `04_audio_library.sql` | Bucket privado de audios de Listening por clase. *(IELTS)* |
| `05_ecyr_platform.sql` | `learner_state` (progreso sincronizado) y `ai_usage` + `bump_ai_usage()` (límite diario del AI Coach). |
| `06_api_grants.sql` | Permisos explícitos de la Data API (proyectos nuevos no los dan por defecto). |
| `07_portfolio.sql` | **Mis trabajos**: tabla `portfolio_items`, bucket privado `portfolio` (20 MB/archivo) y `review_portfolio_item()` para que el docente comente y califique. |
| `08_migrations_log.sql` | Registro de importaciones y migraciones (desde el IELTS Simulator original o archivos), visible para el docente. |
| `09_assignments.sql` | **Tareas**: `assignments`, destinatarios y estado por estudiante (entregas con archivo, detección automática, retroalimentación con `review_assignment()`). Sin ella, el botón "Asignar tarea" avisa que falta. |
| `11_podcasts.sql` | **Podcasts**: `podcast_quizzes` (preguntas generadas por IA, una vez por episodio y nivel, compartidas) y `podcast_usage`. |
| `12_notes.sql` | **Mis notas**: `student_notes`, privadas (cada cuenta solo ve las suyas; el docente no las ve). |
| `13_c2_level.sql` | **Nivel C2**: amplía las validaciones de nivel de `portfolio_items`, `assignments` y `podcast_quizzes` para aceptar `C2`. |
| `14_submission_reviews.sql` | **Revisión del docente**: `submission_reviews` (comentario general, comentarios sobre frases del texto, nota y, en parciales, notas por habilidad) y `review_submission()`. El estudiante ve en «Mis trabajos» las revisiones que el docente marcó como visibles. |
| `15_teacher_invites.sql` | **Docentes por invitación**: solo la cuenta dueña (`platform_admins`) crea códigos de un solo uso (`teacher_invites`); registrarse como docente exige uno válido. Los estudiantes se registran igual que siempre. Al final del archivo está el SQL para hacerte dueña/dueño. |
| `16_live_boards.sql` | **Muro en vivo**: `live_boards` y `live_board_cards` (Jam, Columnas, Historia). Solo los estudiantes de la clase del docente entran; con los nombres ocultos, el servidor no envía a los estudiantes los nombres de sus compañeros. Todo por funciones; el tiempo real usa canales *broadcast* de Realtime (no hay que activar nada). |
| `17_admin_delete_users.sql` | **Eliminar cuentas** (solo la dueña/dueño): `list_platform_students()` y `admin_delete_user()`. Borra la cuenta y todo lo suyo; los estudiantes de un docente borrado quedan sin clase, no se borran. No permite borrarte a ti ni a otra cuenta administradora. |
| `18_live_boards_v2.sql` | **Muro en vivo v2**: forma y tamaño de cada tarjeta, flechas entre tarjetas (`live_board_links`, mapas mentales) y muros privados (`members`: solo los estudiantes elegidos entran; el resto recibe «no encontrado»). Compatible con la versión anterior de la app. |
| `19_game_cards.sql` | **Cartas de profes**: puntos por carta y por estudiante (`game_card_points`) y registro de partidas para no pagar dos veces. Solo el docente que dirige la partida asigna puntos, a sus estudiantes, con topes. Rangos bronce/plata/oro/diamante. |
| `20_class_wars.sql` | **Class Wars**: sets de preguntas propias del docente (`class_wars_sets`), solo visibles para su dueño, con validación y límites. |
| `21_shared_students.sql` | **Estudiantes compartidos entre docentes**: tabla `teacher_students` (docentes extra de un estudiante), `profiles.shared_pool` y funciones. Solo la administración vincula docentes o abre un estudiante a todos; un docente (que ya tiene código de invitación) añade a su clase los abiertos sin pedir permiso. `is_my_student`, tareas, historial y muros siguen al vínculo. |
| `23_usage_analytics.sql` | **Estadísticas de uso** (solo la dueña/dueño): `usage_events` (la app solo inserta; nadie lee) y funciones `usage_summary`, `usage_daily`, `usage_by_role`, `usage_overview`, `usage_history_baseline` para `/admin/stats`. Sin correos ni textos de alumnos. |
| `24_usage_by_student.sql` | **Estadísticas por estudiante** (solo la dueña/dueño): `usage_students`, `usage_student_detail`, `usage_student_daily`, `usage_student_timeline`, con el docente o contexto de cada evento. |
| `25_class_usage.sql` | **Tiempo de uso de la clase** (pestaña Insights del docente y exportación a Excel): función `class_usage(p_days)` que devuelve, solo para los estudiantes del docente que la llama, minutos de los últimos 7 días, minutos y días activos del periodo y último uso. No cambia tablas ni datos. |
| `26_client_errors.sql` | **Registro de errores** (solo la dueña/dueño): `client_errors` guarda los errores que le salen a la gente en el navegador (la app solo inserta; nadie lee) y `client_errors_summary` los agrupa para `/admin/stats` → Errores. Sin correos ni textos de alumnos. |
| `27_function_hardening.sql` | **Permisos de funciones**: los visitantes sin sesión ya no pueden llamar funciones que requieren sesión, ni los ayudantes internos o de triggers. No toca datos ni políticas. Pruebas: `npm run test:rls`. |
| `28_live_board_freedom.sql` | **Muro en vivo más libre**: tarjetas de hasta 1000 caracteres, tamaños de 60–1200 × 40–1000 en el lienzo y "me gusta" de invitados (`guest_likers`, solo los registra el muro abierto del docente con `like_live_card_guest`). No borra tarjetas. |
| `30_class_wars_reports.sql` | **Historial de reportes de Class Wars**: `class_wars_reports` guarda el reporte de cada partida (qué preguntas falló la clase y quién necesita apoyo). Solo lo ve el docente que la jugó; se conservan los 200 más recientes. No toca datos anteriores. |

`setup.sql` se genera con `npm run db:bundle`; edita siempre `migrations/*`.

### 1b. Hazte dueño de la plataforma (una vez)

Regístrate en la app y luego, en el SQL Editor, con **tu** correo:

```sql
insert into public.platform_admins (user_id)
select id from auth.users where lower(email) = lower('TU_CORREO@ejemplo.com')
on conflict do nothing;
```

Desde ese momento ves **Perfil → Códigos para docentes** (también en la Sala del docente): ahí creas un código para cada docente nuevo
(`DOC-XXXX-XXXX`, un solo uso, vence en los días que elijas), lo copias y se lo envías. Sin código no se puede crear una cuenta docente.
Si tu cuenta aún es de estudiante y está vacía, en Perfil aparece **Convertir en cuenta docente** (a ti no te pide código).

### 2. Autenticación

**Authentication → Sign In / Providers → Email** → desactiva **Confirm email**
(el remitente por defecto solo entrega a correos del equipo y está limitado a
2 correos/hora). Con SMTP propio puedes reactivarlo.

**Authentication → URL Configuration** → *Site URL*: tu dominio de Vercel
(p. ej. `https://ecyr-english.vercel.app`) y añádelo también en *Redirect URLs*.

### 3. Conectar la app

**Project Settings → API**: copia *Project URL* y la clave *publishable/anon*.
En **Vercel → Settings → Environment Variables** (y en `.env` local):

```
VITE_SUPABASE_URL=https://<tu-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_...
```

El simulador IELTS usa el mismo cliente de Supabase que la app, así que con esas
dos variables todo queda en tu proyecto. Vuelve a desplegar tras cambiarlas.
Nunca uses la clave `service_role`/secret en el frontend.

### 4. IA — Edge Functions

```bash
supabase link --project-ref btfncmarxdlortmlfdko
supabase functions deploy gemini --no-verify-jwt   # IELTS Simulator
supabase functions deploy coach  --no-verify-jwt   # AI Coach (texto; la voz la hace /api/tts)
supabase functions deploy podcast --no-verify-jwt  # preguntas de podcasts
supabase secrets set GEMINI_API_KEY=AIza...         # compartida por ambas
# opcionales
supabase secrets set COACH_DAILY_LIMIT=40 COACH_REQUIRE_CLASS=off GEMINI_MODEL=gemini-3.5-flash-lite
supabase secrets set PODCAST_DAILY_LIMIT=10
```

Sin CLI: **Edge Functions → Deploy a new function → Via editor**, nombre exacto
`gemini` / `coach` / `podcast`, pega `functions/<nombre>/index.ts`, y desactiva **Verify JWT**
(las funciones validan la sesión ellas mismas). Luego **Edge Functions → Secrets**
→ `GEMINI_API_KEY`.

La clave de Gemini nunca llega al navegador, y Gemini solo genera **texto**: no
produce audio. `podcast` usa además `SUPABASE_SERVICE_ROLE_KEY`, que Supabase
inyecta solo dentro de las funciones: no hay que configurarla ni ponerla nunca en Vercel.

### 5. Voces naturales — `/api/tts` (Vercel, no Supabase)

Las voces las genera la función de Vercel [`api/tts.ts`](../api/tts.ts) con las
voces neuronales de Microsoft Edge (gratis, sin clave). Cada frase se genera una
vez y luego la sirve el CDN de Vercel a todos. Solo los usuarios con sesión
iniciada pueden generar audios nuevos.

En **Vercel → Settings → Environment Variables** agrega:

```
TTS_SIGNING_SECRET=<cadena larga al azar, p. ej. `openssl rand -hex 32`>
```

No es una clave de Supabase (nunca uses la `service_role` aquí) y no lleva el
prefijo `VITE_`, así que no llega al navegador. La función usa además
`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` (ya configuradas) para comprobar la
sesión. Opcionales: `EDGE_TTS_VERSION` (si Microsoft cambia la versión que exige),
`EDGE_TTS_FORMAT` y `EDGE_TTS_MODE` (`auto` por defecto: primero la lectura en voz alta de
Edge y, si Microsoft rechaza los servidores de Vercel, la vía REST de Azure; o fija `rest` / `ws`). Sin `TTS_SIGNING_SECRET`, la app usa la voz del dispositivo.

Si ya ejecutaste la antigua `10_voice_cache.sql` (voces de Gemini), lo que creó
(el bucket `voice-cache` y `voice_usage`) ya no se usa; puedes dejarlo o borrarlo.

## Errores frecuentes

| Error | Causa / solución |
|---|---|
| `relation "public.profiles" does not exist` | Se ejecutó `05` antes que `01`–`04`. Ejecuta `setup.sql` completo. |
| `permission denied for table …` | Faltan permisos de la Data API → ejecuta `06_api_grants.sql` (incluido en `setup.sql`). |
| El correo de confirmación no llega | Desactiva *Confirm email* (paso 2). |
| `Invalid JWT` al usar el Coach | Desactiva *Verify JWT* en la función. |
