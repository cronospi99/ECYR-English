# Relevo: tutorial animado de Consequence Engine

**Lo hace Duet** en la rama `claude/consequence-tutorial` (sale de `claude/trusting-hawking-w76maz`, commit 10c95f9).
Pedido de Esteban: un tutorial muy detallado, pero corto y conciso, como los de los otros juegos. **No se publica sin su permiso.**

## Qué toma esta rama

- Solo archivos nuevos: `src/features/conditionals/tutorial/`, `public/videos/conditionals-tutorial/` y sus guiones de prueba y de
  grabación en `scripts/`, con nombre `*conditionals-tutorial*`.
- No edita `ui/`, `session.ts`, `rules.ts`, `sentences*.ts`, `scene/`, `scene-lift/`, `vault/` ni `modes/`. Solo los lee.
- El reproductor común (`src/features/tutorials`) se usa tal como está.

## Qué queda para quien lleva los menús

- El botón «Show tutorial». El código exacto quedará aquí cuando el tutorial esté terminado.

Estado: en construcción.
