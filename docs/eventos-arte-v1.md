# Spec visual "Bingo & Clue Hunt" (solo código: SVG/CSS/Canvas)

Nota: leí tokens reales de short-circuit (L12-23: bg #0F1922, panel #17242F, cobre #A6572B, teal #1F6F63, azul #2C5FA8, ciruela #8E3B6B, ocre #8A6500; claros #5FC4B2/#8FB6EA/#DFA0C4/#E0C36A), cellphone-case (L13-77) y royal-roulette (Cinzel + Libre Baskerville, bordes dorados 1.5px, radio 4px, fondo #efe7d6). No abrí royal-tree.png (supuesto: paleta de tu briefing). Diwali: `.ch` en `/home/user/ECYR-English/src/features/cluehunt/cluehunt.css` L2.

## A) MENÚ PRINCIPAL "rubber hose 1930s"

**Paleta** (`--` en :root del menú)
- --paper #F1E4C3 (fondo crema), --paper-2 #E4D1A0 (sombra/hatching claro), --sepia #7A5A33, --ink #14100C (trazo y texto principal)
- --red #C4412F (bolas, botón jugar), --red-d #8E2A1E (sombra roja)
- --yellow #E8B93C (bolas, rayos), --yellow-d #B58A1E
- --blue #5B7C99 (desaturado, Clue Hunt), --blue-d #3E5A74, --teal #6E9C8F (acento chips)
- --glove #FBF6E6 (guantes/ojos), --ok #3F7A4B
- Contraste AA: ink sobre paper 15:1; glove sobre red #C4412F ~4.6:1 (solo texto ≥18px bold); texto sobre blue-d #3E5A74 con glove ~6.5:1. Nunca texto pequeño sobre yellow con glove; usar ink.

**Tipografía** (Google Fonts, `display=swap`)
- Display: "Rubik Mono One" NO; usar **"Chango"** (título, botones, números de bola) o fallback "Lilita One". Texto legible: **"Fredoka"** 500/600 (cuerpo, chips, descripciones, ≥16px móvil, ≥22px proyector). Números/rótulos de título-card: "Special Elite" opcional.
- Título 1920: 168px/0.95, letter-spacing .01em, relleno --yellow, contorno ink 10px (paint-order stroke), sombra offset 8px 8px 0 ink. Móvil: clamp(56px,16vw,72px).

**Línea y sombreado**
- Trazo ink 6px (proyector) / 4px (móvil), `stroke-linecap/linejoin: round`. Grosor irregular: duplicar el path con un segundo trazo 2px desplazado 1.5px con stroke ink .6 opacidad.
- Hatching: `<pattern id="hatch">` 8×8, líneas a 45° stroke ink 1.5px, opacidad .35; aplicar en el lado inferior-derecho de bolas/tarjetas con clip-path. Sombra plana adicional --paper-2 offset 6px.
- Esquinas: border-radius 28px tarjetas, 999px chips.

**Efectos de película** (capas `position:fixed; inset:0; pointer-events:none`, z: grano 3, rayas 4, viñeta 5, marco 6)
- Grano: canvas 256×256 de ruido, repetido, opacidad .14, mix-blend multiply; cambiar `translate` aleatorio (±64px) con `steps(1)` cada 83ms (12 fps). Con 2 canvases alternados si prefieres no regenerar.
- Viñeta: `radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(20,16,12,.55) 100%)`.
- Parpadeo exposición: opacidad overlay #fff 0→.06→0 en 90ms, intervalo aleatorio 2.5–6 s. Brightness del root 1→1.05.
- Rayas verticales: `repeating-linear-gradient(90deg, rgba(20,16,12,.05) 0 1px, transparent 1px 7px)`, más 1–2 líneas arañazo 1px a x aleatorio, reposicionadas cada 167ms (2 de 12fps), opacidad .25.
- Marco title-card: borde interior de 14px (proyector) / 8px (móvil) ink, dentro filete 3px --paper a 10px, esquinas con SVG de ornamento (rombo + 2 líneas 24px). Fondo ligeramente sepia (#F1E4C3 → #E4D1A0 gradiente radial).
- Salvaguarda rendimiento: sin `filter` SVG animado; grano solo canvas 256².

**Animaciones** (reloj global: `setInterval`/CSS `steps(1)` a 83.3ms)
1. Boil/wiggle: cada elemento dibujado tiene 3 variantes de `d` (±1.5–2px de ruido en los puntos de control); ciclar A→B→C→B con `steps(1)` en 250ms por ciclo (3 frames/ciclo, 12fps global). Implementación: 3 `<g>` apilados con `opacity` alternada por `animation: boil 250ms steps(1) infinite`, delays 0/83/167ms. Aplicar a bolas, bombo, mascota, título, bordes de tarjetas.
2. Bolas que rebotan (5 bolas ambiente, 90–140px): caída con `cubic-bezier(.33,0,.67,1)` 700ms, rebote con `cubic-bezier(.2,.8,.4,1)` 520ms. Squash al impacto: scale(1.25,.75) 90ms, stretch en vuelo: scale(.88,1.15). Altura máxima 220px. Desfase 0/180/360ms, rebote contra el borde inferior del marco.
3. Bombo (jaula) giratorio: SVG 360px, rotación 12s linear infinita, bolas dentro en física simple (canvas, 14 bolas) con rebotes; manivela asa gira 3.2s. Soporte tambaleante: translateY ±2px en steps.
4. Título "respira": scale 1→1.035→1 en 2400ms `ease-in-out` infinito, más rotación ±0.8deg; letras individuales con desfase 60ms (bounce secuencial de entrada: translateY -40→0, 420ms `cubic-bezier(.34,1.56,.64,1)`).
5. Mascota "Bola Bo" (bola roja #C4412F, número blanco "B-7" en círculo glove, ojos pie-cut con pupilas ink de 40% tamaño y cuña cortada a 30°, brazos "rubber hose" tubo 10px con guantes glove de 4 dedos, zapatos ink con calcetines glove, sin cara de Cuphead; sombrero de ala opcional no). Saludo: brazo derecho rota ±25° 600ms ease-in-out ×3 cada 6s; cuerpo bobbing translateY ±6px 900ms; parpadeo ojos 120ms cada 3–5s.
6. Confeti: 40 partículas rectángulos/serpentinas 10×18px, colores red/yellow/blue/teal, caída 3.5–6s linear con rotación steps a 12fps, solo en celebraciones y en la entrada del menú (ráfaga única, 1.2s).
7. Iris-in de entrada: máscara `clip-path: circle(0% at 50% 55%)` → `circle(150% at 50% 55%)`, 900ms `cubic-bezier(.22,.9,.3,1)`; fondo negro ink de entrada con título tras 500ms. Salida iris-out 600ms al pulsar Jugar.
8. Bombillas/lamparitas del marco (opcional): 12 puntos yellow parpadeando secuenciados 140ms.

**Interacciones**
- Hover tarjeta: translateY -6px + rotate(-0.6deg) 160ms `cubic-bezier(.34,1.56,.64,1)`; sombra offset sube de 6 a 10px.
- Press: translateY +4px, scale(.97), sombra offset 2px, 80ms; liberar con overshoot 160ms.
- Botón Jugar: fondo --red, texto glove en Chango 28px, borde ink 5px, hover: wiggle ±2deg ×2 en 240ms y brillo +6%.
- Foco visible (`:focus-visible`): outline 4px solid #1B4DB3 con offset 3px + halo 2px glove; nunca `outline:none`.
- Chips nivel: A1–C2, 56×44px proyector / 48×44px móvil, estado normal paper-2 borde ink 3px; hover bg --yellow; activo bg --red texto glove + check mini; deshabilitado opacidad .45, `aria-disabled`, borde discontinuo.

**Accesibilidad**: `prefers-reduced-motion: reduce` → sin boil (solo variante A), sin grano animado (estático), sin parpadeo, sin bolas/bombo rotando, iris-in reemplazado por fade 200ms, confeti off. Todos los controles ≥44×44px. `aria-label` en cada tarjeta; el decorativo con `aria-hidden`. Botón mute accesible en esquina.

**Layout** (1920×1080 / 1366×768)
- Franja superior (marco interior 14px): título "BINGO & CLUE HUNT" centrado, 168px; subtítulo Fredoka 28px "English with Bola Bo". Mascota a la izquierda (360px), bombo a la derecha (340px).
- Fila chips A1–C2: 6 chips, gap 12px, centrados, bajo el título; etiqueta "Level" Fredoka 600 22px.
- Dos secciones lado a lado (2 columnas, gap 48px, ancho 800px c/u en 1920; 620px en 1366): cabecera sección con icono (bola / lupa) + título Chango 44px + línea ondulada ink. Fondo sección: Bingo bg #F7D78A (amarillo suave) / Clue Hunt bg #B7C9D6 (azul desat.).
- Tarjeta de actividad (grid 2×N, 360×300 proyector): portada SVG 100% ancho × 150px (borde 5px ink, radio 20px), nombre Chango 26px, chips pequeños (nivel "B1" bg red, idioma "EN/ES" bg blue-d con glove), botón "Play" 56px alto. Tarjeta Clue Hunt: sobre secreto crema con sello rojo de cera, lupa que se mueve (rotate ±8° 1.6s) al hover.
- Móvil 360×740: título 2 líneas 56px, chips en 2 filas de 3 (flex wrap), secciones en columna, tarjetas ancho 100% -32px, 1 columna; mascota 140px arriba derecha; sin bombo (se oculta), grano 128².

**Música (opcional, botón mute, persistida en localStorage, off por defecto, inicia tras gesto)**
Ragtime/swing procedural WebAudio, 128 BPM (swing 62%: corcheas con 1.9:1), 4/4, 8 compases en bucle, progresión C–A7–D7–G7.
- Piano stride: mano izquierda alterna bajo (beat 1,3) / acorde (2,4) con OscillatorNode triangle + `BiquadFilter` lowpass 1800Hz, envolvente 5ms ataque / 280ms release; mano derecha melodía sincopada onda square suavizada (gain .08) con `PeriodicWave` rica en armónicos impares; añade vibrato nulo para "honky-tonk": detune ±12 cents aleatorio por nota.
- Contrabajo: sine + triángulo -1 oct, walking quarter notes, lowpass 400Hz, gain .22, ataque 8ms, decaimiento 220ms.
- Batería escobillas: ruido blanco filtrado bandpass 5kHz (Q .7) en swish en cada tiempo con envolvente 90ms, hi-hat en 2 y 4 con cuadrado 8kHz muy suave; bombo suave sine 60Hz en 1,3 (gain .15).
- Master: DynamicsCompressor, gain .35, filtro paso-bajo 6.5kHz para sonido de 78rpm, y crackle opcional (ruido impulsivo, densidad 1/200ms, gain .02). Pausa en `visibilitychange`.

## B) TEMAS POR PAQUETE (`data-theme` en el contenedor de partida; host y móvil comparten tokens)

Tokens comunes: `--bg --panel --ink --muted --accent --ok --bad --font-display --font-body --font-mono --radius`.

**1. short-circuit**
- --bg #0F1922; --panel #17242F; --ink #EAEDE8; --muted #8A99A3 (AA 6:1 sobre panel, valor ajustado); --accent #A6572B (texto sobre él #F4F6F2, 4.8:1); --ok #5FC4B2; --bad #E0735A; extra --line #2A3742, --amber #E0C36A.
- Fuentes: Space Grotesk 600/700 (display), Source Serif 4 400 (cuerpo), IBM Plex Mono 500 (números/hints).
- Tarjeta/cartón: panel #17242F, borde 1.5px --line, esquinas 6px, "tornillos" 6px en esquinas, traza PCB SVG en el fondo (líneas 1px #2A3742, ángulos 45°). Casilla: hueco con pad circular 10px en la esquina superior izquierda (nodo).
- Marcado: el nodo se enciende (LED #5FC4B2 con glow `0 0 12px #5FC4B2aa`), traza cobre #A6572B se ilumina hacia casillas vecinas con `stroke-dashoffset` 300ms linear; ficha = "chip" cuadrado con pata (IC).
- Rechazado (aún no salió): nodo rojo #E0735A parpadea 3× 100ms, casilla vibra translateX ±4px 240ms, destello de arco SVG zigzag blanco 120ms y luego oscurece (cortocircuito) con un "humo" gris de 2 círculos ascendiendo 500ms; vuelve a normal.
- Acierto: chispa (6 líneas radiales amarillas #E0C36A, 180ms, escala 0→1.4). BINGO: todas las trazas de la línea se encienden en secuencia 80ms/casilla, flash panel #FFE9A8 al 15%, el texto "BINGO" en Space Grotesk 700 con contorno cobre; luz "ON" central estilo interruptor que sube 200ms.
- Iconos SVG: node-led (círculo con anillo), spark (rayo 6 puntas), zigzag-arc (cortocircuito), pcb-trace (patrón repetible), chip-IC (ficha), screw (tornillo), smoke-puff (humo), switch (interruptor).

**2. cellphone-case**
- Claro: --bg #F1F0F4; --panel #FFFFFF; --ink #1B1C22; --muted #65636F; --accent #AC3853; --ok #26714A; --bad #AC3853. Oscuro: --bg #14151A; --panel #1C1E27; --ink #EAE8E4; --muted #8E8B98; --accent #DE8896; --ok #7FC79B; --bad #DE8896. Colores de tiempos verbales mantener: #96590E, #255E88, #AC3853, #26714A (claro) / #E0A458, #7FB2D9, #DE8896, #7FC79B (oscuro). Seguir `prefers-color-scheme`, con toggle manual.
- Fuentes: Instrument Serif (display), Newsreader 400 (cuerpo), JetBrains Mono 400/600 (hora, checks, números).
- Tarjeta/cartón: pantalla de móvil, marco 14px radio 28px, con notch pill 60×6px arriba; cada casilla es una burbuja de chat (radio 18px 18px 18px 4px, fondo panel, borde 1px --rule), con hora mono 11px y "typing dots" en reposo.
- Marcado: la burbuja se vuelve verde/azul con check doble: ✓✓ gris (#8E8B98) → azul (#2C7BE5 claro / #7FB2D9 oscuro) en 200ms `ease-out`; "Read" mono.
- Rechazado: la burbuja tiembla ±3px 220ms, aparece "!" rojo, un corazón agrietado cae 400ms; notificación pop-up "Not yet..." slide-down 260ms.
- Acierto: burbuja de notificación banner (slide-in desde arriba 280ms, 3 s) + vibración "ding"; ráfaga de 5 corazones flotando (opacity 1→0, translateY -80px, 900ms). BINGO: captura de pantalla flash blanco 100ms + marco de "screenshot" con borde recortable (flash, escala .96→1, sombra 20px), corazón gigante palpitando 3×, texto "SEEN" estilo roman.
- Iconos SVG: chat-bubble (con y sin cola), check-single, check-double, phone-frame, notification-banner, heart-broken, heart-full, screenshot-corners, typing-dots, lock-screen.

**3. british-royal**
- --bg #14213D; --bg-2 #1F4E8C; --panel #FFFDF7; --ink #1D2433 (sobre panel crema 14:1); --muted #6B5A35 (AA sobre crema 6.2:1); --accent #C9A54A (oro; sobre navy 6.8:1); --ok #2F6B3B; --bad #8C1D2F (granate); --paper #EFE7D6; --cream-text #F5ECD6.
- Fuentes: Cinzel 700 (display, mayúsculas, letter-spacing .06em), Libre Baskerville 400/italic (cuerpo).
- Tarjeta/cartón: cartón crema #FFFDF7 sobre fondo navy; borde exterior 2px oro con filete interior 1px a 4px; esquinas 4px con ornamento de esquina SVG; encabezado con corona 24px y escudo heráldico (león + unicornio simplificados: 2 siluetas); bunting Union Jack sutil: triángulos #14213D/#8C1D2F/#FFFDF7 opacidad .5 arriba, 18px de alto, colgando en curva.
- Casilla retrato: ver sección C. Marco dorado biselado (gradiente #E5C878 → #C9A54A → #9C7A2B), 3px.
- Marcado: sello de lacre granate #8C1D2F (círculo 36px con borde irregular, iniciales/corona grabadas en #5E111F) cae desde scale 1.8 → 1 en 220ms `cubic-bezier(.3,1.6,.5,1)`, con "estampa" (sombra expandiéndose 140ms).
- Rechazado: el retrato hace "shake" ±5px 240ms, tinte granate rgba(140,29,47,.25) 300ms, aparece "Not on the list" en Baskerville italic 12px; ficha rebota fuera.
- Acierto: destello oro `box-shadow 0 0 0 0 rgba(201,165,74,.7) → 0 0 24px 8px` 500ms; trompetas "fanfarria" opcional. BINGO: lluvia de confeti oro/granate/azul, corona que aterriza sobre el título 600ms con bounce, cortinas rojas laterales se abren 800ms, texto "God Save the Bingo!" en Cinzel.
- Iconos SVG: crown, heraldic-shield, union-jack-bunting, wax-seal, portrait-frame, scepter, rose, lion-rampant, curtain, fleur-de-lis (esquina).

**4. diwali** (existente, solo resumen)
- --night #1B0832, --night2 #2C0D4D, --gold #F6B42C, --gold2 #FFD977, --mag #C2185B, --teal #0F8A7E, --orange #F39A1E, --purple #5B1A6B, --cream #FDF3E0, --ink #FFF7EA, --muted #D9C6EE, --ok #1F9D55, --bad #FF9AA8. Fuentes: las definidas en el CSS existente (reutilizar sin cambios). Diyas, mandalas, luces: mantener y añadir únicamente casilla palabra+imagen (sección C) respetando esos tokens.

## C) BINGO EN MÓVIL (360×740)

**Cartón 3×4 (12 casillas)**: 3 columnas × 4 filas. Contenedor ancho 328px (margen 16px), alto 4 filas. Gap 8px. Casilla: 98.67×~110px (3 col: (328-16)/3=104px; usar 104×112px, relación 13:14). Altura total 4×112+3×8=472px. Cabecera de cartón 56px (nombre del paquete + progreso "5/12"), pista actual 72px (la última pista llamada) arriba; bajo el cartón barra de acción 56px. Total 56+72+472+56 = 656px + safe areas (≈84px). Fuente palabra 14px Fredoka 600 (diwali) / Cinzel 12px (royal).
- Casilla retrato (british-royal): retrato SVG/ilustración 104×80 en marco dorado 3px biselado radio 4px; nombre bajo, Cinzel 11px 700 uppercase, 1 línea ellipsis, fondo crema; área táctil ≥44px (toda la casilla 104×112). Estado normal: borde oro, sombra 0 2px 0 #9C7A2B. Pulsada (press): scale .96 80ms.
- Casilla palabra+imagen (diwali): imagen 56×56px centrada arriba (icono SVG sobre círculo gold2 #FFD977 de 64px), palabra bajo en Fredoka/fuente existente 15px 600 color --ink sobre panel #2C0D4D, borde 2px --gold, radio 14px; marcada: borde --ok y halo.
- Ficha marcada: sello 40px (royal granate) / diya encendida 36px (diwali) / LED (short-circuit) / check-doble azul (cellphone) centrado sobre la casilla en 70% de opacidad de la casilla inferior; casilla marcada reduce saturación del retrato a 60% y añade etiqueta ✓ mínima visible para daltónicos (no depender solo de color).
- Rechazo (aún no salió): 240ms: translateX 0→-6→6→-4→4→0 px con `ease-out`, overlay --bad rgba .25 y icono "×" 28px aparece 0→1 en 120ms, se desvanece 300ms después; `navigator.vibrate(40)` si existe. Mensaje accesible `aria-live="polite"` "Not called yet". Cooldown 600ms para evitar spam.
- Estados: hover no existe en táctil; `:focus-visible` outline 3px #FFD977 (royal #C9A54A) offset 2px; deshabilitado (partida terminada) opacidad .5.

**Proyector (1920×1080)**
- Layout 3 zonas, padding 48px. Izquierda 1100px: llamador. Derecha 700px: jugadores (arriba) + historial (abajo).
- Llamador: bola/carta sale del bombo (bombo 320px arriba izq., la bola recorre curva bezier 700ms hasta el centro, escala 0.4→1, rotación 540°, `cubic-bezier(.2,.9,.3,1)`), landing con squash 120ms. Bola de 280px con número (Chango 140px) o carta temática 420×560 (royal: retrato; diwali: imagen+palabra). Pista grande debajo: Fredoka/Baskerville 56px, línea máx. 2, color --ink sobre panel con contraste ≥7:1, subpista pequeña 28px muted. Pista aparece letra a letra 25ms/char (reduced-motion: instantánea).
- Historial: tira de últimas 12 llamadas, miniaturas 88×88px en 2 filas, cada nueva entra deslizando desde la izquierda 260ms; la más reciente borde accent 4px. Scroll horizontal oculto.
- Lista de jugadores: filas 64px alto, avatar 44px, nombre 24px, barra de progreso 14px de alto (0–12 casillas) con segmentos de 12; cuando hay línea/bingo la fila sube con animación FLIP 300ms ease y borde dorado. "Cerca" (≥10/12): pulso accent 1.2s.
- Pantalla ganador: overlay con fondo del tema al 92% opacidad, iris-in 700ms; título "BINGO!" 220px Chango (menú) o fuente del tema; nombre ganador 96px; cartón ganador reducido (480px) a la derecha con casillas marcadas; podio con los 3 primeros (altura 220/180/140px); botones "Play again" 72px alto / "Back to menu"; confeti 120 partículas 5s; música de victoria stinger 2.2 s (trompeta + glissando de piano).
- 1366×768: escalar con `clamp()`/unidad `--u: min(1vw, 1.78vh)`; mínimo de pista 40px, historial 10 miniaturas 72px.

## Criterios de aceptación visuales
1. Todas las animaciones respetan `prefers-reduced-motion` (se verifica con emulación en DevTools).
2. Texto cuerpo ≥4.5:1 y texto grande ≥3:1; verificar con herramienta (axe/Lighthouse).
3. Ningún elemento <44×44px táctil; foco visible en todo lo interactivo.
4. Menú a 60 fps estables: ≤ 4 canvas/capas fijas, sin filtros SVG animados; grano ≤256².
5. Bola/ficha: ojos pie-cut originales, sin similitud directa con ningún personaje o logo existente.
6. Cada tema se distingue en miniatura (paleta + motivo) sin leer texto.
7. Cartón 3×4 sin scroll horizontal a 360×740 y sin recortes con safe-area.