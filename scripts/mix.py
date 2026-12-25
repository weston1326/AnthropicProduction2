#!/usr/bin/env python3
"""Sound mix. Reads the cue times the picture uses (src/timeline.json) and the takes in audio/.

    python3 scripts/mix.py [out.wav]     writes the wav and public/audio/two-flickers.mp3, then checks itself
"""
import json
import re
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from scipy.signal import butter, fftconvolve, sosfiltfilt

ROOT = Path(__file__).resolve().parent.parent
SR = 48000
T = json.loads((ROOT / 'src/timeline.json').read_text())
CUES = {c['id']: c for c in T['voice']}
END = T['end']
BLACK = T['black']
N = round(END * SR)
FILES = {'narr': 'narrator', 'narr-intro': 'narrator-open', 'unk': 'unknown'}


def at(cue):
    return CUES[cue]['at']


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
    return np.interp(np.arange(N) / SR, ts, vs)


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


def put(bus, x, t):
    i = round(t * SR)
    if i < 0:
        x, i = x[-i:], 0
    n = min(len(x), N - i)
    if n > 0:
        bus[i : i + n] += x[:n]


voice, sfx = np.zeros((N, 2)), np.zeros((N, 2))


def fx(name, t, level, pan=0.0, a=0.0, b=None, rate=1.0, lo=30, hi=None, drive=0.0, sync='peak', room=0.0, fade=0.03, bus=sfx):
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
    put(bus, space(x, 0.7, room) if room else x, t - (k / SR if sync == 'peak' else 0))


def air(t, level, dur=0.42, f=(500, 2600), pan=0.0, seed=1):
    """The breathy part of a whoosh: noise whose colour sweeps up and back. Loudest at `t`."""
    n = int(dur * SR)
    rng = np.random.default_rng(seed)
    u = np.linspace(0, 1, n)
    shape = np.where(u < 0.55, (u / 0.55) ** 2.2, ((1 - u) / 0.45) ** 1.6)
    low, high = (filt(rng.standard_normal(n), c * 0.6, c * 1.7) for c in f)
    x = (low / low.std() * (1 - shape) + high / high.std() * shape) * shape
    put(sfx, stereo(x / env(x).max() * db(level), pan), t - 0.55 * dur)


def whoosh(t, level=-15, right=True, seed=1):
    pan = (-0.7, 0.7) if right else (0.7, -0.7)
    fx('whoosh1' if seed % 2 else 'whoosh2', t, level, pan, drive=0.8)
    air(t, level - 3, pan=pan, seed=seed)


def click(t, level, rate=1.0, pan=0.0, room=0.12):
    fx('switch', t, level, pan, a=0.27, b=0.45, rate=rate, lo=120, room=room, sync='start')


def hit(t, level, tail=1.3, rate=1.0):
    fx('impact', t, level, b=tail, rate=rate, drive=0.9, fade=tail * 0.6)


# ---------------------------------------------------------------- voices


def line(cue):
    c = CUES[cue]
    kind = c.get('fx')
    tone = 'highpass=f=70,equalizer=f=220:t=q:w=1:g=1.5,equalizer=f=3400:t=q:w=1.2:g=2.5,acompressor=threshold=-26dB:ratio=3:attack=6:release=110,deesser=i=0.25'
    cut = lambda x: x[int(c['in'] * SR) : int(c['out'] * SR)]
    if kind == 'unknown':
        x = cut(load('unknown', 'rubberband=pitch=0.82:formant=shifted'))
        under = cut(load('unknown', 'rubberband=pitch=0.5:formant=shifted'))
        near = cue == 'awake'
        w = load('unknown-whisper')[int((2.79 if near else 0.25) * SR) : int((3.61 if near else 1.02) * SR)]
        x = x / env(x).max() + 0.4 * under / env(under).max()
        w = w[: len(x)]
        x[: len(w)] += 0.45 * w / env(w).max()
        x = filt(x, 70, 7500)
    else:
        x = cut(load(FILES.get(c['src'], c['src']), tone if not kind else ''))
        if kind == 'phone':
            x = np.tanh(2.2 * (y := filt(x, 380, 3300, 3)) / np.abs(y).max())
        if kind == 'whisper':
            x = filt(x, 130, 5200)
    e = env(x, 0.02)
    loud = np.sqrt((x[e > e.max() * 0.1] ** 2).mean())
    level = {'phone': -21, 'whisper': -20, 'unknown': -18}.get(kind, -19) + {'hide': 3, 'awake': 3, 'deaf': 1.5, 'notif': 2, 'once': 2.5, 'twice': 1, 'qrun': 1, 'flick': 0.5, 'three': 1.5}.get(cue, 0)
    x = stereo(edges(x, 0.006, 0.03) / loud * db(level))
    if kind == 'phone':
        x = space(x, 0.35, 0.25)
    if kind == 'whisper':
        x = space(x, 0.9, 0.4)
    if kind == 'unknown':
        x = space(x, 0.4, 0.22) if cue == 'awake' else space(x, 1.3, 0.5)
    put(voice, x, c['at'])


for cue in CUES:
    line(cue)

# ---------------------------------------------------------------- music

song = load('music')
song = filt(song, 38) - 0.45 * filt(song, 38, 110)  # less sub: phones cannot play it, and it eats headroom
music = np.zeros(N)


def play(t0, t1, src, gain, rate=1.0, fin=0.02, fout=0.05):
    x = song[int(src * SR) : int((src + (t1 - t0) * rate) * SR) + 1]
    if rate != 1:
        x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    x = edges(x[: int((t1 - t0) * SR)], fin, fout) * db(gain)
    i = round(t0 * SR)
    music[i : i + len(x)] += x[: N - i]


play(0, 16.42, 1.9, -3.5, fin=0.15, fout=0.03)  # the music box
stop = song[int(18.3 * SR) :]  # and it runs down like a dying toy when the smile goes wrong
speed = np.linspace(1, 0.15, int(0.3 * SR)) ** 1.5
i0 = round(16.42 * SR)
music[i0 : i0 + len(speed)] += np.interp(np.cumsum(speed), np.arange(len(stop)), stop) * db(0) * np.linspace(1, 0.2, len(speed))
play(16.9, 33.82, 16.7, -1.5, fin=0.6)
play(33.82, 52.66, 33.62, -7, fout=0.03)  # the drone comes in on the cold face, and dies with the second flicker
play(55.15, BLACK, 66, -6, fin=0.01, fout=0.01)
play(63.3, END, 1.95, -6, rate=0.72, fin=0.3, fout=0.35)  # the music box again, too slow

# ---------------------------------------------------------------- effects

flicks, night, steps = T['flicks'], T['night'], T['steps']

# evening
for k, t in enumerate((2.22, 2.85)):
    fx(f'step{k + 1}', t, -24, 0.3, drive=0.8, room=0.15)
whoosh(1.62, -20, seed=2)
whoosh(5.55, -16, True, 3)
for off, on in flicks:
    click(off, -13, 0.94, 0.15)
    click(on, -13, 1.06, 0.15)
whoosh(7.6, -20, seed=4)
for t in (8.1, 8.85):  # the two rules are stamped on
    fx('step2', t, -15, -0.2, drive=1.2, lo=90, b=0.35)
    click(t, -18, 0.6)

# Christmas
whoosh(10.17, -15, False, 5)
fx('bells', 10.5, -21, -0.3)
fx('bells', 11.45, -25, 0.3, rate=1.08)
fx('paper', 11.86, -15, 0.1)
air(12.4, -27, 0.7, (400, 1500), seed=6)
rng = np.random.default_rng(11)
fire = np.zeros(int(6.4 * SR))
for t in np.cumsum(rng.exponential(0.055, 140)):
    if t < 6.2:
        n = int(rng.uniform(0.002, 0.009) * SR)
        i = int(t * SR)
        fire[i : i + n] += rng.standard_normal(n) * np.exp(-np.linspace(0, 5, n)) * rng.pareto(2.2)
put(sfx, stereo(edges(filt(np.clip(fire, -6, 6), 500, 7000) * db(-37), 0.4, 0.05), -0.4), 10.15)
fx('riser', 16.42, -24, a=2.0, sync='peak')
fx('glitch', 16.42, -13, a=0.1, b=0.4, sync='start', lo=90, drive=0.6, fade=0.01)

# 3:14
hit(16.88, -9, 1.6)
fx('bulb', 17.0, -24, a=0.2, b=0.75, sync='start')
for t in np.arange(17.5, 18.8, 0.5):
    click(t, -30, 1.7, 0.2, 0)
whoosh(18.86, -21, seed=7)
fx('buzz', T['buzz'], -12, b=0.5, drive=0.7, sync='start', fade=0.1)
click(22.3, -25, 1.5, 0, 0)
hit(23.96, -17, 0.8)
fx('gasp', 24.2, -21)
whoosh(25.33, -15, True, 8)
hit(25.42, -16, 1.2)
for t, lv, r in ((26.85, -21, 1), (27.12, -19, 0.9), (27.42, -21, 1.1)):  # its neck, turning
    fx('joints', t, lv, 0.35, a=1.15, b=1.45, rate=r, lo=150, room=0.35, sync='start')
click(27.96, -27, 1.3, 0, 0)
hit(29.52, -18, 0.8)
click(30.64, -27, 1.3, 0, 0)
fx('riser', 32.76, -22, a=1.9)
whoosh(32.76, -16, True, 9)
fx('glitch', 33.82, -17, a=0.1, b=0.36, sync='start', lo=90, drive=0.6, fade=0.01)
fx('violin', 33.95, -17, a=0.3, sync='start')
hit(33.96, -11, 1.4)
fx('glitch', 34.5, -20, a=0.5, b=0.62, sync='start', lo=90, fade=0.01)
hit(34.97, -16, 0.9)

# something walks closer
for k, t in enumerate((36.95, 37.7)):
    fx(f'step{k + 1}', t, -21, hi=500, drive=0.9, room=0.5)
    fx('glass', t + 0.03, -23, 0.1, a=0.6, b=1.1, lo=300)
for k, t in enumerate(steps):
    u = k / (len(steps) - 1)
    fx(f'step{k % 4 + 1}', t, -17 + 8.5 * u, -0.1, hi=500 + 3500 * u, drive=1.1, room=0.5 - 0.3 * u)
    if k:  # the second pair of feet, never quite in step
        fx(f'step{(k + 2) % 4 + 1}', t + 0.17, -23 + 7 * u, 0.3, rate=0.84, hi=400 + 2000 * u, drive=1, room=0.5 - 0.2 * u)
whoosh(38.55, -17, True, 10)
fx('gasp', 41.6, -23)
whoosh(42.6, -17, True, 11)
fx('creak2', 42.86, -25, a=0.18, b=0.75, rate=0.8, room=0.3)
fx('creak2', 44.0, -26, 0.4, a=1.2, b=1.8, rate=0.7, room=0.3)
fx('heart', 42.98, -15, a=0.15, b=4.9, sync='start', drive=1, fade=0.5)
fx('blanket', 46.35, -17)

# the door
whoosh(47.74, -20, True, 12)
fx('creak', 47.62, -15, 0.35, sync='start', room=0.25)
for k in range(4):  # fingers land on the wood
    click(48.42 + k * 0.075, -19 - k, 0.5, 0.1, 0.1)
fx('breathing', 49.3, -23, 0.3, sync='start', rate=0.9)

# once, twice
for k, (on, off) in enumerate(night):
    click(on, -10 if k == 2 else -16, 1.04, 0.3, 0.25)
    click(off, -13, 0.94, 0.3, 0.25)
    fx('bulb', on + 0.02, -28, 0.3, a=0.22, b=0.22 + min(off - on, 0.6), sync='start')
click(50.85, -14, 0.94, 0.3, 0.25)
hit(night[0][0], -21, 0.6)
hit(night[1][0], -14, 0.6)
# nothing at all, except one floorboard
fx('creak2', 53.85, -31, 0.45, a=0.18, b=0.7, rate=0.7, room=0.3)
# three
hit(night[2][0] + 0.02, -4, 1.4)
fx('violin', night[2][0], -7, a=0.3, sync='start')
fx('gasp', 56.14, -15)
for k in range(5):
    fx('heart', 56.35 + k * 0.34, -14 + k * 0.6, a=0.18, b=0.62, sync='start', drive=1.2, rate=1.25)
whoosh(57.74, -13, True, 13)
hit(57.95, -3, 1.2)
fx('step2', 57.95, -10, drive=1.5, lo=90)
fx('heart', 58.95, -17, a=0.15, b=2.4, sync='start', drive=1, fade=0.4)

# he's awake
click(61.58, -24, 1.5, 0, 0)
whoosh(62.34, -15, True, 14)
fx('riser', BLACK, -10, a=2.6, fade=0.002)
fx('violin', 62.55, -13, rate=1.15)

# ---------------------------------------------------------------- the world bends around the words

talk = np.zeros(N)
for c in CUES.values():
    a, b = c['at'], c['at'] + c['out'] - c['in']
    talk = np.maximum(talk, ramp([(0, 0), (a - 0.12, 0), (a, 1), (b, 1), (b + 0.4, 0), (END, 0)]) if a > 0.12 else ramp([(0, 1), (b, 1), (b + 0.4, 0), (END, 0)]))
quiet = 1 - (1 - db(-11)) * talk
soft = 1 - (1 - db(-6)) * talk
bed = stereo(music * quiet)
bed[:, 1] = np.roll(bed[:, 1], int(0.011 * SR)) * 0.96  # a little width
room = np.resize(load('room'), N)
room = stereo(filt(room, 60) / np.sqrt((room**2).mean()) * ramp([(0, 0), (16.86, 0), (17.2, db(-45)), (52.6, db(-45)), (52.8, db(-56)), (55.1, db(-56)), (55.2, db(-45)), (BLACK, db(-45)), (BLACK + 0.01, 0), (END, 0)]))
world = bed + sfx * soft[:, None] + room

# "I'm deaf": for half a second you hear what he hears
gone = ramp([(0, 0), (0.88, 0), (1.0, 1), (1.5, 1), (1.62, 0), (END, 0)])[:, None]
world = world * (1 - gone) + filt(world, hi=170) * 0.5 * gone
ring = np.sin(2 * np.pi * 5200 * np.arange(N) / SR) * ramp([(0, 0), (0.92, 0), (1.05, db(-39)), (1.35, db(-43)), (1.6, 0), (END, 0)])
world += stereo(ring)
# eyes shut
shut = ramp([(0, 0), (46.9, 0), (47.15, 0.75), (47.6, 0.75), (47.74, 0), (END, 0)])[:, None]
world = world * (1 - shut) + filt(world, hi=400) * shut
# cut to black: one hit, then nothing
world *= ramp([(0, 1), (BLACK, 1), (BLACK + 0.012, 0), (63.0, 0), (63.1, 1), (END, 1)])[:, None]

sfx = np.zeros((N, 2))
end = dict(bus=sfx)
fx('impact', BLACK + 0.02, -3, b=0.55, drive=0.9, fade=0.3, **end)
lamp = np.arange(N) / SR
hum = sum(np.sin(2 * np.pi * f * lamp) * g for f, g in ((120, 1), (240, 0.6), (360, 0.5), (600, 0.35), (1080, 0.15)))
lit = np.zeros(N)
dips = [(66.4, 66.54), (66.75, 66.89), (67.1, 67.24)]
lit[round(63.22 * SR) :] = 1
for a, b in dips:
    lit[round(a * SR) : round(b * SR)] = 0
sfx += stereo(hum * np.convolve(lit, np.ones(240) / 240, 'same') * db(-43))


def tick(t, level, rate):
    x = filt(load('switch')[int(0.27 * SR) : int(0.45 * SR)], 120)
    x = np.interp(np.arange(0, len(x) - 1, rate), np.arange(len(x)), x)
    put(sfx, space(stereo(edges(x / env(x).max()) * db(level)), 0.7, 0.15), t)


tick(63.22, -14, 1)
for a, b in dips:
    tick(a, -13, 0.94)
    tick(b, -13, 1.06)
for t, lv in ((at('qhide') + 0.5, -23), (at('qrun') + 0.58, -23), (65.83, -14)):
    fx('step2', t, lv, drive=1.4, lo=80, b=0.4, **end)
fx('impact', 67.27, -9, b=1.05, drive=0.9, rate=0.8, fade=0.4, **end)  # it was behind him
fx('joints', 67.55, -17, 0.4, a=1.15, b=1.45, rate=0.85, lo=150, sync='start', **end)
fx('breathing', 67.3, -23, 0.4, a=1.6, b=2.9, sync='start', fade=0.25, **end)

world += sfx
mix = filt(voice + world, 28)
mix *= ramp([(0, 0), (0.01, 1), (END - 0.12, 1), (END, 0)])[:, None]

# ---------------------------------------------------------------- master, then check


def run(cmd, data=None):
    return subprocess.run(cmd, input=data, capture_output=True, check=True)


def pcm(x):
    return x.astype(np.float32).tobytes()


RAW = ['-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-']


def loudness(x):
    log = run(['ffmpeg', '-hide_banner', *RAW, '-af', 'ebur128=peak=true', '-f', 'null', '-'], pcm(x)).stderr.decode()
    tail = log[log.rindex('Summary') :]
    return float(re.search(r'I:\s+(-?[\d.]+)', tail)[1]), float(re.search(r'Peak:\s+(-?[\d.]+)', tail)[1])


gain = 0.0
for _ in range(4):  # limiting lowers the loudness a little, so go round until it sits at -14
    limiter = f'volume={gain}dB,aresample={SR * 4},alimiter=limit=0.82:attack=3:release=70:level=false,aresample={SR}'
    out = np.frombuffer(run(['ffmpeg', '-v', 'error', *RAW, '-af', limiter, '-f', 'f32le', '-'], pcm(mix)).stdout, np.float32).reshape(-1, 2)[:N]
    lufs, peak = loudness(out)
    gain += -14 - lufs

wav = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'cache/two-flickers.wav'
wav.parent.mkdir(exist_ok=True, parents=True)
run(['ffmpeg', '-v', 'error', '-y', *RAW, '-c:a', 'pcm_s24le', str(wav)], pcm(out))
(ROOT / 'public/audio').mkdir(exist_ok=True, parents=True)
run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-b:a', '256k', str(ROOT / 'public/audio/two-flickers.mp3')])

if '--stems' in sys.argv:
    np.savez(wav.with_suffix('.npz'), voice=voice.astype(np.float32), world=world.astype(np.float32))
print(f'length {len(out) / SR:.3f}s  loudness {lufs:.1f} LUFS  peak {peak:.1f} dBTP  gain {gain:.1f} dB')
mid = lambda x: filt(x.mean(1), 300, 4000)  # what a phone speaker plays
V, W = mid(voice), mid(world)
bad = []
for cue, c in CUES.items():
    s = slice(round(c['at'] * SR), round((c['at'] + c['out'] - c['in']) * SR))
    v, w = (10 * np.log10((x[s] ** 2).mean() + 1e-12) for x in (V, W))
    print(f'{cue:11s} voice {v:6.1f}  behind it {w:6.1f}  clear by {v - w:5.1f} dB')
    if v - w < (5 if cue == 'awake' else 7):
        bad.append(cue)
hush = 10 * np.log10((out[round(53.2 * SR) : round(53.65 * SR)] ** 2).mean() + 1e-12)
print(f'silence before the third flicker {hush:.1f} dB')
assert abs(len(out) - N) < 2 and abs(lufs + 14) < 0.5 and peak <= -1, 'length, loudness or peak is off'
assert not bad, f'voice buried in: {bad}'
assert hush < -45, 'the silence is not silent'
