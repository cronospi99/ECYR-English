# Consequence Engine: cada modo con su mapa y su música

Plan del 1 de enero de 2027, pedido por el usuario. Desarrolla `docs/plan-modos.md` y manda sobre su sección «Escenarios».
**Es un plan: Sequence, Balance y Testimony no están empezados.**

Reglas que valen para todos:
- La oración es la jugada. Gramática rota = la máquina se atasca sin coste. Significado equivocado = consecuencia visible y mareas.
- Nada se adivina: todo se razona con lo que hay en pantalla. Cada caso tiene solución comprobada por programa.
- Época y atmósfera art déco bajo el mar, diseño propio. Cobre, ámbar, esmalte verde.
- El sonido nunca revela la respuesta antes de la jugada.

## Resumen

| Modo | Mapa | Gramática | Nivel | Meta del mapa | Estado |
|---|---|---|---|---|---|
| Conditions | 1. The River Crossing | zero a mixed | A2–C1 | Que todos crucen | Jugable |
| Conditions | 2. The Pressure Lift | zero a mixed | A2–C1 | Que todos suban | Se está conectando |
| Deduction | The Night Dock | must / might / can't (have) | B1–C1 | Saber qué pasó anoche | Jugable (Duet); falta música propia |
| Sequence | The Tidal Lock | before, after, until, as soon as, by the time | A2–B2 | Sacar el batiscafo al mar | Plan |
| Balance | The Ballast Room | comparativos, as… as, too / enough | A2–B1 | Lastrar el batiscafo para que baje derecho | Plan |
| Testimony | The Records Room | reported speech | B1–B2 | Saber quién dice la verdad | Plan |

Hilo que los une: el batiscafo se lastra en Balance, sale por la esclusa en Sequence, y el archivo de Testimony guarda lo que
contó cada persona de la noche de Deduction. Se puede jugar en cualquier orden.

## Deduction: The Night Dock
Ya hecho por Duet: el muelle del río de noche, con 27 pistas modeladas. Se conserva. Falta su música (abajo).

## Sequence: The Tidal Lock
- **Lugar:** una esclusa vertical entre la ciudad y el mar abierto. Cámara cilíndrica con dos compuertas, válvulas de llenado y de
  aire, bomba, grúa, campana de aviso y el batiscafo colgado de cadenas. Ventanal al fondo con la ciudad.
- **Acertijo:** el jugador no mueve piezas: dicta el plan. Cada oración es una condición de orden (*Before we open the outer gate,
  we'll fill the chamber*). Al tirar de la palanca la máquina ejecuta el plan. **Lo que no se dijo puede pasar en cualquier
  orden, y la máquina elige el peor orden permitido**: un plan incompleto falla a la vista de todos.
- **Por qué es lógica y no memoria:** hay que encontrar el menor número de oraciones que deja un solo resultado seguro. Cada
  oración cuesta una marea. `worlds.ts` ya sirve: los mundos son los órdenes posibles.
- **Niveles:** Easy, *before / after / when*, 4 maniobras. Medium, *until / as soon as* (algo que dura o que espera una señal del
  manómetro), 5 maniobras. Hard, *by the time* con perfectos y dos procesos a la vez, 6 maniobras.
- **Errores que enseña:** *as soon as the light will turn green*; *until* por *by*; *before to open*.
- **Ejemplo Medium:** *Keep the pump running until the needle reaches the green line. As soon as the bell rings, open the outer gate.*
- **Consecuencias visibles:** compuerta abierta con presión desigual (golpe de agua, el batiscafo se balancea), aire sin cerrar
  (burbujas y vuelta atrás), grúa suelta antes de tiempo (cae y flota). Nadie se hace daño.

## Balance: The Ballast Room
- **Lugar:** sala de lastre con una gran balanza de cobre en el centro, estantes con límite, un carril con ganchos y, al fondo, la
  piscina donde espera el batiscafo.
- **Acertijo:** piezas de peso y tamaño desconocidos. Hay pocas pesadas. Tras cada una se describe lo visto
  (*The pump is heavier than the crate*) y la oración entra en la pizarra como dato. Con esos datos se coloca cada pieza. Si se
  afirma más de lo que la balanza mostró, la pizarra queda mal y la pieza rompe el reparto.
- **Por qué es lógica:** elegir qué pesar. Con 3 pesadas para 5 piezas hay que deducir el resto por transitividad. Los mundos son
  los repartos de peso posibles.
- **Niveles:** Easy, *-er / more / the -est*. Medium, *as… as, not as… as, too… for, (not)… enough for*. Hard,
  *twice as… as, far / slightly…er, the more… the more…*.
- **Errores que enseña:** *more heavy*; *heavier that*; *enough light*; *too much heavy*.
- **Ejemplo Medium:** *The anchor is too heavy for the top shelf, but it isn't as heavy as the engine.*
- **Consecuencias visibles:** la balanza se inclina de verdad (física), un estante cede, el batiscafo baja torcido y vuelve a subir.

## Testimony: The Records Room
- **Lugar:** archivo de tubos neumáticos: cajones hasta el techo, una centralita, una máquina de escribir que estampa placas de
  cobre y cuatro tubos acústicos por los que se oye a cada testigo. Una lámpara se mueve sobre la mesa.
- **Acertijo:** cada testigo siempre dice la verdad o siempre miente (en Hard, uno puede equivocarse sobre la hora, sin mentir).
  Se escucha la frase directa y se archiva en estilo indirecto. Si cambia mal el tiempo, la persona o el lugar, el expediente
  dice **otra cosa** y la contradicción no aparece o aparece donde no es.
- **Por qué es lógica:** el expediente se cruza consigo mismo; hay que encontrar la pareja de declaraciones que no pueden ser
  ciertas a la vez. Los mundos son quién miente y qué pasó.
- **Niveles:** Easy (B1), *said / told* con un solo cambio de tiempo. Medium, preguntas (*asked whether, asked where*) y órdenes
  (*told them to*). Hard (B2), *admitted, denied, warned, offered* y cambios de *here / now / yesterday*.
- **Errores que enseña:** *She said me*; *He asked where was the key*; no retroceder el tiempo.
- **Ejemplo:** «I closed the valve before midnight.» → *Jessica said she had closed the valve before midnight.*
- **Cuidado con el inglés:** si lo dicho sigue siendo cierto, no cambiar el tiempo también es correcto. Los casos solo usan hechos
  ya terminados, y ninguna forma aceptable puede salir como error.
- **Consecuencias visibles:** la cápsula llega al cajón equivocado, la centralita enciende la luz de otro testigo, el cajón se traba.
- **Voces:** las del motor de la plataforma, una por persona. Sin sesión, la frase se lee en pantalla.

## Banda sonora: una por mapa
Todas originales, vivas y con pulso: al usuario le aburrió la primera versión tranquila y eligió la B, «Máquina en marcha».
Cada mapa tiene **su propio tema**; un motivo corto común aparece una vez en cada uno y en la victoria, para que suenen al mismo juego.
En cada mapa la música cuenta su propia lógica:

| Mapa | Carácter | Cómo la mueven las acciones | Acierto / error / final |
|---|---|---|---|
| The River Crossing | Tema B, swing con máquina | Cada reparación suma su instrumento; quien sube a la balsa suma su voz | Hecho |
| The Pressure Lift | Hotel inundado: vibráfono, metales con sordina, cuerdas pulsadas, engranajes | Cabina y tanque son dos voces en contrapeso: se acercan al equilibrarse. Subir de piso sube el tema | Campana afinada / freno que frena el compás / todo el hotel tocando |
| The Night Dock | Intriga con swing: contrabajo, escobillas, clarinete, piano preparado | Cada pista añade una línea. *Must* cae en acorde firme, *might* queda suspendido, *can't* cierra en seco | Se une todo en la conclusión |
| The Tidal Lock | Reloj y agua: marimba, cuerdas en canon, percusión de válvulas | Cada maniobra es una voz que entra **en el orden en que se ejecuta**: el plan se oye | Canon completo / voces que chocan / salida al mar |
| The Ballast Room | Vals rápido: tuba, pizzicato, acordeón, yunques afinados | Cada plato suena por un lado; al equilibrarse, los dos lados se encuentran en la misma nota | Acorde centrado / desafina y se inclina / descenso |
| The Records Room | Ritmo de oficina: máquina de escribir, tubos de aire, metales cortos, guitarra | Cada testigo tiene su instrumento y el expediente los va juntando | Sello en la tónica / papel trabado / la orquesta junta |

Cada pista se compone **cuando las acciones del mapa existen**, para que siga su lógica. El río, el ascensor y el muelle nocturno ya las tienen.

## Qué se reutiliza y qué es nuevo

| | Sequence | Balance | Testimony |
|---|---|---|---|
| Lógica | `modes/worlds.ts` (órdenes) | `modes/worlds.ts` (pesos) | `modes/worlds.ts` (quién miente) |
| Escena nueva | Esclusa, compuertas, batiscafo | Balanza, estantes, piscina (mismo batiscafo) | Archivo, tubos, centralita |
| Ya existe | Agua, materiales, ciudad, compuerta, personas | Agua, materiales, personas, contrapeso | Materiales, personas, voces |
| Físico | Nivel del agua, cadenas, flotación | Balanza y estantes | Cápsulas por tubos |

Topes de cada escena: los del ascensor (media ≤120 llamadas y 300.000 triángulos; baja ≤75 y 120.000).

## Orden propuesto
1. [ ] Terminar menú, compuerta y ascensor dentro del juego.
2. [ ] Música propia del ascensor y del muelle nocturno.
3. [ ] **Sequence**: es la que más se parece a mover una máquina y reutiliza agua y compuertas.
4. [ ] **Balance**: hereda el batiscafo de Sequence.
5. [ ] **Testimony**: la escena más distinta y el inglés más delicado.

Pasos de cada modo: lógica y 6 casos (2 por nivel) con prueba → oraciones → auditoría de inglés → escena → interfaz → música →
validación en todos los tamaños. Un modo se abre en el menú solo cuando se juega completo.

## Por decidir con el usuario
- Nombres de los mapas nuevos: The Tidal Lock, The Ballast Room y The Records Room son propuesta.
- Si Duet y Claude Code se reparten los modos, uno entero por cada uno para no cruzarse.
