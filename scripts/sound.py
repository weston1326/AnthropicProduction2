"""What every mix shares: loading takes, shaping them, dropping them on the picture, and mastering.

A mix calls `start(seconds)` once, then places everything in seconds of film time.
"""
import re
import subprocess
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, sosfiltfilt

ROOT = Path(__file__).resolve().parent.parent
SR = 48000
N = 0
T0 = 0.0  # film time of the first sample
CUTS = ()  # stretches of film time that are not in the video
voice = sfx = np.zeros((0, 2))


def start(end, begin=0.0, cuts=()):
    """Empty voice and effect tracks for a video that runs from film time `begin` to `end`, in seconds, without the `cuts`."""
    global N, T0, CUTS, voice, sfx
    T0, CUTS = begin, cuts
    N = round(clock(end) * SR)
    voice, sfx = np.zeros((N, 2)), np.zeros((N, 2))
    return N, voice, sfx


def clock(t):
    """Seconds into the video at film time `t`."""
    return t - T0 - sum(max(0, min(t, b) - a) for a, b in CUTS)


def db(x):
    return 10 ** (x / 20)


@lru_cache(None)
def load(name, af=''):
    cmd = ['ffmpeg', '-v', 'error', '-i', str(ROOT / f'audio/{name}.mp3')] + (['-af', af] if af else [])
    raw = subprocess.run(cmd + ['-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def filt(x, lo=None, hi=None, order=2):
    """Zero phase, so nothing slides off its picture."""
    if lo:
        x = sosfiltfilt(butter(order, lo, 'high', fs=SR, output='sos'), x, axis=0)
    if hi:
        x = sosfiltfilt(butter(order, hi, 'low', fs=SR, output='sos'), x, axis=0)
    return x


def env(x, win=0.01):
    n = int(win * SR)
    return np.sqrt(np.convolve(x**2, np.ones(n) / n, 'same') + 1e-14)


def ramp(points):
    """Automation line through (second, value) points."""
    ts, vs = zip(*points)
    return np.interp(np.arange(N) / SR, [clock(t) for t in ts], vs)


def edges(x, a=0.004, b=0.02):
    x = x.copy()
    na, nb = min(len(x) // 2, int(a * SR)), min(len(x) // 2, int(b * SR))
    x[:na] *= np.linspace(0, 1, na)
    x[-nb:] *= np.linspace(1, 0, nb)
    return x


def stereo(x, pan=0.0):
    """Constant power; pan -1 left, +1 right, or a (from, to) sweep."""
    p = np.linspace(*pan, len(x)) if isinstance(pan, tuple) else np.full(len(x), pan)
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1) * np.sqrt(2)


def space(x, secs, wet, lo=200, hi=3500):
    """Adds a room: decaying noise, different in each ear."""
    n = int(secs * 1.3 * SR)
    rng = np.random.default_rng(7)
    ir = filt(rng.standard_normal((n, 2)), lo, hi) * np.exp(-6.9 * np.arange(n) / (secs * SR))[:, None]
    ir[: int(0.012 * SR)] = 0
    ir /= np.sqrt((ir**2).sum(0))
    out = np.zeros((len(x) + n, 2))
    out[: len(x)] = x
    return out + wet * np.stack([fftconvolve(np.pad(x[:, k], (0, 1)), ir[:, k])[: len(out)] for k in (0, 1)], 1)


def put(bus, x, t, lead=0.0):
    """Adds `x` so that the moment `lead` seconds into it falls on film time `t`."""
    assert not any(a <= t < b for a, b in CUTS), f'the sound at {t:.2f} falls into a cut'
    i = round((clock(t) - lead) * SR)
    if i < 0:
        x, i = x[-i:], 0
    n = min(len(x), len(bus) - i)
    if n > 0:
        bus[i : i + n] += x[:n]


def fx(name, t, level, pan=0.0, a=0.0, b=None, rate=1.0, lo=30, hi=None, drive=0.0, sync='peak', room=0.0, fade=0.03, bus=None):
    """Drops a sound so that its loudest moment (or its start) lands on `t`, at `level` dB for that moment.
    `drive` adds overtones, so that deep hits still exist on a phone speaker."""
    x = load(name)[int(a * SR) : int(b * SR) if b else None]
    if rate != 1:
        x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    x = filt(x, lo, hi)
    x = x / env(x).max()
    if drive:
        x = x + drive * filt(np.tanh(2.5 * x), 160, 5000)
        x = x / env(x).max()
    k = int(np.argmax(env(x)))
    x = stereo(edges(x, b=fade) * db(level), pan)
    put(sfx if bus is None else bus, space(x, 0.7, room) if room else x, t, k / SR if sync == 'peak' else 0)


def air(t, level, dur=0.42, f=(500, 2600), pan=0.0, seed=1):
    """The breathy part of a whoosh: noise whose colour sweeps up and back. Loudest at `t`."""
    n = int(dur * SR)
    rng = np.random.default_rng(seed)
    u = np.linspace(0, 1, n)
    shape = np.where(u < 0.55, (u / 0.55) ** 2.2, ((1 - u) / 0.45) ** 1.6)
    low, high = (filt(rng.standard_normal(n), c * 0.6, c * 1.7) for c in f)
    x = (low / low.std() * (1 - shape) + high / high.std() * shape) * shape
    put(sfx, stereo(x / env(x).max() * db(level), pan), t, 0.55 * dur)


def whoosh(t, level=-15, right=True, seed=1):
    pan = (-0.7, 0.7) if right else (0.7, -0.7)
    fx('whoosh1' if seed % 2 else 'whoosh2', t, level, pan, drive=0.8)
    air(t, level - 3, pan=pan, seed=seed)


def click(t, level, rate=1.0, pan=0.0, room=0.12):
    fx('switch', t, level, pan, a=0.27, b=0.45, rate=rate, lo=120, room=room, sync='start')


def hit(t, level, tail=1.3, rate=1.0):
    fx('impact', t, level, b=tail, rate=rate, drive=0.9, fade=tail * 0.6)


# ---------------------------------------------------------------- voices

TONE = 'highpass=f=70,equalizer=f=220:t=q:w=1:g=1.5,equalizer=f=3400:t=q:w=1.2:g=2.5,acompressor=threshold=-26dB:ratio=3:attack=6:release=110,deesser=i=0.25'
ROOMS = {'phone': (0.35, 0.25), 'whisper': (0.9, 0.4), 'door': (0.4, 0.3)}


def colour(x, kind):
    """What a line comes out of."""
    if kind == 'phone':
        y = filt(x, 380, 3300, 3)
        return np.tanh(2.2 * y / np.abs(y).max())
    if kind == 'door':
        return filt(x, 240, 3400)
    return filt(x, 130, 5200) if kind == 'whisper' else x


def say(x, t, level, room=None):
    """Places a spoken line so that its voiced parts sit at `level` dB."""
    e = env(x, 0.02)
    loud = np.sqrt((x[e > e.max() * 0.1] ** 2).mean())
    x = stereo(edges(x, 0.006, 0.03) / loud * db(level))
    put(voice, space(x, *room) if room else x, t)


def lay(music, song, t0, t1, src, gain, rate=1.0, fin=0.02, fout=0.05):
    """Lays the song from `src` seconds in over t0..t1."""
    secs = clock(t1) - clock(t0)
    x = song[int(src * SR) : int((src + secs * rate) * SR) + 1]
    if rate != 1:
        x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    x = edges(x[: int(secs * SR)], fin, fout) * db(gain)
    i = round(clock(t0) * SR)
    music[i : i + len(x)] += x[: N - i]


# ---------------------------------------------------------------- mastering


def run(cmd, data=None):
    return subprocess.run(cmd, input=data, capture_output=True, check=True)


def pcm(x):
    return x.astype(np.float32).tobytes()


RAW = ['-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-']


def loudness(x):
    log = run(['ffmpeg', '-hide_banner', *RAW, '-af', 'ebur128=peak=true', '-f', 'null', '-'], pcm(x)).stderr.decode()
    tail = log[log.rindex('Summary') :]
    return float(re.search(r'I:\s+(-?[\d.]+)', tail)[1]), float(re.search(r'Peak:\s+(-?[\d.]+)', tail)[1])


def finish(mix, wav, name):
    """Masters to -14 LUFS, writes `wav` and public/audio/<name>.mp3, and checks length, loudness and peak."""
    gain = 0.0
    for _ in range(4):  # limiting lowers the loudness a little, so go round until it sits at -14
        limiter = f'volume={gain}dB,aresample={SR * 4},alimiter=limit=0.82:attack=3:release=70:level=false,aresample={SR}'
        out = np.frombuffer(run(['ffmpeg', '-v', 'error', *RAW, '-af', limiter, '-f', 'f32le', '-'], pcm(mix)).stdout, np.float32).reshape(-1, 2)[:N]
        lufs, peak = loudness(out)
        gain += -14 - lufs
    wav.parent.mkdir(exist_ok=True, parents=True)
    run(['ffmpeg', '-v', 'error', '-y', *RAW, '-c:a', 'pcm_s24le', str(wav)], pcm(out))
    mp3 = ROOT / f'public/audio/{name}.mp3'
    mp3.parent.mkdir(exist_ok=True, parents=True)
    run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-b:a', '256k', str(mp3)])
    print(f'length {len(out) / SR:.3f}s  loudness {lufs:.1f} LUFS  peak {peak:.1f} dBTP  gain {gain:.1f} dB')
    assert abs(len(out) - N) < 2 and abs(lufs + 14) < 0.5 and peak <= -1, 'length, loudness or peak is off'
    return out, lufs, peak


def level_of(x, a, b):
    return 10 * np.log10((x[round(clock(a) * SR) : round(clock(b) * SR)] ** 2).mean() + 1e-12)


def clear(cues, voice, world, less={}):
    """Names the lines that would drown on a phone speaker: under 7 dB clear of what is behind them."""
    V, W = (filt(x.mean(1), 300, 4000) for x in (voice, world))
    bad = []
    for cue, c in cues.items():
        v, w = (level_of(x, c['at'], c['at'] + c['out'] - c['in']) for x in (V, W))
        print(f'{cue:11s} voice {v:6.1f}  behind it {w:6.1f}  clear by {v - w:5.1f} dB')
        if v - w < less.get(cue, 7):
            bad.append(cue)
    return bad
