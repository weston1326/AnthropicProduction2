#!/usr/bin/env python3
"""Sound mix for video 03. Reads the cue times the picture uses (src/flight/timeline.json) and the takes in audio/.

    python3 scripts/mix3.py [out.wav]     writes the wav and public/audio/no-crew-tonight.mp3, then checks itself
"""
import json
import sys
from pathlib import Path

import numpy as np

from sound import ROOMS, ROOT, SR, TONE, air, clear, click, colour, db, env, filt, finish, fx, lay, level_of, load, ramp, say, start, stereo, whoosh

T = json.loads((ROOT / 'src/flight/timeline.json').read_text())
CUES = {c['id']: c for c in T['voice']}
END, DARK, FLASH, DING, LIGHT, STOP, REVEAL = (T[k] for k in ('end', 'dark', 'flash', 'ding', 'light', 'stop', 'reveal'))
TURN, TURNED = T['turn']
WRITE, WROTE = T['write']
FACE = TURN + 0.8 * (TURNED - TURN) + 0.06  # her head has come all the way round
HUSH = REVEAL - 0.6  # everything stops before he opens his eyes
SLEEP = 105.95  # everything stops again, and you go back to sleep
BOX = 107.0  # the music box starts, and plays on when the video loops
N, voice, sfx = start(END)


def until(c):
    return c['at'] + c['out'] - c['in']


def phone(x):
    return 10 * np.log10((filt(x, 300, 4000) ** 2).mean() / (x**2).mean())


# ---------------------------------------------------------------- voices

LIFT = {'called': 1, 'behind': 1.5, 'cockpit': 1, 'him': 1, 'her': 1, 'rules': 0.5}  # these compete with something
for c in CUES.values():
    kind = c.get('fx')
    x = colour(load(c['src'], '' if kind else TONE)[int(c['in'] * SR) : int(c['out'] * SR)], kind)
    lift = np.clip(-3 - phone(x), 0, 3) + LIFT.get(c['id'], 0)  # a phone speaker cannot follow a line that is all chest
    say(x, c['at'], {'phone': -18.5, 'whisper': -18}.get(kind, -17.5) + lift, ROOMS.get(kind))

# ---------------------------------------------------------------- music

x = load('f3-music')
song = 1.6 * (filt(x, 38) - 0.6 * filt(x, 38, 110))  # less sub: phones cannot play it, and it eats headroom
DRONE, PEAK = 23.0, 94.1  # in the song: the drone drops, and the climb ends
music = np.zeros(N)
lay(music, song, DARK, FLASH, DRONE - (FLASH - DARK), 5, fin=1.5, fout=0.01)  # swells until the lightning
lay(music, song, FLASH, STOP + 0.6, DRONE, 0, fin=0.004, fout=0.6)  # creeps on until she stops, then nothing
lay(music, song, FACE, HUSH, PEAK - (HUSH - FACE), 0, fin=0.01, fout=0.02)  # climbs, and is cut off before he opens his eyes
lay(music, song, REVEAL, SLEEP, DRONE, 2, fin=0.004, fout=0.01)  # the drone drops again, on his face
music *= ramp([(0, 1), (FLASH, 1), (FLASH + 0.01, 1.2), (12, 0.8), (30, 0.85), (42, 0.75), (55.9, 0.75), (56.1, 0.3), (61, 0.4), (64, 0.8), (WRITE - 0.4, 0.8), (WRITE, 0.4), (WROTE, 0.4), (WROTE + 0.1, 0.9), (89, 0.8), (91, 0.55), (96.35, 0.55), (HUSH, 1.3), (REVEAL, 1.2), (100, 0.8), (SLEEP, 1), (END, 1)])


def music_box():
    """An original lullaby, a little flat, that slows to a halt when the lights die."""
    notes = [81, 84, 88, 87, 83, 80, 81, 76, 77, 76, 84, 83]
    lead = END - BOX  # what plays before the loop point
    x = np.zeros(int((lead + DARK + 3) * SR))
    for i, m in enumerate(notes):
        k = np.arange(int(2.2 * SR)) / SR
        for step, vol in ((m, 1), *(((m - 24 if i % 6 else m - 12), 0.5),) * (i % 3 == 0)):
            f = 440 * 2 ** ((step - 69.3) / 12)
            tine = sum(a * np.sin(2 * np.pi * f * r * k) * np.exp(-k / d) for r, a, d in ((1, 1, 0.7), (1.004, 0.5, 0.6), (3, 0.14, 0.22), (6.27, 0.1, 0.07)))
            j = int(i * 0.436 * SR)
            x[j : j + len(k)] += vol * tine[: len(x) - j]
    at = np.arange(int((lead + DARK + 0.7) * SR)) / SR
    slow = np.interp(at - lead - DARK, [0, 0.65], [1, 0.1])
    pos = np.cumsum(slow * (1 + 0.005 * np.sin(2 * np.pi * 0.6 * at))) - 1
    x = np.interp(pos, np.arange(len(x)), x) * np.interp(at - lead - DARK, [0.2, 0.7], [1, 0])
    x /= env(x).max()
    n = int(lead * SR)
    out = np.zeros(N)
    out[: len(x) - n] = x[n:]
    out[N - n :] = x[:n]
    return out


music += db(-12) * music_box()

# ---------------------------------------------------------------- effects


def hit(t, level, tail=1.3):
    """An impact with enough overtones for a phone to play it."""
    fx('impact', t, level, b=tail, drive=4, fade=tail * 0.6)


def stamp(t, level=-13):
    """Something printed on the screen."""
    fx('step2', t, level, drive=1.2, lo=90, b=0.35)
    click(t, level - 4, 0.6)


def crack(t, level, rate=1.0, pan=0.0):
    """Bones."""
    fx('joints', t, level, pan, a=1.15, b=1.45, rate=rate, lo=150, room=0.3, sync='start')


def glass(t, level, pan=0.0, rate=1.0):
    fx('glass', t, level, pan, a=0.55, b=1.2, rate=rate, lo=300, room=0.2)


def lamp(t, level, pan=0.0, rate=1.0, room=0.35):
    """A bank of lights cuts out, or in."""
    fx('lights', t, level, pan, a=0.72, b=1.5, rate=rate, lo=45, drive=1, room=room)


def stretch(t, level, pan=0.0, rate=1.0):
    """A smile gets wider."""
    fx('skin', t, level, pan, a=0.35, b=1.05, rate=rate, lo=250, drive=0.5, sync='start', room=0.1)


def humming(a, b, level, pan=0.0, room=0.3, src=1.4):
    """Her. It stops dead at `b`."""
    fx('hum', a, level, pan, a=src, b=src + b - a, sync='start', lo=250, room=room, fade=0.02)


def heel(k, t, level, pan=0.0, room=0.25):
    a, b = ((0.2, 0.62), (1.62, 2.1))[k % 2]
    fx('heels', t, level, pan, a=a, b=b, drive=0.8, lo=90, room=room)


def heart(a, b, level, gap):
    """Beats from a to b; level and gap go from their first value to their second."""
    t = a
    while t < b:
        k = (t - a) / (b - a)
        fx('heart', t, level[0] + (level[1] - level[0]) * k, a=0.18, b=0.62, sync='start', drive=5, rate=1.2)
        t += gap[0] + (gap[1] - gap[0]) * k


def bed_of(name, a, b, points, lo=60, rate=None):
    """A looping sound whose loudness follows (second, dB) points. `rate` bends its pitch."""
    x = filt(load(name)[int(a * SR) : int(b * SR)], lo)
    f = int(0.3 * SR)  # the end fades into the start
    x = np.concatenate([x[:f] * np.linspace(0, 1, f) + x[-f:] * np.linspace(1, 0, f), x[f:-f]])
    at = np.cumsum(ramp(rate) if rate else np.ones(N)) % (len(x) - 1)
    gain = db(ramp(points)) * (ramp(points) > -70)
    return np.interp(at, np.arange(len(x)), x) / np.sqrt((x**2).mean()) * gain


# you are asleep; the lights die, row by row, toward you
for k, (lv, pan) in enumerate(((-15, -0.4), (-13, 0.4), (-11, -0.2), (-7, 0))):
    lamp(DARK + 0.27 * k, lv, pan, 1.06 - 0.05 * k, 0.6 - 0.12 * k)
fx('inhale', 4.75, -21, rate=1.1)
for t in (5.45, 6.05, 6.62):  # your eyes
    click(t, -27, 1.6)

# everyone is smiling
for k, (t, pan) in enumerate(((7.72, -0.5), (8.12, 0.5), (8.5, -0.2), (8.85, 0.3), (9.15, 0.7))):
    stretch(t, -22 + k, pan, 1.3 - 0.08 * k)
hit(FLASH, -2, 1.4)
fx('violin', FLASH + 0.02, -7, a=0.1)
fx('impact', FLASH + 0.45, -17, (0.6, 0), b=2.6, rate=0.55, drive=3, room=0.5, fade=1.4)  # thunder
for t, lv in ((10.05, -24), (10.22, -22), (10.45, -20)):  # the lights try to come back
    fx('bulb', t, lv, lo=300)
for t, lv, r, pan in ((10.72, -12, 0.85, -0.4), (10.75, -13, 1.0, 0.4), (10.8, -14, 0.7, 0)):  # every head tips over at once
    crack(t, lv, r, pan)

# the seat pocket
whoosh(11.32, -16, True, 1)
click(11.62, -16, 0.8)
fx('bulb', 11.75, -23, lo=300)
fx('leather', 12.4, -24, a=0.7, b=1.45)
fx('blanket', 13.7, -23, 0.3, a=0.2, b=0.9)
fx('card', 14.2, -20, 0.1, a=0.55, b=1.35, sync='start', lo=150)
fx('card', 14.65, -17, 0.1, a=1.4, b=2.4, sync='start', lo=120, fade=0.2)
for t in (17.24, 17.38, 17.56, 17.82, 18.16, 18.6, 18.9):  # each word darkens as it is read (SAID in shots.ts)
    click(t, -26, 1.3)
stamp(19.67, -17)
stamp(20.04, -14)
fx('glitch', 20.55, -17, a=0.1, b=0.3, sync='start', lo=90, drive=0.6, fade=0.01)  # the woman on the card looks at you
crack(20.6, -19, 1.2)

# the captain
whoosh(21.22, -15, False, 2)
fx('chime', DING, -10, b=2.4, sync='start', lo=200, room=0.2)
fx('intercom', 21.92, -19, a=0.36, b=0.9, sync='start')

# "there is no flight attendant on this flight"
lamp(24.39, -14, room=0.6)
hit(24.42, -12, 1.0)
humming(24.75, 27.78, -25, 0.1, 0.6)
fx('violin', 25.85, -22, rate=0.7)
for k, t in enumerate((27.78, 28.8, 29.95)):  # nearer, each time the light fails
    lamp(t, (-8, -6, -5)[k], 0, 1 - 0.06 * k, 0.4 - 0.12 * k)
    hit(t + 0.03, (-9, -7, -5)[k], 0.8)
humming(28.02, 28.8, -22, 0.0, 0.4)
humming(29.05, 29.95, -20, -0.2, 0.2, 2.4)
fx('violin', 29.98, -10, a=0.1)
fx('breath-ear', 30.2, -22, (-0.6, -0.4), a=0.3, b=1.4, sync='start', lo=200, fade=0.2)

# three rules
whoosh(31.32, -15, True, 3)
stamp(31.47)
fx('leather', 31.9, -23, 0.3, a=0.7, b=1.45)
for t, r in ((32.6, 1.5), (32.85, 1.6), (33.1, 1.7), (33.35, 1.8), (33.65, 1.3)):  # fingernails on steel
    fx('glass', t, -21, 0.2, a=0.55, b=0.8, rate=r, lo=700, room=0.3, fade=0.05)
glass(34.0, -17, 0.1, 0.7)
whoosh(35.02, -15, False, 4)
stamp(35.12)
fx('leather', 35.5, -23, a=0.7, b=1.45)
air(36.75, -28, 0.5, seed=5)
whoosh(37.92, -15, True, 7)
stamp(38.07)
crack(38.5, -7, 0.9)
hit(38.53, -7, 0.8)
whoosh(39.17, -19, seed=6)
stretch(39.36, -9, 0, 0.9)
for t in (39.62, 39.85, 40.1, 40.32):
    fx('skin', t, -15, a=1.6, b=1.82, lo=300)
for t, lv, r in ((40.75, -12, 0.95), (41.15, -10, 0.85), (41.55, -7, 0.72)):  # her neck
    crack(t, lv, r)
fx('violin', 41.7, -19, rate=0.8)

# rule 1: she pours, and she does not look at the cup
whoosh(42.42, -15, False, 8)
humming(42.65, 45.45, -21, -0.3, 0.2)
fx('pour', 43.0, -17, 0.1, a=0.28, b=1.9, sync='start', lo=250, fade=0.3)
fx('pour', 44.45, -18, 0.1, a=0.3, b=1.3, sync='start', lo=250, fade=0.35)
stamp(43.92, -15)
crack(43.75, -19, 0.9, -0.3)
crack(44.3, -17, 0.8, -0.3)
whoosh(45.52, -15, True, 9)
glass(45.9, -19, 0.2)
whoosh(46.62, -21, seed=10)
glass(46.72, -16, -0.1, 0.85)

# rule 3: she is smiling at you
whoosh(47.67, -14, False, 11)
for t, lv, r in ((48.05, -9, 1), (48.72, -6, 0.88), (49.9, -1, 0.72)):  # she comes down in three jerks
    hit(t + 0.05, lv, 0.9)
    crack(t, lv - 4, r)
fx('violin', 49.94, -7, a=0.1)
stretch(49.98, -11)
heart(48.3, 53.4, (-19, -16), (0.72, 0.6))
whoosh(51.02, -18, seed=12)
fx('card', 51.1, -20, a=1.4, b=2.2, sync='start', lo=120, fade=0.2)
fx('blanket', 52.7, -21, a=0.2, b=0.9)
hit(52.85, -3, 0.9)
fx('violin', 52.87, -13, rate=0.85, a=0.1)
whoosh(53.62, -15, True, 13)
stamp(53.72)
fx('intercom', 53.68, -18, a=0.36, b=0.9, sync='start')
fx('glitch', 54.74, -15, a=0.1, b=0.35, sync='start', lo=90, drive=0.6, fade=0.01)

# no mouth
hit(56.02, -14, 0.8)
heart(56.4, 62.9, (-19, -17), (0.95, 0.8))
fx('pillow', 58.02, -17)
hit(59.62, -13, 0.8)
crack(60.36, -15, 0.85)
fx('skin', 61.5, -20, a=1.6, b=1.82, lo=300)
fx('cord', 61.93, -13, (-0.1, 0.5), a=0.95, b=1.85, sync='start', lo=250, fade=0.1)  # skin over wax

# she leaves, humming, and stops
whoosh(63.37, -15, True, 15)
humming(63.5, STOP, -17, (0.1, 0), 0.2, 0.3)
fx('trolley', 63.4, -19, a=1.9, b=5.3, sync='start', fade=0.4)
fx('trolley', 66.4, -20, a=1.9, b=1.9 + STOP - 66.4, sync='start', fade=0.02)
for k, t in enumerate(T['steps'][:-1]):
    heel(k, t, -14 if t < LIGHT else -19 if t < 69 else -10, 0.08 * (-1) ** k, 0.35 if t < 69 else 0.12)
heel(1, STOP, -8, 0, 0.3)
fx('trolley', STOP + 0.02, -17, a=5.95, b=6.7)
fx('chime', LIGHT, -9, b=2.4, sync='start', lo=200, room=0.2)
hit(LIGHT + 0.02, -10, 1.0)
stamp(65.92)
whoosh(67.3, -22, seed=16)
fx('leather', 67.8, -23, a=0.7, b=1.45)
crack(68.25, -19, 0.8, 0.4)  # his hand
fx('leather', 68.65, -22, 0.4, a=1.95, b=2.5)
whoosh(69.2, -19, True, 17)

# only her head
turn = TURNED - TURN
crack(TURN + 0.01, -13, 0.9)
crack(TURN + 0.39 * turn, -11, 0.8)
crack(TURN + 0.46 * turn, -14, 1.05)
fx('creak2', TURN + 0.68 * turn, -18, a=0.3, b=0.95, rate=0.8, room=0.3)
crack(TURN + 0.8 * turn, -8, 0.7)
crack(TURN + 0.87 * turn, -9, 0.95)
hit(FACE, -7, 1.1)
fx('violin', FACE, -10, a=0.1)

# lipstick
whoosh(76.22, -14, False, 18)
fx('lipstick', 76.95, -8, a=1.3, b=1.62, lo=150, drive=0.6, room=0.12)
fx('lipstick', 77.25, -20, a=0.4, b=1.35, sync='start', lo=300)
crack(77.1, -20, 0.9, -0.3)
crack(78.4, -16, 0.8, -0.3)
heart(76.6, 81.6, (-19, -13), (0.8, 0.45))
whoosh(79.12, -20, seed=19)
fx('breath-ear', 79.25, -18, (0.4, 0.05), a=0.2, b=2.7, sync='start', lo=200, fade=0.3)
crack(79.75, -19, 0.85)
crack(80.55, -15, 0.75)
stretch(80.58, -17)

# the napkin
whoosh(81.77, -17, True, 20)
fx('writing', WRITE - 0.02, -9, (-0.1, 0.1), b=WROTE - WRITE + 0.1, sync='start', lo=250, drive=0.4, fade=0.05)
hit(WROTE + 0.12, -6, 1.3)

# he can see it
whoosh(87.22, -14, False, 21)
fx('intercom', 87.24, -13, a=0.36, b=0.9, sync='start')
hit(87.42, -9, 0.9)
for t, lv in ((87.4, -15), (88.0, -18)):
    fx('glitch', t, lv, a=0.1, b=0.3, sync='start', lo=90, drive=0.6, fade=0.01)
whoosh(88.87, -21, seed=22)
heart(88.95, 90.5, (-16, -15), (0.5, 0.45))
for t in (89.0, 89.42, 90.0):  # your eyes
    click(t, -27, 1.6)

# along the cord
whoosh(90.72, -17, True, 23)
fx('cord', 91.6, -15, (-0.1, 0.1), a=0.3, b=2.6, sync='start', rate=0.85, fade=0.2)
air(93.3, -21, 1.9, (300, 1600), seed=24)
fx('cord', 94.5, -23, a=0.9, b=2.4, sync='start', rate=1.0, fade=0.2)
air(95.8, -20, 1.3, (300, 2000), seed=25)
fx('leather', 97.12, -22, a=0.8, b=1.4)

# he is right there
hit(REVEAL, -3, 1.5)
fx('violin', REVEAL + 0.06, -4, a=0.24)
fx('leather', 98.15, -17, -0.4, a=0.7, b=1.45)
fx('breath-ear', 97.95, -19, -0.5, a=0.3, b=0.95, sync='start', lo=200, fade=0.1)
heart(98.3, 101.0, (-16, -15), (0.6, 0.5))

# him or her
whoosh(101.07, -16, True, 26)
stamp(CUES['trust']['at'] + 0.02, -11)
for t in (102.15, 103.05):  # her finger on the napkin
    click(t, -21, 0.5, -0.2)
stamp(CUES['him']['at'], -12)
stamp(CUES['her']['at'], -12)
crack(103.96, -20, 0.9, -0.4)
crack(105.0, -19, 0.8, -0.4)
stamp(until(CUES['her']) + 0.31, -9)
for t, lv in ((104.2, -23), (104.7, -22), (105.2, -21), (105.55, -19), (105.8, -18)):  # everything on the tray starts to slide
    glass(t, lv, -0.2, 0.95 + 0.1 * np.sin(9 * t))
heart(103.0, SLEEP - 0.1, (-18, -14), (0.55, 0.4))
fx('riser', SLEEP, -9, a=1.2, fade=0.002)
click(108.3, -26, 0.6)  # the tray

# ---------------------------------------------------------------- the plane

# engines: their pitch climbs as the nose goes down, and nobody mentions it. At the end they are level again, for the loop
hum = bed_of('cabin', 0, 14, [(0, -34), (DARK, -34), (4.5, -46), (FLASH, -43), (FLASH + 0.02, -37), (STOP, -37), (STOP + 0.8, -45), (FACE - 0.05, -45), (FACE, -36), (90.7, -36), (92, -34), (HUSH - 0.05, -34), (HUSH, -44), (REVEAL, -44), (REVEAL + 0.03, -37), (SLEEP, -30), (SLEEP + 0.1, -42), (107.5, -34), (END, -34)], rate=[(0, 1), (88.5, 1), (REVEAL, 1.08), (SLEEP, 1.5), (SLEEP + 0.8, 1), (END, 1)])
fall = bed_of('dive', 0, 4.8, [(0, -80), (91, -80), (HUSH - 0.05, -38), (HUSH, -46), (REVEAL, -46), (REVEAL + 0.03, -38), (101.5, -38), (104.7, -30), (SLEEP, -19), (SLEEP + 0.1, -50), (SLEEP + 0.8, -80), (END, -80)], lo=70, rate=[(0, 1), (REVEAL, 1), (SLEEP, 1.35), (END, 1.35)])
rattle = bed_of('trolley', 1.9, 5.3, [(0, -80), (100.5, -80), (102, -42), (104.7, -32), (SLEEP, -22), (SLEEP + 0.05, -80), (END, -80)], lo=250)
captain = [c for c in CUES.values() if c.get('fx') == 'phone']
line = np.zeros(N)  # the loudspeaker hisses while he holds the button down
for c in captain:
    line = np.maximum(line, ramp([(0, 0), (c['at'] - 0.12, 0), (c['at'] - 0.08, 1), (until(c) + 0.1, 1), (until(c) + 0.13, 0), (END, 0)]))
hiss = filt(np.random.default_rng(3).standard_normal(N), 900, 3800)
hiss *= db(-37) * line / hiss.std()

# ---------------------------------------------------------------- the world bends around the words

talk = np.zeros(N)
for c in CUES.values():
    a, b = c['at'], until(c)
    talk = np.maximum(talk, ramp([(0, 0), (max(a - 0.1, 0), 0), (a, 1), (b, 1), (b + 0.35, 0), (END, 0)]))
bed = stereo(music * (1 - (1 - db(-12)) * talk))
bed[:, 1] = np.roll(bed[:, 1], int(0.011 * SR)) * 0.96  # a little width
world = bed + sfx * (1 - (1 - db(-9)) * talk)[:, None] + stereo(hum + hiss + (fall + rattle) * (1 - (1 - db(-6)) * talk))

mix = filt(voice + world, 28)
mix *= ramp([(0, 0), (0.004, 1), (END - 0.004, 1), (END, 0)])[:, None]  # no fade: the video loops

# ---------------------------------------------------------------- master, then check

if '--stems' in sys.argv:
    np.savez(ROOT / 'cache/no-crew-tonight.npz', voice=voice.astype(np.float32), music=bed.astype(np.float32), world=world.astype(np.float32))
out, lufs, peak = finish(mix, Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1][0] != '-' else ROOT / 'cache/no-crew-tonight.wav', 'no-crew-tonight')
bad = clear(CUES, voice, world, {'smiling': 4, 'see1': 4, 'rules': 4, 'three': 4, 'atyou': 4, 'cardsays': 4})  # a scare lands inside these, on purpose
hush, loud = level_of(world, STOP + 1.6, TURN - 0.05), level_of(world, FACE - 0.05, FACE + 0.4)
before, reveal = level_of(world, HUSH + 0.05, REVEAL - 0.12), level_of(world, REVEAL, REVEAL + 0.4)
last, first = level_of(world, END - 0.5, END), level_of(world, 0, 0.1)
print(f'she stands still {hush:.1f} dB, her face {loud:.1f} dB; his eyes open {before:.1f} dB, him {reveal:.1f} dB; loop {last:.1f} into {first:.1f} dB')
assert not bad, f'voice buried in: {bad}'
assert loud - hush > 12, 'the silence before her face is not quiet enough'
assert reveal - before > 12, 'the reveal does not jump'
