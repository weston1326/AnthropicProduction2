#!/usr/bin/env python3
"""Sound mix for video 09. Reads the cue times the picture uses (src/leaving/timeline.json) and the takes in audio/.

    python3 scripts/mix9.py [out.wav]     writes the wav and public/audio/hes-leaving.mp3, then checks itself
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.signal import hilbert

from sound import ROOMS, ROOT, SR, TONE, air, clear, click, colour, db, edges, env, filt, finish, fx, lay, level_of, load, put, ramp, say, space, start, stereo, whoosh

T = json.loads((ROOT / 'src/leaving/timeline.json').read_text())
CUES = {c['id']: c for c in T['voice']}
END, CALLS, FLIP, CRACK, LAMPS, STEPS, OPENS, SENT, SEEN, TYPING, RUG, HUSH, DROPS, LIGHT, EYES, OFF, ASK = (T[k] for k in ('end', 'calls', 'flip', 'crack', 'lamps', 'steps', 'opens', 'sent', 'seen', 'typing', 'rug', 'hush', 'drops', 'light', 'eyes', 'off', 'ask'))
CUT = ASK - 0.06  # his whistle stops here, and the end card comes up
LOOP = END - 0.43  # and starts again here, for the first picture
N, voice, sfx = start(END)


def at(cue):
    return CUES[cue]['at']


def until(c):
    return c['at'] + c['out'] - c['in']


def phone(x):
    return 10 * np.log10((filt(x, 300, 4000) ** 2).mean() / (x**2).mean())


# ---------------------------------------------------------------- voices

for c in CUES.values():
    her = c['src'] == 'f9-grandma'
    x = colour(load(c['src'], TONE)[int(c['in'] * SR) : int(c['out'] * SR)], 'whisper' if her else None)
    lift = np.clip(-3 - phone(x), 0, 3)  # a phone speaker cannot follow a line that is all chest
    say(x, c['at'], (-16 if her else -17.5) + lift, ROOMS['whisper'] if her else None)

# ---------------------------------------------------------------- the whistle

TUNE = [1046.5 * 2 ** (k / 12) for k in (0, 2, 3, 5, 7, 8, 11)]  # do re mi fa sol la si, in the key of the music: it never gets home
TOP = TUNE[6]
street = np.zeros((N + 4 * SR, 2))  # longer than the film: what rings on after the last picture belongs to the first one
ear = np.zeros((N, 2))


def steady(a, b):
    """A steady piece of the recorded whistle at an even level, and the running phase of its tone."""
    x = filt(load('whistle')[int(a * SR) : int(b * SR)], 700)
    return x / env(x, 0.05), np.maximum.accumulate(np.unwrap(np.angle(hilbert(filt(x, 1000, 2000)))))


BREATHS = steady(0.9, 3.3), steady(4.05, 7.0)


def tone(f):
    """The recorded whistle, bent until it has the pitch `f` (Hz, one value for every sample)."""
    turn = 2 * np.pi * np.cumsum(f) / SR
    fits = [b for b in BREATHS if turn[-1] < b[1][-1] - b[1][0]]
    assert fits, 'no breath is long enough for these notes'
    x, phase = fits[0]
    return np.interp(np.interp(phase[0] + turn, phase, np.arange(len(x))), np.arange(len(x)), x)


def whistle(notes, end, far=1.0, pan=0.0, fall=0.5, hold=9.0):
    """One breath: [(second, pitch, dB), ...] until `end`. `far` 1: the whole street is between you, 0: he is at your ear.
    `hold`: how slowly a note fades."""
    t0 = notes[0][0]
    t = np.arange(round((end - t0) * SR)) / SR
    k = np.searchsorted([n[0] - t0 for n in notes], t, side='right') - 1
    since = t - np.array([n[0] - t0 for n in notes])[k]
    glide = np.hanning(int(0.07 * SR))
    pad = len(glide) // 2
    octave = np.convolve(np.pad(np.log2([n[1] for n in notes])[k], (pad, len(glide) - 1 - pad), 'edge'), glide / glide.sum(), 'valid')
    cents = 14 * np.sin(2 * np.pi * 5.1 * t) * np.clip(since - 0.2, 0, 0.5) * 2 - 90 * np.exp(-t / 0.05) - 100 * fall * np.clip((t - t[-1] + 0.22) / 0.22, 0, 1) ** 2
    f = 2 ** (octave + cents / 1200)
    loud = np.array([n[2] for n in notes], float)[k] - 8.7 * since / hold
    dip = 1 - 0.5 * sum(np.exp(-(((t - n[0] + t0) / 0.022) ** 2)) for n in notes[1:])
    shape = edges(db(loud) * dip, 0.045, 0.12)
    x = tone(f) * shape
    breath = filt(np.random.default_rng(int(t0 * 100)).standard_normal(len(x)), 1100, 6000)
    breath *= shape * db(-7) / breath.std()
    if far:
        low = tone(f / 2) * shape  # an octave below, like something with a much bigger chest
        big = x + 0.3 * filt(np.tanh(3 * x / env(x, 0.05).max()) * shape, 1900, 7000) + 0.4 * low
        wet = space(stereo(far * big + (1 - far) * (x + breath), pan), 0.6 + 2 * far, 0.5 * far, 300, 4200) * db(-3 * far)
        put(street, wet, t0)
        put(street, wet[:, ::-1] * far**2 * db(-10), t0 + 0.33)  # and comes back from the other end of the street
    else:
        put(ear, stereo(x + breath, pan), t0)


def climb(times, top, end, level, **how):
    """His tune: up to six notes on the way, then the last one at `level` from `top` to `end`."""
    notes = [(t, TUNE[6 - len(times) + k], level - 7 + k * 5 / max(1, len(times) - 1)) for k, t in enumerate(times)]
    for part in (notes[:3], notes[3:]) if top - times[0] > 1.9 and len(notes) > 3 else (notes,):
        whistle(part, notes[3][0] - 0.03 if part[-1] is not notes[-1] else top - 0.03, **{**how, 'fall': 0})
    whistle([(top, TOP, level)], end, **how)


# LOUD: in the very first picture already, and the top note always falls where nobody speaks
whistle([(LOOP, TUNE[5], -15)], END - 0.01, fall=0)
whistle([(END, TOP, -8)], END + CALLS[0][1], hold=1.1)
street[: 4 * SR] += street[N:]
street[N:] = 0
for (t, long, _), first, level, hold in zip(CALLS[1:6], (2.62, 5.4, 8.5, 12.1, 15.95), (-11, -11, -13, -14, -13), (2, 2, 3, 3, 3)):
    climb(np.linspace(first, t, 7)[:6], t, t + long + 0.12, level, hold=hold)
# under the blanket
climb(np.linspace(19.7, CALLS[6][0], 7)[:6], CALLS[6][0], CALLS[6][0] + CALLS[6][1], -14)
# QUIETER: every lamp that dies takes one note with it, and every note has less echo than the one before
for k, t in enumerate(sorted(LAMPS)):
    whistle([(t, TUNE[k], -21 - 1.4 * k)], t + 0.34, far=0.8 - 0.1 * k, pan=0.06 * k)
whistle([(24.02, TUNE[5], -28)], 24.6, far=0.3, pan=0.3)
whistle([(24.72, TOP, -28)], 25.5, far=0.2, pan=0.4, fall=1)
# and then he is in the room, and nobody says so
climb((25.95, 26.2, 26.45, 26.95, 27.25, 27.55), 27.9, 28.42, -30, far=0, pan=0.6, fall=1)
climb((31.5, 31.9, 32.3, 32.7, 33.05), 33.38, 33.9, -36, far=0, pan=0.6)
climb((37.2, 37.45, 37.7, 37.95, 38.2), 38.44, 38.92, -30, far=0, pan=0.65, fall=1)
# what she writes, as you hear it: loud and far ...
climb((43.72, 44.02, 44.32), 44.76, 46.2, -12, hold=3)
# ... quiet and next to you, one note with every step
for k, t in enumerate(RUG):
    whistle([(t, TUNE[3 + k], -27)], t + 0.33, far=0, pan=0.7)
# at your ear, with nothing else left: the light goes up him, and the tune with it
whistle([(49.28, TUNE[5], -34), (49.66, TOP, -31)], 50.5, far=0, pan=0.75, fall=1)
whistle([(51.86, TUNE[0], -31), (52.46, TUNE[1], -31), (53.0, TUNE[2], -30)], 53.45, far=0, pan=0.35)
whistle([(53.86, TUNE[3], -30), (54.34, TUNE[4], -29), (54.8, TUNE[5], -29)], EYES - 0.02, far=0, pan=0.3, fall=0)
whistle([(EYES, TOP, -28)], 56.02, far=0, pan=0.25, fall=1)
whistle([(61.7, TUNE[3], -33), (61.98, TUNE[4], -33)], 62.44, far=0, pan=-0.2)
whistle([(65.5, TUNE[4], -33)], 65.84, far=0, pan=-0.2)
# "while you can still hear him": it stops before the last note. That one is the first sound of the film.
whistle([(66.75, TUNE[0], -31), (67.05, TUNE[1], -31), (67.33, TUNE[2], -30), (67.58, TUNE[3], -30), (67.81, TUNE[4], -29), (68.02, TUNE[5], -28)], CUT, far=0, pan=0.2, fall=0)

# The cut decides what you hear: in the chat there is no street, and when he is next to you there is no echo.
street = street[:N] * ramp([(0, 1), (22.0, 1), (22.05, 0), (22.24, 0), (22.28, 1), (25.9, 1), (26.3, 0), (43.5, 0), (43.52, 1), (46.27, 1), (46.3, 0), (LOOP - 0.02, 0), (LOOP, 1), (END, 1)])[:, None]
inside = ramp([(0, 0), (19.5, 0), (20.15, 1), (22.02, 1), (22.06, 0), (END, 0)])[:, None]
street = street * (1 - inside) + filt(street, hi=900) * inside * db(3)  # the blanket over your ears

# ---------------------------------------------------------------- music

song = load('f9-music')
power = np.sqrt((song**2).mean())
song = filt(song, 40) + 0.45 * filt(np.tanh(1.8 * song / power), 350, 4000) * power  # overtones, or a phone plays next to nothing of it
music = np.zeros(N)
for t0, t1, gain, fin, fout in (
    (0.0, 18.9, -4, 0.003, 0.1),
    (18.9, 28.4, -4, 0.1, 0.1),
    (28.4, 40.6, -2, 0.1, 0.05),
    (40.6, 43.4, -2, 0.05, 0.1),
    (43.4, HUSH, -4, 0.1, 0.012),
    (55.3, OFF, -6, 1.6, 0.05),
    (OFF + 0.05, 65.84, -6, 0.9, 0.05),
    (65.84, CUT - 0.02, -3, 0.05, 0.012),
    (ASK, END, -5, 0.003, 0.3),
):
    lay(music, song, t0, t1, t0, gain, fin=fin, fout=fout)


def bed_of(x, points):
    """A looping sound whose loudness follows (second, dB) points."""
    f = int(0.3 * SR)  # the end fades into the start
    x = np.concatenate([x[:f] * np.linspace(0, 1, f) + x[-f:] * np.linspace(1, 0, f), x[f:-f]])
    level = ramp(points)
    return np.resize(x, N) / np.sqrt((x**2).mean()) * db(level) * (level > -70)


# One low C under it all, out of partials that drift against each other. The upper ones are for phones.
s = np.arange(12 * SR) / SR
low = sum(np.sin(2 * np.pi * (round(65.4 * k * 12) / 12 + d) * s + k * d) * (0.6 + 0.4 * np.sin(2 * np.pi * s / 12 * (1 + k % 3) + k)) / k**0.8 for k in range(1, 12) for d in (-0.25, 1 / 3))
drone = bed_of(low, [(0, -25), (2, -27), (CALLS[2][0], -25), (7.72, -33), (10.5, -31), (13.6, -28), (15.2, -34), (17, -30), (18.9, -26), (19.5, -36), (22, -33), (23.5, -30), (25.4, -29), (26.7, -38), (29, -38), (35.4, -36), (38.4, -31), (40.6, -25), (43.4, -30), (44.7, -28), (46.2, -25), (46.3, -33), (HUSH - 0.05, -25), (HUSH, -80), (EYES - 0.1, -80), (EYES, -46), (56.0, -33), (58.2, -33), (60.5, -27), (OFF, -25), (OFF + 0.05, -40), (63.5, -33), (65.8, -28), (67.9, -24), (CUT - 0.02, -23), (CUT, -80), (ASK - 0.01, -80), (ASK, -26), (70.3, -30), (END, -25)])

# ---------------------------------------------------------------- effects

BONES = (0.5, 1.15, 1.7, 2.25, 2.7)


def hit(t, level, tail=1.3):
    """An impact with enough overtones for a phone to play it."""
    fx('impact', t, level, b=tail, drive=4, fade=tail * 0.6)


def stamp(t, level=-13):
    """Something printed on the screen."""
    fx('step2', t, level, drive=1.2, lo=90, b=0.35)
    click(t, level - 4, 0.6)


def joint(t, level, rate=0.8, pan=0.0, room=0.3):
    """One of his long joints."""
    fx('joints', t, level, pan, a=1.15, b=1.45, rate=rate, lo=150, room=room, sync='start')


def bones(t, level, k, pan=0.0, rate=0.95, room=0.25):
    """What he carries in the sack."""
    c = BONES[k % len(BONES)]
    fx('bones', t, level, pan, a=c - 0.08, b=c + 0.42, rate=rate, lo=150, room=room, fade=0.15)


def clink(t, level, pan=0.4, rate=2.0):
    fx('glass', t, level, pan, a=0.55, b=0.75, rate=rate, lo=900, fade=0.1)


def window(t, level, long=0.6, pan=-0.4):
    """The whole window rattles in its frame."""
    fx('pane', t, level, pan, a=1.4, b=2.0, drive=3, lo=70, sync='start', fade=0.2)
    fx('pane', t + 0.02, level - 2, pan, a=0.7, b=0.9, drive=3, lo=70)
    rng = np.random.default_rng(int(t * 10))
    u = 0.0
    while u < long:
        clink(t + 0.03 + u, level - 8 - 14 * u / long, pan + 0.3 * rng.random(), 1.5 + 0.9 * rng.random())
        u += 0.045 + 0.05 * rng.random()


def crack(t, level, pan=-0.3):
    """Glass splits, and the split runs on."""
    fx('glass', t, level, pan, a=0.55, b=0.95, rate=1.3, lo=500, drive=1)
    fx('bulb', t, level - 4, pan, lo=900, b=0.5)
    for k, u in enumerate((0.05, 0.08, 0.13, 0.19, 0.3)):
        clink(t + u, level - 8 - 2 * k, pan, 2.6 + 0.25 * k)


def beat(t, level, rate=1.15):
    fx('heart', t, level, a=0.18, b=0.62, sync='start', drive=5, rate=rate)


def message(t, level):
    """Your phone, in your hand."""
    fx('buzz', t, level, b=0.4, drive=1.5, sync='start', lo=90)
    fx('chime', t, level - 7, drive=0.5)


def typed(a, b, n):
    """When each letter of a message appears (the same curve as in screens.ts)."""
    t = np.arange(a, b, 1 / 30)
    u = (t - a) / (b - a)
    return t[1:][np.diff(np.ceil(n * u * u * (3 - 2 * u))) > 0]


def wet(t, level, k, pan=0.0, room=0.3):
    """A bare wet foot on a wooden floor."""
    fx('wetstep', t, level, pan, a=0.56, b=0.9, lo=180, rate=0.9 + 0.06 * (k % 3), room=room, fade=0.15)
    fx(f'step{k % 4 + 1}', t, level - 1, pan, rate=0.72, hi=1300, drive=1, b=0.5, room=room)


def drip(t, level, k, pan=0.0, glass=True):
    a, b = ((0.88, 1.16), (3.18, 3.4))[k % 2]
    fx('drip', t, level, pan, a=a, b=b, lo=300, hi=None if glass else 1600, rate=1 if glass else 0.8)
    if glass:
        click(t, level - 9, 2.6, pan, 0)


# So loud that everything in the room moves
hit(0.02, -10, 0.9)
window(0.04, -19, 0.7)
for k in range(9):  # the glass next to your bed
    clink(0.06 + 0.1 * k, -25 - 1.3 * k, 0.4, 1.9 + 0.3 * (k % 3))
click(FLIP, -17, 2.2, 0.3)
fx('blanket', 1.35, -27, -0.1, b=0.9, lo=200)
fx('gasp', at('wake') + 0.05, -17, a=0.18, b=0.55, lo=200)
whoosh(3.08, -17, True, 2)
fx('blanket', 3.12, -20, a=0.4, b=0.95, lo=150)
fx('step3', 3.22, -22, b=0.3, rate=1.3)  # your hands, over your ears
hit(CALLS[1][0], -11, 0.9)
window(CALLS[1][0] + 0.01, -17, 0.4)
for k in range(11):  # the water jumps
    clink(5.1 + 0.1 * k, -22 - 1.1 * k, 0.1, 1.5 + 0.35 * (k % 3))
whoosh(6.27, -15, False, 3)
hit(CRACK, -18, 0.6)
crack(CRACK, -12)
hit(CALLS[2][0] + 0.05, -11, 1.0)
window(CALLS[2][0] + 0.06, -13, 0.25)
crack(CALLS[2][0] + 0.02, -13)

# Outside
fx('breathing', 8.1, -27, 0.1, a=1.6, b=2.5, lo=350, sync='start', fade=0.3)  # your breath on the glass
whoosh(9.08, -15, True, 4)
hit(10.5, -17, 0.5)
hit(CALLS[3][0], -17, 0.8)
whoosh(11.64, -18, True, 6)
hit(11.72, -15, 0.8)
hit(12.64, -16, 0.8)
bones(13.44, -17, 0, 0.1, room=0.4)
hit(CALLS[4][0], -18, 0.9)
whoosh(15.22, -14, False, 5)
for k in range(3):
    beat(17.1 + 0.62 * k, -19 + k)
hit(CALLS[5][0], -12, 1.0)
window(CALLS[5][0] + 0.01, -14, 0.25)
crack(CALLS[5][0] + 0.02, -15)
whoosh(18.92, -14, False, 8)
fx('springs', 19.2, -26, -0.1, lo=150, b=0.8)
fx('blanket', 19.95, -15, lo=130)
fx('kid-breath', 20.1, -23, a=1.0, b=3.0, rate=0.86, lo=250, sync='start', fade=0.2)  # under the blanket there is only you
for k in range(4):
    beat(20.05 + 0.56 * k, -18 + 0.5 * k)

# The lamps die, one after the other, toward your house
for k, t in enumerate(sorted(LAMPS)):
    fx('switch', t, -20 + 1.6 * k, 0, a=0.27, b=0.45, rate=0.62, lo=90, room=0.5, sync='start')
    fx('bulb', t, -25 + 1.6 * k, 0, a=0.15, b=0.6, rate=0.8, lo=500, room=0.4)
    fx('impact', t, -25 + 2 * k, b=0.5, drive=4, fade=0.3)
# Wet feet in your hall, and something that is dragged behind them
for k, t in enumerate(STEPS):
    wet(t, -17 + k, k, 0.1 + 0.08 * k)
fx('drag', 23.8, -25, 0.3, a=1.05, b=2.75, lo=150, room=0.3, sync='start', fade=0.3)
bones(25.08, -24, 1, 0.4)
fx('creak', OPENS, -17, 0.5, a=0.42, b=1.75, lo=180, room=0.25, sync='start', fade=0.2)
fx('breathing', 27.0, -25, a=1.7, b=3.4, lo=250, sync='start', fade=0.4)  # he is leaving: you breathe out

# You text her
click(28.43, -20, 1.9)
for t in typed(28.7, 29.95, 35)[::2]:
    click(t, -27, 2.1, room=0.0)
for a, b, n in ((37.14, 38.16, 16),):
    for t in typed(a, b, n):
        click(t, -23, 2.1, room=0.0)
for k, t in enumerate(SENT):
    air(t + 0.05, -19, 0.28, (900, 3000), seed=16 + k)
    click(t, -17, 1.5)
whoosh(31.52, -18, True, 10)
click(SEEN, -19, 1.8)
for k, t in enumerate((31.45, 33.44, 35.34)):  # behind you, and nobody mentions it
    wet(t, -29 + 2 * k, k, 0.55, 0.2)
message(at('g-sack') - 0.05, -13)
fx('creak2', 37.62, -22, 0.6, a=0.85, b=1.95, rate=0.9, lo=160, room=0.3, sync='start', fade=0.25)  # the door behind you
message(at('g-father') - 0.03, -16)
hit(40.1, -14, 1.0)
bones(40.2, -23, 2, 0.6)  # it is already in the room
whoosh(40.56, -14, True, 12)
hit(40.58, -5, 1.8)
stamp(at('g-silbon') + 0.07, -11)
hit(at('g-whistler') + 0.02, -12, 0.9)
stamp(at('g-whistler') + 0.02, -13)
stamp(at('g-whistler') + 0.52, -16)
message(at('g-loud') - 0.03, -17)
stamp(at('g-loud') + 0.07, -17)
whoosh(44.72, -13, False, 13)
hit(44.78, -13, 1.0)
whoosh(46.28, -14, True, 14)
message(at('g-quiet') - 0.03, -17)
stamp(at('g-quiet') + 0.07, -17)
for k, t in enumerate(RUG):  # one step with every note, right up to your bed
    wet(t, -13 + 1.5 * k, k + 1, 0.45 + 0.1 * k, 0.12)
fx('creak2', 48.42, -24, 0.6, a=0.82, b=1.0, lo=200)

# Nothing. Then water, from above you.
drip(DROPS[0], -11, 0, 0.1)
drip(DROPS[1], -13, 1, 0.15)
drip(52.3, -24, 1, 0.2, glass=False)
drip(53.62, -25, 0, 0.0, glass=False)
fx('rattle-breath', 53.42, -29, 0.35, a=0.22, b=0.72, lo=300, sync='start', fade=0.15)  # he takes a breath
for k in range(3):
    joint(54.55 + 0.17 * k, -32 + k, 0.7, 0.35, room=0.0)

# Your phone
message(at('g-awake') - 0.05, -18)
stamp(at('g-awake') + 0.02, -21)
for k in range(4):
    beat(58.25 + 0.86 * k, -20 + k, 1.05)
click(OFF, -14, 1.4)
fx('rattle-breath', 61.9, -24, -0.2, a=0.25, b=1.0, lo=250, sync='start', fade=0.2)
stamp(at('pretend') + 0.05, -15)
for k, t in enumerate((63.72, 64.1, 64.62, 65.2, 65.42)):  # he looks at you, and then he looks around
    joint(t, -22 + k, 0.82 - 0.04 * k, -0.1)
whoosh(65.84, -12, False, 15)
stamp(at('run') + 0.05, -14)
for k in range(5):
    beat(66.0 + 0.43 * k, -17 + k, 1.25)
# He stops. A or B.
hit(ASK, -6, 1.5)
stamp(ASK, -9)
stamp(ASK + 0.1, -12)
stamp(ASK + 0.25, -11)
for k in range(3):
    beat(ASK + 0.8 + 0.62 * k, -14, 1.1)
for k, t in enumerate((69.35, 69.62, 69.95, 70.3)):  # and now he looks at the viewer
    joint(t, -19 + k, 0.8 - 0.05 * k, 0.0)
fx('inhale', 70.3, -15, 0, a=0.35, b=0.95, lo=250, sync='start', fade=0.06)

# when it goes quiet, nothing rings on
sfx *= ramp([(0, 1), (HUSH, 1), (HUSH + 0.05, 0), (HUSH + 0.3, 0), (HUSH + 0.32, 1), (CUT - 0.02, 1), (CUT, 0), (ASK - 0.02, 0), (ASK - 0.015, 1), (END, 1)])[:, None]

# ---------------------------------------------------------------- the night


def around(x, points):
    """A place, all around you: each ear hears its own moment of it."""
    return np.stack([bed_of(np.roll(x, k * SR), points) for k in (0, 3)], 1)


# The crickets sing while he is far away. When the lamps go out, they stop.
crickets = around(filt(load('plains'), 250), [(0, -44), (7.7, -43), (7.73, -35), (17.0, -35), (17.1, -38), (18.9, -38), (18.95, -48), (22.02, -50), (22.06, -36), (23.3, -40), (23.46, -80), (40.6, -80), (40.66, -38), (43.38, -38), (43.42, -80), (44.73, -80), (44.76, -36), (46.27, -36), (46.3, -80), (LOOP, -80), (END, -44)])
outdoors = around(filt(load('street'), 80), [(0, -80), (7.7, -80), (7.73, -32), (9.1, -30), (17.0, -30), (17.1, -36), (18.9, -36), (18.95, -80), (22.03, -80), (22.06, -30), (23.4, -33), (23.62, -80), (40.6, -80), (40.66, -32), (43.38, -32), (43.42, -80), (44.73, -80), (44.76, -30), (46.27, -30), (46.3, -80), (END, -80)])
gusts = around(filt(load('wind'), 80), [(0, -46), (7.7, -44), (7.73, -36), (10.5, -33), (17.0, -33), (18.9, -40), (18.95, -48), (22.03, -46), (22.06, -33), (23.6, -34), (23.64, -46), (28.4, -46), (40.6, -48), (40.66, -32), (43.38, -32), (43.42, -48), (44.73, -48), (44.76, -33), (46.27, -33), (46.3, -46), (HUSH - 0.02, -42), (HUSH, -80), (56.0, -80), (58.0, -48), (65.8, -46), (CUT, -40), (CUT + 0.02, -80), (ASK, -46), (END, -46)])
lamps = around(filt(load('hum'), 90, 2600), [(0, -80), (9.08, -80), (9.12, -41), (13.66, -40), (13.7, -33), (15.2, -33), (15.25, -42), (17.0, -42), (17.03, -80), (22.03, -80), *((t + d, v) for k, t in enumerate(sorted(LAMPS)) for d, v in ((-0.01, -30 - 2.5 * k), (0.01, -32.5 - 2.5 * k if k < 4 else -80))), (40.63, -80), (40.66, -35), (43.38, -34), (43.42, -80), (44.73, -80), (44.76, -36), (46.27, -36), (46.3, -80), (END, -80)])
room = around(filt(load('room'), 60), [(0, -42), (7.7, -42), (7.73, -80), (18.93, -80), (18.96, -42), (22.02, -40), (22.06, -80), (23.6, -80), (23.64, -38), (40.6, -42), (40.66, -80), (43.38, -80), (43.42, -42), (44.73, -42), (44.76, -80), (46.27, -80), (46.3, -42), (HUSH - 0.02, -40), (HUSH + 0.02, -56), (56.0, -56), (58.2, -46), (CUT - 0.02, -44), (CUT, -56), (ASK, -44), (END, -42)])
night = crickets + outdoors + gusts + lamps + room

# ---------------------------------------------------------------- the world bends around the words

talk = np.zeros(N)
for c in CUES.values():
    a, b = c['at'], until(c) - 0.07  # the takes end a little after the last sound
    lead = 0.24 if c['id'] == 'three' else 0.08  # the first blast gives way slowly
    talk = np.maximum(talk, ramp([(0, 0), (a - lead, 0), (a, 1), (b, 1), (b + 0.1, 0), (END, 0)]))


def under(x, depth):
    """Pulls a sound down while somebody speaks."""
    return x * (1 - (1 - db(depth)) * (talk[:, None] if x.ndim == 2 else talk))


bed = stereo(under(music, -10) + under(drone, -7))
bed[:, 1] = np.roll(bed[:, 1], int(0.011 * SR)) * 0.96  # a little width
world = bed + under(street, -15) + under(ear, -3) + under(sfx, -8) + under(night, -6)
mix = filt(voice + world, 28)
mix *= ramp([(0, 0), (0.003, 1), (END - 0.004, 1), (END, 0)])[:, None]  # no fade: the video loops

# ---------------------------------------------------------------- master, then check

if '--stems' in sys.argv:
    (ROOT / 'cache').mkdir(exist_ok=True)
    np.savez(ROOT / 'cache/hes-leaving.npz', voice=voice.astype(np.float32), bed=bed.astype(np.float32), street=street.astype(np.float32), ear=ear.astype(np.float32), sfx=sfx.astype(np.float32), night=night.astype(np.float32))
for f in (TUNE[0], TOP):  # the bent whistle is in tune
    spectrum = np.abs(np.fft.rfft(tone(np.full(SR, f))))
    assert abs(spectrum.argmax() - f) < 4, f'whistle at {spectrum.argmax()} Hz instead of {f:.0f}'
finish(mix, Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1][0] != '-' else ROOT / 'cache/hes-leaving.wav', 'hes-leaving')
bad = clear(CUES, voice, world, {'three': 4, 'ear': 3, 'shakes': 3, 'man': 3, 'moving': 3, 'how': 3})  # the top note comes in on the end of these
tune = under(street, -15) + under(ear, -3)
WAY = {'first note': (0.02, 0.17), 'street': (18.72, 19.14), 'blanket': (21.62, 22.0), 'hall': (24.74, 25.3), 'your room': (27.95, 28.35), 'at your ear': (49.68, 49.95)}
way = {k: level_of(tune, *v) for k, v in WAY.items()}
quiet = level_of(world, 48.85, 49.2), level_of(world, CUT + 0.01, ASK - 0.03)
print('whistle: ' + '  '.join(f'{k} {v:.1f}' for k, v in way.items()) + f'   nothing left: {quiet[0]:.1f} and {quiet[1]:.1f} dB')
steps = list(way.values())
assert all(a - b > 0.5 for a, b in zip(steps, steps[1:])) and steps[0] - steps[-1] > 18, 'he does not get quieter step by step'
assert max(quiet) < -45 and steps[-1] > max(quiet) + 12, 'no silence, or nothing to hear in it'
print(f'loop: {level_of(world, END - 0.2, END):.1f} into {level_of(world, 0, 0.2):.1f} dB')
assert not bad, f'voice buried in: {bad}'
