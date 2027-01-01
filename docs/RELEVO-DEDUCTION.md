# Relevo: interfaz y escena del modo Deduction

**En curso (Duet), desde el 1 de enero de 2027, 04:05 UTC.** Rama `claude/consequence-deduction`, creada desde `10c95f9` de
`claude/trusting-hawking-w76maz`. No está en `main`, no se publica y no está enlazada en ninguna parte.

## Quién hace qué

| Quién | Qué | Archivos |
|---|---|---|
| Duet, en esta rama | Interfaz y escena de Deduction, hasta que sus 6 casos se jueguen completos | Solo archivos **nuevos**: `src/features/conditionals/modes/deduction/` (interfaz, escena y CSS propios), una página de prueba y una prueba en `scripts/`, y este documento |
| Claude Code, en su rama | Menús, compuerta, registro de mapas y The Pressure Lift | `ui/`, `vault/`, `session.ts`, `rules.ts`, `scene-lift/`, `physics/lift/`, `modes.ts` y lo demás |

- Duet **no edita** `cases.ts`, `session.ts` ni `sentences.ts` de Deduction, ni nada de la segunda fila: los importa. Si falta un enganche
  en un archivo de Claude Code, queda escrito abajo, en «Para unirlo».
- Si Claude Code cambia la lógica o las oraciones de Deduction, manda su versión y Duet se ajusta.
- Antes de cada subida, Duet hace `git fetch` y lee «Quién hace qué» en `docs/RELEVO-CONDICIONALES.md` de la otra rama.

## Para unirlo

(Se completa al terminar.)
