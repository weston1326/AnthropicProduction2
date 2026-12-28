#!/usr/bin/env python3
"""Sound mix for video 06. Reads the cue times the picture uses (src/mirror/timeline.json) and the takes in audio/.

    python3 scripts/mix6.py [out.wav]     writes the wav and public/audio/one-second-late.mp3, then checks itself
"""
import json
import sys
from pathlib import Path

import numpy as np

from sound import ROOMS, ROOT, SR, TONE, air, clear, click, colour, db, filt, finish, fx, lay, level_of, load, put, ramp, say, space, start, stereo, whoosh

T = json.loads((ROOT / 'src/mirror/timeline.json').read_text())
CUES = {c['id']: c for c in T['voice']}
START, END, LATE, TAP, STOP, WAVE, AGAIN, SLAM, BREATH, MISS, CRACK, GONE, RUN, FLING, TURN, HUD, FIRST, PULL, OFF = (T[k] for k in ('start', 'end', 'late', 'tap', 'stop', 'wave', 'again', 'slam', 'breath', 'miss', 'crack', 'gone', 'run', 'fling', 'turn', 'hud', 'first', 'pull', 'off'))
VEST, CUT = T['vest'], T['open']  # Jim's vest, and the cuts of the opening
WORD = 2.02  # right after "late"
HUSH = 12.66  # everything stops, and then the slam
STILL = 47.55  # and again, before you see it from his side
GRAB = 57.62  # you go back in there
ASK = 59.62  # the question
N, voice, sfx = start(END, START)


def until(c):
    return c['at'] + c['out'] - c['in']


def phone(x):
    return 10 * np.log10((filt(x, 300, 4000) ** 2).mean() / (x**2).mean())


# ---------------------------------------------------------------- voices

for c in CUES.values():
    kind = 'whisper' if c['id'] == 'me' else None
    x = colour(load(c['src'], '' if kind else TONE)[int(c['in'] * SR) : int(c['out'] * SR)], kind)
    lift = np.clip(-3 - phone(x), 0, 3)  # a phone speaker cannot follow a line that is all chest
    say(x, c['at'], (-15.5 if kind else -17.5) + lift, ROOMS.get(kind))
    if kind:  # the last word comes back too, one second late, from behind the glass
        put(sfx, space(stereo(filt(x, 200, 2600) / np.abs(x).max() * db(-15), 0.35), 0.9, 0.7), c['at'] + LATE)

# ---------------------------------------------------------------- music

song = load('f6-music')
glass = 1.5 * filt(song, 110)  # bowed glass: one tone at a time, and one long swell that breaks off at 68.1
BREAK = 68.08
music = np.zeros(N)
for t0, t1, src, gain, fin, fout in (
    (START, -6.6, 18.9, -5, 0.003, 0.6),
    (CUT[2], -3.8, 43.4, -8, 0.2, 0.4),  # into the bathroom
    (CUT[5], STOP, BREAK - (STOP - CUT[5]), -7, 0.2, 0.01),  # climbs until your hands stop
    (WORD, 2.75, 18.9, -3, 0.003, 0.4),
    (3.7, 6.55, 43.4, -4, 0.2, 0.05),  # one second later
    (9.0, HUSH, 33.4, -4, 0.1, 0.01),  # it does not move
    (SLAM, 14.9, BREAK, -2, 0.002, 0.5),
    (16.9, 19.6, 43.4, -5, 0.1, 0.3),
    (19.7, 21.7, 51.2, -5, 0.1, 0.3),
    (21.7, 24.12, BREAK - 2.42, -7, 0.5, 0.01),
    (24.4, 26.7, 60.0, -7, 0.2, 0.4),
    (26.6, MISS, BREAK - (MISS - 26.6), -5, 1.2, 0.01),  # climbs through the game, and stops when you miss
    (CRACK, 35.0, 19.0, -5, 0.003, 1.2),
    (RUN, FLING, BREAK - (FLING - RUN), -7, 0.05, 0.01),
    (T['lamps'][0], T['lamps'][1], 19.0, -8, 0.005, 0.1),
    (T['lamps'][1], T['lamps'][2], 35.0, -7, 0.005, 0.1),
    (T['lamps'][2], 42.8, 53.0, -7, 0.005, 0.5),
    (TURN, 44.12, BREAK - (44.12 - TURN), -9, 0.02, 0.01),
    (44.7, 46.05, 45.0, -5, 0.005, 0.05),
    (46.05, HUD, BREAK - (HUD - 46.05), -3, 0.1, 0.01),
    (FIRST, 51.9, 34.7, -4, 0.003, 0.8),
    (52.0, 55.6, BREAK - 3.6, -4, 1.0, 0.01),
    (55.75, 57.6, 43.6, -6, 0.05, 0.1),
    (GRAB, ASK, BREAK - (ASK - GRAB), -7, 0.2, 0.01),
    (60.6, 62.6, 17.5, -8, 0.2, 0.4),
    (62.8, 65.2, 51.4, -8, 0.2, 0.5),
    (66.0, 66.85, 19.0, -9, 0.3, 0.1),
):
    lay(music, glass, t0, min(t1, END), src, gain, fin=fin, fout=fout)


def bed_of(x, points):
    """A looping sound whose loudness follows (second, dB) points."""
    f = int(0.3 * SR)  # the end fades into the start
    x = np.concatenate([x[:f] * np.linspace(0, 1, f) + x[-f:] * np.linspace(1, 0, f), x[f:-f]])
    gain = db(ramp(points)) * (ramp(points) > -70)
    return np.resize(x, N) / np.sqrt((x**2).mean()) * gain


# The one low note under it all, with overtones added: phones cannot play the note itself.
low = song[int(24.5 * SR) : int(32.5 * SR)]
low = 0.45 * filt(low, 40, 110) + filt(low, 110) + 0.5 * filt(np.tanh(2 * low / np.sqrt((low**2).mean())), 130, 900) * np.sqrt((low**2).mean())
drone = bed_of(low, [(START, -28), (CUT[2], -30), (CUT[3], -32), (CUT[5], -30), (STOP - 0.02, -24), (STOP, -80), (WORD - 0.01, -80), (WORD, -25), (2.6, -29), (6.5, -31), (AGAIN, -31), (HUSH - 0.02, -24), (HUSH, -80), (SLAM, -80), (SLAM + 0.01, -23), (14.7, -30), (16.8, -32), (24.1, -29), (24.15, -34), (MISS - 0.02, -22), (MISS, -80), (CRACK - 0.02, -80), (CRACK, -25), (33.6, -29), (RUN, -27), (FLING - 0.02, -21), (FLING, -80), (38.9, -80), (38.95, -33), (40.05, -29), (41.1, -26), (42.5, -25), (TURN, -38), (44.1, -36), (44.15, -30), (HUD, -25), (HUD + 0.02, -80), (FIRST - 0.01, -80), (FIRST, -24), (50.3, -27), (52, -28), (55.6, -23), (55.62, -34), (57.6, -31), (ASK - 0.02, -21), (ASK, -80), (60.0, -80), (60.8, -35), (PULL, -30), (OFF, -30), (OFF + 0.02, -80), (66.0, -80), (66.6, -36), (END - 0.1, -30), (END, -28)])

# ---------------------------------------------------------------- effects


def hit(t, level, tail=1.3):
    """An impact with enough overtones for a phone to play it."""
    fx('impact', t, level, b=tail, drive=4, fade=tail * 0.6)


def stamp(t, level=-12):
    """Something printed on the screen."""
    fx('step2', t, level, drive=1.2, lo=90, b=0.35)
    click(t, level - 4, 0.6)


def shriek(t, level, long=0.8, rate=1.0):
    fx('violin', t, level, a=0.12, b=0.12 + long, rate=rate, sync='start', fade=0.3)


def bone(t, level, rate=1.0, pan=0.0, hi=None):
    fx('joints', t, level, pan, a=1.15, b=1.45, rate=rate, lo=150, hi=hi, room=0.3, sync='start')


def lamp(t, level, rate=1.0, room=0.3):
    """The tube over the mirror, trying."""
    fx('tube', t, level, a=0.1, b=0.5, rate=rate, lo=200, room=room, sync='peak', fade=0.1)


def clunk(t, level, rate=1.0, room=0.6):
    fx('lights', t, level, a=0.72, b=1.6, rate=rate, lo=45, drive=1.5, room=room, fade=0.3)


def tick(t, level, rate=2.0):
    click(t, level, rate, room=0.0)


def swish(t, level, seed):
    """A hand waving past your ear."""
    for k in range(5):
        air(t + 0.32 + 0.224 * k, level, 0.22, (500, 1500), 0.3 * (-1) ** k, seed + k)


def both(name, t, level, **k):
    """You do it, and one second later it is done again behind the glass."""
    fx(name, t, level, **k)
    fx(name, t + LATE, level - 4, hi=1500, room=0.6, **k)


# your shift is over: four snaps, off the shoulders, onto the counter
hit(START + 0.03, -8, 1.4)
shriek(START + 0.03, -20, 1.0, 0.7)
for k in range(4):
    fx('vest', VEST['snap'] + 0.045 * k, -13 - k, a=0.7, b=0.92, rate=1 + 0.07 * k, lo=300)
fx('cloth', VEST['slip'] + 0.28, -18, a=1.3, b=2.1)
air(VEST['toss'] - 0.03, -18, 0.4, (400, 1800), (-0.6, 0.4), seed=23)
fx('vest', VEST['toss'] + 0.12, -11, (-0.4, 0.3), a=1.75, b=2.4)
fx('step2', -6.72, -15, b=0.35, hi=1800, drive=1)
fx('cloth', -6.66, -18, a=1.5, b=2.1)
for k in range(4):
    fx(f'step{k + 1}', -6.75 + 0.4 * k, -18 - 1.5 * k, 0.4 - 0.1 * k, hi=2500, drive=1, room=0.25)

# the bathroom: door, tiles, and a lamp that takes its time
fx('step3', CUT[2] - 0.1, -14, b=0.4, drive=1.2, room=0.3)
fx('creak', CUT[2] - 0.04, -15, -0.2, a=0.4, b=1.0, rate=1.25, room=0.5, sync='start', fade=0.2)
for k in range(5):
    fx(f'step{k % 4 + 1}', CUT[2] + 0.12 + 0.38 * k, -18 + 1.2 * k, -0.2 + 0.05 * k, drive=1, room=0.5)
for t, lv in ((CUT[2] + 0.5, -11), (CUT[2] + 0.64, -14), (CUT[2] + 0.78, -13)):
    lamp(t, lv, 1.0 + 0.1 * (lv == -14))

# you wash your hands; behind the glass it all happens one second later
whoosh(CUT[3], -17, False, 24)
both('creak2', TAP, -20, a=0.2, b=0.5, rate=1.9, lo=500)
both('tap', 1.0, -23, a=3.75, b=4.6, sync='start', lo=150, fade=0.4)
k, t = 0, TAP + 0.4
while t < STOP:
    both('skin', t, -21 - (k % 2), a=(1.7, 2.1)[k % 2], b=(2.0, 2.4)[k % 2], fade=0.08)
    k, t = k + 1, t + 0.262
air(CUT[4], -19, 0.35, seed=25)
shriek(-1.12, -22, 0.65, 0.55)
air(CUT[6], -17, 0.4, seed=26)
for k, t in enumerate((-0.95, -0.38, 0.17, 0.72)):
    fx('heart', t, -15 + k, a=0.18, b=0.62, sync='start', drive=5, rate=1.2)
for k in range(4):
    tick(STOP + 0.25 * k, -24)
    tick(WAVE + 0.25 * k, -23)
stamp(STOP + LATE, -16)
whoosh(1.14, -13, True, 1)
hit(WORD, -3, 1.2)
shriek(WORD - 0.02, -10)
lamp(WORD + 0.05, -16)
lamp(2.34, -19, 1.2)

# you wave; one second later it waves back
whoosh(2.62, -14, True, 3)
swish(WAVE, -24, 10)
stamp(WAVE + LATE, -15)
shriek(WAVE + LATE, -17, 1.0, 0.8)
swish(WAVE + LATE, -25, 20)
fx('drip', 4.95, -19, 0.3, b=0.9, room=0.6)
fx('heart', 5.22, -14, a=0.18, b=0.62, sync='start', drive=5, rate=1.2)
whoosh(6.52, -15, True, 4)
for k in range(3):
    fx('skin', 6.85 + 0.27 * k, -22, 0.2 * (-1) ** k, a=1.7, b=2.15, fade=0.08)
fx('breath-ear', 6.75, -26, a=0.5, b=1.6, sync='start', lo=150, fade=0.2)

# it does not move, and the seconds run on
swish(AGAIN, -23, 30)
for k in range(int((HUSH - AGAIN) / 0.25) + 1):
    t = AGAIN + 0.25 * k
    if t < 9.4 or k % 2 == 0:
        tick(t, -25 + max(0, t - 9.3) * 2.2, 2.0 if t < 9.4 else 1.5)
hit(AGAIN + LATE, -16, 0.8)  # now it should have
whoosh(9.9, -16, False, 5)
bone(11.38, -19, 1.3)
shriek(11.38, -19, 0.65, 0.55)
for k, t in enumerate((11.5, 12.0, 12.4)):
    fx('heart', t, -13 + k, a=0.18, b=0.62, sync='start', drive=5, rate=1.2)
lamp(HUSH - 0.03, -14)

# the slam
fx('slam', SLAM + 0.02, 0, drive=1.5)
hit(SLAM + 0.02, -1, 1.6)
shriek(SLAM, -5)
fx('glass', SLAM + 0.01, -13, a=0.62, b=1.1, sync='start', fade=0.3)
lamp(SLAM + 0.22, -12, 1.2)
lamp(SLAM + 0.46, -15, 0.9)
for k, (t, lv) in enumerate(((13.82, -15), (14.1, -13), (14.42, -14))):
    bone(t, lv, 0.75 + 0.1 * k)

# three rules on the glass
fx('exhale', BREATH + 0.2, -13, a=0.18, b=2.35, sync='start', lo=150, fade=0.3)
fx('drip', 16.5, -23, -0.4, b=0.9, room=0.6)
whoosh(16.86, -16, True, 6)
for (a, b), src in zip(T['write'], (0.35, 1.9, 2.5)):
    fx('finger', a, -14, a=src, b=src + b - a, sync='start', lo=250, fade=0.05)
for c in ('one', 'two', 'three'):
    fx('heart', CUES[c]['at'] + 0.02, -13, a=0.18, b=0.62, sync='start', drive=5, rate=1.1)
hit(CUES['door']['at'] + 0.62, -13, 1.0)

# copy me: his neck, your neck, his eyes, your eyes
whoosh(24.1, -15, False, 7)
bone(T['tilt'][0] + 0.12, -12, 0.8, hi=2600)
bone(T['tilt'][1] + 0.12, -14, 1.15)
for t, lv in zip(T['blinks'], (-19, -21)):
    tick(t, lv, 0.9)
    tick(t + 0.2, lv - 3, 1.1)
fx('drip', 26.35, -21, 0.4, b=0.9, room=0.6)
for k, t in enumerate((28.44, 28.72, 28.98, 29.2)):
    stamp(t, -17)
    whoosh(t, -23, k % 2 == 0, 8 + k)
for k, t in enumerate(T['moves'][:4]):
    bone(t, -15, 0.8, -0.2, 2600)
    bone(t + T['lag'][k], -16, 1.15, 0.2)
for k in range(5):
    fx('heart', 28.5 + 0.42 * k, -15 + k, a=0.18, b=0.62, sync='start', drive=5, rate=1.3)
whoosh(29.42, -15, True, 12)
fx('riser', MISS - 0.03, -10, a=1.4, fade=0.004)

# you miss one
fx('slam', MISS + 0.02, -8, a=0.35, b=0.9, hi=3500, room=0.3, fade=0.2)
for t, lv in ((MISS + 0.12, -17), (MISS + 0.24, -18), (MISS + 0.3, -16), (31.1, -17), (31.4, -14)):
    lamp(t, lv, 1.0 + 0.2 * (lv > -17))
air(31.75, -20, 0.4, seed=13)
fx('crackrun', CRACK + 0.02, -2, drive=0.8, sync='start', a=0.78)
hit(CRACK + 0.02, -2, 1.5)
fx('glass', CRACK, -9, a=0.62, sync='start')
fx('gasp', 32.2, -20)
fx('shatter', 32.62, -7, drive=0.3)
fx('shatter', 33.05, -13, 0.3, a=0.7, rate=1.25, lo=900)
stamp(GONE - 0.08, -12)
hit(CUES['gone']['at'] + 0.3, -7)
for k in range(6):  # its own fingers
    bone(GONE + 0.25 + 0.17 * k, -21, 1.5, 0.3, 3000)

# you run
whoosh(RUN - 0.02, -16, False, 14)
for k in range(6):
    fx('feet', RUN - 0.02 + 0.185 * k, -15 + 0.4 * k, 0.25 - 0.12 * k, a=(1.52, 1.22)[k % 2], b=(1.75, 1.44)[k % 2], room=0.35, drive=0.6)
fx('breathing', RUN + 0.1, -20, a=0.5, b=2.2, sync='start', rate=1.35, lo=200)
whoosh(35.9, -17, True, 15)
fx('leather', 36.0, -21, a=0.9, b=1.5)
for k in range(3):
    click(36.12 + 0.1 * k, -15, 0.8 + 0.1 * k)
fx('fling', FLING + 0.1, -11, drive=1.2, room=0.3)
hit(FLING + 0.02, -14, 0.8)
fx('dust', 37.6, -24, a=0.6, b=2.6, lo=300, room=0.6)
fx('drip', 38.2, -22, -0.5, b=0.9, room=1.0)

# and you, and you, and you
for k, t in enumerate(T['lamps']):
    clunk(t, (-15, -16, -18, -18, -18, -13)[k], 1.12 - 0.09 * k, 0.4 + 0.12 * k)
    lamp(t + 0.1, -24, 1.1 - 0.05 * k, 0.5)
hit(T['lamps'][5] + 0.12, -3)  # all the way back
fx('crowd', TURN + 0.15, -15, a=0.35, b=1.6, room=0.7)
for k in range(6):  # every head at once
    bone(TURN + 0.09 * k, -16 - k, 0.75 + 0.08 * k, 0.4 * (-1) ** k)
hit(TURN + 0.05, -17, 0.7)

# the sign
whoosh(44.1, -13, True, 16)
whoosh(44.72, -16, False, 17)
stamp(44.86, -9)
hit(44.86, -8)
whoosh(45.6, -16, True, 18)
for k, t in enumerate(T['flips']):
    fx('flash', t + 0.02, -9 + k, rate=1.0 + 0.08 * k)
    hit(t + 0.02, -9 + 1.5 * k, 0.6)
fx('glitch', HUD, -8, a=0.1, b=0.5, sync='start', lo=90, drive=0.8, fade=0.02)
bone(47.47, -16, 1.3)
fx('drip', 48.0, -18, 0.2, b=0.9, room=1.0)

# he was not late
hit(FIRST + 0.02, -1, 0.9)
shriek(FIRST, -14, 0.5, 0.7)
for k in range(6):  # now it is you behind the glass, and he is the one who goes on
    fx('skin', FIRST + 0.12 + 0.262 * k, -20, 0.3, a=1.7, b=2.0, fade=0.08)
fx('gasp', 50.12, -16)
whoosh(50.3, -15, True, 19)
hit(CUES['early']['at'] + 0.06, -8)
fx('leather', 51.6, -24, a=1.2, b=1.8)
air(52.7, -17, 1.4, (200, 1100), seed=20)  # through the glass, to his side
fx('glass', 52.35, -21, a=0.5, rate=0.6, room=0.8)
hit(CUES['his']['at'] + 0.55, -3, 1.6)
bone(54.2, -17, 0.8)

# the cord
whoosh(55.6, -16, False, 21)
fx('leather', 56.4, -17, a=1.2, b=1.8)
fx('cord', 56.7, -20, a=0.9, b=2.4)
click(56.45, -18, 1.2)
stamp(GRAB, -15)
for t in (58.0, 58.62, 58.7, 59.0):
    lamp(t, -20)
for t, lv, pan in ((58.42, -14, -0.5), (58.5, -14, 0.5)):  # a hand on each shoulder
    fx('step3', t, lv, pan, b=0.5, drive=2)
    fx('skin', t, lv - 9, pan, a=1.9, b=2.2)
fx('gasp', 59.2, -14)
fx('crowd', 59.25, -15, a=0.35, b=1.6, rate=0.8, room=0.7)
fx('riser', ASK - 0.02, -8, a=1.7, fade=0.004)

# your answer
whoosh(ASK, -14, True, 22)
stamp(CUES['so']['at'] + 0.02, -14)
stamp(CUES['break']['at'] + 0.62, -9)
stamp(CUES['copying']['at'] + 0.7, -9)
stamp(until(CUES['me']) + 0.3, -7)
t = 60.6
while t < PULL - 0.3:
    fx('heart', t, -18, a=0.18, b=0.62, sync='start', drive=5, rate=1.1)
    t += 0.95
fx('pullcord', PULL + 0.04, -7, drive=0.8)
click(OFF, -8, 0.6)
hit(OFF + 0.02, -12, 0.7)
for k in range(6):  # eyes
    fx('glass', OFF + 0.24 + 0.075 * k, -20 + k, 0.5 * (-1) ** k, a=0.55, b=0.85, rate=1.5 - 0.06 * k, lo=700, room=0.5)
fx('crowd', 66.55, -19, a=0.35, b=1.3, rate=0.75, room=0.7, hi=2500)
lamp(END - 0.31, -13)
lamp(END - 0.1, -10, 1.1)

sfx *= ramp([(START, 1), (HUSH + 0.05, 1), (HUSH + 0.09, 0), (SLAM - 0.015, 0), (SLAM - 0.01, 1), (END, 1)])[:, None]  # not even an echo

# ---------------------------------------------------------------- the places

ROOM = [(START, -80), (CUT[2] - 0.02, -80), (CUT[2], -46), (CUT[2] + 0.5, -46), (CUT[2] + 0.51, -37), (STOP - 0.01, -37), (STOP, -46), (WORD - 0.01, -46), (WORD, -37), (HUSH - 0.05, -36), (HUSH, -80), (SLAM, -80), (SLAM + 0.01, -36), (MISS - 0.01, -37), (MISS, -46), (CRACK, -46), (CRACK + 0.01, -37), (36.7, -38), (FLING, -80), (44.1, -80), (44.15, -37), (HUD, -37), (HUD + 0.02, -80), (FIRST - 0.01, -80), (FIRST, -34), (55.6, -35), (GRAB - 0.02, -36), (GRAB, -44), (ASK, -44), (ASK + 0.02, -38), (OFF, -38), (OFF + 0.01, -80), (END, -80)]


def around(x, points):
    """A place, all around you: each ear hears its own moment of it."""
    return np.stack([bed_of(np.roll(x, k * SR), points) for k in (0, 3)], 1)


hum = around(filt(load('bathtone'), 60), ROOM)
void = around(load('void'), [(START, -80), (FLING - 0.01, -80), (FLING + 0.15, -33), (37.8, -33), (38.1, -28), (41, -33), (TURN, -36), (44.1, -31), (44.12, -80), (GRAB, -80), (GRAB + 0.1, -36), (59.0, -34), (ASK - 0.02, -26), (ASK, -80), (OFF, -80), (OFF + 0.3, -33), (66.8, -33), (END - 0.1, -80), (END, -80)])
diner = around(filt(load('diner'), 60), [(START, -31), (CUT[2] - 0.02, -31), (CUT[2], -42), (CUT[3], -52), (CUT[3] + 0.3, -80), (END - 0.1, -80), (END - 0.08, -31), (END, -31)])
stream = load('tap')[int(0.6 * SR) : int(3.7 * SR)]
water = stereo(bed_of(filt(stream, 150), [(START, -80), (TAP, -80), (TAP + 0.12, -28), (CUT[5], -30), (1.0, -30), (1.1, -80), (FIRST - 0.01, -80), (FIRST, -30), (50.24, -30), (50.32, -80), (END, -80)]))
water += stereo(bed_of(filt(stream, 150, 1500), [(START, -80), (TAP + LATE, -80), (TAP + LATE + 0.12, -36), (1.0, -34), (1.0 + LATE, -36), (1.1 + LATE, -80), (END, -80)]), 0.3)  # his

# ---------------------------------------------------------------- the world bends around the words

talk = np.zeros(N)
for c in CUES.values():
    a, b = c['at'], until(c)
    talk = np.maximum(talk, ramp([(START, 0), (max(a - 0.1, START), 0), (a, 1), (b, 1), (b + 0.35, 0), (END, 0)]))
bed = stereo(music * (1 - (1 - db(-12)) * talk) + drone * (1 - (1 - db(-7)) * talk))
bed[:, 1] = np.roll(bed[:, 1], int(0.011 * SR)) * 0.96  # a little width
world = bed + sfx * (1 - (1 - db(-9)) * talk)[:, None] + (hum + void + diner + water) * (1 - (1 - db(-5)) * talk)[:, None]

mix = filt(voice + world, 28)
mix *= ramp([(START, 0), (START + 0.004, 1), (END - 0.004, 1), (END, 0)])[:, None]  # no fade: the video loops

# ---------------------------------------------------------------- master, then check

if '--stems' in sys.argv:
    np.savez(ROOT / 'cache/one-second-late.npz', voice=voice.astype(np.float32), music=bed.astype(np.float32), world=world.astype(np.float32))
finish(mix, Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1][0] != '-' else ROOT / 'cache/one-second-late.wav', 'one-second-late')
bad = clear(CUES, voice, world, {'run': 6, 'you3': 5, 'wasnt': 6})  # a hit lands inside these, on purpose
JUMPS = {'the slam': (HUSH + 0.1, SLAM - 0.05, SLAM), 'the hand': (31.45, CRACK - 0.25, CRACK), 'his side': (STILL, 47.9, FIRST)}
for name, (a, b, t) in JUMPS.items():
    before, after = level_of(world, a, b), level_of(world, t, t + 0.35)
    print(f'{name}: {before:.1f} dB, then {after:.1f} dB')
    assert after - before > 12, f'{name}: the silence before it is not quiet enough'
print(f'loop: {level_of(world, END - 0.3, END):.1f} into {level_of(world, START, START + 0.1):.1f} dB')
assert not bad, f'voice buried in: {bad}'
