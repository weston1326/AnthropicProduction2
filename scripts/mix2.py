#!/usr/bin/env python3
"""Sound mix for video 02. Reads the cue times the picture uses (src/night2/timeline.json) and the takes in audio/.

    python3 scripts/mix2.py [out.wav]     writes the wav and public/audio/dad-came-home-twice.mp3, then checks itself
"""
import json
import sys
from pathlib import Path

import numpy as np

from sound import ROOMS, ROOT, SR, TONE, air, clear, click, colour, db, filt, finish, fx, lay, level_of, load, ramp, say, start, stereo, whoosh

T = json.loads((ROOT / 'src/night2/timeline.json').read_text())
CUES = {c['id']: c for c in T['voice']}
END = T['end']
HOLD, GASP = T['hold']
N, voice, sfx = start(END)

# ---------------------------------------------------------------- voices

# Brian drops low on some lines, and a phone speaker cannot follow him there
LIFT = {'hook': 1.5, 'nine': 1.5, 'midnight': 1.5, 'both': 2, 'deaf': 1, 'noglasses': 1, 'hold': 1.5, 'listening': 1, 'notyet1': -1, 'notyet2': -1, 'gone': 0.5, 'hears': 1.5, 'yours': 1.5, 'heard': 1.5, 'hasvoice': 0.5, 'which': 2}
for c in CUES.values():
    kind = c.get('fx')
    x = load(c['src'], '' if kind else TONE)[int(c['in'] * SR) : int(c['out'] * SR)]
    level = {'phone': -19, 'whisper': -18}.get(kind, -19) + LIFT.get(c['id'], 0)
    say(colour(x, kind), c['at'], level, ROOMS.get(kind))

# ---------------------------------------------------------------- music


def song(name):
    x = load(name)
    return filt(x, 38) - 0.45 * filt(x, 38, 110)  # less sub: phones cannot play it, and it eats headroom


box, rise = song('n2-music'), song('n2-tension')
music = np.zeros(N)
AHEAD = 2.4  # puts its slow pulse on "Not Dad", the pillow, the feet that stop and the gasp, and ends the music box as they stop
lay(music, box, 0, 3.3, AHEAD, 0, fin=0.01, fout=0.02)
lay(music, box, 3.3, 4.6, 2.1 + AHEAD, 1, rate=0.79, fout=0.04)  # midnight: the bar from nine o'clock again, too slow
lay(music, box, 4.6, END, 4.6 + AHEAD, 0, fin=0.03, fout=0.01)
lay(music, rise, 44.6, END, 28.45, 3, fin=1.2, fout=0.01)  # climbs to the turn of the head, then to the turn in the hallway
music *= ramp([(0, 1.5), (29.6, 1.5), (31, 1), (43.6, 1), (44.6, 0.8), (50.05, 0.8), (50.3, 0.45), (52.2, 0.45), (52.6, 0.8), (54.6, 0.8), (55, 0.4), (56.3, 0.4), (56.5, 0.8), (58, 0.8), (61.35, 1), (61.5, 0.6), (END, 0.8)])

# ---------------------------------------------------------------- effects


def step(k, t, level, hi=2500, room=0.2, pan=0.0, rate=1.0):
    fx(f'step{k % 4 + 1}', t, level, pan, hi=hi, drive=1.1, room=room, rate=rate)


def hit(t, level, tail=1.3):
    """An impact with enough overtones for a phone to play it."""
    fx('impact', t, level, b=tail, drive=4, fade=tail * 0.6)


def stamp(t, level=-15):
    """Something printed on the screen."""
    fx('step2', t, level, drive=1.2, lo=90, b=0.35)
    click(t, level - 4, 0.6)


# the hook, and the end of the last loop
hit(0.03, -4, 1.1)
fx('kid-breath', 0.55, -21, a=0.2, b=1.6)
stamp(1.2, -11)
whoosh(1.28, -19, seed=1)

# nine, midnight
whoosh(2.12, -15, True, 2)
fx('bells', 2.35, -22, -0.3)
fx('bells', 2.9, -26, 0.3, rate=1.08)
fx('frontdoor', 2.35, -25, 0.3, a=0.1, b=1.0, sync='start')
fx('glitch', 3.3, -15, a=0.1, b=0.36, sync='start', lo=90, drive=0.6, fade=0.01)
hit(3.32, -11, 1.0)
air(3.95, -24, 1.5, (180, 700), seed=3)
for t, a, b in ((4.62, 0.3, 0.75), (5.12, 0.75, 1.15), (5.62, 1.15, 1.6)):
    fx('snow', t, -22, -0.2, a=a, b=b, room=0.15)
    step(1, t, -25)
fx('frontdoor', 5.75, -25, 0.2, a=1.0, b=2.4, room=0.2)
hit(5.96, -12, 0.7)
click(5.98, -18, 0.8, 0.2, 0.25)
step(2, 6.12, -17, pan=-0.3)

# 3:14
whoosh(6.42, -15, False, 4)
fx('bulb', 6.5, -25, a=0.2, b=0.75, sync='start')
for k, t in enumerate(T['steps']):
    step(k, t, -18 + 1.3 * k, 1200 + 400 * k, 0.4, -0.5 + 0.12 * k)
    fx('creak2', t + 0.05, -30 + k, -0.4 + 0.1 * k, a=0.3 + 0.3 * k, b=0.6 + 0.3 * k, room=0.3)
whoosh(8.36, -20, seed=5)
fx('paper', 8.55, -19, 0.1)
whoosh(10.8, -22, seed=6)
fx('springs', 11.6, -15, room=0.12)  # he sat down
fx('creak', 11.75, -24, a=0.4, b=1.3, room=0.2)
whoosh(12.27, -18, True, 7)
air(13.45, -20, 0.4, (400, 1800), seed=8)
fx('violin', 13.62, -19, rate=0.82)
hit(13.6, -13, 1.0)
whoosh(14.57, -20, seed=9)
for t in (14.98, 15.3):
    fx('glitch', t, -24, a=0.1, b=0.2, sync='start', lo=200, fade=0.01)
    click(t, -24, 1.4)

# the phone hears for you
click(17.05, -24, 1.5, 0, 0)
fx('buzz', 18.52, -19, b=0.22, drive=0.7, sync='start', fade=0.08)
stamp(19.56)
whoosh(20.45, -21, seed=10)
whoosh(22.12, -16, False, 11)
stamp(22.36)
fx('creak', 22.75, -23, 0.2, a=0.3, b=1.4, rate=0.9, room=0.2)
for t, r in ((23.12, 1), (23.45, 0.88)):  # his neck, as the head tips over
    fx('joints', t, -19, 0.1, a=1.15, b=1.45, rate=r, lo=150, room=0.3, sync='start')
whoosh(24.16, -17, True, 12)
fx('blanket', 24.55, -10, (0.3, -0.3))
hit(24.74, -15, 0.8)
whoosh(25.32, -20, seed=13)
fx('pillow', T['pillow'] + 0.01, -9, drive=0.8)
hit(T['pillow'] + 0.02, -13, 0.7)

# too loud
fx('buzz', 26.52, -17, b=0.3, drive=0.7, sync='start', fade=0.1)
stamp(26.76)
fx('kid-breath', 26.25, -14, a=0.2, b=4.1, sync='start', fade=0.25)
for k, t in enumerate((27.3, 27.9, 28.42)):  # walking off, and then not
    step(k, t, -21 - k, 900, 0.45, 0.1 - 0.15 * k)
fx('creak2', 29.35, -20, -0.35, a=0.3, b=0.95, rate=0.85, room=0.3)
step(3, 29.62, -18, 1600, 0.3, -0.3)
fx('inhale', 30.16, -17, b=0.62, sync='peak', fade=0.1)

# holding it: the whole world is a heart and a mattress
t = HOLD + 0.35
while t < GASP - 0.1:
    if not 49.6 < t < 50.5:
        fx('heart', t, float(np.interp(t, (30, 36, 44, 49, 53.7), (-23, -19, -19, -16, -11))), a=0.18, b=0.62, sync='start', drive=5, rate=1.2)
    t += float(np.interp(t, (30, 41, 49, 53.7), (1.25, 1.05, 0.8, 0.45)))
for k, t in enumerate((31.0, 31.62, 32.1)):
    step(k, t, -18 + 2 * k, 1500 + 700 * k, 0.2, 0.1)
fx('creak2', 33.0, -31, 0.1, a=1.2, b=1.8, rate=0.7, room=0.3)
fx('creak2', 34.05, -26, 0.1, a=0.2, b=0.7, room=0.2)  # one foot, then the other
fx('springs', 34.3, -13, a=0.15, b=1.0, room=0.12)
fx('springs', 34.74, -11, a=0.15, b=1.6, rate=0.9, room=0.12)
for k in range(4):  # fingers land on the wood
    click(35.0 + k * 0.07, -17 - k, 0.5, 0.25, 0.1)
hit(35.87, -20, 0.9)
fx('creak2', 38.6, -24, a=0.3, b=1.6, rate=0.62, room=0.25)
fx('springs', 38.05, -25, a=0.5, b=1.4, rate=0.8, room=0.15)
fx('joints', 39.65, -20, 0.1, a=1.15, b=1.45, rate=0.8, lo=150, room=0.3, sync='start')
fx('springs', 40.95, -17, a=0.15, b=1.0, room=0.12)
whoosh(41.22, -19, False, 14)
for k, t in enumerate(T['leave']):
    step(k, t, -15 - 1.8 * k, 2600 - 550 * k, 0.25 + 0.12 * k, -0.15 * k)
fx('creak', 42.75, -21, -0.5, a=0.3, b=1.2, room=0.4)
hit(T['shut'] + 0.01, -10, 1.2)
click(T['shut'] + 0.03, -17, 0.8, -0.4, 0.35)

# somebody else is breathing
whoosh(44.27, -23, seed=15)
for k in range(4):
    click(44.3 + 0.2 * k, -31, 1.6, 0, 0)
fx('buzz', 45.35, -13, b=0.3, drive=0.7, sync='start', fade=0.1)
hit(45.37, -14, 0.9)
fx('breathing', 45.5, -21, (0.7, 0.6), sync='start', rate=0.88, fade=0.4)
fx('glass', 47.42, -27, 0.6, a=0.6, b=1.1, lo=300)
fx('creak2', 48.5, -28, 0.2, a=1.2, b=2.1, rate=0.7, room=0.2)
fx('breathing', 48.9, -17, (0.6, 0.0), sync='start', rate=0.88, b=3.4, fade=0.6)
fx('riser', 49.92, -16, a=1.7, fade=0.004)
hit(49.94, -6, 1.1)
fx('violin', 49.94, -9, a=0.2)
whoosh(52.32, -22, seed=16)

# you breathe
fx('gasp', GASP + 0.05, -8)
hit(GASP + 0.04, -9, 0.9)
air(54.2, -19, 0.9, (300, 2200), seed=17)
whoosh(54.52, -15, True, 18)
for t, lv, r in ((55.24, -23, 1), (55.42, -21, 0.88), (55.6, -23, 1.05)):  # he heard it
    fx('joints', t, lv, a=1.15, b=1.45, rate=r, lo=150, room=0.5, sync='start')
step(1, 56.05, -20, 1200, 0.5)
whoosh(56.46, -14, False, 19)
fx('creak', 56.55, -16, -0.3, a=0.4, b=1.0, rate=1.5)
hit(56.56, -7, 0.9)
for k, t in enumerate(T['back']):
    step(k, t, -14 + 1.5 * k, 3500, 0.12, -0.2 + 0.07 * k)
whoosh(57.97, -15, False, 20)
for t in np.arange(57.9, 61.2, 0.44):
    fx('heart', t, -16, a=0.18, b=0.62, sync='start', drive=5, rate=1.3)
whoosh(59.72, -15, True, 21)
fx('springs', 59.95, -21, a=0.15, b=1.2, room=0.12)

# which one
hit(61.42, -9, 1.6)
stamp(62.96, -11)
stamp(63.06, -17)
stamp(63.21, -17)
for t in (62.5, 62.95, 63.4):  # three blinks. Last night that was the code for HIDE.
    click(t, -23, 0.94, 0.5)
    click(t + 0.12, -23, 1.06, 0.5)
fx('joints', 65.3, -15, a=1.15, b=1.45, rate=0.85, lo=150, sync='start')
fx('riser', END, -11, a=1.4, fade=0.002)

# ---------------------------------------------------------------- the world bends around the words

talk = np.zeros(N)
for c in CUES.values():
    a, b = c['at'], c['at'] + c['out'] - c['in']
    talk = np.maximum(talk, ramp([(0, 0), (a - 0.1, 0), (a, 1), (b, 1), (b + 0.35, 0), (END, 0)]))
bed = stereo(music * (1 - (1 - db(-10)) * talk))
bed[:, 1] = np.roll(bed[:, 1], int(0.011 * SR)) * 0.96  # a little width
room = np.resize(load('room'), N)
room = stereo(filt(room, 60) / np.sqrt((room**2).mean()) * ramp([(0, db(-45)), (30, db(-45)), (30.6, db(-50)), (END, db(-47))]))
world = bed + sfx * (1 - (1 - db(-7)) * talk)[:, None] + room

# "You're deaf": you hear what he hears, until the phone comes up
gone = ramp([(0, 0), (15.9, 0), (16.05, 1), (16.98, 1), (17.3, 0), (END, 0)])[:, None]
world = world * (1 - gone) + filt(world, hi=170) * 0.6 * gone
world += stereo(np.sin(2 * np.pi * 5200 * np.arange(N) / SR) * ramp([(0, 0), (15.95, 0), (16.1, db(-39)), (16.7, db(-44)), (17.1, 0), (END, 0)]))
# holding your breath shuts most of the room out
under = ramp([(0, 0), (HOLD, 0), (HOLD + 0.5, 0.55), (41, 0.55), (41.6, 0), (END, 0)])[:, None]
world = world * (1 - under) + filt(world, hi=700) * under

mix = filt(voice + world, 28)
mix *= ramp([(0, 1), (END - 0.004, 1), (END, 0)])[:, None]  # no fade: the video loops

# ---------------------------------------------------------------- master, then check

if '--stems' in sys.argv:
    np.savez(ROOT / 'cache/dad-came-home-twice.npz', voice=voice.astype(np.float32), music=bed.astype(np.float32), world=world.astype(np.float32))
out, lufs, peak = finish(mix, Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1][0] != '-' else ROOT / 'cache/dad-came-home-twice.wav', 'dad-came-home-twice')
bad = clear(CUES, voice, world)
hush, loud = level_of(out, 36.8, 37.8), level_of(out, 53.7, 54.2)
print(f'the held breath {hush:.1f} dB, the gasp {loud:.1f} dB')
assert not bad, f'voice buried in: {bad}'
assert loud - hush > 12, 'the held breath is not quiet enough to make the gasp jump'
