# Mapa 2: The Pressure Lift (aprobado el 1 de enero de 2027)

Segundo mapa de Consequence Engine, modo **Conditions** (solo condicionales: cero, primero, segundo, tercero y mixtos).
Sigue las mismas reglas de juego que el río: la oración es la acción, la máquina se atasca si la gramática falla, cada acción
cuesta mareas y todos los estados se comprueban con un buscador de soluciones. Arte y sonido: `docs/arte-condicionales/GUIA.md`.

## Historia en una línea
El vestíbulo de un hotel sumergido se inunda. Todas las personas deben subir a la cubierta seca en un ascensor de pesas.

## Lo que lo hace distinto del río: el peso
- El ascensor no tiene motor: una **cabina** y un **contrapeso** (tanque de agua) cuelgan del mismo cable. Cuando uno sube, el otro baja.
- Cada persona pesa distinto: farol (X) 1, vigilante (Y) 2, bidón (Z) 3. El peso se ve como pesas de latón junto a cada medallón.
- **Sube** si el contrapeso pesa más que la cabina. Si pesan igual, no se mueve (aviso, sin coste).
- Si la diferencia pasa del límite del freno, el ascensor corre, salta el freno de emergencia y se pierde una marea; nadie se hace daño.
- Abajo el tanque se vacía, así que para **bajar** la cabina alguien con peso suficiente tiene que volver. X solo no basta.
- Cada subida vacía el tanque en el vestíbulo: el agua sube. Eso es la marea.
Es una variante propia del acertijo clásico de las cestas y la polea (dominio público).

## Números finales (comprobados por programa; mandan sobre lo orientativo de abajo)
| Nivel | Personas X/Y/Z | Óptimo (mareas) | Viajes |
|---|---|---|---|
| Easy | 2/1/1 | 9 | 3 |
| Medium | 2/2/2 | 14 | 7 |
| Hard 1 | 2/2/2 | 14 | 7 |
| Hard 2 (tanque lleno pesa 5) | 2/2/2 | 15 | 9 |
| Hard 3 (tanque 5, freno oxidado) | 2/2/1 | 15 | 7 |

Tanque: vacío 1, medio 3, lleno 6. Caben 3 personas. Freno: gastado aguanta 1 de diferencia; apretado +1 (+2 en Easy); con
corriente +1. Un viaje cuesta 1 marea; +1 al subir sin bomba y +1 al bajar sin luz.

## Preparación (idea inicial)
| Pieza | Estados | Consecuencia encadenada |
|---|---|---|
| Generador | apagado / en marcha | Da energía a **dos de tres** circuitos: bomba, freno y luz |
| Agua del vestíbulo | alta / baja | Con agua alta no se abre la puerta de abajo sin inundar la cabina |
| Puertas | cerradas / abajo / arriba | Nunca las dos a la vez: entraría el mar en el pozo |
| Tanque | vacío / medio / lleno | Decide cuánto peso puede subir |
| Freno | gastado / ajustado | Decide la diferencia de peso permitida |
| Cable | trabado / libre | Hay que soltar la cabina antes de mover nada |

## Oraciones de ejemplo (borrador, sin auditar)
- Cero: *If the tank is heavier than the cabin, the cabin goes up.*
- Primero: *If we open both doors, the sea will rush into the shaft.*
- Segundo (What if…?): *If the tank were full, we could send three people at once.*
- Tercero: *If we had tightened the brake, the cabin wouldn't have run away.*
- Mixto: *If we had drained the lobby first, the cabin would be dry now.*

## Dificultades
- **Easy (A2):** 4 personas, tanque y freno simples, sin elección de circuitos. Cero y primero.
- **Medium (A2–B1):** 6 personas, circuitos, tres «What if…?». Añade segundo, unless, provided that.
- **Hard (B1–C1):** 3 casos; rebobinar, tercero, mixtos e inversiones. Regla extra: un vigilante debe quedarse en la palanca mientras
  haya alguien abajo.

## Escena
Atrio vertical de hotel déco sumergido: pozo de vidrio y cobre en el centro, cabina de latón con celosía en abanico, contrapeso
de vidrio con agua verde que se ve subir y bajar, gran polea con engranajes arriba, vestíbulo inundado con recepción, palmeras de
bronce y lámparas ámbar abajo, cubierta seca y cálida arriba, el mar tras los ventanales. Cámara frontal que muestra los dos
pisos en computador y sigue a la cabina en celular. Mismos límites que el río.

## Orden y estado
- [x] Motor de reglas ampliado sin cambiar el río; `maps/lift.ts`; movimiento en `physics/lift/`; `npm run test:conditionals-lift`.
- [x] Conectar en `session.ts` (hoy usa `RIVER` fijo en la caché y en `caseCount`). Pasar `rideOf(state, load, def)` a `playTo`.
- [x] Oraciones en inglés con ayuda en español: `sentences-lift.ts`.
- [ ] Auditoría de esas oraciones. `ui/text.tsx` debe usar `LIFT_GLOSSARY` en este mapa.
- [x] Escena 3D del atrio.
- [x] Interfaz: pesos, balanza de la cabina y vista de respaldo.
- [x] Música: variación del tema con el ritmo de la polea.
- [x] Unirlo al registro de mapas y validar en todos los tamaños.
