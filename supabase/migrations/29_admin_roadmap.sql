-- =============================================================================
-- ECYR English platform — admin roadmap (owner-only checklist)
-- -----------------------------------------------------------------------------
-- Runs after 28_live_board_freedom.sql. Safe to re-run: re-running never
-- overwrites done_at / updated_at of existing rows.
--
--   * admin_roadmap_items: 42 items in 6 phases. The texts live ONLY here (not in
--     the frontend bundle), so nobody but the platform owner can read them.
--   * RLS: SELECT and UPDATE only when public.is_platform_admin() (same predicate
--     as the error log / usage stats). No INSERT/DELETE for clients; anon has no
--     access at all. Clients can only change done_at (column-level grant).
-- =============================================================================

create table if not exists public.admin_roadmap_items (
  id          int primary key,
  phase       smallint not null,
  phase_name  text not null,
  phase_why   text not null default '',
  position    smallint not null,
  title       text not null,
  detail      text not null default '',
  done_when   text not null default '',
  done_at     date,
  updated_at  timestamptz not null default now()
);

alter table public.admin_roadmap_items enable row level security;

drop policy if exists admin_roadmap_select on public.admin_roadmap_items;
create policy admin_roadmap_select on public.admin_roadmap_items
  for select to authenticated
  using ((select public.is_platform_admin()));

drop policy if exists admin_roadmap_update on public.admin_roadmap_items;
create policy admin_roadmap_update on public.admin_roadmap_items
  for update to authenticated
  using ((select public.is_platform_admin()))
  with check ((select public.is_platform_admin()));

revoke all on public.admin_roadmap_items from public, anon, authenticated;
grant select on public.admin_roadmap_items to authenticated;
grant update (done_at) on public.admin_roadmap_items to authenticated;

create or replace function public.admin_roadmap_touch()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists admin_roadmap_touch on public.admin_roadmap_items;
create trigger admin_roadmap_touch before update on public.admin_roadmap_items
  for each row execute function public.admin_roadmap_touch();

insert into public.admin_roadmap_items (id, phase, phase_name, phase_why, position, title, detail, done_when) values
  (1, 0, 'Cimientos técnicos', 'Sin esto, cada función nueva rompe algo sin que nadie lo note.', 1, 'Pruebas en teléfonos reales', 'Los 10 juegos principales en 3 equipos: Android de gama baja, gama media e iPhone.', '≥ 30 fps en gama baja y ningún cierre en 10 minutos de juego.'),
  (2, 0, 'Cimientos técnicos', 'Sin esto, cada función nueva rompe algo sin que nadie lo note.', 2, 'Métricas de rendimiento en producción', 'Registrar fps, tiempo de carga y tipo de GPU por juego y dispositivo, visibles en el panel de admin.', 'El panel muestra fps p50/p90 por juego y por tipo de equipo.'),
  (3, 0, 'Cimientos técnicos', 'Sin esto, cada función nueva rompe algo sin que nadie lo note.', 3, 'Pruebas de juegos en CI', 'Los scripts test-* (Border Hop, Find Them, Where Is It, Wear Them…) corren en cada push.', 'CI falla si cualquier script de juego falla.'),
  (4, 0, 'Cimientos técnicos', 'Sin esto, cada función nueva rompe algo sin que nadie lo note.', 4, 'Pruebas unitarias con Vitest', 'Cubrir src/lib y src/store, que hoy no tienen pruebas unitarias.', '≥ 60 % de cobertura en lib/ y store/, corriendo en CI.'),
  (5, 0, 'Cimientos técnicos', 'Sin esto, cada función nueva rompe algo sin que nadie lo note.', 5, 'Presupuesto de peso por ruta', 'Un límite de KB por ruta para que ningún juego engorde la carga sin aviso.', 'El build falla si una ruta supera su presupuesto.'),
  (6, 0, 'Cimientos técnicos', 'Sin esto, cada función nueva rompe algo sin que nadie lo note.', 6, 'Alertas del registro de errores', 'Aviso cuando aparece un error nuevo en client_errors o uno existente se dispara.', 'Un error de prueba llega como alerta en menos de 15 minutos.'),
  (7, 0, 'Cimientos técnicos', 'Sin esto, cada función nueva rompe algo sin que nadie lo note.', 7, 'Restauración de respaldo probada', 'Restaurar la base de Supabase en un proyecto de prueba y documentar los pasos.', 'Restauración completa hecha una vez y documentada.'),
  (8, 0, 'Cimientos técnicos', 'Sin esto, cada función nueva rompe algo sin que nadie lo note.', 8, 'Consolidar código duplicado', 'Motor 3D, calidad automática, multijugador por QR, audio y liberación de memoria en src/lib.', 'Cada pieza existe una sola vez y los juegos la importan.'),
  (9, 0, 'Cimientos técnicos', 'Sin esto, cada función nueva rompe algo sin que nadie lo note.', 9, 'Guía de estilo (CONTRIBUTING.md)', 'Convenciones de código, contenido educativo y pruebas.', 'Documento en el repo y enlazado desde CLAUDE.md.'),
  (10, 1, 'Pedagogía', 'Que se aprenda de verdad y se pueda demostrar.', 1, 'Repaso de hoy (repetición espaciada)', 'Con las palabras guardadas y los errores de todos los juegos.', 'Lista diaria de repaso con intervalos que crecen al acertar.'),
  (11, 1, 'Pedagogía', 'Que se aprenda de verdad y se pueda demostrar.', 2, 'Perfil de dominio por habilidad', 'Listening, reading, vocabulario, gramática y speaking por nivel MCER.', 'El estudiante ve su perfil y se actualiza al jugar.'),
  (12, 1, 'Pedagogía', 'Que se aprenda de verdad y se pueda demostrar.', 3, 'Selección adaptativa de preguntas', 'Sube la dificultad al acertar y refuerza al fallar.', 'La tasa de acierto se mantiene entre 70 % y 85 %.'),
  (13, 1, 'Pedagogía', 'Que se aprenda de verdad y se pueda demostrar.', 4, 'Prueba de ubicación', 'Asigna nivel MCER y un plan inicial.', 'En 15 minutos o menos da nivel y ruta recomendada.'),
  (14, 1, 'Pedagogía', 'Que se aprenda de verdad y se pueda demostrar.', 5, 'Speaking evaluado con IA', 'Por criterios: pronunciación, fluidez, gramática y vocabulario.', 'Nota por criterio con un comentario concreto.'),
  (15, 1, 'Pedagogía', 'Que se aprenda de verdad y se pueda demostrar.', 6, 'Retroalimentación explicada', 'Cada error explica por qué, en todos los juegos.', '100 % de las preguntas con explicación.'),
  (16, 1, 'Pedagogía', 'Que se aprenda de verdad y se pueda demostrar.', 7, 'Validación externa y «Reportar pregunta»', 'Revisión por un docente externo, más un botón de reporte con cola de revisión.', 'Botón en todos los juegos y cola visible en admin.'),
  (17, 1, 'Pedagogía', 'Que se aprenda de verdad y se pueda demostrar.', 8, 'Medir el aprendizaje', 'Prueba antes y después de cada unidad.', 'Informe de ganancia por unidad y por grupo.'),
  (18, 1, 'Pedagogía', 'Que se aprenda de verdad y se pueda demostrar.', 9, 'Mapa curricular visible', 'Cada actividad etiquetada con su objetivo MCER.', 'Los docentes filtran actividades por objetivo.'),
  (19, 2, 'Herramientas docentes', 'Lo que hace que un colegio la adopte.', 1, 'Panel docente con alertas', 'Quién no ha practicado, quién se atasca y en qué.', 'Alertas por estudiante y por grupo.'),
  (20, 2, 'Herramientas docentes', 'Lo que hace que un colegio la adopte.', 2, 'Tareas con fecha y nota automática', 'Asignar un juego o lección con fecha límite.', 'La nota llega sola al panel al terminar.'),
  (21, 2, 'Herramientas docentes', 'Lo que hace que un colegio la adopte.', 3, 'Exportar notas a Excel o Sheets', 'Descarga de calificaciones por grupo.', 'Archivo .xlsx por grupo con un clic.'),
  (22, 2, 'Herramientas docentes', 'Lo que hace que un colegio la adopte.', 4, 'Integración con Google Classroom', 'Importar grupos y publicar tareas.', 'Un grupo importado y una tarea publicada de punta a punta.'),
  (23, 2, 'Herramientas docentes', 'Lo que hace que un colegio la adopte.', 5, 'Modo proyector unificado', 'Una sola pantalla de anfitrión para todos los juegos multijugador.', 'Todos los juegos multijugador usan el mismo modo.'),
  (24, 2, 'Herramientas docentes', 'Lo que hace que un colegio la adopte.', 6, 'Banco de contenido del docente', 'Listas propias de vocabulario usables en cualquier juego.', 'Una lista creada funciona en al menos 5 juegos.'),
  (25, 2, 'Herramientas docentes', 'Lo que hace que un colegio la adopte.', 7, 'Planes de clase listos', 'Un plan por unidad con juegos sugeridos y tiempos.', 'Un plan descargable por unidad.'),
  (26, 3, 'Experiencia del estudiante', 'Que vuelvan solos al día siguiente.', 1, 'Rachas, metas y recordatorios', 'Racha diaria, meta semanal y avisos push.', 'Recordatorio push que respeta el horario escolar.'),
  (27, 3, 'Experiencia del estudiante', 'Que vuelvan solos al día siguiente.', 2, 'Progreso, insignias y certificado', 'Avance visible por nivel y certificado MCER al completarlo.', 'Certificado descargable con código de verificación.'),
  (28, 3, 'Experiencia del estudiante', 'Que vuelvan solos al día siguiente.', 3, 'Perfil y logros compartibles', 'Tarjeta de logros para compartir.', 'Enlace público sin datos personales del menor.'),
  (29, 3, 'Experiencia del estudiante', 'Que vuelvan solos al día siguiente.', 4, 'Modo sin conexión real', 'Jugar sin internet y sincronizar después.', 'Una sesión sin red se sincroniza sin perder progreso.'),
  (30, 3, 'Experiencia del estudiante', 'Que vuelvan solos al día siguiente.', 5, 'Accesibilidad WCAG AA', 'Contraste, teclado, lectores de pantalla, más axe-core en CI.', '0 fallos críticos de axe en las rutas principales.'),
  (31, 4, 'Producto y negocio', 'Para que el proyecto se sostenga.', 1, 'Modelo de colegios', 'Instituciones, sedes, docentes y licencias.', 'Un colegio con varios docentes y grupos funcionando.'),
  (32, 4, 'Producto y negocio', 'Para que el proyecto se sostenga.', 2, 'Rol de acudiente', 'Informe semanal del avance del estudiante.', 'Correo semanal con progreso real.'),
  (33, 4, 'Producto y negocio', 'Para que el proyecto se sostenga.', 3, 'Privacidad de menores', 'Ley 1581, consentimiento, borrado y exportación de datos.', 'Flujo de consentimiento y botón de borrado/exportación.'),
  (34, 4, 'Producto y negocio', 'Para que el proyecto se sostenga.', 4, 'Planes y pagos', 'Wompi, Mercado Pago o PayU.', 'Un pago de prueba activa un plan.'),
  (35, 4, 'Producto y negocio', 'Para que el proyecto se sostenga.', 5, 'Página pública con demo', 'Explica el producto y deja probar sin registrarse.', 'Demo jugable sin cuenta.'),
  (36, 4, 'Producto y negocio', 'Para que el proyecto se sostenga.', 6, 'Analítica de producto', 'Uso por juego y embudos, respetando la privacidad.', 'Panel de uso semanal sin datos personales.'),
  (37, 4, 'Producto y negocio', 'Para que el proyecto se sostenga.', 7, 'Onboarding guiado', 'Primer uso para docente y para estudiante.', 'Un usuario nuevo llega a su primera actividad en menos de 2 minutos.'),
  (38, 5, 'Juegos', 'Menos juegos, mejor hechos.', 1, '8–10 juegos estrella a 9/10', 'Elegirlos con datos de uso y pulirlos a fondo.', 'Lista elegida y cada juego evaluado 9/10.'),
  (39, 5, 'Juegos', 'Menos juegos, mejor hechos.', 2, 'Congelar o retirar juegos poco usados', 'Menos mantenimiento y un catálogo más claro.', 'Decisión tomada y aplicada en el catálogo.'),
  (40, 5, 'Juegos', 'Menos juegos, mejor hechos.', 3, 'Personajes Rocketbox únicos', 'Un solo sistema de personajes para todos los juegos.', 'Los juegos con personas usan el mismo sistema.'),
  (41, 5, 'Juegos', 'Menos juegos, mejor hechos.', 4, 'Audio y voces profesionales', 'Voces en inglés de EE. UU. y Reino Unido.', 'Voces grabadas o sintéticas de calidad en los juegos estrella.'),
  (42, 5, 'Juegos', 'Menos juegos, mejor hechos.', 5, 'Tutorial jugable de 30 segundos', 'En cada juego, enseñar jugando.', 'Cada juego estrella tiene su tutorial.')
on conflict (id) do nothing;
