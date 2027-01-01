#!/usr/bin/env python3
"""Sound mix for video 08. Reads the cue times the picture uses (src/silbon/timeline.json) and the takes in audio/.

    python3 scripts/mix8.py [out.wav]     writes the wav and public/audio/loud-means-far.mp3, then checks itself
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.signal import hilbert

from sound import ROOMS, ROOT, SR, TONE, air, clear, click, colour, db, edges, env, filt, finish, fx, lay, level_of, load, put, ramp, say, space, start, stereo, whoosh

T = json.loads((ROOT / 'src/silbon/timeline.json').read_text())
CUES = {c['id']: c for c in T['voice']}
END, NOTES, BLAST, HUSH, FACE, STEPS, SON, RATTLE, ANSWER, GONE, LOUDER, BUZZ, SENT, SEEN, LOUD, BARELY, RED, LEGS, RUN, STOPPED, TURNED, CLOSER, ASK = (T[k] for k in ('end', 'notes', 'blast', 'hush', 'face', 'steps', 'son', 'rattle', 'answer', 'gone', 'louder', 'buzz', 'sent', 'seen', 'loud', 'barely', 'red', 'legs', 'run', 'stopped', 'turned', 'closer', 'ask'))
N, voice, sfx = start(END)
far = np.zeros((N, 2))  # his whistle when he is far away: it gets out of the way of the voice


def at(cue):
    return CUES[cue]['at']


def until(c):
    return c['at'] + c['out'] - c['in']


def phone(x):
    return 10 * np.log10((filt(x, 300, 4000) ** 2).mean() / (x**2).mean())


# ---------------------------------------------------------------- voices

KID = 'asetrate=44100*1.15,aresample=44100,atempo=1/1.15,'  # a younger Nico: higher, not faster
for c in CUES.values():
    kind = c.get('fx')
    x = load(c['src'], (KID if c['src'] == 'f8-nico' else '') + ('acopy' if kind else TONE))
    x = colour(x[int(c['in'] * SR) : int(c['out'] * SR)], kind)
    lift = np.clip(-3 - phone(x), 0, 3)  # a phone speaker cannot follow a line that is all chest
    say(x, c['at'], (-15.5 if kind == 'whisper' else -17.5) + lift, ROOMS.get(kind))

# ---------------------------------------------------------------- the whistle

A, B, C, D, E, F, GIS = (880 * 2 ** (k / 12) for k in (0, 2, 3, 5, 7, 8, 11))  # one scale that climbs and never gets home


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


def whistle(notes, end, near=None, fall=0.5, hold=9.0):
    """One breath: [(second, pitch, dB), ...] until `end`. Without `near` it crosses the whole plain;
    with it he stands next to you, on that side (-1 left, +1 right). `hold`: how slowly a note fades."""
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
    if near is None:
        low = tone(f / 2) * shape  # an octave below, like something with a much bigger chest
        x = x + 0.3 * filt(np.tanh(3 * x / env(x, 0.05).max()) * shape, 1900, 7000) + 0.4 * low
        wet = space(stereo(x), 2.6, 0.5, 300, 4200) * db(-3)  # the octave, the overtones and the echo add that much
        put(far, wet, t0)
        put(far, wet[:, ::-1] * db(-10), t0 + 0.33)  # and comes back from the other end of the plain
    else:
        rng = np.random.default_rng(int(t0 * 100))
        wind_ = filt(rng.standard_normal(len(x)), 1100, 6000)
        put(sfx, stereo(x + wind_ / wind_.std() * shape * db(-7), near), t0)


# "Imagine a whistle so loud": it is there in the very first picture, and the last note shakes the house
whistle(list(zip(NOTES, (A, B, C, D, E, F), (-13, -16, -16, -15, -14, -13))), BLAST - 0.03, fall=0)
whistle([(BLAST, GIS, -9)], 4.55, hold=1.1)
# "Loud means he's far away": it climbs again, and stops before the last note
whistle(list(zip((5.35, 5.72, 6.08, 6.44, 6.8, 7.14), (A, B, C, D, E, F), (-15,) * 6)), HUSH - 0.01, fall=0)
# the last note, at your ear
whistle([(10.3, GIS, -33), (11.36, GIS, -23)], 12.02, near=0.6, fall=1)
# he walks: every step is a note, and the last one is his mouth
whistle(list(zip(STEPS[1:4], (A, B, C), (-19, -18, -17))), 14.12)
whistle([(STEPS[4], D, -17), (STEPS[5], E, -16), (15.3, F, -16)], 15.64, fall=0)
whistle([(15.69, GIS, -21)], 16.7, near=0.0)
# three notes from far away; somebody is stupid enough to answer
whistle([(20.3, A, -20), (20.72, B, -20), (21.12, C, -19)], 21.9)
whistle([(ANSWER, A, -19), (23.19, B, -18), (23.4, C, -17)], GONE - 0.14, near=-0.15, fall=0)
whistle([(25.06, GIS, -24)], 25.86, near=0.1)
# louder than ever, and then all the time behind your back
whistle([(LOUDER[0], E, -12), (LOUDER[1], F, -11)], LOUDER[2] - 0.03, fall=0, hold=0.9)
whistle([(LOUDER[2], GIS, -9)], 28.9, hold=0.9)
whistle([(28.95, A, -20), (29.6, B, -20)], 30.64)
whistle([(30.8, GIS, -37)], 32.9, near=-0.5, fall=1)  # out there you can barely hear it, and nobody says so
whistle([(33.3, A, -19), (34.1, B, -19), (34.9, C, -18)], 35.7)
whistle([(35.75, D, -18), (36.5, E, -17)], 37.44)
whistle([(37.5, F, -19), (38.16, GIS, -17)], 39.9)
whistle([(40.3, A, -20), (41.1, B, -19), (41.9, C, -18)], 42.7)
whistle([(42.75, D, -19), (43.4, E, -18)], 44.1)
whistle([(at('foryou') - 0.08, GIS, -8)], 45.9, hold=1.6)
# ... and this is what he hears
whistle([(45.4, F, -29), (46.15, GIS, -29)], 47.1, near=-0.55)
whistle([(47.16, A, -17), (47.7, B, -17), (48.2, C, -16), (48.66, D, -16), (49.1, E, -15), (49.5, F, -14)], 49.84, fall=0)
whistle([(49.9, GIS, -27)], STOPPED + 0.06, near=-0.55, fall=1)
# it stays loud
whistle([(58.06, A, -14), (58.55, B, -14), (59.02, C, -14), (59.46, D, -13)], 59.85, fall=0)
whistle([(59.88, E, -13), (60.3, F, -12)], ASK - 0.02, fall=0)
whistle([(ASK, GIS, -11)], 62.7, hold=1.3)

# The cut decides what you hear: on the road, and after it stops, there is no echo either.
far *= ramp([(0, 1), (HUSH - 0.02, 1), (HUSH + 0.01, 0), (12.03, 0), (12.06, 1), (16.7, 1), (16.75, 0), (20.2, 0), (20.25, 1), (22.7, 1), (23.0, 0), (25.88, 0), (25.9, 1), (30.63, 1), (30.67, 0), (33.22, 0), (33.26, 1), (45.33, 1), (45.36, 0), (47.12, 0), (47.15, 1), (49.83, 1), (49.86, 0), (58.0, 0), (58.03, 1), (END, 1)])[:, None]

# ---------------------------------------------------------------- music

SLOW = 2 ** (-5 / 12)  # a fourth lower and slower, so that the track of video 07 is in the whistle's key and sounds like another one
song = load('f7-music')
power = np.sqrt((song**2).mean())
song = filt(song, 60) + 0.45 * filt(np.tanh(1.8 * song / power), 350, 4000) * power  # overtones, or a phone plays next to nothing of it
BREAK = 68.6
music = np.zeros(N)


def climb(a, b):
    """Where to start the song so that its long swell breaks off at `b`."""
    return BREAK - (b - a) * SLOW


for t0, t1, src, gain, fin, fout in (
    (0.0, 2.42, 0.74, -6, 0.003, 0.05),
    (BLAST, 4.7, 33.86, -6, 0.003, 0.9),
    (5.5, HUSH - 0.02, 27.0, -8, 0.3, 0.015),
    (10.15, 12.03, climb(10.15, 12.03), -10, 0.5, 0.02),
    (12.05, 16.72, 55.0 - 2.45 * SLOW, -6, 0.02, 0.03),  # the blow in it is his name
    (18.36, 20.14, 43.86, -7, 0.003, 0.1),
    (20.2, 22.6, 4.9, -9, 0.1, 0.5),
    (24.6, 25.86, climb(24.6, 25.86), -10, 0.3, 0.01),
    (25.9, 28.6, 33.86, -8, 0.003, 0.6),
    (28.6, 30.6, 5.0, -11, 0.3, 0.1),
    (30.7, 33.2, 12.2, -10, 0.2, 0.1),
    (33.3, LOUD - 0.03, climb(33.3, LOUD - 0.03), -8, 0.2, 0.01),  # climbs until he answers
    (40.5, 43.0, 49.6, -8, 0.4, 0.05),
    (43.04, 44.1, 45.92, -6, 0.003, 0.05),
    (44.14, 45.34, 33.86, -7, 0.003, 0.015),
    (47.16, RUN + 0.28, climb(47.16, RUN + 0.28), -5, 0.03, 0.01),
    (53.26, CLOSER[0] - 0.04, 20.2, -7, 0.003, 0.05),
    (CLOSER[0], CLOSER[2] - 0.02, climb(CLOSER[0], CLOSER[2] - 0.02), -5, 0.003, 0.01),
    (CLOSER[2], 56.85, 33.86, -3, 0.003, 0.03),
    (58.06, ASK - 0.03, climb(58.06, ASK - 0.03), -6, 0.05, 0.01),
    (ASK, END, 55.0, -5, 0.003, 0.8),
):
    lay(music, song, t0, t1, src, gain + 3, rate=SLOW, fin=fin, fout=fout)
# Long ago: his father's story comes off an old record.
old = np.zeros(N)
lay(old, song, 16.76, 18.34, 8.86, -3, rate=SLOW, fin=0.02, fout=0.02)
rng = np.random.default_rng(8)
dust = filt((rng.random(N) > 0.9995) * rng.standard_normal(N), 800, 6000)
music += filt(old, 350, 2600) + dust / env(dust).max() * db(-22) * ramp([(0, 0), (16.74, 0), (16.76, 1), (18.34, 1), (18.36, 0), (END, 0)])


def bed_of(x, points):
    """A looping sound whose loudness follows (second, dB) points."""
    f = int(0.3 * SR)  # the end fades into the start
    x = np.concatenate([x[:f] * np.linspace(0, 1, f) + x[-f:] * np.linspace(1, 0, f), x[f:-f]])
    level = ramp(points)
    return np.resize(x, N) / np.sqrt((x**2).mean()) * db(level) * (level > -70)


# The one low note under it all: an A, out of partials that drift against each other. The upper ones are for phones.
s = np.arange(12 * SR) / SR
low = sum(np.sin(2 * np.pi * (55 * k + d) * s + k * d) * (0.6 + 0.4 * np.sin(2 * np.pi * s / 12 * (1 + k % 3) + k)) / k**0.8 for k in range(1, 13) for d in (-0.25, 1 / 3))
drone = bed_of(low, [(0, -28), (2.4, -26), (4.7, -33), (HUSH, -31), (HUSH + 0.02, -36), (10.1, -40), (10.5, -33), (12.0, -25), (12.05, -32), (16.7, -30), (18.3, -27), (20.2, -33), (22.9, -34), (23.0, -80), (GONE, -80), (24.4, -33), (25.85, -26), (25.9, -31), (28.2, -36), (30.6, -36), (30.7, -32), (33.2, -29), (33.3, -36), (37.4, -28), (37.47, -80), (BARELY, -80), (BARELY + 0.02, -31), (43.0, -26), (44.1, -24), (45.34, -24), (45.36, -44), (LEGS, -42), (LEGS + 0.5, -28), (47.1, -26), (47.16, -32), (49.8, -25), (49.86, -38), (51.4, -32), (51.5, -80), (53.23, -80), (53.26, -33), (55.6, -28), (56.84, -24), (56.88, -37), (58.0, -37), (ASK, -28), (END, -28)])

# ---------------------------------------------------------------- effects

BONES = (0.5, 1.15, 1.7, 2.25, 2.7)
GRASS = ((0.5, 1.1), (2.1, 2.4), (2.8, 3.0), (4.2, 4.4))


def hit(t, level, tail=1.3):
    """An impact with enough overtones for a phone to play it."""
    fx('impact', t, level, b=tail, drive=4, fade=tail * 0.6)


def stamp(t, level=-13):
    """Something printed on the screen."""
    fx('step2', t, level, drive=1.2, lo=90, b=0.35)
    click(t, level - 4, 0.6)


def shriek(t, level, long=0.8, rate=1.0):
    fx('violin', t, level, a=0.12, b=0.12 + long, rate=rate, sync='start', fade=0.3)


def joint(t, level, rate=0.8, pan=0.0, room=0.3):
    """One of his long joints."""
    fx('joints', t, level, pan, a=1.15, b=1.45, rate=rate, lo=150, room=room, sync='start')


def bones(t, level, k, pan=0.0, rate=0.95, room=0.25):
    """What he carries in the sack."""
    c = BONES[k % len(BONES)]
    fx('bones', t, level, pan, a=c - 0.08, b=c + 0.42, rate=rate, lo=150, room=room, fade=0.15)


def step(t, level, k, pan=0.0, heavy=True):
    """A foot in dry grass."""
    a, b = GRASS[k % len(GRASS)]
    fx('grass', t, level - 4, pan, a=a, b=b, lo=200, fade=0.08)
    fx(f'step{k % 4 + 1}', t, level, pan, rate=0.7 if heavy else 1.15, hi=1400, drive=1, b=0.5)


def window(t, level, long=0.6):
    """The whole window rattles in its frame."""
    fx('pane', t, level, 0.3, a=1.4, b=2.0, drive=3, lo=70, sync='start', fade=0.2)
    fx('pane', t + 0.02, level - 2, 0.3, a=0.7, b=0.9, drive=3, lo=70)
    rng = np.random.default_rng(int(t * 10))
    u = 0.0
    while u < long:
        fx('glass', t + 0.03 + u, level - 8 - 14 * u / long, 0.3 + 0.3 * rng.random(), a=0.55, b=0.75, rate=1.5 + 0.9 * rng.random(), lo=900, fade=0.1)
        u += 0.045 + 0.05 * rng.random()


def beat(t, level, rate=1.15):
    fx('heart', t, level, a=0.18, b=0.62, sync='start', drive=5, rate=rate)


def text(t, level):
    """Your phone, in your hand."""
    fx('buzz', t, level, b=0.45, drive=1.5, sync='start', lo=90)
    fx('chime', t, level - 5, drive=0.5)


def typed(a, b, n):
    """When each letter of a message appears (the same curve as in screens.ts)."""
    t = np.arange(a, b, 1 / 30)
    u = (t - a) / (b - a)
    return t[1:][np.diff(np.ceil(n * u * u * (3 - 2 * u))) > 0]


def bark(t, level, pan=-0.6):
    """Nico's dog, a long way down the road."""
    fx('dog', t, level, pan, a=0.55, b=1.1, lo=300, hi=2600, room=0.9, fade=0.1)


# so loud it shakes your window
hit(0.02, -12, 0.8)
for k, t in enumerate(NOTES):
    window(t + 0.03, -31 + 1.5 * k, 0.15)
hit(BLAST, -7, 1.3)
window(BLAST + 0.01, -11, 1.5)
window(BLAST + 0.62, -21, 0.7)
stamp(3.52, -17)
air(5.55, -18, 0.5, seed=2)
stamp(5.74, -15)
for t in (5.02, 5.3, 6.02, 6.28, 7.2):  # he still barks
    bark(t, -27)

# then it goes quiet
whoosh(HUSH - 0.03, -14, False, 3)
for k, t in enumerate((7.95, 8.75)):
    beat(t, -19 - k)
fx('creak2', 9.25, -25, 0.5, a=0.8, b=1.6, lo=200, room=0.3)
hit(FACE + 0.36, -15, 1.2)  # not on "that he's": a whisper is easy to lose
fx('breath-ear', 10.3, -25, 0.6, a=0.5, b=2.2, lo=250, sync='start')
stamp(10.18, -24)
for k in range(3):
    joint(10.24 + 0.27 * k, -22, 0.75 - 0.05 * k, 0.6)
shriek(FACE + 0.4, -25, 0.8, 0.55)

# who he is
whoosh(12.02, -13, True, 4)
for k, t in enumerate(STEPS[1:]):
    step(t, -13 - 3 * (k > 1), k, 0.3 * (-1) ** k)
    bones(t + 0.05, -15 - 3 * (k > 1), k, 0.25)
hit(14.52, -6, 1.3)
stamp(14.52, -10)
stamp(15.02, -12)
whoosh(15.66, -15, True, 5)
hit(15.72, -12, 1.0)
stamp(15.72, -12)

# what he did
whoosh(16.71, -14, False, 6)
fx('creak', SON - 0.05, -17, 0.2, a=0.4, b=1.2, rate=0.8, lo=150, room=0.3)
hit(SON, -12, 0.8)
for k in range(4):  # his fingers
    joint(17.68 + 0.12 * k, -15 + k, 0.95 - 0.06 * k, 0.5 * (-1) ** k)
fx('gasp', 18.0, -18, a=0.15, b=0.6)
fx('leather', 18.16, -15, lo=150, b=0.5)
air(18.2, -17, 0.3, (700, 2400), seed=7)

# what he carries
whoosh(18.33, -13, False, 8)
for k, t in enumerate(RATTLE):
    bones(t, -7 if k < 3 else -12, k, 0.3)
    step(t, -15, k, 0.1)

# never, ever
whoosh(20.13, -14, True, 9)
fx('creak', 20.9, -25, -0.3, a=1.2, b=2.2, rate=1.3, lo=300)
stamp(22.22, -14)
whoosh(22.16, -20, True, 10)
fx('inhale', 22.96, -20, lo=250)
air(GONE - 0.1, -11, 0.2, (500, 3000), seed=11)
fx('blanket', GONE + 0.06, -18, b=0.4, lo=200)
fx('step1', GONE + 0.62, -13, rate=1.1, drive=0.5, b=0.4)
fx('glass', GONE + 0.66, -19, 0.3, a=0.55, b=0.85, rate=0.8, lo=400, room=0.2)
for k in range(5):  # all the way up
    joint(24.72 + 0.11 * k, -19 + 1.5 * k, 0.8 - 0.05 * k, 0.2)
hit(25.04, -12, 0.8)
click(25.06, -18, 1.8)

# tonight
whoosh(25.85, -13, False, 12)
for k, t in enumerate(LOUDER):
    window(t, -15 + 2 * k, 0.5 + 0.2 * k)
    hit(t, -14 + 2 * k, 0.9)
fx('leather', 28.2, -22, 0.1, lo=150, b=0.8)
fx('creak2', 28.45, -24, 0.1, a=0.8, b=1.9, lo=200)
text(BUZZ, -9)
fx('buzz', BUZZ + 0.44, -17, b=0.4, drive=1.5, sync='start', lo=90)

# your brother
whoosh(30.63, -14, True, 14)
for k in range(5):
    step(30.72 + 0.52 * k, -21, k, -0.2 + 0.05 * k, False)
    for j in range(3):  # the empty leash
        fx('glass', 30.76 + 0.52 * k + 0.07 * j, -31 - 2 * j, -0.2, a=0.55, b=0.65, rate=2.6 + 0.3 * j, lo=2500, fade=0.05)
bones(32.5, -33, 1, 0.5)  # somebody shifts his weight
for k in range(2):
    joint(32.45 + 0.2 * k, -32, 0.7, 0.5)

# you text him
whoosh(33.21, -15, False, 15)
for a, b, n in ((33.5, 34.5, 22), (34.92, 35.74, 19)):
    for t in typed(a, b, n)[::2]:
        click(t, -28, 2.1, room=0.0)
for k, t in enumerate(SENT):
    air(t + 0.05, -19, 0.28, (900, 3000), seed=16 + k)
    click(t, -18, 1.5)
click(SEEN, -20, 1.8)

# and he texts you
text(LOUD, -9)
text(BARELY, -11)
hit(BARELY + 0.02, -11, 1.0)
hit(RED, -13, 0.8)
shriek(RED, -24, 0.7, 0.6)
for k in range(5):
    beat(39.7 + 0.66 * k, -19 + k)
stamp(41.32, -17)
air(43.1, -14, 0.4, seed=18)
hit(43.12, -7, 1.0)
shriek(43.12, -18, 0.6, 0.65)
hit(44.16, -7, 0.5)
window(44.17, -14, 0.3)

# what it sounds like where he is
whoosh(45.33, -14, True, 19)
fx('blanket', 45.7, -30, -0.3, b=0.5, lo=300)
hit(LEGS + 0.04, -10, 1.0)
for k in range(5):  # it bends down to him
    joint(LEGS + 0.05 + 0.13 * k, -18 + k, 0.8 - 0.05 * k, 0.3 * (-1) ** k)
stamp(LEGS + 0.12, -18)

# one word
whoosh(47.11, -14, False, 20)
for k in range(5):
    beat(47.4 + 0.5 * k, -19 + k, 1.25)
for t in [48.55, *typed(48.55, 49.05, 3)]:
    click(t, -12, 1.5)
    fx('step3', t, -20, b=0.2, drive=1)
air(RUN + 0.05, -12, 0.3, (900, 3000), seed=21)
hit(RUN, -9, 0.6)
whoosh(49.83, -15, True, 22)

# it stopped
click(52.06, -27, 1.6)
fx('breath-ear', 52.42, -21, 0.5, a=0.5, b=1.15, lo=250, sync='start', fade=0.1)
for k in range(4):  # one finger after the other
    joint(52.74 + 0.085 * k, -17 + k, 0.9 - 0.06 * k, 0.3, room=0.0)
fx('kid-breath', 53.1, -18, -0.1, lo=250, b=0.5)

# A, or B
hit(53.26, -10, 1.0)
stamp(53.38, -14)
whoosh(54.25, -14, False, 23)
stamp(54.32, -13)
hit(TURNED, -11, 0.9)
for k in range(4):
    joint(TURNED + 0.1 * k, -12 + k, 0.8 - 0.05 * k, 0.2)
for k, t in enumerate(CLOSER):  # he is there in three steps
    hit(t, (-9, -6, -1)[k], 0.7 + 0.3 * (k == 2))
    if k < 2:
        joint(t + 0.03, -11 + 3 * k, 0.75)
shriek(CLOSER[2], -7, 0.42)
whoosh(56.83, -13, True, 24)
stamp(56.96, -15)
for k in range(4):
    step(57.1 + 0.8 * k, -19, k, 0.1)
    bones(57.15 + 0.8 * k, -23, k, 0.15)
    for j in (0.0, 0.4):  # and small steps next to his
        step(56.9 + 0.8 * k + j, -26, k + 1, 0.25, False)
window(58.1, -21, 0.4)
whoosh(59.63, -14, False, 25)
stamp(ASK, -9)
stamp(ASK + 0.1, -12)
hit(ASK, -7, 1.2)
window(ASK + 0.01, -15, 0.9)
stamp(ASK + 0.28, -10)
for k in range(3):
    beat(ASK + 0.9 + 0.62 * k, -13 + k, 1.1)

# it stopped: not even an echo, until his fingers land
gone = [(STOPPED + 0.06, 1), (STOPPED + 0.12, 0), (52.0, 0), (52.02, 1)]
sfx *= ramp([(0, 1), (GONE - 0.06, 1), (GONE - 0.02, 0.3), (GONE, 1), (LOUD - 0.03, 1), (LOUD - 0.01, 0), (LOUD, 1), (45.33, 1), *gone, (END, 1)])[:, None]

# ---------------------------------------------------------------- the night


def around(x, points):
    """A place, all around you: each ear hears its own moment of it."""
    return np.stack([bed_of(np.roll(x, k * SR), points) for k in (0, 3)], 1)


# The crickets sing while he is far away. Where he is near, there are none.
night = around(filt(load('plains'), 250), [(0, -35), (BLAST, -44), (4.5, -36), (HUSH - 0.03, -35), (HUSH, -80), (25.88, -80), (25.9, -40), (28.0, -35), (30.63, -35), (30.66, -80), (33.24, -80), (33.27, -38), (45.33, -36), (45.36, -80), (47.13, -80), (47.16, -38), (49.83, -38), (49.86, -80), (58.0, -80), (58.1, -36), (END, -35)])
wind = around(filt(load('wind'), 80), [(0, -44), (5.5, -42), (5.6, -31), (HUSH - 0.02, -31), (HUSH, -50), (12.0, -50), (12.05, -29), (16.7, -30), (16.75, -80), (18.33, -80), (18.36, -30), (22.9, -32), (ANSWER, -38), (GONE - 0.05, -38), (GONE, -33), (25.85, -31), (25.9, -46), (30.63, -46), (30.66, -31), (33.2, -31), (33.25, -46), (45.33, -46), (45.36, -36), (47.1, -36), (47.15, -46), (49.83, -46), (49.86, -37), (STOPPED, -37), (STOPPED + 0.1, -80), (53.23, -80), (53.26, -31), (56.84, -29), (56.88, -33), (59.62, -32), (59.66, -44), (END, -44)])
hum = around(filt(load('room'), 60), [(0, -42), (5.5, -42), (5.6, -80), (HUSH - 0.02, -80), (HUSH, -44), (12.0, -44), (12.05, -80), (25.88, -80), (25.9, -42), (30.63, -42), (30.66, -80), (33.24, -80), (33.27, -40), (45.33, -42), (45.36, -80), (47.13, -80), (47.16, -42), (49.83, -42), (49.86, -80), (59.63, -80), (59.66, -42), (END, -42)])

# ---------------------------------------------------------------- the world bends around the words

talk = np.zeros(N)
for c in CUES.values():
    a, b = c['at'], until(c)
    talk = np.maximum(talk, ramp([(0, 0), (max(a - 0.08, 0.001), 0), (a, 1), (b, 1), (b + 0.22, 0), (END, 0)]))


def under(x, depth):
    """Pulls a sound down while somebody speaks."""
    return x * (1 - (1 - db(depth)) * (talk[:, None] if x.ndim == 2 else talk))


bed = stereo(under(music, -11) + under(drone, -7))
bed[:, 1] = np.roll(bed[:, 1], int(0.011 * SR)) * 0.96  # a little width
world = bed + under(far, -19) + under(sfx, -8) + under(night + wind + hum, -6)

mix = filt(voice + world, 28)
mix *= ramp([(0, 0), (0.003, 1), (END - 0.004, 1), (END, 0)])[:, None]  # no fade: the video loops

# ---------------------------------------------------------------- master, then check

if '--stems' in sys.argv:
    (ROOT / 'cache').mkdir(exist_ok=True)
    np.savez(ROOT / 'cache/loud-means-far.npz', voice=voice.astype(np.float32), music=bed.astype(np.float32), world=world.astype(np.float32))
for f in (A, GIS):  # the bent whistle is in tune
    spectrum = np.abs(np.fft.rfft(tone(np.full(SR, f))))
    assert abs(spectrum.argmax() - f) < 4, f'whistle at {spectrum.argmax()} Hz instead of {f:.0f}'
finish(mix, Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1][0] != '-' else ROOT / 'cache/loud-means-far.wav', 'loud-means-far')
bad = clear(CUES, voice, world, {'shakes': 4, 'tonight': 5, 'louder': 5, 'foryou': 4, 'comes': 3})  # here it has to be loud
JUMPS = {'the blast': (2.2, 2.42, BLAST), 'quiet': (HUSH + 0.3, at('quiet') + 1.2, None), 'the phone': (36.9, LOUD - 0.03, None), 'loud to quiet': (45.5, LEGS - 0.03, LEGS), 'his fingers': (STOPPED + 0.15, 52.0, 52.74), 'you': (52.0, 53.2, 53.26), 'his face': (56.1, CLOSER[2] - 0.02, CLOSER[2])}
for name, (a, b, t) in JUMPS.items():
    print(f'{name}: {level_of(world, a, b):.1f} dB' + (f', then {level_of(world, t, t + 0.35):.1f} dB' if t else ''))
loud, quiet, dead = level_of(world, 44.16, 45.3), level_of(world, 45.5, LEGS - 0.03), level_of(world, STOPPED + 0.15, 52.0)
print(f'for you {loud:.1f} dB, for him {quiet:.1f} dB, stopped {dead:.1f} dB')
assert loud - quiet > 12 and quiet - dead > 15, 'loud, quiet and silence are not far enough apart'
print(f'loop: {level_of(world, END - 0.3, END):.1f} into {level_of(world, 0, 0.1):.1f} dB')
assert not bad, f'voice buried in: {bad}'
