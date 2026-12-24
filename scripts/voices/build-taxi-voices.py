#!/usr/bin/env python3
"""Offline voice generation for Taxi Rush (Kokoro v1.0 + post-processing).

Reads scripts/da-world-overlay/src/taxi/voiceLines.ts and writes one MP3 sprite
per persona plus voices.json with [start, duration] (seconds) for every id.
See README.md next to this file for set-up and licences.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import subprocess
import tempfile
import warnings
from pathlib import Path

warnings.filterwarnings("ignore")

import numpy as np
import pyloudnorm
import pyworld
import soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt

REPO = Path(__file__).resolve().parents[2]
LINES_TS = REPO / "scripts/da-world-overlay/src/taxi/voiceLines.ts"
SR = 24000
THREADS = 2
# Bump when the processing changes, so that cached clips are rebuilt.
ENGINE_VERSION = "2"

# voice = weighted blend of Kokoro styles; pitch in semitones; formant "shifted"
# moves the vocal tract with the pitch (sounds younger / older).
PERSONAS = {
    "driver": dict(voice={"am_michael": .7, "am_fenrir": .3}, lang="en-us", speed=1.04, pitch=0.0,
                   formant="preserved", tremor=0.0, f0=135, prefix="drv"),
    "elegant": dict(voice={"bf_emma": .75, "bf_isabella": .25}, lang="en-gb", speed=0.93, pitch=-0.6,
                    formant="preserved", tremor=0.0, f0=195, prefix="elg"),
    "eager": dict(voice={"am_puck": .6, "am_liam": .4}, lang="en-us", speed=1.08, pitch=3.0,
                  formant="shifted", tremor=0.0, f0=170, prefix="egr"),
    "business": dict(voice={"bm_daniel": .7, "bm_fable": .3}, lang="en-gb", speed=1.11, pitch=-0.8,
                     formant="preserved", tremor=0.0, f0=120, prefix="biz"),
    "tourist": dict(voice={"af_heart": .6, "af_sarah": .4}, lang="en-us", speed=1.0, pitch=1.0,
                    formant="preserved", tremor=0.0, f0=225, prefix="tur"),
    "grandpa": dict(voice={"bm_lewis": .55, "am_santa": .45}, lang="en-us", speed=0.89, pitch=0.6,
                    formant="preserved", tremor=0.016, f0=130, prefix="gpa"),
}

# speed factor, semitones, loudness (LUFS), high-shelf dB, compression ratio
EMOTIONS = {
    "neutral": (1.00, 0.0, -17.0, 0.0, 2.0),
    "happy": (1.03, 0.7, -16.0, 1.0, 2.5),
    "excited": (1.10, 1.5, -15.0, 2.5, 3.0),
    "surprised": (1.01, 1.2, -15.5, 1.5, 2.5),
    "scared": (1.13, 2.0, -15.0, 2.0, 3.0),
    "angry": (1.06, -0.8, -15.0, 3.0, 4.0),
    "relieved": (0.92, -0.8, -17.5, -1.5, 2.0),
}
INTENSITY = {1: 0.6, 2: 1.0, 3: 1.3}

# Interjections that espeak mispronounces ("Aaah" -> "aee-uh", "(gasp)" is read
# aloud) are voiced apart. kind, Kokoro phonemes, f0 contour (x persona f0), stretch
INTERJECTIONS = [
    (r"a{2,}h+", "scream", "ˈɑːːːː!", [(0, 1.45), (.25, 2.15), (.7, 1.95), (1, 1.35)], 1.1),
    (r"woo[\s-]?hoo+", "woohoo", "wˈuː hˈuːːː!", [(0, 1.2), (.35, 1.35), (.55, 1.55), (.8, 2.1), (1, 1.7)], 1.05),
    (r"whee+", "wheee", "wˈiːːːː!", [(0, 1.3), (.55, 2.0), (1, 1.5)], 1.1),
    (r"whoo+a+|whoa", "whoa", "wˈoʊ!", [(0, 1.2), (.4, 1.6), (1, 1.05)], 1.05),
    (r"huh{2,}|\(gasp\)", "gasp", None, None, 1.0),
    (r"(?:phew|fyoo+|few)(?=[.!,])", "phew", "pfjˈu.", [(0, 1.2), (1, .8)], 1.0),
]

# Extra sounds without words: <prefix>-nv-<name>
NONVERBALS = {
    "scream": ("scream", "scared"),
    "woohoo": ("woohoo", "excited"),
    "laugh": ("laugh", "happy"),
    "gasp": ("gasp", "surprised"),
    "sigh": ("sigh", "relieved"),
}

KEEP_DOUBLE = {"smooth", "too", "off", "see", "wheel"}


# --------------------------------------------------------------------- input

def read_lines(path: Path) -> list[dict]:
    """Evaluate voiceLines.ts with Node's type stripping (Node >= 22.6)."""
    with tempfile.TemporaryDirectory() as tmp:
        copy = Path(tmp) / "voiceLines.mts"
        copy.write_text(path.read_text(encoding="utf-8"), encoding="utf-8")
        js = f"import({json.dumps(copy.as_uri())}).then(m=>process.stdout.write(JSON.stringify(m.VOICE_LINES)))"
        out = subprocess.run(["node", "--experimental-strip-types", "--no-warnings", "-e", js],
                             check=True, capture_output=True, text=True).stdout
    return json.loads(out)


def tidy(text: str) -> str:
    """Remove elongated spellings ("Okaaay") that the phonemizer garbles."""
    def word(match: re.Match) -> str:
        w = match.group(0)
        if not re.search(r"(.)\1\1", w):
            return w
        double = re.sub(r"(.)\1{2,}", r"\1\1", w)
        return double if double.lower() in KEEP_DOUBLE else re.sub(r"(.)\1{2,}", r"\1", w)
    return re.sub(r"[A-Za-z]+", word, text)


def split_interjection(line: dict):
    """-> (interjection kind or None, words left for the voice to read).

    The subtitle decides the sound ("Aaah!" screams even if `say` reads "Ah!").
    """
    text, say = line["text"], line.get("say")
    for pattern, kind, *_ in INTERJECTIONS:
        match = re.match(rf"\s*(?:{pattern})[\s.!,?]*", text, re.I)
        if match:
            if say:  # drop the first clause of `say`, its version of the sound
                return kind, re.sub(r"^\s*[^.!?,]*[.!?,]+", "", say).strip()
            return kind, text[match.end():].strip()
    return None, say or text


# --------------------------------------------------------------------- dsp

def trim(x: np.ndarray, floor_db: float = -45.0, pad: float = 0.015) -> np.ndarray:
    hop = SR // 200
    env = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x), hop)])
    keep = np.where(env > env.max() * 10 ** (floor_db / 20))[0]
    if not len(keep):
        return x
    p = int(pad * SR)
    return x[max(0, keep[0] * hop - p): min(len(x), (keep[-1] + 1) * hop + p)]


def fade(x: np.ndarray, seconds: float = 0.008) -> np.ndarray:
    n = min(int(seconds * SR), len(x) // 2)
    x = x.copy()
    x[:n] *= np.linspace(0, 1, n)
    x[-n:] *= np.linspace(1, 0, n)
    return x


def ffmpeg_filter(x: np.ndarray, chain: str) -> np.ndarray:
    out = subprocess.run(
        ["ffmpeg", "-v", "error", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
         "-af", chain, "-f", "f32le", "-ar", str(SR), "-ac", "1", "-"],
        input=x.astype(np.float32).tobytes(), check=True, capture_output=True).stdout
    return np.frombuffer(out, dtype=np.float32).astype(np.float64)


def tremor(x: np.ndarray, depth: float, rate: float = 5.6) -> np.ndarray:
    t = np.arange(len(x)) / SR
    warped = t + depth / (2 * np.pi * rate) * np.sin(2 * np.pi * rate * t)
    return np.interp(warped, t, x) * (1 - depth * 3 * (1 + np.sin(2 * np.pi * rate * t + 1.3)))


def cabin(x: np.ndarray) -> np.ndarray:
    """Small car interior: a few dense early reflections, about 50 ms of decay."""
    rng = np.random.default_rng(7)
    n = int(.05 * SR)
    ir = rng.standard_normal(n) * np.exp(-np.arange(n) / (.010 * SR))
    ir[: int(.003 * SR)] = 0
    ir = sosfilt(butter(2, [250, 5000], "bandpass", fs=SR, output="sos"), ir)
    ir *= .16 / np.sqrt(np.sum(ir ** 2))
    ir[0] = 1.0
    return fftconvolve(np.concatenate([x, np.zeros(int(.04 * SR))]), ir)[: len(x) + int(.04 * SR)]


def lufs(x: np.ndarray) -> float:
    padded = x if len(x) >= SR else np.tile(x, int(np.ceil(SR / max(1, len(x)))))
    return pyloudnorm.Meter(SR).integrated_loudness(padded)


def limit(x: np.ndarray, ceiling: float = 10 ** (-2 / 20)) -> np.ndarray:
    """Soft knee above 60 % of the ceiling; never exceeds it."""
    knee = ceiling * .6
    mag = np.abs(x)
    over = mag > knee
    y = x.copy()
    y[over] = np.sign(x[over]) * (knee + (ceiling - knee) * np.tanh((mag[over] - knee) / (ceiling - knee)))
    return y


def master(x: np.ndarray, emotion: str, intensity: int) -> np.ndarray:
    _, _, target, shelf, ratio = EMOTIONS[emotion]
    target += (intensity - 2) * .7
    x = x / max(1e-9, np.max(np.abs(x))) * .5
    x = ffmpeg_filter(x, f"highpass=f=75,equalizer=f=220:t=q:w=1:g=1.5,treble=g={shelf}:f=3500,"
                         f"acompressor=threshold=0.09:ratio={ratio}:attack=4:release=90:makeup=1,"
                         "lowpass=f=10500")
    x = cabin(x)
    for _ in range(2):  # the limiter takes a little away, so correct once more
        x = limit(x * 10 ** ((target - lufs(x)) / 20))
    return fade(trim(x, -48))


def reshape_f0(x: np.ndarray, base: float, contour, stretch: float) -> np.ndarray:
    """WORLD resynthesis with a chosen pitch curve and duration."""
    x = x.astype(np.float64)
    f0, sp, ap = pyworld.wav2world(x, SR, frame_period=5.0)
    n = int(len(f0) * stretch)
    idx = np.linspace(0, len(f0) - 1, n)
    near = np.round(idx).astype(int)
    f0, sp, ap = f0[near], sp[near], ap[near]
    voiced = f0 > 0
    if voiced.any():
        pos = (np.cumsum(voiced) - 1) / max(1, voiced.sum() - 1)
        xs, ys = zip(*contour)
        jitter = 1 + .012 * np.sin(2 * np.pi * 6.5 * np.arange(n) * .005)
        f0 = np.where(voiced, base * np.interp(pos, xs, ys) * jitter, 0.0)
    return pyworld.synthesize(f0, sp.copy(order="C"), ap.copy(order="C"), SR, frame_period=5.0)


def formant_noise(seconds: float, formants, envelope, seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(seconds * SR)
    noise = rng.standard_normal(n)
    y = sum(sosfilt(butter(1, [f - bw / 2, f + bw / 2], "bandpass", fs=SR, output="sos"), noise) * g
            for f, bw, g in formants)
    xs, ys = zip(*envelope)
    return y / np.max(np.abs(y)) * np.interp(np.linspace(0, 1, n), xs, ys)


def breath(kind: str, f0: float, seed: int) -> np.ndarray:
    """Gasp and sigh are mostly breath noise, so they are synthesised."""
    scale = 1.15 if f0 > 160 else 1.0
    if kind == "gasp":
        f = [(700 * scale, 350, 1.0), (1700 * scale, 500, .8), (2900 * scale, 900, .5)]
        return .5 * formant_noise(.34, f, [(0, 0), (.15, .25), (.75, 1), (.9, .7), (1, 0)], seed)
    f = [(550 * scale, 300, 1.0), (1200 * scale, 400, .7), (2500 * scale, 900, .35)]
    air = formant_noise(.85, f, [(0, 0), (.12, 1), (.45, .6), (1, 0)], seed)
    t = np.arange(len(air)) / SR
    pitch = f0 * (1.15 - .45 * t / t[-1])
    phase = 2 * np.pi * np.cumsum(pitch) / SR
    voice = sum(np.sin(k * phase) / k ** 1.8 for k in range(1, 9))
    voice = sosfilt(butter(2, 900, "lowpass", fs=SR, output="sos"), voice)
    env = np.interp(t / t[-1], [0, .15, .55, 1], [0, 1, .35, 0])
    return .4 * air + .12 * voice * env


# --------------------------------------------------------------------- synthesis

class Synth:
    def __init__(self, models: Path):
        import onnxruntime as ort
        from kokoro_onnx import Kokoro
        options = ort.SessionOptions()
        options.intra_op_num_threads = THREADS
        options.inter_op_num_threads = 1
        session = ort.InferenceSession(str(models / "kokoro-v1.0.onnx"), options,
                                       providers=["CPUExecutionProvider"])
        self.kokoro = Kokoro.from_session(session, str(models / "voices-v1.0.bin"))

    def say(self, persona: str, text: str, speed: float, phonemes: bool = False) -> np.ndarray:
        cfg = PERSONAS[persona]
        style = sum(self.kokoro.get_voice_style(v) * w for v, w in cfg["voice"].items())
        x, sr = self.kokoro.create(text, voice=style, speed=float(np.clip(speed, .6, 1.5)),
                                   lang=cfg["lang"], is_phonemes=phonemes)
        assert sr == SR
        return x.astype(np.float64)

    def sound(self, persona: str, kind: str) -> np.ndarray:
        cfg = PERSONAS[persona]
        base = cfg["f0"]
        seed = int(hashlib.sha1(f"{persona}{kind}".encode()).hexdigest()[:8], 16)
        if kind in ("gasp", "sigh"):
            return breath(kind, base, seed)
        if kind == "laugh":
            syllable = trim(self.say(persona, "hˈʌ!", 1.0, phonemes=True), -30, .005)
            parts = []
            for i, (pitch, gain) in enumerate([(1.55, 1), (1.45, .95), (1.3, .8), (1.1, .6)]):
                ha = reshape_f0(syllable, base, [(0, pitch * 1.08), (1, pitch * .9)], 1.0)
                ha = ha[: int((.14 if i < 3 else .2) * SR)]
                parts += [fade(ha, .012) * gain, np.zeros(int(.035 * SR))]
            return np.concatenate(parts)
        _, _, phon, contour, stretch = next(i for i in INTERJECTIONS if i[1] == kind)
        x = trim(self.say(persona, phon, .95, phonemes=True))
        return fade(reshape_f0(x, base, contour, stretch), .02)

    def spoken(self, persona: str, text: str, emotion: str, intensity: int, rate: float = 1.0) -> np.ndarray:
        cfg = PERSONAS[persona]
        speed, semis, *_ = EMOTIONS[emotion]
        k = INTENSITY[intensity]
        speed = cfg["speed"] * (1 + (speed - 1) * k) * rate
        semitones = cfg["pitch"] + semis * k
        x = self.say(persona, text, speed)
        if abs(semitones) > .05:
            x = ffmpeg_filter(x, f"rubberband=pitch={2 ** (semitones / 12):.5f}:"
                                 f"formant={cfg['formant']}:pitchq=quality")
        return trim(x)

    def line(self, line: dict, take: dict | None = None) -> np.ndarray:
        take = take or {}
        persona, emotion, intensity = line["persona"], line["emotion"], line["intensity"]
        kind, rest = split_interjection(line)
        parts = []
        if kind:
            s = self.sound(persona, kind)
            parts.append(s / max(1e-9, np.max(np.abs(s))) * (.3 if kind == "gasp" else .7))
        if rest:
            if parts:
                parts.append(np.zeros(int(.07 * SR)))
            text = take.get("say") or tidy(rest)  # "say": hand-picked respelling
            if "punct" in take:
                text = text.replace("!", take["punct"])
            s = self.spoken(persona, text, emotion, intensity, take.get("speed", 1.0))
            parts.append(s / max(1e-9, np.max(np.abs(s))) * .7)
        x = np.concatenate(parts)
        if PERSONAS[persona]["tremor"]:
            x = tremor(x, PERSONAS[persona]["tremor"])
        return master(x, emotion, intensity)

    def nonverbal(self, persona: str, name: str) -> np.ndarray:
        kind, emotion = NONVERBALS[name]
        x = self.sound(persona, kind)
        x = x / np.max(np.abs(x)) * .7
        if PERSONAS[persona]["tremor"]:
            x = tremor(x, PERSONAS[persona]["tremor"])
        y = master(x, emotion, 2)
        if kind in ("gasp", "sigh"):  # breaths stay well below speech level
            y *= 10 ** (-7 / 20)
        return y


def cached(cache: Path, key: dict, make) -> np.ndarray:
    digest = hashlib.sha1(json.dumps(key, sort_keys=True).encode()).hexdigest()[:20]
    path = cache / f"{digest}.wav"
    if path.exists():
        return sf.read(path)[0]
    x = make()
    sf.write(path.with_suffix(".tmp.wav"), x, SR, subtype="PCM_16")
    path.with_suffix(".tmp.wav").replace(path)
    return x


def clip_for(synth_of, cache: Path, persona: str, line: dict | None, nv: str | None = None,
             take: dict | None = None) -> np.ndarray:
    key = dict(v=ENGINE_VERSION, persona=persona, cfg=PERSONAS[persona], emo=EMOTIONS,
               inter=[i[:5] for i in INTERJECTIONS])
    if nv:
        return cached(cache, {**key, "nv": nv}, lambda: synth_of().nonverbal(persona, nv))
    key["line"] = [line["text"], line.get("say"), line["emotion"], line["intensity"]]
    if take:
        key["take"] = take
    return cached(cache, key, lambda: synth_of().line(line, take))


# --------------------------------------------------------------------- check

def words(text: str) -> list[str]:
    text = text.lower().replace("\u2019", "'").replace("okay", "ok").replace("woah", "whoa")
    for digit, word in (("10", "ten"),):
        text = text.replace(digit, word)
    return re.findall(r"[a-z']+", text.replace("-", " "))


def word_errors(expected: list[str], heard: list[str]) -> int:
    row = list(range(len(heard) + 1))
    for i, e in enumerate(expected, 1):
        prev, row[0] = row[0], i
        for j, h in enumerate(heard, 1):
            prev, row[j] = row[j], min(row[j] + 1, row[j - 1] + 1, prev + (e != h))
    return row[-1]


# Other readings tried when a take fails a check: same voice and treatment,
# only the speed and the exclamation marks change.
TAKES = [{"speed": .92}, {"speed": 1.08}, {"speed": .84}, {"punct": "."}, {"punct": ".", "speed": .9},
         {"punct": ",", "speed": .95}, {"speed": 1.16}]


class Checker:
    """Offline speech recognition (Whisper base.en) plus signal checks."""

    def __init__(self, asr_dir: Path):
        import sherpa_onnx
        self.rec = sherpa_onnx.OfflineRecognizer.from_whisper(
            encoder=str(asr_dir / "base.en-encoder.onnx"), decoder=str(asr_dir / "base.en-decoder.onnx"),
            tokens=str(asr_dir / "base.en-tokens.txt"), num_threads=THREADS)

    def __call__(self, line: dict, x: np.ndarray) -> dict:
        stream = self.rec.create_stream()
        audio = np.concatenate([np.zeros(SR // 4), x, np.zeros(SR // 2)])
        stream.accept_waveform(16000, resample_poly(audio, 2, 3).astype(np.float32))
        self.rec.decode_stream(stream)
        heard = stream.result.text.strip()
        kind, rest = split_interjection(line)
        expected, got = words(tidy(rest)), words(heard)
        # A leading scream or sigh may be transcribed as anything, or skipped.
        options = [got] + ([got[1:], got[2:]] if kind else [])
        errors = min(word_errors(expected, o) for o in options) if expected else 0
        hop = SR // 100
        env = np.array([np.sqrt(np.mean(x[i:i + hop] ** 2)) for i in range(0, len(x), hop)])
        run = longest = 0
        for quiet in env < env.max() * .01:
            run = run + 1 if quiet else 0
            longest = max(longest, run)
        f0 = pyworld.harvest(x.astype(np.float64), SR, f0_floor=60, f0_ceil=700, frame_period=10)[0]
        f0 = f0[f0 > 0]
        level = float(lufs(x))
        target = EMOTIONS[line["emotion"]][2] + (line["intensity"] - 2) * .7
        flags = []
        if errors / max(1, len(expected)) > .2:
            flags.append("asr")
        if np.abs(x).max() > .98:
            flags.append("clipping")
        if longest / 100 > .45:
            flags.append("silence")
        if abs(level - target) > 1.5:
            flags.append("loudness")
        return dict(id=line["id"], persona=line["persona"], text=line["text"], heard=heard,
                    wer=round(errors / max(1, len(expected)), 2), flags=flags, seconds=round(len(x) / SR, 2),
                    lufs=round(level, 1), target=round(target, 1),
                    peak_db=round(float(20 * np.log10(np.abs(x).max())), 1), longest_silence=longest / 100,
                    f0=round(float(np.median(f0))) if len(f0) else 0)


def best_take(checker: Checker, line: dict, render, take: dict | None):
    """-> (take, clip, report): the current take, or the first one that passes."""
    x = render(take)
    best = (take, x, checker(line, x))
    for other in TAKES:
        if not best[2]["flags"]:
            break
        x = render(other)
        report = checker(line, x)
        if (len(report["flags"]), report["wer"]) < (len(best[2]["flags"]), best[2]["wer"]):
            best = (other, x, report)
    return best


# --------------------------------------------------------------------- output

def encode_mp3(x: np.ndarray, path: Path, kbps: int) -> None:
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                    "-c:a", "libmp3lame", "-b:a", f"{kbps}k", "-compression_level", "0",
                    "-map_metadata", "-1", str(path)],
                   input=x.astype(np.float32).tobytes(), check=True)


def sprite(clips: list[tuple[str, np.ndarray]]):
    gap, lead = int(.18 * SR), int(.10 * SR)
    parts, marks, pos = [np.zeros(lead)], {}, lead
    for cid, x in clips:
        # 30 ms of margin on each side absorbs MP3 decoder delay differences.
        start = pos / SR - .03
        marks[cid] = [round(start, 3), round(len(x) / SR + .09, 3)]
        parts += [x, np.zeros(gap)]
        pos += len(x) + gap
    return np.concatenate(parts), marks


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--models", type=Path, required=True, help="folder with kokoro-v1.0.onnx and voices-v1.0.bin")
    ap.add_argument("--out", type=Path, default=REPO / "scripts/da-world-overlay/public/voices")
    ap.add_argument("--cache", type=Path, default=Path.home() / ".cache/taxi-voices")
    ap.add_argument("--lines", type=Path, default=LINES_TS)
    ap.add_argument("--persona", action="append", choices=list(PERSONAS), help="only these personas")
    ap.add_argument("--max-persona-kb", type=int, default=350)
    ap.add_argument("--max-total-kb", type=int, default=2048)
    ap.add_argument("--check", type=Path, metavar="ASR_DIR",
                    help="folder with the sherpa-onnx whisper base.en model; re-takes failing lines")
    ap.add_argument("--qa", type=Path, help="report of --check (default: <out>/qa.json)")
    ap.add_argument("--takes", type=Path, default=Path(__file__).with_name("takes.json"),
                    help="re-takes chosen by --check, so later builds repeat them")
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    args.cache.mkdir(parents=True, exist_ok=True)

    lines = read_lines(args.lines)
    ids = [line["id"] for line in lines]
    assert len(ids) == len(set(ids)), "duplicated ids in voiceLines.ts"

    engine: list[Synth] = []

    def synth_of() -> Synth:
        if not engine:
            engine.append(Synth(args.models))
        return engine[0]

    takes = json.loads(args.takes.read_text()) if args.takes.exists() else {}
    checker = Checker(args.check) if args.check else None
    sprites, reports = {}, []
    for persona in args.persona or PERSONAS:
        clips = []
        for line in (l for l in lines if l["persona"] == persona):
            def render(take, line=line):
                return clip_for(synth_of, args.cache, persona, line, take=take)
            # A stored take only stands while the words it was chosen for do.
            words_now = f"{line['text']}|{line.get('say', '')}|{line['emotion']}|{line['intensity']}"
            stored = takes.get(line["id"])
            take = stored["take"] if stored and stored["for"] == words_now else None
            if checker:
                take, x, report = best_take(checker, line, render, take)
                reports.append({**report, "take": take})
                if take:
                    takes[line["id"]] = {"for": words_now, "take": take}
                else:
                    takes.pop(line["id"], None)
            else:
                x = render(take)
            clips.append((line["id"], x))
        clips += [(f"{persona}-nv-{n}", clip_for(synth_of, args.cache, persona, None, n))
                  for n in NONVERBALS]
        sprites[persona] = sprite(clips)
        print(f"{persona}: {len(clips)} clips, {len(sprites[persona][0]) / SR:.1f} s", flush=True)

    seconds = sum(len(a) for a, _ in sprites.values()) / SR
    manifest, total = {}, 0
    for persona, (audio, marks) in sprites.items():
        path = args.out / f"{persona}.mp3"
        # Highest constant bitrate that fits both budgets.
        for kbps in (48, 40, 32, 24):
            share = args.max_total_kb * 1024 * (len(audio) / SR) / seconds
            if kbps * 125 * len(audio) / SR <= min(args.max_persona_kb * 1024, share) * .99 or kbps == 24:
                break
        encode_mp3(audio, path, kbps)
        size = path.stat().st_size
        total += size
        manifest[persona] = {"file": path.name, "kbps": kbps, "clips": marks}
        print(f"  {path.name}: {size / 1024:.0f} KB at {kbps} kbps"
              + (" (OVER BUDGET)" if size > args.max_persona_kb * 1024 else ""))
    (args.out / "voices.json").write_text(json.dumps(manifest, separators=(",", ":")), encoding="utf-8")
    print(f"total {total / 1024:.0f} KB, voices.json written")
    if checker:
        args.takes.write_text(json.dumps(takes, indent=1, sort_keys=True) + "\n", encoding="utf-8")
        (args.out.parent if args.qa is None else args.qa.parent).mkdir(parents=True, exist_ok=True)
        (args.qa or args.out / "qa.json").write_text(json.dumps(reports, indent=1), encoding="utf-8")
        bad = [r for r in reports if r["flags"]]
        print(f"check: {len(reports)} lines, {sum(r['wer'] == 0 for r in reports)} heard exactly, "
              f"{sum('take' in r and bool(r['take']) for r in reports)} re-taken, {len(bad)} still doubtful")
        for r in bad:
            print(f"  {r['id']} {r['flags']} (wer {r['wer']}): {r['text']!r} -> {r['heard']!r}")


if __name__ == "__main__":
    main()
