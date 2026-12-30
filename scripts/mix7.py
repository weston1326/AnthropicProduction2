#!/usr/bin/env python3
"""Sound mix for video 07. Reads the cue times the picture uses (src/ikea/timeline.json) and the takes in audio/.

    python3 scripts/mix7.py [out.wav]     writes the wav and public/audio/hide-and-seek.mp3, then checks itself
"""
import json
import sys
from pathlib import Path

import numpy as np

from sound import ROOMS, ROOT, SR, TONE, air, clear, click, colour, db, edges, filt, finish, fx, lay, level_of, load, put, ramp, say, start, stereo, whoosh

T = json.loads((ROOT / 'src/ikea/timeline.json').read_text())
CUES = {c['id']: c for c in T['voice']}
END, DOTS, FOUND, PHOTO, SEEN, LAMPS, EYE, DARK, PASS, NAMES, COME, BUZZ, WROTE, IT, TAG, WRITE = (T[k] for k in ('end', 'dots', 'found', 'photo', 'seen', 'lamps', 'eye', 'nolight', 'passing', 'names', 'coming', 'buzz', 'wrote', 'it', 'tag', 'write'))
HAND = 15.05  # "your hand", and then you hear it
ALL = NAMES + 1.98  # every piece of furniture opens its eyes
N, voice, sfx = start(END)


def until(c):
    return c['at'] + c['out'] - c['in']


def phone(x):
    return 10 * np.log10((filt(x, 300, 4000) ** 2).mean() / (x**2).mean())


# ---------------------------------------------------------------- voices

for c in CUES.values():
    kind = 'whisper' if c['src'] == 'f7-erik' else None
    x = colour(load(c['src'], '' if kind else TONE)[int(c['in'] * SR) : int(c['out'] * SR)], kind)
    lift = np.clip(-3 - phone(x), 0, 3)  # a phone speaker cannot follow a line that is all chest
    say(x, c['at'], (-15.5 if kind else -17.5) + lift, ROOMS.get(kind))

# ---------------------------------------------------------------- music

song = load('f7-music')
power = np.sqrt((song**2).mean())
song = filt(song, 90) + 0.35 * filt(np.tanh(1.5 * song / power), 350, 4000) * power  # overtones, or a phone plays next to nothing of it
BREAK = 68.6
music = np.zeros(N)


def climb(a, b):
    """Where to start the song so that its long swell breaks off at `b`."""
    return BREAK - (b - a)


for t0, t1, src, gain, fin, fout in (
    (0.0, 3.6, 0.72, -7, 0.003, 0.3),  # a broken wind-up toy plays the hook
    (FOUND, 9.5, 20.1, -5, 0.005, 0.6),
    (10.97, 12.7, 23.5, -8, 0.05, 0.05),
    (12.7, HAND, 26.84, -5, 0.005, 0.02),
    (16.6, LAMPS[0], climb(16.6, LAMPS[0]), -5, 0.4, 0.01),  # climbs until the lamps go
    (25.4, 28.2, 40.8, -9, 0.1, 0.02),
    (28.22, 30.2, 33.86, -8, 0.003, 0.2),  # half of him is wood
    (30.2, 32.95, 43.86, -7, 0.02, 0.05),
    (33.0, 35.3, 8.86, -4, 0.02, 0.1),  # the toy again: everybody goes home
    (35.3, 37.6, climb(35.3, 37.6), -7, 0.05, 0.01),  # its head turns
    (40.3, 43.8, 49.6, -8, 0.3, 0.3),
    (43.8, 46.12, 52.0, -8, 0.2, 0.05),
    (46.15, 48.45, 43.86, -4, 0.003, 0.1),  # three names, three blows
    (48.5, 49.6, 45.92, -7, 0.003, 0.05),
    (49.65, ALL, climb(49.65, ALL), -5, 0.01, 0.02),
    (ALL, 53.9, 33.86, -9, 0.003, 0.03),
    (56.4, 60.7, climb(56.4, 60.7), -5, 0.3, 0.01),  # and once more, until "Sam wrote"
    (IT, 63.6, 33.86, -3, 0.003, 0.7),
    (65.2, 69.95, 8.86, -5, 0.05, 0.2),
    (70.1, WRITE - 0.05, 3.86, -4, 0.003, 0.3),
):
    lay(music, song, t0, t1, src, gain + 3, fin=fin, fout=fout)


def bed_of(x, points):
    """A looping sound whose loudness follows (second, dB) points."""
    f = int(0.3 * SR)  # the end fades into the start
    x = np.concatenate([x[:f] * np.linspace(0, 1, f) + x[-f:] * np.linspace(1, 0, f), x[f:-f]])
    level = ramp(points)
    return np.resize(x, N) / np.sqrt((x**2).mean()) * db(level) * (level > -70)


# The one low note under it all, with overtones added: phones cannot play the note itself.
low = load('f7-music')[int(24.4 * SR) : int(26.6 * SR)]
rms = np.sqrt((low**2).mean())
low = 0.45 * filt(low, 40, 110) + filt(low, 110) + 0.5 * filt(np.tanh(2 * low / rms), 130, 900) * rms
drone = bed_of(low, [(0, -27), (3.5, -29), (6.6, -31), (14.9, -30), (HAND, -25), (15.4, -33), (15.6, -44), (16.5, -44), (16.6, -32), (21.5, -26), (LAMPS[2], -22), (LAMPS[2] + 0.2, -80), (24.4, -80), (24.6, -35), (28.2, -29), (33.0, -30), (37.5, -25), (37.6, -34), (DARK, -31), (DARK + 0.06, -40), (40.3, -31), (42.3, -25), (43.8, -31), (NAMES, -29), (ALL - 0.05, -22), (53.9, -27), (55.65, -22), (55.75, -80), (BUZZ + 0.3, -80), (57.5, -31), (60.6, -26), (60.7, -80), (IT - 0.01, -80), (IT, -23), (63.2, -28), (65.2, -30), (WRITE, -25), (WRITE + 0.05, -80), (END, -80)])

# ---------------------------------------------------------------- effects

CLACKS = (0.89, 1.54, 2.21, 2.82, 3.46, 4.06)
KNOCKS = (1.59, 3.04, 4.14, 3.15, 1.85, 0.81, 2.15, 3.40, 0.58, 2.69)


def hit(t, level, tail=1.3):
    """An impact with enough overtones for a phone to play it."""
    fx('impact', t, level, b=tail, drive=4, fade=tail * 0.6)


def stamp(t, level=-13):
    """Something printed on the screen."""
    fx('step2', t, level, drive=1.2, lo=90, b=0.35)
    click(t, level - 4, 0.6)


def shriek(t, level, long=0.8, rate=1.0):
    fx('violin', t, level, a=0.12, b=0.12 + long, rate=rate, sync='start', fade=0.3)


def bone(t, level, rate=0.8, pan=0.0, room=0.3):
    """A big wooden joint."""
    fx('joints', t, level, pan, a=1.15, b=1.45, rate=rate, lo=150, room=room, sync='start')


def wood(t, level, k, rate=1.0, pan=0.0, room=0.15):
    """One of its fingers."""
    c = KNOCKS[k % len(KNOCKS)]
    fx('woodhand', t, level, pan, a=c - 0.06, b=c + 0.12, rate=rate, lo=200, room=room, fade=0.06)


def clack(t, level, k, pan=0.0, room=0.45):
    """One of its feet."""
    c = CLACKS[k % len(CLACKS)]
    fx('woodsteps', t, level, pan, a=c - 0.07, b=c + 0.4, drive=2, lo=60, room=room, fade=0.2)


def beat(t, level, rate=1.15):
    fx('heart', t, level, a=0.18, b=0.62, sync='start', drive=5, rate=rate)


def text(t, level):
    """Your phone, in your hand."""
    fx('buzz', t, level, b=0.45, drive=1.5, sync='start', lo=90)
    fx('chime', t, level - 5, drive=0.5)


# the tag, and the two taps that make a product of you
hit(0.02, -8, 0.6)
fx('tagswing', 0.1, -19, a=1.6, b=2.05, lo=250)
for k, t in enumerate(DOTS):
    wood(t, -10 + k, k, 0.9)
    fx('tagswing', t + 0.01, -14, a=2.2, b=2.5, rate=1.3, lo=200)
for k in range(4):
    wood(0.95 + 0.12 * k, -21 - k, k + 3, 1.1, 0.4)
whoosh(1.53, -15, True, 1)
hit(1.6, -14, 0.7)
for k in range(4):  # it takes its hands off the face it does not have
    wood(2.66 + 0.1 * k, -15, k, 0.75, room=0.6)
bone(3.12, -11, room=0.6)
shriek(3.13, -19, 0.5, 0.8)
whoosh(3.5, -13, False, 2)

# in the wardrobe
stamp(3.6, -18)
fx('breathing', 3.75, -23, a=0.5, b=2.1, sync='start', lo=200)
air(5.22, -20, 0.35, seed=3)
text(FOUND, -11)
hit(FOUND + 0.02, -9, 0.9)
whoosh(7.56, -15, True, 3)
for k in range(3):
    beat(7.75 + 0.75 * k, -15)
whoosh(9.5, -15, False, 4)
text(PHOTO, -12)

# the photo
fx('flash', 10.97, -9)
hit(10.99, -14, 0.7)
whoosh(12.62, -14, True, 5)
hit(12.78, -9, 0.9)
air(14.45, -19, 0.5, (300, 1400), seed=6)
hit(HAND, -11, 0.9)
shriek(HAND + 0.02, -15, 0.7, 0.7)
for k, t in enumerate((15.86, 16.1)):  # its finger, on your friend's shoulder
    wood(t, -6 + k, k, 0.85, room=0.25)

# "thats not me"
whoosh(16.51, -14, False, 6)
rng = np.random.default_rng(7)
t = 16.95
while t < 18.5:
    click(t, -27 + 2 * rng.random(), 2.2, room=0.0)
    t += 0.09 + 0.09 * rng.random()
air(18.64, -17, 0.28, (900, 3000), seed=7)
click(18.62, -17, 1.6)
air(18.95, -19, 0.3, seed=8)
stamp(SEEN, -13)
for k in range(3):
    beat(19.9 + 0.55 * k, -16 + k)
click(20.98, -18, 1.8)
whoosh(21.36, -15, True, 7)

# nine o'clock: three lamps, and every time it stands closer
for k, t in enumerate(LAMPS):
    fx('lights', t, -7 + 2.5 * k, a=0.72, b=1.6, rate=1.12 - 0.09 * k, lo=45, drive=1.5, room=0.6, fade=0.3)
    hit(t + 0.02, (-9, -6, -1)[k], 0.7)
    if k < 2:
        bone(t + 0.2, -13 + 3 * k, 0.8 - 0.06 * k, room=0.5)

# somebody is in there with you
wood(EYE - 0.02, -20, 6, 0.9, -0.3)
fx('breath-ear', 25.0, -24, -0.4, a=0.5, b=2.2, lo=250)
fx('gasp', 24.68, -22, a=0.15, b=0.6)
whoosh(25.36, -14, False, 8)
for k in range(4):
    beat(25.6 + 0.7 * k, -16)
fx('creak2', 27.4, -20, -0.3, a=0.8, b=1.9, room=0.3, lo=200)
hit(28.22, -8, 0.7)
shriek(28.2, -13, 0.5, 0.55)
fx('creak', 29.95, -17, -0.2, a=0.4, b=1.1, rate=0.8, lo=150, room=0.3)

# the poster
whoosh(30.16, -14, False, 9)
for k in range(5):
    wood(31.12 + 0.085 * k, -13, k, 0.8, 0.5)
fx('creak', 31.95, -16, 0.4, a=1.2, b=2.3, rate=0.8, lo=150, room=0.3)
stamp(CUES['year']['at'] + 1.5, -8)
bone(32.45, -13, 0.7, 0.4)
whoosh(32.96, -13, True, 10)

# four friends walk to the car, and one of them is made of wood
for k in range(11):
    t = 32.6 + 0.46 * k
    for j, lag in enumerate((0, 0.1, 0.2)):
        if t + lag > 33.05 and t + lag < 37.5:
            fx(f'step{(k + j) % 4 + 1}', t + lag, -21, (-0.1, -0.5, 0.5)[j], hi=2600, room=0.15, b=0.5)
    if 33.05 < t < 37.5:
        clack(t + 0.03, -17, k, 0.25, 0.2)
whoosh(35.26, -14, False, 11)
for k in range(5):  # its head goes all the way round
    bone(35.8 + 0.2 * k, -15 + 1.6 * k, 0.85 - 0.05 * k)
hit(36.72, -12, 0.7)

# rule one
air(37.6, -17, 0.35, seed=12)
stamp(39.08, -13)
click(DARK, -8, 0.7)
hit(DARK + 0.01, -14, 0.5)
beat(39.55, -14)
beat(40.15, -13)

# rule two, while it walks past
whoosh(40.26, -18, True, 13)
for k, t in enumerate(PASS):
    clack(t, (-11, -9, -6, -8, -10)[k], k, 0.5 - 0.25 * k)
fx('woodhand', 42.3, -19, (0.5, -0.5), a=1.0, b=4.3, lo=300)  # one finger, along the slats
stamp(41.77, -14)
bone(42.0, -11, 0.75, 0.2)
bone(43.4, -13, 0.8, -0.4)
fx('inhale', 40.9, -23, lo=250)

# the names
whoosh(43.76, -15, False, 14)
fx('creak', 43.85, -17, 0.3, a=0.4, b=1.3, sync='start', rate=1.1, lo=150, fade=0.2)
fx('tagswing', 44.95, -17, -0.4, a=2.2, b=2.6, lo=200)
for t, sound in ((CUES['erik']['at'] + 0.05, 46.5), (CUES['klara']['at'] + 1.36, 48.6), (CUES['billy']['at'] + 0.06, 49.95)):
    hit(t, -9, 0.8)
    fx('tagswing', t + 0.02, -15, a=2.2, b=2.6, lo=200)
    fx('glass', sound, -19, a=0.55, b=0.85, rate=1.3, lo=700, room=0.5)
whoosh(47.16, -15, True, 15)
whoosh(49.48, -14, True, 16)

# everybody it ever kept
t = NAMES
while t < NAMES + 2.6:
    k = (t - NAMES) / 2.6
    click(t, -27 + 9 * k, 1.6 + 0.8 * k, room=0.0)
    t += 0.13 - 0.085 * k
for k in range(5):
    fx('glass', NAMES + 0.37 + 0.27 * k, -20 + k, 0.4 * (-1) ** k, a=0.55, b=0.85, rate=1.4 - 0.06 * k, lo=700, room=0.5)
fx('crowd', 53.2, -15, a=0.6, b=3.85, lo=200, fade=0.12)
hit(ALL, -7, 1.0)
shriek(ALL, -15, 0.9, 0.8)
stamp(NAMES + 2.6, -9)

# it comes back, and stops
whoosh(53.86, -12, True, 17)
for k, t in enumerate(COME):
    clack(t, -8 + 3 * k, k, 0.4 - 0.2 * k, 0.5)
for k in range(3):
    bone(55.44 + 0.08 * k, -15, 0.8 - 0.05 * k, room=0.2)
fx('buzz', BUZZ, -3, b=0.4, drive=3, sync='start', lo=90)
hit(BUZZ + 0.02, -9, 0.4)
stamp(BUZZ + 0.12, -13)
wood(BUZZ + 0.32, -18, 2, 1.0, -0.3)
for k in range(5):
    beat(56.6 + 0.6 * k, -17 + 0.5 * k, 1.3)
air(57.5, -18, 0.35, seed=18)
for t in WROTE:
    text(t, -14)
whoosh(60.56, -14, True, 19)

# "Sam wrote", and then the slats turn
for k, t in enumerate((61.24, 61.37, 61.49)):
    wood(t, -22 + 2 * k, k + 2, 1.2, room=0.0)
for k in range(9):
    wood(IT - 0.15 + 0.021 * k, -13 + 0.9 * k, k, 1.0 + 0.04 * k, room=0.0)
hit(IT + 0.02, 0, 1.5)
shriek(IT, -4, 0.8)
clack(IT + 0.01, -5, 2)
bone(62.3, -8, 0.7)
bone(62.85, -6, 0.62)

# your turn
air(63.2, -17, 0.35, seed=20)
fx('paper', 63.6, -13, b=0.8, lo=200)
fx('pencil', 63.95, -13, a=0.65, b=2.35, sync='start', lo=200)
for k in range(3):
    wood(63.5 + 0.22 * k, -17, k + 4, 0.8)
stamp(TAG + 0.62, -13)
whoosh(65.16, -15, False, 21)
air(67.6, -18, 0.3, seed=22)
stamp(CUES['self']['at'] + 0.02, -13)
wood(67.85, -17, 3, 0.9, -0.3)
whoosh(68.76, -13, False, 23)
fx('flash', 68.85, -13)
stamp(CUES['friend']['at'] + 0.0, -13)
whoosh(69.17, -19, True, 24)
whoosh(69.57, -19, True, 25)
whoosh(69.96, -14, False, 27)
stamp(70.12, -8)
hit(70.12, -8, 0.9)
for k in range(3):
    beat(70.7 + 0.62 * k, -11, 1.1)
fx('writing', 71.58, -21, a=0.25, b=0.62, lo=300)
wood(WRITE, -10, 0, 1.3)
stamp(WRITE + 0.01, -13)

# not even an echo: after the last lamp, before your phone, before its face
gone = [(LAMPS[2] + 0.34, 1), (LAMPS[2] + 0.42, 0), (EYE - 0.12, 0), (EYE - 0.1, 1), (55.74, 1), (55.8, 0), (BUZZ - 0.01, 0), (BUZZ, 1), (60.95, 1), (61.1, 0.25), (IT - 0.16, 0.25), (IT - 0.15, 1)]
sfx *= ramp([(0, 1), *gone, (END, 1)])[:, None]

# ---------------------------------------------------------------- the store


def around(x, points):
    """A place, all around you: each ear hears its own moment of it."""
    return np.stack([bed_of(np.roll(x, k * SR), points) for k in (0, 3)], 1)


tune = load('muzak')
# Cheerful music from the ceiling. It dies with the lamps, and starts again when you have written a name.
speed = ramp([(0, 1), (LAMPS[0], 1), (LAMPS[2], 0.25), (WRITE - 1.6, 0.25), (WRITE, 0.45), (END, 1)])
played = np.cumsum(speed) / SR
played -= played[-1] * (np.arange(N) > 40 * SR)  # so that the last picture hands it over to the first
tune = np.interp(played * SR % len(tune), np.arange(len(tune)), tune) / np.sqrt((tune**2).mean())
inside = [(0, 0), (1.57, 0), (1.6, 1), (3.5, 1), (3.55, 0), (LAMPS[0] - 0.22, 0), (LAMPS[0] - 0.18, 1), (30, 1), (31, 0), (END, 0)]
tune = filt(tune, 250, 1500) * (1 - ramp(inside)) + filt(tune, 200) * ramp(inside)
tune *= db(ramp([(0, -30), (1.57, -30), (1.6, -29), (3.5, -29), (3.55, -28), (10.94, -28), (11.0, -33), (HAND - 0.02, -33), (HAND, -60), (16.5, -60), (16.6, -29), (21.4, -28), (21.45, -20), (LAMPS[2] - 0.2, -21), (LAMPS[2], -90), (WRITE - 1.4, -90), (WRITE, -33), (END, -29)]))
hum = around(filt(load('room'), 60), [(0, -40), (1.57, -40), (1.6, -36), (3.5, -36), (3.55, -42), (LAMPS[0], -40), (LAMPS[2], -36), (LAMPS[2] + 0.3, -48), (EYE, -48), (24, -42), (32.95, -40), (33.0, -80), (37.58, -80), (37.6, -42), (55.7, -40), (55.75, -52), (BUZZ, -50), (BUZZ + 0.1, -42), (60.7, -42), (60.9, -52), (IT, -50), (IT + 0.01, -40), (END, -40)])
wind = around(filt(load('wind'), 80), [(0, -80), (32.95, -80), (33.02, -29), (37.5, -31), (37.6, -80), (END, -80)])

# ---------------------------------------------------------------- the world bends around the words

talk = np.zeros(N)
for c in CUES.values():
    a, b = c['at'], until(c)
    talk = np.maximum(talk, ramp([(0, 0), (max(a - 0.1, 0.001), 0), (a, 1), (b, 1), (b + 0.35, 0), (END, 0)]))
bed = stereo(music * (1 - (1 - db(-11)) * talk) + drone * (1 - (1 - db(-7)) * talk))
bed[:, 1] = np.roll(bed[:, 1], int(0.011 * SR)) * 0.96  # a little width
world = bed + sfx * (1 - (1 - db(-8)) * talk)[:, None] + (hum + wind + stereo(tune)) * (1 - (1 - db(-6)) * talk)[:, None]

mix = filt(voice + world, 28)
mix *= ramp([(0, 0), (0.003, 1), (END - 0.004, 1), (END, 0)])[:, None]  # no fade: the video loops

# ---------------------------------------------------------------- master, then check

if '--stems' in sys.argv:
    np.savez(ROOT / 'cache/hide-and-seek.npz', voice=voice.astype(np.float32), music=bed.astype(np.float32), world=world.astype(np.float32))
finish(mix, Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1][0] != '-' else ROOT / 'cache/hide-and-seek.wav', 'hide-and-seek')
bad = clear(CUES, voice, world, {'wrote': 0, 'look': 5, 'names': 6})  # a blow lands on the last word of these, on purpose
JUMPS = {'the whisper': (LAMPS[2] + 0.5, CUES['me']['at'] - 0.05, None), 'the phone': (55.82, BUZZ - 0.02, BUZZ), 'its face': (61.1, IT - 0.17, IT)}
for name, (a, b, t) in JUMPS.items():
    before, after = level_of(world, a, b), level_of(world, t, t + 0.35) if t else level_of(voice, b, b + 1)
    print(f'{name}: {before:.1f} dB, then {after:.1f} dB')
    assert after - before > 12, f'{name}: the silence before it is not quiet enough'
print(f'loop: {level_of(world, END - 0.3, END):.1f} into {level_of(world, 0, 0.1):.1f} dB')
assert not bad, f'voice buried in: {bad}'
