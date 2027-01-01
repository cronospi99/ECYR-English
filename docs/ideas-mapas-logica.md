# Juego de lógica: temas, segundo mapa y acertijos (propuesta)

Propuesta del 1 de enero de 2027. **Decisión del usuario:** el foco es el modo de condicionales. Los otros temas
quedan como modos de juego para desarrollar después: aparecen en el menú cerrados («Coming later») y no se construye su lógica.
Los mapas y acertijos nuevos siguen como propuesta.
Arte y sonido: `docs/arte-condicionales/GUIA.md`. Regla fija: la oración es la acción; la gramática cambia lo que pasa.

## Nombre
**Consequence Engine**, elegido por el usuario. Subtítulo: «Every sentence moves the machine».

## Modos futuros
Deduction, Testimony (reported speech), Balance (comparativos) y Sequence (orden en el tiempo). Las tres últimas filas, sin modo aún.

| Tema | Nivel | Acertijo que lo usa de verdad |
|---|---|---|
| Deducción: must / might / can't (have) | B1–C1 | Investigar quién abrió la válvula; afirmar de más cuesta una marea |
| Reported speech | B1–B2 | Testigos que mienten o dicen la verdad: «She said she had closed it» |
| Comparatives, too / enough, as… as | A2–B1 | Equilibrar pesos en un ascensor con contrapeso |
| Time clauses: before, after, until, by the time | A2–B2 | Ordenar las maniobras de una esclusa |
| Must / mustn't / don't have to | A2–B1 | Cumplir las normas de una sala sin hacer trabajo de más |
| Relative clauses | B1 | Identificar a la persona o pieza correcta entre varias parecidas |
| Prepositions of place | A1–A2 | Conectar tubos y sentar personas según las instrucciones |

## Mapa 2: The Pressure Lift
Pozo vertical de un hotel sumergido: cabina de latón, contrapeso, tanques de lastre y tres pisos que se inundan.
**Solo condicionales**, como el río. Los comparativos quedan para el modo Balance.
- **Contrapeso:** la cabina sube solo si pesa menos que el contrapeso; si la diferencia es demasiada, salta el freno.
- **Esclusa:** nunca pueden estar abiertas dos puertas a la vez.
- **Un solo generador:** alimenta dos de tres circuitos (luz, bomba, cabina).

## Mapa 3: The Records Room
Archivo con tubos neumáticos y un apagón sin explicar. Es para los modos Deduction y Testimony, no para condicionales.

## Acertijos nuevos para el río
- **El farol que se agota:** dura un número fijo de mareas y nadie cruza a oscuras.
- **La balsa que hay que devolver:** alguien debe regresar siempre, y elegir quién cambia todo.
- **Dos órdenes, una cuerda:** sirve para reforzar o para guiar, y hay que soltarla a mitad del cruce.

## Cómo encaja en el código
Cada mapa es un archivo de datos en `maps/` más sus oraciones; `rules.ts` comprueba que todos los casos tengan solución.
El ascensor necesita reglas de peso nuevas; la escena reutiliza materiales, luces, personajes e interfaz.
