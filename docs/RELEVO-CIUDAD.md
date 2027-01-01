# Relevo: la ciudad detrás del ventanal

**Terminado (Duet), 1 de enero de 2027.** Rama `claude/consequence-ciudad`, creada desde `10c95f9` de
`claude/trusting-hawking-w76maz`. No está en `main` y no se publica sin permiso del usuario.

Pedido del usuario: el agua quedó excelente y no se toca; la ciudad de fondo debe tener más vida.

## Qué hay ahora

Todo se pinta en el vidrio, en el mismo shader: **0 llamadas de dibujo y 0 triángulos más**.

| Qué | Baja | Media y alta |
|---|---|---|
| Ventanas que se encienden y apagan (una de cada tres, cada 9 a 33 s, con fundido) | sí | sí |
| Ascensores con luz en algunas torres y balizas lentas en las agujas | sí | sí |
| Faro lejano cuyo haz gira | sí | sí |
| Tranvía de tres vagones dentro de un tubo de vidrio | sí | sí |
| Submarinos de cobre con faro | 1 carril | 3 carriles, a distinta profundidad |
| Burbujas que suben de dos respiraderos | no | sí |

- También cambió: solo se dibujan ventanas enteras, y con borde suave. Las pequeñas salían como una «×» al suavizar bordes.
- Todo lo que se mueve da un número entero de vueltas en `WAVE_PERIOD` (600 s). Antes haces y peces saltaban al reiniciar el reloj.
- Con «menos movimiento» nada viaja: quedan luces fijas y fundidos. Lo decide `seaCalm`, que nace con la preferencia del sistema.

## Archivos

| Archivo | Cambio |
|---|---|
| `src/features/conditionals/scene/sea.ts` | La ciudad. `seaMaterial(u, fine)` conserva nombre y parámetros; exporta además `seaCalm` |
| `src/features/conditionals/scene/index.ts` | 3 líneas: importar `seaCalm`, `seaCalm.value = +calm;` al crear y `seaCalm.value = +on;` en `setReducedMotion` |
| `docs/RELEVO-CIUDAD.md` | Este documento |

No se tocaron `vault/`, `scene-lift/`, `physics/`, `ui/`, `session.ts` ni `rules.ts`.

## Compuerta y ascensor

- `vault/wet.ts` y `scene-lift/materials.ts` adaptan textos de `sea.ts`. **Todos siguen ahí, sin cambios**, y las dos escenas
  muestran ya la ciudad nueva. No hay que hacer nada para que funcionen.
- Opcional: en `setReducedMotion` de `scene-lift/index.ts` y en la opción `reduced` de `vault/index.ts`, escribir también
  `seaCalm.value`, por si el jugador activa «menos movimiento» dentro del juego y no en su sistema.

## Comprobado

PRUEBAS

## Para unirlo

```
git fetch origin claude/consequence-ciudad
git merge origin/claude/consequence-ciudad
```

- Si `sea.ts` no cambió en tu rama, entra sin conflictos. En `scene/index.ts` son solo las 3 líneas de arriba.
- Después: `npx tsc -b --noEmit` y las pruebas de escena, compuerta y ascensor.

## Mensaje para Claude Code

> La ciudad del ventanal está lista en `claude/consequence-ciudad`. Une esa rama a la tuya y lee `docs/RELEVO-CIUDAD.md`. Solo cambia
> `scene/sea.ts` y 3 líneas de `scene/index.ts`. No publiques sin permiso de Esteban.
