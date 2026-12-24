# Voces de Taxi Rush (generación offline)

`build-taxi-voices.py` lee `scripts/da-world-overlay/src/taxi/voiceLines.ts` y genera un sprite MP3
por persona (`driver`, `elegant`, `eager`, `business`, `tourist`, `grandpa`) y `voices.json`:

```json
{ "driver": { "file": "driver.mp3", "kbps": 32, "clips": { "drv-greeting-1": [0.07, 1.37] } } }
```

Cada clip es `[inicio, duración]` en segundos, con margen para el retardo del decodificador MP3.
Además de las frases, cada persona tiene sonidos sin palabras: `<persona>-nv-{scream,woohoo,laugh,gasp,sigh}`.

## Preparación

Requiere Node >= 22.6, ffmpeg (con `libmp3lame` y `rubberband`) y Python 3. Nada de esto va al repo.

```bash
python3 -m venv ~/voces/venv
~/voces/venv/bin/pip install kokoro-onnx==0.6.1 soundfile==0.14.0 numpy scipy pyworld==0.3.5 \
  pyloudnorm==0.2.0 "setuptools<81"          # pyworld 0.3.5 necesita pkg_resources
mkdir -p ~/voces/models && cd ~/voces/models
for f in kokoro-v1.0.onnx voices-v1.0.bin; do
  curl -LO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f
done
```

## Uso

```bash
nice ~/voces/venv/bin/python scripts/voices/build-taxi-voices.py \
  --models ~/voces/models --check ~/voces/asr/sherpa-onnx-whisper-base.en --qa ~/voces/qa.json
```

La salida por defecto es `scripts/da-world-overlay/public/voices/`: el importador la copia a
`public/modules/da-world/voices/` y el juego la carga con `${import.meta.env.BASE_URL}voices/`.
`--persona` solo sirve para tandas de prueba (con `--out` aparte): `voices.json` lleva lo generado.

Usa 2 hilos. Los clips se guardan en `~/.cache/taxi-voices` (`--cache`): solo se regenera lo que
cambia de texto, emoción o configuración de voz. Si cambias el procesado, sube `ENGINE_VERSION`.

Control de calidad (`--check`): `pip install sherpa-onnx` y descomprime
`sherpa-onnx-whisper-base.en.tar.bz2` desde
<https://github.com/k2-fsa/sherpa-onnx/releases/tag/asr-models>. Si una frase no se entiende, satura,
tiene un silencio raro o un volumen fuera de rango, se repite con otra velocidad o puntuación; la toma
elegida queda en `takes.json`, de modo que sin `--check` sale lo mismo.

## Licencias

| Componente | Licencia | Se distribuye con la app |
|---|---|---|
| Kokoro-82M v1.0 (pesos y estilos de voz) | Apache-2.0 | No (solo el audio generado) |
| kokoro-onnx | MIT | No |
| phonemizer 3.6.0 | GPL-3.0 | No |
| espeak-ng (vía espeakng-loader) | GPL-3.0 | No |
| ONNX Runtime, pyloudnorm, pyworld / WORLD | MIT, MIT, MIT / BSD modificada | No |
| NumPy, SciPy | BSD | No |
| FFmpeg, LAME, Rubber Band | LGPL/GPL según la compilación | No |
| Whisper base.en y sherpa-onnx (solo control) | MIT y Apache-2.0 | No |

Las herramientas GPL se ejecutan offline; la GPL no se extiende al audio que producen. No copies
espeak-ng ni phonemizer al repo ni al build. No se usa ninguna grabación de terceros: los gritos,
risas y exclamaciones salen de Kokoro remodelado, y los jadeos y suspiros son síntesis propia.
