# Modos de Consequence Engine (aprobados el 1 de enero de 2027)

Conditions ya se juega. El usuario aprobó construir también Deduction, Testimony, Balance y Sequence. Mismo estilo visual, misma
consola y misma regla: **la oración es la jugada; si la gramática falla, la máquina se atasca; si el significado falla, hay
consecuencia.** Nada se adivina: cada respuesta se puede razonar con lo que hay en pantalla.

## Un motor común: mundos posibles (`worlds.ts`)
Un caso es una lista de situaciones posibles y unas pistas que descartan algunas. Cada oración se comprueba contra las que quedan:
cierta en todas, en algunas o en ninguna. Con eso se valida por programa que cada caso tenga solución única, que ninguna pista
sobre y que los distractores sean falsos de verdad.

## Deduction (B1–C1): must / might / can't (have)
- **Situación:** algo falló anoche en el muelle. ¿Quién, cuándo y cómo?
- **Jugada:** tocar una pista de la escena (huellas mojadas, farol apagado, manivela torcida) y componer la deducción.
  Cierta en todos los mundos = *must*; en algunos = *might / could*; en ninguno = *can't*. Afirmar *must* cuando solo es
  *might* cuesta una marea: el grado de certeza es el acertijo.
- **Niveles:** presente (*must be*), pasado (*must have left*), continua y pasiva (*must have been cut*).
- **Ejemplo:** *The floor is dry, so Z can't have come in from the dock.*

## Testimony (B1–B2): reported speech
- **Situación:** testigos en la sala de registros. Algunos mienten siempre, otros nunca.
- **Jugada:** oír la frase directa, grabarla en el registro en estilo indirecto (*She said she had closed the valve*) y marcar
  qué declaraciones se contradicen hasta saber quién miente. Si se transforma mal el tiempo o el pronombre, el registro
  dice otra cosa y la prueba no sirve.
- **Niveles:** say / tell; preguntas (*asked whether*); verbos como *admitted, denied, warned*.

## Balance (A2–B1): comparatives, too / enough, as… as
- **Situación:** piezas de peso y tamaño desconocidos y una balanza de cobre con pocas pesadas.
- **Jugada:** pesar, describir el resultado (*The pump is heavier than the crate*) y usar lo que se sabe para colocar cada pieza
  (*It isn't light enough for the top shelf*).
- **Niveles:** -er / more; *as… as, not as… as*; *too / enough*; *twice as… as, the more… the more*.

## Sequence (A2–B2): before, after, until, as soon as, by the time
- **Situación:** arrancar una máquina de varias válvulas sin que reviente.
- **Jugada:** ordenar maniobras con oraciones de tiempo; la máquina las ejecuta en ese orden y se ve el efecto.
- **Niveles:** before / after / when; *until, as soon as* con presente; *by the time* con perfectos.
- **Cuidado:** en la parte de tiempo no va *will* (*as soon as the light turns green*), error típico de hispanohablantes.

## Escenarios
Deduction usa el muelle del río de noche; Balance y Sequence, la sala de máquinas del ascensor; Testimony, un set pequeño nuevo
(sala de registros con tubos neumáticos). Mismos personajes, materiales, luces y música con variaciones.

## Orden de construcción
Hasta que un modo se pueda jugar completo, aparece cerrado con «Coming soon».
1. [ ] Versión jugable del río (Conditions), menús y compuerta.
2. [ ] The Pressure Lift (Conditions).
3. [ ] `worlds.ts` y **Deduction**: lógica, 6 casos, auditoría de inglés, interfaz.
4. [ ] **Sequence**. 5. [ ] **Balance**. 6. [ ] **Testimony** (necesita set propio).
Por modo: 6 casos para empezar (2 fáciles, 2 medios, 2 difíciles), ayuda en español a pedido, cuaderno con las reglas
descubiertas, pruebas automáticas y auditoría con `corrector-evaluador-ingles`.
