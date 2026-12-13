# Respaldos de la base de datos

Cada día a las 3:00 a. m. (hora de Bogotá) GitHub Actions saca una copia de la base de Supabase
(cuentas, clases, progreso, entregas, tareas, tableros, estadísticas), la cifra con AES-256 y la guarda
30 días como archivo del flujo **DB backup**. Es gratis: GitHub Actions no cobra en repositorios públicos.

El plan gratuito de Supabase no guarda copias que tú puedas descargar; este flujo cubre ese hueco.
No incluye los archivos subidos a Storage (portafolio de alumnos y audios de la biblioteca), solo sus
registros en la base.

## Activarlo (una vez, unos 5 minutos)

1. **Clave de la base.** Supabase → tu proyecto → botón **Connect** → pestaña **Connection string** →
   **Session pooler**. Copia la cadena y cambia `[YOUR-PASSWORD]` por la contraseña de la base
   (si no la recuerdas: Project Settings → Database → Reset database password; la app no la usa).
2. **Frase para cifrar.** Inventa una frase larga (por ejemplo cinco palabras al azar) y **guárdala en un
   lugar seguro**. Sin ella los respaldos no se pueden abrir, y nadie la puede recuperar.
3. GitHub → repositorio **ECYR-English** → **Settings** → **Secrets and variables** → **Actions** →
   **New repository secret**, dos veces:
   - `SUPABASE_DB_URL` = la cadena del paso 1.
   - `BACKUP_PASSPHRASE` = la frase del paso 2.
4. Pruébalo: pestaña **Actions** → **DB backup** → **Run workflow**. En 2 o 3 minutos debe terminar en
   verde con un archivo `ecyr-db-AAAA-MM-DD` abajo, en **Artifacts**.

Mientras no estén los dos secretos, el flujo termina sin hacer nada y deja un aviso amarillo.

## Restaurar

Se restaura en un proyecto **nuevo** de Supabase (no encima del actual), y luego se apunta la app a él.

1. Descarga el archivo desde Actions → DB backup → la ejecución del día → Artifacts. Llega como `.zip`;
   adentro está `ecyr-db-AAAA-MM-DD.tar.gz.gpg`.
2. Descífralo (necesitas `gpg`; en Windows viene con Gpg4win):

   ```bash
   gpg -d ecyr-db-AAAA-MM-DD.tar.gz.gpg | tar -xzf -
   ```

   Pide la frase. Salen `roles.sql`, `schema.sql` y `data.sql`.
3. Crea un proyecto nuevo en Supabase y copia su cadena de conexión (Session pooler). Luego, con `psql`:

   ```bash
   psql --single-transaction --variable ON_ERROR_STOP=1 \
     --file roles.sql --file schema.sql \
     --command 'SET session_replication_role = replica' \
     --file data.sql \
     --dbname "postgresql://postgres.<ref-nuevo>:<contraseña>@<host>:5432/postgres"
   ```

4. En Vercel cambia `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` por los del proyecto nuevo y vuelve a
   publicar. Vuelve a crear los secretos de las Edge Functions (`GEMINI_API_KEY`, etc.) y a publicarlas.

Si algún día lo necesitas, Claude puede hacer estos pasos contigo.
