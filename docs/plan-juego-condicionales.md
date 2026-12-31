# Plan: juego de lógica con condicionales (sin nombre todavía)

Estado: **planeado, nada construido**. 31 de diciembre de 2026. El nombre lo pondrá el usuario.

## 1. La idea en una frase

**El mundo obedece tus oraciones.** El alumno arma una oración condicional, el mundo la ejecuta con física real y la
consecuencia cambia lo que puede hacer después. Para ganar no basta con una respuesta correcta: hay que encadenarlas.

### Cada condicional es un poder distinto

| Condicional | Para qué sirve en el juego | Ejemplo en el río |
|---|---|---|
| Zero | **Leyes.** Se experimenta y se anota cómo funciona el mundo | If fire **touches** fuel, it **burns**. |
| First | **Plan.** Se elige una acción real y se ve qué pasa | If we **close** the gate, the current **will slow** down. |
| Second | **Hipótesis.** Un holograma muestra qué pasaría, sin gastar nada | If the raft **were** stronger, it **would carry** three people. |
| Third | **Retroceso.** Tras un fallo, se explica la causa y se vuelve a ese momento | If we **had closed** the gate, the raft **wouldn't have drifted** away. |
| Mixed | **Pasado que cambia el presente.** Se corrige un hecho antiguo y el escenario se transforma | If they **had repaired** the bridge, we **would be** on the other side now. |

La gramática no es un examen pegado al juego: es el mando con el que se juega.

## 2. Dos aciertos distintos: lógica y gramática

- **Lógica:** qué acción conviene. Todas las opciones están en inglés correcto y todas tienen consecuencia. Una mala
  decisión se ve en el mundo y se puede arreglar.
- **Gramática:** cómo se dice. Las tarjetas de verbo tienen formas correctas e incorrectas. Si la forma falla, la
  máquina no arranca, explica el error y deja intentarlo de nuevo. No gasta tiempo.

Así el profesor sabe si un alumno falló por no entender la situación o por no dominar la estructura.

### Ciclo de juego

1. **Observar:** examinar objetos y descubrir leyes (se guardan en un cuaderno).
2. **Armar:** unir una condición (*if…*) con una consecuencia.
3. **Ejecutar:** la escena lo hace con física.
4. **Reaccionar:** cambian el río, los objetos y las opciones disponibles.
5. **Corregir:** si algo salió mal, un tercer condicional permite volver a ese momento.

### Puntuación

- **Mareas:** cada acción gasta una; el agua sube a la vista. Menos mareas, más estrellas. Nunca se pierde la partida
  por agotarlas: se baja de tres estrellas a una.
- **Precisión:** oraciones bien armadas al primer intento.
- **Descubrimientos:** leyes encontradas y finales distintos.

## 3. Primer mapa: el río

Seis pobladores están atrapados junto al río. El puente está roto y el agua baja con fuerza. Hay que pasarlos a todos.

### Los tres grupos (la regla X, Y, Z)

| Grupo | Quiénes son | Por qué existe la regla |
|---|---|---|
| **X** (2) | Llevan **lámparas de aceite** encendidas | Son el fuego |
| **Y** (2) | **Barqueros** | Solo ellos saben remar |
| **Z** (2) | Llevan **bidones de combustible** | Son lo que arde |

- X con X, X con Y, Y con Z: bien. **X con Z: nunca en la misma balsa.**
- La regla no se da escrita: se descubre con un experimento (una chispa y una gota) y se vuelve ley: *If fire touches
  fuel, it burns.*
- La persona no es peligrosa; lo que carga, sí. La regla se entiende de un vistazo y no señala a nadie.

### Variables

| Variable | Valores |
|---|---|
| Puente | cuelga / caído |
| Manivela | guardada / puesta |
| Corriente | fuerte / lenta |
| Cuerda | en el puente / en el agua / en la mano / tendida de guía |
| Tablas | en el puente / flotando / en la red / en la mano / en la balsa |
| Balsa | en la orilla / en la red, río abajo |
| Pobladores | cuántos X, Y y Z hay en cada orilla, y dónde está la balsa |

### Acciones y consecuencias

| Si… | Entonces… | Mareas |
|---|---|---|
| cruzan el puente | se cae; nadie se hace daño, pero cuerda y tablas van al agua | 1 |
| sueltan la cuerda del puente | consiguen la cuerda y el puente se cae | 1 |
| recuperan la cuerda del agua | la tienen en la mano | 1 |
| ponen la manivela | la compuerta se puede cerrar | 1 |
| cierran la compuerta | la corriente se calma | 1 |
| el puente cae con corriente **fuerte** | las tablas se van a la red (3 mareas recuperarlas) | |
| el puente cae con corriente **lenta** | las tablas flotan cerca (1 marea) | |
| refuerzan la balsa con las tablas | caben 3 personas en vez de 2 | 1 |
| tienden la cuerda de orilla a orilla | cada viaje cuesta 1 marea en vez de 2 | 1 |
| lanzan la balsa con corriente fuerte | la arrastra hasta la red; traerla cuesta 2 | 1 |

Lo interesante es el **orden**: cerrar la compuerta *antes* de soltar el puente salva las tablas.

### Comprobado por cálculo

Se recorrieron todas las situaciones posibles (69 en la preparación; aparte, la travesía):

- **Ninguna deja al jugador atrapado.** Siempre se puede terminar.
- Hay **cuatro formas de ganar**:

| Balsa | Cuerda guía | Viajes | Mareas en total |
|---|---|---|---|
| Reforzada | Sí | 5 | **11** (la mejor) |
| Sin reforzar | Sí | 9 | 13 |
| Reforzada | No | 5 | 15 |
| Sin reforzar | No | 9 | 20 |

- La mejor: manivela → compuerta → cuerda → tablas → reforzar → guía → cruzar.

### El mismo mapa en tres dificultades

| | Fácil (A2) | Medio (A2–B1) | Difícil (B1–C1) |
|---|---|---|---|
| Condicionales | Zero y first | + second, *unless*, *provided that* | + third, mixed, inversiones (*Had we known…*) |
| Pobladores | 4 (2 X, 1 Y, 1 Z) | 6 (2, 2, 2) | 6 (2, 2, 2) |
| Regla extra | Ninguna | Preparación completa | X y Z tampoco pueden quedarse solos en una orilla |
| Travesía | 5 viajes, 3 soluciones | 5 o 9 viajes, 42 o 30 soluciones | 5 o 9 viajes, 10 o 2 soluciones |
| Ayuda | Se muestra la mitad de la oración | Tarjetas sueltas | Se escribe parte de la oración |

Los niveles coinciden con el curso: first y second están en A2, third en B1, mixed en B2 e inversiones en C1.

## 4. Mapas siguientes (ideas)

1. **La estación de bombeo:** tuberías y presión. *If you open both valves, the pressure drops.*
2. **El ascensor del faro:** pesos y contrapesos. Second conditional.
3. **El invernadero:** luz, agua y calor con efectos retardados. *Unless you water them, they'll die.*
4. **El tribunal:** se reconstruye un accidente. Third conditional puro.
5. **El archivo del tiempo:** se cambia una decisión de hace 30 años y la ciudad de hoy se transforma. Mixed.

## 5. Más ideas

- **Holograma del second conditional:** preguntar «¿y si…?» muestra la escena en luz fantasma. Usos limitados.
- **Consecuencias en cadena:** un tablero de latón dibuja el dominó de causas y efectos de la partida.
- **Personajes que discuten:** cada poblador propone un plan con su condicional; el alumno decide a quién creer.
- **Radio averiada:** mensajes de voz con la condición clara y el resultado entrecortado (listening).
- **Modo clase con QR:** un equipo tiene las condiciones y otro las consecuencias; hay que hablar para unirlas.
- **Constructor del profesor:** elegir grupos, capacidad y reglas; el sistema comprueba que tenga solución.
- **Finales distintos:** el epílogo cuenta la partida con condicionales sobre lo que hizo ese alumno.

## 6. Estilo visual

Inspiración: el art déco submarino y retrofuturista de los años 40 y 50 de *BioShock 1 y 2*. Se toma la época y la
atmósfera, **con diseño propio**: sin sus personajes, logotipos, nombres, carteles, tipografías ni sonidos.

- **Guía completa:** `docs/arte-condicionales/GUIA.md` reúne lo aprobado y las referencias posteriores; manda sobre esta sección.
- **Lugar:** un canal dentro de una galería art déco bajo el mar.
- **Menú:** puerta de bronce con remaches que se abre girando una rueda; detrás, el agua.
- **Interfaz:** marcos de latón con esquinas escalonadas, manómetros para las mareas y tubos de vidrio para las pistas.
  Las oraciones se arman en una máquina con placas de metal y dos ranuras: *condition* y *result*.
- **Color:** verde azulado profundo, latón, ámbar y rojo de neón. La lectura va siempre sobre fondo oscuro y liso.
- **Cine:** cámara lenta en las consecuencias, foco suave, viñeta, grano leve y barras de cine en las escenas.
- **Bloom solo en lo que emite luz:** lámparas, neones, válvulas, chispas y el holograma.
- **Personajes:** ver la sección 7.

### Imagen aprobada

En `docs/arte-condicionales/`: juego, menú, cruce, atasco, final y celular. La maqueta editable está en `maqueta/`
(`index.html?view=play|jam|cross|menu|end`). Las escenas de fondo son conceptos generados con IA: marcan luz, color y
composición, pero el juego se construirá en 3D y no se verá idéntico.

- En computador, la máquina es una consola inferior a todo el ancho: un panel lateral tapaba la orilla de llegada.
- En celular, la escena queda arriba y la máquina abajo; el 3D necesitará una cámara vertical propia.
- Las etiquetas (gate, raft, planks…) se proyectarán desde la posición 3D de cada objeto.

### Ajuste de dirección (referencias del usuario, tras aprobar la imagen)

La distribución aprobada se mantiene; cambian el lugar y los materiales. El río corre **dentro de una galería art déco bajo
el mar**: ventanales remachados con una ciudad propia al fondo, mármol verde con incrustaciones de latón, acero verde
desconchado, cobre con verdín, tubos de vidrio con líquido verde y ámbar, lámparas enjauladas, filtraciones y vapor.
Acentos: ámbar y verde luminoso; el rojo queda para errores y la puerta de llegada. Sin marcas, armas en primera persona ni
elementos de juegos existentes. La música, original y adaptativa, sigue las decisiones de la partida.

## 7. Personajes y modelos con la skill `game-creator`

Pedido del usuario: usar la skill (`.claude/skills/game-creator`) para modelar bien a los personajes.

- La skill esculpe figuras con telas simuladas, botas, cinturones, barcas, cuerdas, rocas y faroles
  (`references/assets.md`, `scripts/sculpt/sailor.py` y `boat.py`). Pero sus figuras salen **en una sola pose, sin
  esqueleto**, así que no caminan ni gesticulan.
- En Taxi Rush la skill dio la luz, la lluvia y la calle mojada. Las personas de ese juego son los modelos Rocketbox.

**Propuesta: unir las dos cosas**

| Parte | De dónde sale |
|---|---|
| Cuerpo, cara y animaciones | Modelos realistas que ya tenemos (Rocketbox) |
| Vestuario de época: impermeables, gorras, delantales de cuero, botas | Esculpido con la skill y ajustado al esqueleto |
| Lámparas, bidones, remos, balsa, cuerdas, puente, compuerta | Esculpido con la skill |
| Luz, bruma, cámara y sonido | Método de la skill, como en Taxi Rush |

- Silueta y color por grupo: X con capa y lámpara ámbar; Y con impermeable amarillo y remo; Z con delantal y bidón rojo.
- La skill recomienda hasta 55.000 triángulos para el protagonista. Con seis personas a la vista es demasiado para
  nuestros límites: se harán versiones de unos 8.000 en media y 3.000 en baja, con el detalle en la textura.
- **Primero, un solo personaje de prueba** caminando y sentado en la balsa. Si la ropa se deforma mal, se cambia de
  método antes de hacer los demás.
- Conservar el aviso «Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT» en lo que adapte su código.

## 8. Técnica

- **Three.js** con WebGL, como la mayoría de nuestros juegos 3D, y módulo propio que solo se descarga al entrar.
- **Jolt Physics** (`jolt-physics` 1.1.2, licencia MIT): cerca de 0,9 MB comprimidos. Trae flotación, cuerdas,
  bisagras y personajes. Versión de un solo hilo: la de varios exige cabeceras especiales en todo el sitio.
- **La lógica decide, la física actúa.** El resultado de cada oración lo fija el motor de reglas; Jolt lo representa.
  Si la física decidiera, una misma respuesta podría salir bien en un equipo y mal en otro.
- **Agua:** olas, ondas alrededor de los objetos, espuma según la corriente, reflejo, refracción y color por
  profundidad. La balsa flota sobre la misma superficie que se dibuja.
- **Calidades:** los límites de siempre: computador modesto ≤ 180 llamadas de dibujo y 450.000 triángulos; celular
  ≤ 110 y 200.000. En baja: reflejo simplificado, sin refracción y bloom reducido.
- **Contenido separado del código:** cada mapa es un archivo de variables, acciones, reglas y oraciones, con una prueba
  que recorre todas las situaciones y falla si alguna queda sin salida.

### Riesgos

| Riesgo | Cómo se controla |
|---|---|
| Agua, bloom y física juntos pesan mucho | Probar el agua en calidad baja antes de decorar |
| Que se gane probando al azar | Las mareas y la explicación de la causa premian pensar |
| Demasiado texto en celular | Una oración a la vez y máximo cuatro tarjetas |
| Parecerse demasiado al juego de referencia | Revisión de arte antes de publicar |

## 9. Orden de trabajo

1. **Prototipo jugable sin arte:** río plano, figuras simples y la lógica completa. Aquí se decide si es divertido.
2. **Contenido:** oraciones por nivel, revisadas por el corrector de inglés.
3. **Una sola imagen definitiva:** agua, luz, bloom, interfaz y un personaje vestido. Se aprueba antes de seguir.
4. **Física:** puente, tablas, cuerda y balsa con Jolt.
5. **Mapa completo:** personajes, animaciones, sonido, voces y tutorial.
6. **Pruebas y publicación.**
