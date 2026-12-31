# Guía de arte y sonido del juego de condicionales

Fuente única para escena, interfaz, personajes, física y música. **Todo se suma:** lo aprobado sigue en pie y las
referencias nuevas lo enriquecen. Si dos puntos chocan, manda el orden de la sección 1.

## 1. Qué manda sobre qué

1. **Que se entienda y se lea.** Personas, objetos del puzle y oraciones se distinguen al instante.
2. **Lo aprobado:** composición, distribución de la interfaz y reglas (láminas 1 a 6 de esta carpeta).
3. **Las tres referencias del usuario (A, B, C):** lugar, materiales, luz, color y riqueza de las piezas.
4. **El encargo de acabado:** BioShock 1 y 2 como inspiración de época y atmósfera, fotorrealismo, respuesta a cada acción,
   60 FPS como meta, cero errores.

## 2. Lo aprobado que no se mueve

- Canal al centro. Salida a la izquierda con los tres grupos; llegada a la derecha con la puerta iluminada.
- Compuerta y manivela al fondo; puente roto a media distancia; balsa cerca de la salida; red en primer plano.
- Cámara alta en tres cuartos. En PC, consola inferior (~21 % de la altura). En celular, escena arriba y máquina abajo.
- Dos ranuras, *condition* y *result*, con placas que se encajan. Mareas en manómetro. «What if…?» en tubos de vidrio.
- Menú con la puerta de bronce de dos ojos de buey, que se abre girando la rueda.
- X: capa oscura y farol ámbar. Y: impermeable amarillo y remo. Z: delantal, mangas claras y bidón rojo.
- Etiquetas de latón ancladas a los objetos. Rojo para el error. Tres estrellas y epílogo al ganar.

## 3. Las tres referencias, pieza por pieza

Las ilustraciones las entregó el usuario; no se suben al repositorio porque es público. Aquí queda lo que muestran.

### A. Pasillo inundado
- Túnel de acero verde con costillas cada pocos metros, juntas remachadas y pintura desconchada sobre óxido.
- Suelo cubierto de agua: reflejos verticales largos de cada lámpara, ondas circulares y escombros flotando.
- Ventanal enorme de esquinas redondeadas, marco grueso y remaches. Detrás: rascacielos con ventanas encendidas, tuberías
  con algas, peces y haces de luz azul.
- Lámparas enjauladas ámbar en hilera, que marcan la profundidad. Caño que vierte un chorro, vapor y gotas en el lente.
- HUD: cilindro vertical de líquido verde, barras segmentadas en tubo de latón, engranajes asomando, brújula con argolla,
  rótulos crema en mayúsculas condensadas y cables que unen todo al borde.
- Caja abierta en la pared con válvulas encendidas y carretes.

### B. Gran salón
- Doble altura, arcos de medio punto, pilares de mármol verde con nervaduras y remates de latón.
- Bóveda y ventanal de vidrio con el mar encima: **la luz principal es fría y viene de arriba y del fondo**.
- Suelo pulido de mármol verde y negro con diseño geométrico de latón que guía la mirada al centro. Refleja toda la sala.
- Fuentes escalonadas con conchas de latón, agua que cae en láminas, escaleras simétricas y barandas caladas.
- Relieves dorados en nichos con luz propia, estandartes verdes, lámparas colgantes escalonadas, vapor en rejillas.
- Personas pequeñas que dan la escala.

### C. Máquina
- Mueble de cobre y acero con verdín en los bordes y brillo donde se toca.
- Placa superior remachada con rótulo en relieve y remate de abanico arriba y abajo.
- Tubos de vidrio gruesos con líquido luminoso: verde a un lado, ámbar al otro. Válvulas con cifras encendidas.
- Tres manómetros en fila, volante, pantalla redonda, palancas, consola inclinada, conchas en relieve.
- Goteo continuo, charcos con reflejo y suelo claro veteado con incrustaciones.

## 4. Cómo se combinan

| Zona | Lo aprobado | Lo que suma |
|---|---|---|
| Lugar | Muelle inundado de noche | Canal dentro de una galería bajo el mar: túnel de A y altura de B |
| Fondo | Torres y compuerta | Ventanal sobre la compuerta con mar y ciudad propia (A, B) |
| Compuerta | Torres escalonadas y manivela | Maquinaria de C: engranajes, manómetros, tubos y goteo |
| Muelles | Piedra mojada y barandas | Mármol veteado con incrustaciones, pilares y caños que vierten (B, A) |
| Llegada | Puerta cálida y neón rojo | Arco de latón con abanico y relieve iluminado: la meta más bella del cuadro (B) |
| Consola | Marco escalonado y dos ranuras | Cobre con verdín, placa superior, tubos verde→ámbar y cifras encendidas (C) |
| HUD | Manómetro y tubos | Líquido verde, barras segmentadas, engranajes y cables (A) |
| Menú | Puerta de bronce y panel | Panel de mármol; niveles como tres estandartes; título en placa remachada (B, C) |
| Victoria | Estrellas y epílogo | Se encienden en cadena las lámparas y los relieves de la llegada (B) |

## 5. Color y luz, con medidas

Promedios y brillos medidos en las imágenes (escala 0–255):

| | Zonas oscuras (p10) | Medio (p50) | Claras (p90) | Luces (p99) |
|---|---|---|---|---|
| Imagen aprobada | 11 | 31 | 78 | 141 |
| A | 25 | 51 | 101 | 159 |
| B | 29 | 61 | 116 | 184 |
| C | 20 | 50 | 108 | 166 |
| **Meta del juego** | **18–26** | **45–58** | **95–115** | **150–185** |

| Uso | Color |
|---|---|
| Sombra | `#0f130e` `#161913` |
| Acero y mármol en penumbra | `#1a2521` `#223431` `#284746` |
| Verdín y agua iluminada | `#415750` `#4f7772` `#357077` |
| Mar tras el vidrio | `#4c9d9e` `#5d999f` `#9fcecb` |
| Latón apagado, medio y brillo | `#4d4b3b` `#8c7e61` `#c5aa7d` |
| Luz ámbar | `#d2a971` `#d6b279` |
| Líquido verde | `#62cfbb` |
| Rótulos crema | `#cac8a2` |
| Solo juego: Y, Z y error | amarillo del impermeable, rojo del bidón y rojo de la lámpara |

- Dos familias de luz: **fría y ancha** del mar, **cálida y puntual** de las lámparas. Se cruzan sobre el agua y las personas.
- Ningún negro sin detalle. El color más saturado de la pantalla es siempre algo con lo que se juega.
- Bloom solo en lámparas, líquidos, cifras, puerta de llegada y holograma.

## 6. Movimiento y respuesta

- Siempre: haces de luz que oscilan, polvo en los conos, goteo, vapor intermitente, corriente visible y líquido en los tubos.
- Al acertar: placa que golpea, engranaje que gira, líquido que pasa a ámbar, nota del tema.
- Al fallar: sacudida corta, vapor, lámpara roja, nota sorda. Nunca humillante.
- Al decidir: el mundo cambia de verdad (corriente, puente, balsa, cuerda) y entra un instrumento.
- Con «menos movimiento»: sin sacudidas ni partículas; los cambios se muestran con fundidos.

## 7. Música

Original, lenta, menor, aire de los 40 bajo el agua: contrabajo, cuerdas graves, celesta, metal con sordina y piano lejano.
Cada acierto toca la siguiente nota del tema, cada decisión suma una capa y X, Y y Z tienen su instrumento.

## 8. Orden de recorte si no cabe en los límites

Los topes no se superan (media 180 llamadas de dibujo y 450.000 triángulos; baja 110 y 200.000). Se quita en este orden:
peces, relieves, gotas en el lente, vapor secundario, caños extra, molduras. **No se recorta:** ventanal con mar, agua,
materiales mojados, las dos familias de luz, personas y objetos del puzle.

## 9. Fuera

Rótulos «Claude Code», la palabra «EVE», armas o manos en primera persona, mira, y los nombres, personajes, logotipos,
carteles, edificios, melodías o sonidos de juegos existentes.
