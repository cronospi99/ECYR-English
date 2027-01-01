# Relevo: nombres de los personajes

**Terminado para unir (Duet), 1 de enero de 2027.** Rama `claude/consequence-nombres`, creada desde `10c95f9` de
`claude/trusting-hawking-w76maz`. No está en `main` y no se publica sin el permiso de Esteban.

Esteban pidió nombres ingleses para los personajes (Patrick, Simon, Catherine y Jessica son suyos; Thomas y Henry los propuso Duet).

| Id en las reglas | Personas | Oficio |
|---|---|---|
| X | Catherine, Jessica | lámpara |
| Y | Patrick, Simon | vigilantes |
| Z | Thomas, Henry | combustible |

X, Y y Z siguen siendo los ids. Para cambiar un nombre basta `crew.ts`.

## Cómo se ve

- **Sobre cada persona**: su medallón con el nombre completo (`ui/Who.tsx`). Las etiquetas no se tapan entre sí y esquivan los medidores y los letreros.
  En celular vertical, las dos mujeres quedan al fondo y su etiqueta puede rozar un letrero.
- **Grupos**: por sus nombres y su oficio, «Catherine & Jessica · lamp · row». Si el nivel tiene una sola persona en el grupo, aparece solo ella.
  Con dos, el oficio y el verbo van en plural (guards, row / reman); con una, en singular.
- **Al cruzar** (`ui/Crossing.tsx`): cada tarjeta nombra a quien está en esta orilla, y el puesto ocupado dice quién subió en vez de «Seat 1»
  (el número sigue en la etiqueta accesible). Son las mismas personas que se ven en la escena.
- **Vistas simples** (`View2D`, `view3d`): la inicial; las seis son distintas.
- **Deduction**: Catherine, Patrick y Thomas. Sale de `crew.ts`, sin tocar nada.
- **Tutorial**: «Only Catherine, Jessica and Patrick can row.» Antes decía «Only X and Y can row»; con un solo nombre por grupo sería falso.

## Archivos

`crew.ts`, `ui/crewText.ts`, `ui/Crossing.tsx`, `ui/Who.tsx`, `View2D.tsx`, `view3d.ts`, la línea de la leyenda en `Game.tsx`, unas pocas líneas de
`conditionals.css` (`.cnd-who b`, `.cnd-token` en pantalla ancha y la leyenda en celular durante el cruce) y `scripts/test-conditionals-names.mjs` (nuevo).

No se tocaron menús, compuerta, `Stage`, `Hud`, `Victory`, `session.ts`, `rules.ts`, `sentences.ts` ni el ascensor.
Las oraciones del río siguen hablando por oficio («a lamp carrier», «a guard»): ninguna cambió.

## Para unirlo

```
git fetch origin
git merge origin/claude/consequence-nombres
git merge origin/claude/consequence-tutorial     # ya trae los nombres; tiene dos frases y las tarjetas al día
git merge origin/claude/consequence-deduction
git merge origin/claude/consequence-ciudad
```

Las cuatro se unieron sin conflictos en una copia local. Si ya habías unido el tutorial, vuelve a traerlo: cambió después.
Si `Game.tsx` da conflicto en la leyenda, la línea es `{crewChip(k, rules.def.people[k])}`.

Después: `npx tsc -b --noEmit`, `npm run build`, `npm run test:conditionals`, `npm run test:conditionals-deduction`,
`node scripts/test-conditionals-tutorial.mjs` y `node scripts/test-conditionals-names.mjs` (se puede sumar a `test:conditionals`).

## Queda para Claude Code

1. **Tocar a una persona en la escena puede subir a su pareja.** Las reglas cuentan personas, no cuáles: si se toca a Jessica, sube Catherine.
   Con letras iguales no se notaba. Hace falta que la sesión recuerde el orden de cada grupo, y que `boarding` (`ui/scenePeople.ts`),
   `Crossing` y `Who` lo lean.
2. **Error que ya estaba, en la otra orilla** (`Game.tsx`, `onPick`): tocar a quien ya está en la balsa sube a otra persona en vez de bajarla.
   Donde dice `side ? index : index - s.state.far[kind]` debe decir `side ? s.state.far[kind] - 1 - index : index - s.state.far[kind]`.
3. **Ya estaba: en «Who goes back?» la cámara sigue en la orilla de salida** (`setFocus`), así que no se ve a quienes pueden volver.
   La tarjeta sí los nombra.
4. En el ascensor, usar `crewName`, `crewTitle(k, desde, hasta)` y `crewChip(k, cuántos)`; el segundo mapa también puede tener una sola persona.
5. En `docs/RELEVO-CONDICIONALES.md`, quitar que los nombres son provisionales y marcar hecho el punto de la sección 5.

## Comprobado

- `tsc`, `npm run build` y las pruebas del río, Deduction, tutorial y nombres, con las cuatro ramas unidas.
- En navegador, sin nombres cortados ni encimados: el río en 1366×768, 844×390 y 390×844 (Fácil, Medio y Difícil, inglés y español, escena real y
  vistas simples), ida y vuelta en la balsa; Deduction, sus seis casos en los tres tamaños; el tutorial en los tres tamaños.
- Oraciones con nombre de Deduction y del tutorial revisadas en inglés y español: posesivos, concordancia y mayúsculas. No hubo que corregir ninguna de Deduction.

**Sin comprobar**: un celular de verdad y la voz de Ava diciendo los nombres.

## Mensaje para Claude Code

> Los personajes ya tienen nombre en `claude/consequence-nombres`. Lee `docs/RELEVO-NOMBRES.md` de esa rama, une las cuatro ramas en el orden que
> dice y haz la lista «Queda para Claude Code». No cambies los textos ni los audios, y no publiques sin permiso de Esteban.
