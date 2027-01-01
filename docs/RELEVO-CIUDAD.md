# Relevo: la ciudad detrás del ventanal

**En curso (Duet), desde el 1 de enero de 2027, 04:35 UTC.** Rama `claude/consequence-ciudad`, creada desde `10c95f9` de
`claude/trusting-hawking-w76maz`. No está en `main` y no se publica sin permiso del usuario.

Pedido del usuario: el agua quedó excelente y no se toca; la ciudad de fondo debe tener más vida.

## Quién hace qué

| Quién | Qué | Archivos |
|---|---|---|
| Duet, en esta rama | La ciudad del ventanal: luces, tránsito, burbujas y profundidad | `src/features/conditionals/scene/sea.ts` y, si hace falta, archivos nuevos junto a él; este documento |
| Claude Code | Menús, compuerta, mapas y ascensor | `ui/`, `vault/`, `scene-lift/`, `physics/`, `session.ts`, `rules.ts` y lo demás |
| Duet, otras ramas | Deduction (`claude/consequence-deduction`) y tutorial (`claude/consequence-tutorial`) | Los suyos |

- `seaMaterial(u, fine)` conserva nombre, parámetros y los textos que adaptan `vault/wet.ts` y `scene-lift/materials.ts`.
- Si Claude Code cambia `sea.ts`, manda su versión y esta rama parte de ella.

## Para unirlo

(Se completa al terminar.)
