# Banda sonora: cómo se hace y cómo reutilizarla

Música original escrita como código. No hace falta tocar nada de esto para usar la app: los MP3 ya están en
`public/audio/doodle-lab/`. Sirve para cambiar una pieza o para hacer la música de otro juego.

- `band.py`: el estudio. Partituras en pulsos, instrumentos de MuseScore General (licencia MIT) por FluidSynth,
  mezcla y sonidos electrónicos propios. Vale para cualquier juego.
- `score.py`, `cues.py`, `sfx.py`: la música de Pass the Doodle y You Draw (Fa mayor, 120 pulsos por minuto).
- `render.py`, `pack.py`: escriben los MP3 y el mapa que lee la app (`score.json`).
- `check.py` (notas que chocan), `seams.py` (uniones de los ciclos): revisiones por medición.

```bash
sudo apt install fluidsynth musescore-general-soundfont ffmpeg && pip install numpy scipy
cd scripts/soundtrack
python3 render.py > render.log && python3 sfx.py && python3 seams.py
python3 pack.py ../../public/audio/doodle-lab ../../src/components/doodlelab/music/score.json
```

## En la app
`src/lib/soundtrack/conductor.ts` es el reproductor, común a cualquier juego: `new Conductor(score, carpeta)`.
`play` pone una pieza en un momento exacto del reloj de la página, `hit` un efecto (suelto, en un momento o en la
siguiente división del pulso) y `next` dice cuándo cae el próximo pulso, para que la animación caiga con él.
Ejemplo de uso: `src/components/doodlelab/music/band.ts`, `src/features/youdraw/sfx.ts` y `wheel.ts`.

A 120 pulsos por minuto un segundo son dos pulsos y diez segundos cinco compases: por eso los últimos diez
segundos de cada turno son una pieza que termina justo en cero. La rueda de You Draw pasa sus últimos diez
pines en 4, 3, 2 y 1 por pulso, los mismos momentos escritos en `y_spin`.

## Los juegos de clase (`class-games/`)
Phrasal Verb Roulette, Bingo, Border Hop, Clue Hunt, Two Truths, Too Good to Be True, Would You Rather, Word Rain,
Sentence Builder, Spelling Bee, Fast Match y las cartas de los profes. `capture.mjs` saca las notas de la música
de antes (`notes.json`), `kit.py` tiene los instrumentos y la mezcla, y cada juego es un archivo. Escriben los MP3 en
`public/audio/<juego>/` y el mapa en `src/lib/soundtrack/scores/<juego>.json`.

```bash
cd scripts/soundtrack/class-games
python3 roulette.py                 # un juego · themes.py <tema> para las músicas de Bingo, Border Hop y Clue Hunt
python3 look.py                     # mide uniones, golpes, volumen y equilibrio
node ../build-standalone.mjs        # el reproductor para los juegos en HTML de public/modules
npm run test:class-music            # archivos, mapas, tiempos y que lo anterior esté al día
```

Las ruletas comparten la curva de `src/lib/soundtrack/spin.ts` (los últimos diez pines, 4, 3, 2 y 1 por pulso).
Los juegos en HTML usan `public/modules/_arcade/soundtrack.js`, que se genera: si cambia `conductor.ts`, `spin.ts` o
un mapa, hay que volver a correr `build-standalone.mjs`.

## Juegos de acción y 3D (música tocada en vivo)
Tres piezas sin archivos de audio, en `src/lib/soundtrack/`:

- `pulse.ts`: el reloj que comparten música y efectos. `snap` (siguiente pulso), `run` (la primera nota ya, las demás
  a ritmo) y `land` (la música llega a un momento exacto en el primer tiempo de un compás). También afina los efectos.
- `tracks.ts`: toca un MP3 por compases, para repetirlo o saltar de parte sin que se note (Language y English Defenders).
- `tunes.ts`: melodías pequeñas para juegos tranquilos (Find Them!, Wear Them!, Where Is It? y Da World).

English Defenders, Da World y Taxi Rush no leen `src/`: `node scripts/build-pulse.mjs` les escribe su copia, y
`npm run test:game-music` avisa si quedó vieja.
