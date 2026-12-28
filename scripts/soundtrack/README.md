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

## Juegos de acción y 3D (música tocada en vivo)
Tres piezas sin archivos de audio, en `src/lib/soundtrack/`:

- `pulse.ts`: el reloj que comparten música y efectos. `snap` (siguiente pulso), `run` (la primera nota ya, las demás
  a ritmo) y `land` (la música llega a un momento exacto en el primer tiempo de un compás). También afina los efectos.
- `tracks.ts`: toca un MP3 por compases, para repetirlo o saltar de parte sin que se note (Language y English Defenders).
- `tunes.ts`: melodías pequeñas para juegos tranquilos (Find Them!, Wear Them!, Where Is It? y Da World).

English Defenders, Da World y Taxi Rush no leen `src/`: `node scripts/build-pulse.mjs` les escribe su copia, y
`npm run test:game-music` avisa si quedó vieja.
