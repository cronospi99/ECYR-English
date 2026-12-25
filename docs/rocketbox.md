# Personajes Rocketbox

Personajes realistas de [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) (MIT, aviso en
`public/models/rocketbox/LICENSE.md`), animados y comprimidos para celulares escolares de gama media.

- Se juega en `/games/find-them/realistic` (WebGPURenderer con respaldo WebGL2) y en Wear Them!. No da XP.
  `?stats=1` muestra draw calls, triángulos y FPS; `?webgl=1` fuerza WebGL2; `?lite=1` fuerza la versión liviana.
- Módulo reutilizable: `src/lib/characters/` (`CharacterLibrary`, `Character`, cargador con KTX2 + meshopt).

## Cómo se generan

```bash
npm run models:rocketbox            # descarga (git sparse + LFS), convierte y escribe public/models/rocketbox/
npm run models:rocketbox -- --anims # solo animations.glb
npm run models:rocketbox-check      # pies, velocidad al caminar, asiento y UV (sin navegador)
npm run test:findthem-realistic     # prueba en navegador (Playwright + Chromium), con capturas
```

`ROCKETBOX_SRC=/ruta/al/clon` usa un clon ya descargado. El commit de origen está fijo en
`scripts/rocketbox/characters.mjs`. Las dependencias pesadas (FBX2glTF, gltf-transform, sharp, codificador
KTX2) viven en `scripts/rocketbox/package.json`, no en la app.

Por personaje: FBX → glTF (FBX2glTF) → se quitan los huesos de los dedos y de la cara (80 → 32 huesos,
≤ 4 influencias por vértice) → 175 blendshapes se reducen a parpadeo, sonrisa y sorpresa → atlas 1024 de
color, normal y ORM (el specular se convierte en rugosidad; el canal R marca la ropa para teñirla) → malla
simplificada a LOD0 ≤ 8 000 y LOD1 ≤ 2 500 triángulos → KTX2 (ETC1S color/ORM, UASTC normal, con mipmaps) →
meshopt + cuantización. Cada personaje sale en `<id>.glb` (LOD0 + LOD1) y `<id>.lite.glb` (solo LOD1,
texturas 512) para equipos lentos. Las 10 animaciones (idle, walk, run, wave, point, talk, cheer, sitDown,
sit, lookAround; versión femenina y masculina) van en un solo `animations.glb` compartido.

## Cifras (de `public/models/rocketbox/manifest.json`)

| Personaje | Triángulos origen | LOD0 | LOD1 | Draw calls | glb | glb lite | Texturas en GPU (aprox.) |
|---|---|---|---|---|---|---|---|
| female-adult-01 | 8 732 | 7 780 | 2 435 | 2 | 687 KB | 234 KB | 3,3 MB (lite 0,8 MB) |
| male-adult-01 | 7 440 | 7 440 | 2 436 | 2 | 638 KB | 223 KB | 3,3 MB (lite 0,8 MB) |
| medical-female-01 | 8 328 | 7 776 | 2 436 | 2 | 668 KB | 224 KB | 3,3 MB (lite 0,8 MB) |
| police-male-01 | 8 687 | 7 759 | 2 424 | 1 | 813 KB | 262 KB | 3,3 MB (lite 0,8 MB) |
| animations.glb | | | | | 622 KB | | |

Los cuatro juntos: 30 755 triángulos y 7 draw calls de color, más 4 de sombra (solo la malla opaca proyecta
sombra) = 11 de 12. En la versión liviana no hay sombras dinámicas (una sola llamada de sombras falsas).
"Texturas en GPU" es la estimación del pipeline según el formato al que se transcodifica cada KTX2.

Comprobado sin navegador (`check.mjs`): pies en el suelo (±5 mm), velocidad de caminata medida en los pies
igual a la del clip (1,25 vs 1,22 m/s mujer; 1,01 vs 1,01 hombre), sin patinar perceptible, y UV alineadas
con el atlas. Los clips de silla de Rocketbox dejaban los pies 13 cm (mujer) / 5 cm (hombre) bajo el suelo:
el pipeline sube la raíz (`SIT_LIFT`) y la banca de la escena quedó a 50 cm.

## En tiempo de ejecución

- Un solo `GLTFLoader` + `KTX2Loader` (transcoder en `public/vendor/basis/`, `detectSupport` sobre el
  renderer real) + `MeshoptDecoder`; caché con conteo de referencias. Cada personaje en escena es un
  `SkeletonUtils.clone` del modelo cargado.
- LOD a partir de 12 m (con margen para no parpadear), descarte por frustum propio y el mixer no se actualiza
  si el personaje está fuera de cámara. Cara (parpadeo) solo en LOD0.
- Transiciones con `crossFadeTo` de 0,3 s. Con `prefers-reduced-motion`: sin vaivén de cámara y el hombre
  aparece ya sentado.
- Ropa: `setOutfitTint(color, cantidad)` tiñe solo las zonas de ropa del atlas (máscara en ORM.r), con un
  material TSL que funciona en WebGPU y WebGL2.
- Si el equipo va por debajo de 28 FPS durante 4 s, pasa a LOD1 y resolución 1×.

## Pendiente o sin verificar

- Capturas y la prueba en navegador: el entorno donde se hizo no tenía Chromium. `npm run
  test:findthem-realistic` las genera en `.cache/rocketbox/shots/`.
- El uniforme del policía trae de origen un parche con una bandera extranjera.
- El atlas deja libre cerca de un cuarto (el pelo usa la mitad inferior izquierda); se puede apretar más.

## Escalar a los 117 personajes

- El pipeline ya es por lista: añadir entradas en `CHARACTERS` (y una celda de atlas si aparece una parte
  nueva, como gafas o casco). Unos 45 s por personaje en un equipo normal; con 117, ~1,5 h y ~85 MB de glb
  (~30 MB en versión lite). Convendría correrlo en CI y publicar los glb en un bucket, no en git.
- Las animaciones no se repiten por personaje: un `animations.glb` por género sirve para todos (los niños de
  Rocketbox usan otro esqueleto/proporciones y necesitarían su propio juego de clips).
- En escena, más de ~6 personajes en LOD0 en un celular de gama media pide instanciar los lejanos (LOD1 con
  animación por texturas o impostores) en vez de un mixer por personaje.
- Revisar uno a uno lo que traen de origen (logos, banderas, accesorios) antes de usarlos en clase.


## Segunda etapa (dic 2026)

### Find Them! realista
- `src/features/findthem/realistic/world/`: mapas (`maps.ts`, `MAP_ORDER`, en `places.ts`: park, fair, amusement, hospital, school, livingRoom),
  kit de piezas, árboles, utilería y texturas procedurales del suelo.
- `crowd.ts`: multitud con separación entre personas y obstáculos (círculos/cajas de cada mapa). `maxPenetration()`
  lo mide en las pruebas.
- `questions.ts`: varias preguntas por mapa a partir de lo que hace y lleva cada persona.
- El médico (`medical-male-01`) no se sienta: la bata atraviesa el banco.

### Wear Them! realista (`src/features/findthem/wear/real/`)
- `src/lib/characters/garments.ts`: índice del cuerpo (`indexBody`: posiciones de reposo, pesos densos, marcas
  como cintura, cuello, ojos, orejas, muñecas) y constructores de prendas que siguen la superficie del cuerpo
  (`shell`, `skirt`, `ring`, `collar`, `rigid`…). Cada prenda sale con piel (skinIndex/skinWeight) copiada del
  cuerpo, más `bind` (posición de reposo) y `edge` (distancia al dobladillo) para el material.
  Ojo: no llamar `skeleton.pose()` en estos GLB; el reposo se calcula con la matriz de la pelvis.
- `outfit3d.ts`: de los rasgos de vestir (`Traits` de wearData) a prendas con clave estable y color.
- `fabrics.ts`: materiales TSL por tela (punto, jean, lana, plumón acolchado, cuero, paja, metal, lentes…) con
  detalles dibujados (canalé, pespunte, botonera, cremallera, bolsillo) y el efecto de tejer/destejer.
- `stage.ts` (WearStage): renderer con fondo transparente sobre el paisaje de la estación, luces de estudio,
  sombra, cámara que enfoca la zona de la prenda, giro arrastrando. `prepare()` compila los sombreadores antes
  de mostrarse; si la GPU rechaza alguno, `RealHero.tsx` deja la imagen 2D de siempre.
- Personajes base (ropa ajustada): mujeres female-adult-01/03/05/08/14, hombres male-adult-01/03/06/09/12.

## Tercera etapa (dic 2026)

### Wear Them! con ropa 3D
- Personajes: `sports-female-01` y `sports-male-01` (LOD0 a 24 000 triángulos). Su traje de baño viene en la
  malla del cuerpo: `stage.ts` lo oculta bajo la ropa y lo recolorea a piel donde podría asomar.
- Capas sin atravesarse (`garments.ts`): `clearOver` separa una prenda de las de debajo (abrigos sobre
  suéter/camiseta, pantalón sobre botas), `relaxEdge` alisa el bajo, `trimHidden` no dibuja lo que el abrigo
  tapa del todo (evita manchas en axilas al animar). Faldas: `under` (prendas que no deben asomar) y
  `overOutside` (la falda del abrigo arranca por fuera del cuerpo del abrigo y lo solapa 8 cm).
- Gorro, bufanda de dos vueltas con flecos, mitones con pulgar, botas de invierno con caña hasta el empeine.
- Vista previa sin navegador: `node scripts/rocketbox/preview-wear.mjs <id> <estación> <semilla> [--zoom=full|head|top|chest|feet|hands] [--only=…] [--tint] [--nohide]`
  (deja PNG en `.cache/wear-preview/`).

### Find Them!: cámara y gente
- Cámara orbital (`scene.ts`): giro (`yaw`) e inclinación (`pitch`, 12°–85°) además de mover y acercar.
  Botón "Arrastrar: mover / girar" (con "girar", un dedo o el clic izquierdo giran en cualquier dirección),
  dos dedos (girar = rotar, deslizar juntos arriba/abajo = inclinar, pellizcar = acercar), clic derecho o
  central, Shift + rueda, teclas Q/E (girar), R/F (inclinar), flechas/WASD (mover), N (norte). Botones de
  girar, vista desde el suelo y brújula.
- `crowd.ts`: metas con propósito (lejos y hacia adelante), giros con inercia, ritmos distintos (algunos
  pasean despacio), seguir el paso de quien va delante, rodear grupos que conversan y miradas con la cabeza
  (`Character.lookYaw`, gira cuello y cabeza alrededor del eje vertical del mundo). Nadie cambia de acción,
  así las preguntas siguen siendo ciertas.

## Cuarta etapa (dic 2026)

- Wear Them! (`WearThem.tsx`) solo usa `RealHero` (Rocketbox). El motor antiguo de dibujos (`gfx/`) ya no existe.
- Iconos de prenda: `wear/real/icons.ts` rasteriza en CPU la misma `Garment` que se viste
  (`iconView` fija el ángulo de cada prenda). Vista previa: `scripts/rocketbox/preview-icons.mjs <id>`.
  Imágenes fijas de Wear Words: `scripts/rocketbox/make-word-icons.mjs` → `public/visuals/wear/`.
- Accesorios nuevos en `outfit3d.ts`: diadema (rayos contra los triángulos del cráneo + pelo pegado),
  mochila (correas como cinta con holgura frente a la nube de puntos de la ropa de debajo), corbatín
  y pulsera rígidos. La corbata se recorta en V y se separa de la camisa con la misma nube de puntos.
- `preview-wear.mjs --add=clave:color,…` agrega prendas del catálogo para revisarlas.


## Find Them! realista: modos y escenarios (diciembre de 2026)

- **What are they doing?** (por defecto): pistas por acción y lugar (`questions.ts`).
- **What do they look like?** (`?mode=look`, `looks.ts`): pistas por altura (tall/short), contextura (slim/heavy),
  pelo (color, rizado, calvo), barba, color de la camiseta (y de rayas), jeans, gorra / beanie / sun hat y gafas /
  gafas de sol. Los gorros y gafas son las mismas piezas 3D de Wear Them! (`outfit3d.ts → headWear`, `wear.ts`).
  La altura y la contextura se ajustan por copia (`Character.setBodyScale`) respecto a la mediana de los adultos
  de su género, con una banda de "media" para que nadie quede en tierra de nadie. Los rasgos propios de cada
  personaje (`BASE_LOOKS`) salen de sus atlas de color; lo dudoso queda en `null` y cuenta como "podría ser" al
  comprobar que cada pista solo encaja con una persona (`npm run test:findthem-looks`).
- **La fiesta de cumpleaños** (`world/room.ts`, mapa `livingRoom`): sala de 11 × 8,5 m con muebles detallados,
  18 personas (13 en versión liviana), solo oficios que tienen sentido en una fiesta y paredes que se bajan cuando
  quedan entre la cámara y la sala (`MapSpec.onView`).
- **A quién se tocó** (`scene.ts → pick`, `pick.ts`): se decide al apoyar el dedo, por el cuerpo visible (malla en
  la pose del último fotograma) y no por cercanía. Si el dedo tapa a varias personas pequeñas y una es la buscada,
  la cámara se acerca y se pide tocar otra vez, sin contar fallo.
- Si el dispositivo pierde la GPU, la página monta la escena otra vez con la misma gente y la misma pregunta.
- `npm run test:findthem` (navegador): enlaces viejos, salir y «atrás», GPU perdida, toques en los seis lugares y
  partidas. Se puede partir: `node scripts/test-find-them.mjs --only=taps --maps=park,fair`.
- Capturas en navegador: `npm run shots:findthem-looks` (RB_MAPS=park,livingRoom) → `.cache/rocketbox/looks/`.
