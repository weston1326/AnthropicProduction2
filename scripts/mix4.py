#!/usr/bin/env python3
"""Sound mix for video 04. Reads the cue times the picture uses (src/advent/timeline.json) and the takes in audio/.

    python3 scripts/mix4.py [out.wav]     writes the wav and public/audio/one-door-a-day.mp3, then checks itself
"""
import json
import sys
from pathlib import Path

import numpy as np

from sound import ROOT, SR, TONE, air, clear, click, colour, db, env, filt, finish, fx, lay, level_of, load, ramp, say, start, stereo, whoosh

T = json.loads((ROOT / 'src/advent/timeline.json').read_text())
CUES = {c['id']: c for c in T['voice']}
END, REWIND, CLICK, CRACK, REVEAL, EYES = (T[k] for k in ('end', 'rewind', 'click', 'crack', 'reveal', 'eyes'))
OPENS = dict(T['opens'])
N, voice, sfx = start(END)


def until(c):
    return c['at'] + c['out'] - c['in']


def phone(x):
    return 10 * np.log10((filt(x, 300, 4000) ** 2).mean() / (x**2).mean())


# ---------------------------------------------------------------- voices

LIFT = {'d23': -2, 'hold': -1.5, 'run': 1, 'twodoors': 1.2, 'self': 0.7, 'd20': 0.8, 'd22': 1, 'now': 0.6}  # the first two are spoken softly, the others compete with something
for c in CUES.values():
    cut = lambda x: x[int(c['in'] * SR) : int(c['out'] * SR)]
    if c.get('fx') == 'whisper':  # him: no room around it, so it is inside your head, with something larger underneath
        say(filt(cut(load(c['src'])), 130, 6000), c['at'], -17)
        say(filt(cut(load(c['src'], 'rubberband=pitch=0.55:formant=shifted')), None, 400), c['at'], -23)  # bass only: any higher and it hides the word "Keep"
        continue
    x = colour(cut(load(c['src'], TONE)), None)
    say(x, c['at'], -17.5 + LIFT.get(c['id'], 0) + np.clip(-3 - phone(x), 0, 3))  # a phone speaker cannot follow a line that is all chest

# ---------------------------------------------------------------- music

x = load('a4-music')
song = 1.6 * (filt(x, 38) - 0.6 * filt(x, 38, 110))  # less sub: phones cannot play it, and it eats headroom
far = filt(song, None, 420)  # the same music, from behind a wall
music = np.zeros(N)
lay(music, song, 0, REWIND, 0, 0, fin=0.002)  # the hit that opens the song
lay(music, song, 0.5, REWIND, 50 - (REWIND - 0.5), 8, fin=0.6)  # strings that rise until the night jumps back
lay(music, song, 3.9, 15.93, 6, 5, fin=0.5)  # a lonely music box
lay(music, song, 15.95, 38.48, 18, 0, fin=0.004)  # it starts to push: hits on rule two, "in half", door 14 and the minute you skip
lay(music, song, 38.5, 43.3, 42, 3, fin=0.004, fout=0.8)  # his phone
lay(music, song, 44.4, 48.6, 46, 6, fin=0.6)  # rises under the cameras
lay(music, song, 48.62, 53.3, 51, 1, fin=0.004, fout=0.01)  # four feet, and you run. Cut off at door 23
lay(music, far, 55.8, CRACK - 0.5, 58.8 + 0.5, 5, fin=2)  # the chase goes on somewhere you cannot see
lay(music, song, 66.0, CRACK - 0.5, 69.5, -3, fin=3, fout=0.5)
lay(music, song, REVEAL, END, 75, 4, fin=0.002)
music *= ramp([(0, 1.1), (REWIND, 1), (15.9, 1), (15.95, 0.75), (28, 0.9), (33.8, 1), (48.6, 1), (55.8, 0.8), (62, 0.9), (66, 1), (70, 1), (CRACK - 0.8, 0.8), (CRACK - 0.3, 0), (REVEAL - 0.01, 0), (REVEAL, 1.2), (END, 1)])

# ---------------------------------------------------------------- effects


def hit(t, level, tail=1.3):
    """An impact with enough overtones for a phone to play it."""
    fx('impact', t, level, b=tail, drive=4, fade=tail * 0.6)


def sting(t, level, b=1.48, rate=1.0):
    """Strings that scream from the exact frame on, not a little before it."""
    fx('violin', t, level, a=0.19, b=b, rate=rate, sync='start')


def stamp(t, level=-13):
    """Something printed on the screen."""
    fx('step2', t, level, drive=1.2, lo=90, b=0.35)
    click(t, level - 4, 0.6)


def bones(t, level, rate=1.0, pan=0.0):
    fx('joints', t, level, pan, a=1.15, b=1.45, rate=rate, lo=150, room=0.3, sync='start')


def door(n, t, level, pan=0.0, rate=1.0):
    """A small wooden door: the creak, then the clack against the frame."""
    fx(f'cal-door{n % 2 + 1}', t, level - 5, pan, a=0.08, b=0.62, rate=rate, lo=180, drive=2.5, sync='start', room=0.12)
    fx(f'cal-door{n % 2 + 1}', t + 0.27, level, pan, a=0.85, b=1.35, rate=rate, lo=140, drive=1.5, room=0.18)


def tine(t, note, level, long=1.4):
    """One note of the music box. Every door plays the next one."""
    k = np.arange(int(long * SR)) / SR
    f = 440 * 2 ** ((note - 69.25) / 12)
    x = sum(a * np.sin(2 * np.pi * f * r * k) * np.exp(-k / d) for r, a, d in ((1, 1, 0.55), (1.004, 0.5, 0.5), (3, 0.16, 0.18), (6.27, 0.12, 0.05)))
    x = stereo(x / env(x).max() * db(level))
    i = round(t * SR)
    x = x[: N - i]
    sfx[i : i + len(x)] += x


def snow(k, t, level, pan=0.0, rate=1.0, room=0.0):
    name, a, b = (('snow-step1', 0.15, 0.62), ('snow-step2', 0.55, 1.05))[k % 2]
    fx(name, t, level, pan, a=a, b=b, rate=rate, lo=120, drive=0.5, room=room)


def board(k, t, level, hi=2500, pan=0.0, room=0.15):
    fx(f'step{k % 4 + 1}', t, level, pan, hi=hi, drive=1.1, room=room)


def heart(a, b, level, gap):
    """Beats from a to b; level and gap go from their first value to their second."""
    t = a
    while t < b:
        k = (t - a) / (b - a)
        fx('heart', t, level[0] + (level[1] - level[0]) * k, a=0.18, b=0.62, sync='start', drive=5, rate=1.2)
        t += gap[0] + (gap[1] - gap[0]) * k


def bed_of(name, a, b, points, lo=60, hi=None):
    """A looping sound whose loudness follows (second, dB) points."""
    x = filt(load(name)[int(a * SR) : int(b * SR)], lo, hi)
    f = int(0.4 * SR)  # the end fades into the start
    x = np.concatenate([x[:f] * np.linspace(0, 1, f) + x[-f:] * np.linspace(1, 0, f), x[f:-f]])
    x = x / (env(x, 1.2) + 0.15 * np.sqrt((x**2).mean()))  # gusts, but none that drowns a word
    return np.resize(x, N) / np.sqrt((x**2).mean()) * db(ramp(points)) * (ramp(points) > -70)


NOTES = [57, 60, 64, 63, 65, 68, 67, 69, 72, 71, 74, 77, 76, 80, 79, 81, 84, 83, 86, 85, 81, 80, 77]  # it winds up, and at the end comes back down

# he is two feet away. The door, the bed, the hall: nothing
heart(0.35, 3.3, (-17, -13), (0.75, 0.5))
whoosh(1.62, -15, True, 1)
fx('creak2', 1.78, -20, 0.5, a=0.2, b=0.7, rate=0.8, room=0.35)
whoosh(2.1, -15, False, 2)
whoosh(2.58, -18, True, 3)
sting(3.14, -9, 1.2)  # you look down
fx('glitch', 3.5, -11, a=0.1, b=0.55, sync='start', lo=90, drive=0.6, fade=0.02)
air(REWIND, -12, 0.7, (2600, 500), seed=4)

# the first night
for t, lv, b in ((T['buzz'][0], -11, 0.36), (T['buzz'][0] + 0.02, -20, 0.3)):  # on a wooden nightstand
    fx('buzz', t, lv, 0.2, b=b, drive=1.6, sync='start', fade=0.06, room=0.12)
fx('blanket', 4.6, -23, a=0.2, b=0.9)
air(4.95, -21, seed=5)
click(T['calls']['reply'], -18, 1.6)
click(T['calls']['seen'], -26, 1.9)
fx('buzz', T['calls']['link'], -19, b=0.16, drive=1.2, sync='start', fade=0.05)
fx('buzz', T['calls']['open'], -18, b=0.16, drive=1.2, sync='start', fade=0.05)
click(T['tap'][0], -13, 1.2)

# twenty-four doors
whoosh(7.42, -14, True, 5)
fx('bells', 7.75, -20, -0.3)
fx('bells', 8.2, -25, 0.3, rate=1.08)
whoosh(8.88, -17, False, 6)

# every door: a creak, a note, and one step nearer
for n in range(1, 24):
    t = OPENS[n]
    quick = n in (6, 7, 8, 9, 11, 12, 13, 17, 18, 19, 21)
    pan = {0: -0.35, 1: 0.35}[n % 2] * (0.6 if n < 20 else 0.2)
    if n in (15, 16):  # by themselves, slowly
        fx('creak' if n == 15 else 'creak2', t + 0.05, -12 if n == 15 else -13, (-0.4, -0.1) if n == 15 else (0.1, 0.4), a=0.35 if n == 15 else 0.18, b=1.9 if n == 15 else 1.7, rate=0.9, sync='start', room=0.3, fade=0.25)
    elif n == 23:
        fx('creak', t + 0.05, -14, a=0.35, b=1.0, rate=0.82, sync='start', room=0.05, fade=0.2)
    elif quick:
        fx(f'cal-door{n % 2 + 1}', t + 0.04, -12, pan, a=0.85, b=1.3, rate=1.15, lo=140, drive=1.5, room=0.12)
    else:
        door(n, t, -10 if n < 20 else -8, pan)
    if n != 23:
        tine(t + (0.27 if not quick else 0.04), NOTES[n - 1], -17 if not quick else -19)
for k, (n, lv) in enumerate(((2, -20), (3, -17), (4, -14))):
    snow(k, OPENS[n] + 0.5, lv, 0.1, 0.9, 0.3 - 0.08 * k)

# door one
whoosh(10.18, -20, seed=7)
air(11.68, -17, 0.5, seed=8)
hit(11.86, -12, 0.9)
snow(0, 12.9, -26, room=0.4)

# rule one, rule two, rule three
whoosh(13.68, -15, True, 9)
stamp(CUES['one']['at'] + 0.02, -15)
click(T['tap'][1], -14, 1.2)
for t, lv in ((0.08, -11), (0.24, -14), (0.4, -17)):  # locked
    fx('latch', T['tap'][1] + t, lv, a=0.3, b=0.7, lo=150, drive=0.6)
whoosh(15.95, -15, True, 11)
stamp(CUES['two2']['at'] + 0.02, -15)
for t, lv in zip(T['knock'], (-9, -8, -6, -8, -4)):  # from the inside
    fx('step2', t, lv, 0.1, a=0.05, b=0.4, lo=110, rate=1.25, drive=2.4, room=0.25)
whoosh(18.18, -16, False, 12)
stamp(CUES['three']['at'] + 0.02, -15)
fx('buzz', T['buzz'][1], -15, -0.1, b=0.4, hi=1200, drive=1.4, sync='start', fade=0.08)  # under a pillow
fx('breathing', 19.0, -27, (-0.3, -0.2), a=0.1, b=1.6, sync='start', rate=0.9, fade=0.4)
whoosh(20.6, -15, True, 13)

# half, and half, and half
whoosh(23.68, -15, True, 15)
whoosh(24.6, -20, seed=16)
snow(1, 25.1, -16, 0.1, 0.95, 0.2)
whoosh(25.48, -14, True, 17)
whoosh(26.92, -20, seed=18)
bones(27.05, -13, 0.9)
bones(27.27, -16, 1.05)
whoosh(27.6, -14, False, 20)
whoosh(29.1, -20, seed=21)
snow(0, 29.45, -12, 0.0, 0.92, 0.12)
snow(1, 30.0, -11, 0.05, 0.9, 0.1)

# your street
whoosh(30.48, -16, True, 23)
fx('kid-breath', 30.6, -22, 0.2, a=0.2, b=1.2, sync='start', fade=0.2)
whoosh(31.72, -17, True, 24)

# you skip a day
whoosh(33.05, -16, False, 26)
stamp(CUES['skip']['at'] + 0.12, -15)
fx('step2', T['facedown'], -11, 0.1, a=0.05, b=0.35, lo=140, rate=1.5, drive=1.6)
for t, lv, b in ((T['buzz'][2], -8, 0.62), (T['buzz'][2] + 0.62, -11, 0.4)):  # angry, against the wood
    fx('buzz', t, lv, 0.1, b=b, rate=0.86, drive=2, sync='start', fade=0.06, room=0.15)

# sixteen feet
whoosh(37.0, -14, True, 27)
whoosh(38.46, -19, seed=28)
hit(38.52, -8, 1.1)
for t, lv, r in ((38.7, -14, 0.95), (39.0, -12, 0.85), (39.35, -11, 0.75)):  # he tilts his head
    bones(t, lv, r)
sting(39.1, -19, rate=0.8)

# inside your house
whoosh(39.92, -15, True, 29)
fx('creak2', 40.36, -11, 0.45, a=0.18, b=0.75, rate=0.78, room=0.4)
fx('gasp', 40.72, -19)
fx('kid-breath', 41.0, -24, a=0.2, b=1.0, sync='start', fade=0.2)
whoosh(41.7, -16, False, 30)
click(41.82, -11, 0.9, room=0.2)
for k in range(8):  # down the hall
    if 41.95 + 0.349 * k < 44.45 and k != 4:
        board(k, 41.95 + 0.349 * k, -20 + (k % 3), 1800, 0.12 * (-1) ** k, 0.3)
hit(43.36, -7, 0.9)
sting(43.36, -12)
fx('kid-breath', 43.85, -20, a=0.2, b=0.75, sync='start', fade=0.2)

# the cameras
fx('glitch', 44.6, -14, a=0.1, b=0.34, sync='start', lo=120, drive=0.6, fade=0.02)
fx('cctv', 44.75, -21, (-0.3, 0.3), a=0.5, b=2.5, sync='start', fade=0.2)
for k, t in enumerate((45.0, 45.5, 46.0, 46.5, 47.0)):  # your feet land when the picture puts them down (STEPS in shots.ts)
    board(k, t, -25, 1200, 0.1, 0.45)
fx('glitch', 46.86, -13, a=0.5, b=0.66, sync='start', lo=200, fade=0.01)  # it counted two

# four feet. You run
whoosh(47.42, -16, True, 31)
whoosh(48.58, -16, True, 32)
hit(48.66, -5, 1.0)
bones(48.8, -11, 0.85)
bones(49.12, -11, 0.72)
whoosh(49.6, -14, True, 33)
for k, t in enumerate(T['run'][:-1]):
    snow(k, t, -10, 0.15 * (-1) ** k, 1.1)
fx('kid-breath', 49.7, -15, a=3.7, b=5.0, sync='start', rate=1.1, fade=0.15)
whoosh(51.15, -14, True, 35)
snow(0, 51.24, -12)
whoosh(52.06, -18, False, 36)
fx('kid-breath', 51.7, -18, a=0.2, b=2.0, sync='start', fade=0.3)
hit(CUES['ft4b']['at'] + 0.06, -9, 1.0)

# door twenty-three: his eyes are closed
fx('breath-ear', 53.7, -25, a=0.2, b=0.8, sync='start', lo=200, fade=0.2)
hit(EYES + 0.05, -3, 1.4)
sting(EYES, -7)
bones(EYES + 0.5, -15, 0.8)
whoosh(55.75, -15, True, 37)
for k, t in enumerate((55.92, 56.2, 56.45)):  # backward
    board(k, t, -14, 2200, 0, 0.2)
fx('pillow', T['bump'], -7, drive=1.4, lo=80)
fx('step1', T['bump'] + 0.01, -10, drive=1.6, lo=90, room=0.2)
fx('gasp', T['bump'] + 0.06, -20)

# alone, or not
fx('glitch', 57.68, -15, a=0.1, b=0.3, sync='start', lo=120, drive=0.6, fade=0.02)
fx('cctv', 57.8, -24, (0.3, -0.2), a=0.5, b=2.0, sync='start', fade=0.2)
fx('glitch', 59.2, -14, a=0.5, b=0.66, sync='start', lo=200, fade=0.01)
whoosh(59.4, -19, seed=38)
fx('buzz', 60.05, -15, b=0.24, drive=1.4, sync='start', fade=0.06)
whoosh(61.2, -20, False, 40)
fx('breath-ear', 61.75, -19, (0.5, -0.1), a=0.2, b=2.3, sync='start', lo=200, fade=0.4)  # it does not come from the kid
heart(60.9, 63.2, (-22, -17), (0.95, 0.75))

# 12:24
whoosh(63.25, -19, True, 41)
click(CLICK, -6, 0.7, room=0.25)
hit(CLICK + 0.02, -7, 1.3)
fx('glitch', CLICK, -15, a=0.1, b=0.22, sync='start', lo=90, drive=0.6, fade=0.01)
air(64.84, -21, seed=42)
fx('latch', OPENS[24], -9, a=0.25, b=0.8, lo=120, drive=0.8, room=0.35)  # door 24 is unlocked
heart(65.3, CRACK - 0.75, (-20, -13), (0.95, 0.62))
air(66.2, -22, seed=43)
gone = [67.0 + 1.7 * (k + 1) / 14 for k in range(14)] + [70.0 + 1.2 * (k + 1) / 9 for k in range(9)]  # he leaves the windows, one by one (shots.ts)
for k, t in enumerate(gone):
    fx('cal-door1', t, -21 + 0.25 * k, 0.4 * np.sin(k), a=0.95, b=1.2, rate=1.5 + 0.02 * k, lo=300, drive=1)
fx('inhale', 69.5, -16, b=1.0, fade=0.1)
air(70.1, -21, seed=44)
fx('lights', 71.3, -13, a=0.72, b=1.4, lo=60, drive=1, room=0.3)  # the little lamps die

# quiet. Something opens the last door from the inside
fx('big-door', CRACK + 0.02, -19, (-0.1, 0.1), a=0.8, b=1.95, rate=0.92, sync='start', lo=70, fade=0.3, room=0.15)
fx('nails', T['fingers'] - 0.05, -15, 0.25, a=0.45, b=1.0, sync='start', lo=250, fade=0.12, room=0.15)

# he is out
hit(REVEAL + 0.05, -1, 1.6)
sting(REVEAL, -4)
fx('glass', REVEAL + 0.05, -8, -0.3, a=0.55, b=1.2, lo=300, room=0.2)
fx('glitch', REVEAL, -11, a=0.1, b=0.5, sync='start', lo=90, drive=0.6, fade=0.02)
for k in range(4):  # one finger after the other on the edge of your phone
    fx('nails', REVEAL + 0.34 + 0.08 * k, -14 - k, -0.35, a=0.45, b=0.62, rate=0.9 + 0.08 * k, lo=300, fade=0.05)
stamp(CUES['openit']['at'] + 0.24, -10)
stamp(CUES['drop']['at'] + 0.24, -10)
stamp(76.2, -8)
for k in range(4):  # and they squeeze
    bones(76.3 + 0.09 * k, -17, 0.9 + 0.05 * k, -0.3)
heart(74.2, END - 0.3, (-15, -12), (0.7, 0.5))
fx('riser', END, -10, a=0.9, fade=0.002)
fx('glitch', END - 0.2, -14, a=0.1, b=0.3, sync='start', lo=90, drive=0.6, fade=0.002)

# ---------------------------------------------------------------- air

# wind: only where his pictures are, or the street. It is gone when door 24 opens: he is no longer out there
OUT = [(9.4, 13.66, -31), (20.95, 25.46, -33), (26.2, 27.58, -32), (28.3, 30.46, -30), (31.74, 33.03, -28), (35.2, 39.88, -31), (47.75, 53.28, -28), (59.42, 61.18, -38)]
points = [(0, -80)]
for a, b, lv in OUT:
    points += [(a - 0.05, -80), (a + 0.25, lv), (b, lv), (b + 0.03, -80)]
wind = bed_of('wind', 0, 14, points + [(END, -80)], lo=150)
room = bed_of('room', 0, 12, [(0, -42), (3.5, -42), (3.6, -39), (7.4, -39), (CRACK - 0.3, -40), (CRACK - 0.1, -48), (REVEAL, -48), (REVEAL + 0.1, -40), (END, -42)])
tape = filt(np.random.default_rng(3).standard_normal(N), 900, 5200)  # the cameras hiss
tape *= db(-39) * ramp([(0, 0), (44.59, 0), (44.6, 1), (47.41, 1), (47.42, 0), (57.67, 0), (57.68, 1), (59.39, 1), (59.4, 0), (END, 0)]) / tape.std()

# ---------------------------------------------------------------- the world bends around the words

talk = np.zeros(N)
for c in CUES.values():
    a, b = c['at'], until(c)
    talk = np.maximum(talk, ramp([(0, 0), (max(a - 0.1, 0), 0), (a, 1), (b, 1), (b + 0.3, 0), (END, 0)]))
bed = stereo(music * (1 - (1 - db(-11)) * talk))
bed[:, 1] = np.roll(bed[:, 1], int(0.011 * SR)) * 0.96  # a little width
world = bed + sfx * (1 - (1 - db(-11)) * talk)[:, None] + stereo((wind + room + tape) * (1 - (1 - db(-6)) * talk))

mix = filt(voice + world, 28)
mix *= ramp([(0, 0), (0.004, 1), (END - 0.004, 1), (END, 0)])[:, None]  # no fade: the video loops

# ---------------------------------------------------------------- master, then check

out, lufs, peak = finish(mix, Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1][0] != '-' else ROOT / 'cache/one-door-a-day.wav', 'one-door-a-day')
if '--stems' in sys.argv:
    np.savez(ROOT / 'cache/one-door-a-day.npz', voice=voice.astype(np.float32), music=bed.astype(np.float32), world=world.astype(np.float32))
bad = clear(CUES, voice, world)
hush, eyes = level_of(world, OPENS[23] + 1.0, EYES - 0.05), level_of(world, EYES, EYES + 0.4)
before, reveal = level_of(world, CRACK + 0.1, REVEAL - 0.1), level_of(world, REVEAL, REVEAL + 0.4)
last, first = level_of(world, END - 0.5, END), level_of(world, 0, 0.1)
print(f'his eyes are closed {hush:.1f} dB, open {eyes:.1f} dB; door 24 {before:.1f} dB, him {reveal:.1f} dB; loop {last:.1f} into {first:.1f} dB')
assert not bad, f'voice buried in: {bad}'
assert eyes - hush > 12, 'the silence before his eyes open is not quiet enough'
assert reveal - before > 12, 'the reveal does not jump'
