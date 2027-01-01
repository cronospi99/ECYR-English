# Revisión del inglés de Balance (The Ballast Room)

Hecha por Duet el 1 de enero de 2027. Es una **revisión propia**, no de un hablante nativo ni de un segundo auditor. Textos en
`src/features/conditionals/modes/balance/` (`text.ts`, `say.ts`, `story.ts`). Se repite con
`node scripts/check-conditionals-balance-text.mjs`: 5.833 oraciones correctas y 9.377 formas rotas, 36.359 comprobaciones.

## Qué comprueba el programa
- Cada oración posible de los 6 casos: mayúscula, punto, artículos, singular y plural, *than / as* donde toca, sin palabras repetidas y
  con su versión en español. La más larga tiene 99 letras.
- Cada forma rota se distingue de todas las correctas y trae una explicación en los dos idiomas.
- Ninguna tarjeta falsa es defendible: `worth()` compara lo que dice con todos los mundos posibles, no con una lista escrita a mano.

## Significado fijado para cada forma

| Forma | Es verdad cuando |
|---|---|
| *heavier than / lighter than / weighs more / less than* | hay diferencia, en ese sentido |
| *weighs the same as, as heavy as* | igual. No se ofrece si pesa más, porque muchos la aceptan |
| *isn't as heavy as* | pesa menos |
| *slightly / far heavier than* | diferencia pequeña o grande según el color de la aguja |
| *twice as heavy as* | exactamente el doble (gancho largo) |
| *the heaviest / the lightest* | más o menos que **todas** las demás; con empate no se ofrece |
| *too heavy for, light enough for, (not) heavy enough for* | según la placa del estante o de la quilla |
| *the bigger the barrel, the heavier it is* | en los tres barriles |

*Together* abre la oración cuando un lado tiene varias piezas: sin ella, *the anchor and the bell are heavier than the wheel* también
puede decir que cada una pesa más por su lado.

## Formas rotas que se descartaron porque alguien las dice
*twice heavier than, two times heavier, is heaviest, isn't so heavy as, the most heavy, more heavy than*. La última estaba en el plan; se
quitó porque aparece en inglés real (*more heavy than light*). En su lugar va *more heavier than*, que es siempre un error.

## Pendiente
- [ ] Que Esteban u otra persona lea las oraciones de *Law* y *Arm*, que son las más largas.
