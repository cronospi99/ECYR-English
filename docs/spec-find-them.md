# Especificación visual: "Find Them!" (personajes generados por código)

Origen: `director-arte-visual`, a partir de `docs/plan-juegos-futuros.md` §2. Estilo **original**, coherente con nuestras ilustraciones (`public/visuals/vocab/family/*.webp`) y los tokens de la app (`src/styles/index.css`). No imita personajes de ningún libro de "buscar en la multitud".

## 1. Estilo

- Cartoon plano. Contorno marrón oscuro `#3b2a20`, 2,5 u (1,8 u en detalles), `stroke-linejoin: round`.
- Una sola sombra: misma forma con 12 % de negro, desplazada 3 u abajo-derecha (lado derecho de cada pieza). Sin degradados.
- Cuadrícula `viewBox="0 0 100 220"`:

| Parte | Medida |
|---|---|
| Cabeza | ø26, centro (50,24) |
| Cuello | y37–41 |
| Torso | y41–110, hombros 44 u |
| Piernas | y110–205 |
| Pies | y205–216 |

- Estatura: `scale` 0,88 / 1 / 1,1 con la base fija en y=216.
- Complexión (ancho torso / ancho brazo): slim 38/8 · medium 44/10 · muscular 54/13 (hombros marcados) · stocky 56/14 (barriga) · lanky 36/7 (piernas +10 %).
- Edad:

| Edad | Cabeza | Cuerpo |
|---|---|---|
| Niño | ø34 | Altura ×0,6 |
| Adolescente | ø30 | ×0,9 |
| Veinteañero / adulto | ø26 | Normal |
| Mediana edad | ø26 | +4 u de cintura |
| Mayor | ø26 | Encorvado 3° |

## 2. Capas (de atrás hacia delante)

1. Mochila y paraguas (parte trasera) · 2. Pelo trasero (melena, coleta, moño) · 3. Piernas y pantalón · 4. Zapatos · 5. Torso y brazos · 6. Estampado (`clipPath` del torso) · 7. Tatuaje · 8. Reloj · 9. Cuello · 10. Cabeza · 11. Pecas, cicatriz, arrugas · 12. Ojos, cejas, boca · 13. Barba y bigote · 14. Pelo delantero · 15. Gafas · 16. Pendientes · 17. Sombrero · 18. Bufanda · 19. Paraguas (parte delantera)

- Pieles: `#fde0c8` `#f1c27d` `#d9a066` `#b9794a` `#8a5a3c` `#5c3b28`.
- Pelo: negro `#1f1a17`, castaño `#6b4226`, rubio `#e3b44a`, pelirrojo `#c1440e`, gris `#9a9a9a`, blanco `#ececec`.
- Estampados en `<pattern>` de 8 u (rayas, lunares, cuadros, flores); color secundario blanco o muy oscuro.
- Anclajes: ojos (43,22) y (57,22) · cejas y=17 · boca (50,32) · gafas círculos r=5,5 en los ojos, puente y=22 · línea del pelo y=12 · hombros y=44 · cintura y=100 · muñeca y=88.

Catálogo de rasgos (plan §2): pelo (calvo, corto, largo, coleta, moño, rizado, ondulado, liso, de punta, entradas) × colores; barba, bigote, barba de tres días; gafas (redondas, cuadradas, de sol); gorra, gorro, sombrero de sol; camiseta, camisa, sudadera, chaqueta, vestido, suéter × colores × estampados (liso, rayas, lunares, cuadros, flores); vaqueros, pantalón, pantalón corto, falda; zapatillas, botas, sandalias; bufanda, mochila, paraguas, tatuaje en el brazo, pendientes, reloj; pecas, cicatriz, arrugas.

## 3. Legibilidad

- 80–200 personajes en 1280×720: el más cercano ≈ 90 px de alto, el más lejano ≈ 45 px (0,2–0,4 px por unidad).
- **Seguros en pantalla grande:** estatura, complexión, color y largo del pelo, calvo, sombrero, color y estampado (rayas, cuadros) de la parte de arriba, falda o pantalón corto, bufanda, mochila.
- **Necesitan zoom (> 90 px):** gafas finas, pecas, cicatriz, arrugas, tatuaje, reloj, pendientes, liso frente a ondulado, diferencias finas de edad.
- Daltonismo: nunca rojo/verde como único diferenciador; cada color de ropa difiere también en luminosidad.
- Unicidad: generación con semilla; se rechaza un personaje que comparta ≥ 4 rasgos "seguros" con otro, y un solver comprueba que la descripción objetivo tenga exactamente 1 coincidencia.

## 4. Escenarios

Capas: cielo, fondo lejano, 3 franjas de profundidad (escala 0,5 / 0,75 / 1) y primer plano.

| Escenario | Paleta | Elementos |
|---|---|---|
| Parque | cielo `#bfe6ff`, césped `#7ccf6e`, camino `#e8d3a8` | árboles, bancos |
| Estación | paredes `#d8dde6`, suelo `#9aa3b2` | andenes, relojes, carteles en blanco |
| Festival | atardecer `#ffb88a` | banderines, puestos, escenario |
| Playa | cielo `#8fd3f4`, mar `#2fa8d8`, arena `#f3dfa2` | sombrillas, toallas |

Pendiente: las recetas de trazado exactas de cada variante las define `disenador-visual-vectorial` al implementarlas.
