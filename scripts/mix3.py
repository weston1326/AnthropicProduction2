#!/usr/bin/env python3
"""Sound mix for video 03. Reads the cue times the picture uses (src/flight/timeline.json) and the takes in audio/.

    python3 scripts/mix3.py [out.wav]     writes the wav and public/audio/no-crew-tonight.mp3, then checks itself
"""
import json
import sys
from pathlib import Path

import numpy as np

from sound import ROOMS, ROOT, SR, TONE, air, clear, click, colour, db, filt, finish, fx, lay, level_of, load, ramp, say, start, stereo, whoosh

T = json.loads((ROOT / 'src/flight/timeline.json').read_text())
CUES = {c['id']: c for c in T['voice']}
END, DING, LIGHT, STOP, REVEAL = (T[k] for k in ('end', 'ding', 'light', 'stop', 'reveal'))
TURN, TURNED = T['turn']
WRITE, WROTE = T['write']
N, voice, sfx = start(END)


def until(c):
    return c['at'] + c['out'] - c['in']


# ---------------------------------------------------------------- voices

# a phone speaker cannot follow some lines down
LIFT = {'poured': 2.5, 'everyone': 0.5, 'all': 1.5, 'atyou': 1, 'so': 1.5, 'nomouth': 1, 'neither': 1, 'draw': 1, 'scream': 1.5, 'see': 1, 'behind': 3, 'him': 1.5, 'three': 1.5, 'two': 1, 'call': 1, 'last': 2, 'ear': -1}
for c in CUES.values():
    kind = c.get('fx')
    x = load(c['src'], '' if kind else TONE)[int(c['in'] * SR) : int(c['out'] * SR)]
    say(colour(x, kind), c['at'], {'phone': -18.5, 'whisper': -18}.get(kind, -17.5) + LIFT.get(c['id'], 0), ROOMS.get(kind))

# ---------------------------------------------------------------- music

x = load('f3-music')
song = filt(x, 38) - 0.45 * filt(x, 38, 110)  # less sub: phones cannot play it, and it eats headroom
music = np.zeros(N)
lay(music, song, 0, DING - 0.02, 55.97, 0, fin=0.004, fout=0.12)  # its last hit opens the video, and stops dead for the ding
lay(music, song, 4.3, 36.6, 0, 0, fin=0.3, fout=1.0)  # swells until she stops, then nothing
lay(music, song, 39.0, END, 37.0, 0, fin=0.05, fout=0.01)  # climbs to the same hit, now on his face
music *= ramp([(0, 1), (4.3, 1), (12, 0.8), (26, 0.8), (30, 0.95), (39, 0.9), (50, 0.75), (56, 0.55), (57.4, 0.5), (57.8, 0.12), (57.95, 0.12), (57.99, 1.25), (60.5, 0.9), (END, 1.4)])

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


# the hook: she is already pouring
hit(0.03, -5, 1.1)
whoosh(0.14, -17, seed=27)
fx('pour', 0.0, -17, 0.1, a=0.28, b=1.9, sync='start', lo=250, fade=0.3)
fx('pour', 1.45, -18, 0.1, a=0.3, b=1.7, sync='start', lo=250, fade=0.5)
stamp(0.7, -14)
stamp(0.94, -12)
whoosh(2.28, -18, seed=1)
fx('pour', 3.06, -16, 0.1, a=2.35, b=3.0, lo=250)
whoosh(3.56, -16, False, 2)

# the captain
fx('chime', DING, -8, b=2.4, sync='start', lo=200, room=0.2)
fx('intercom', 3.74, -19, a=0.36, b=0.9, sync='start')
whoosh(5.25, -24, seed=3)
fx('leather', 5.6, -25, -0.2, a=0.7, b=1.45)

# three rules
whoosh(7.07, -15, True, 4)
stamp(7.2)
glass(7.92, -18, 0.2)
whoosh(9.1, -20, seed=5)
stamp(9.25)
air(10.2, -29, 0.3, (400, 1800), seed=6)
whoosh(11.2, -15, False, 7)
stamp(11.35)
heel(0, 11.62, -19, 0.1, 0.4)
heel(1, 12.12, -21, 0.0, 0.4)
fx('hum', 11.6, -23, (0.2, -0.1), a=0.3, b=4.2, sync='start', lo=250, room=0.5, fade=0.5)
whoosh(13.47, -19, True, 8)
fx('violin', 13.62, -20, rate=0.8)
crack(14.15, -22, 0.9)
crack(14.7, -20, 0.8)

# everyone else
whoosh(15.42, -15, True, 9)
glass(15.78, -17, 0.3)
whoosh(16.25, -25, seed=10)
glass(16.55, -20, -0.2, 0.88)
whoosh(17.1, -23, seed=11)
fx('breathing', 17.1, -25, 0.3, b=1.3, sync='start', fade=0.2)
hit(18.33, -11, 0.6)
fx('violin', 18.34, -15, a=0.1)

# at you
whoosh(19.06, -14, False, 12)
hit(19.24, -11, 1.0)
fx('leather', 19.65, -19, 0.2, a=0.7, b=1.45)
for t, lv, r in ((20.6, -20, 1), (21.0, -18, 0.88), (21.4, -17, 0.8)):  # her head tips over
    crack(t, lv, r)
stamp(21.97)
heart(22.05, 26.0, (-19, -16), (0.72, 0.6))
fx('pillow', 23.2, -15)
fx('blanket', 23.75, -22, a=0.2, b=0.9)
whoosh(24.68, -23, seed=13)
fx('violin', 25.15, -23, rate=0.7)
hit(26.24, -13, 0.7)
fx('cord', 26.93, -13, (-0.1, 0.5), a=0.95, b=1.8, sync='start', lo=250, fade=0.1)  # skin over wax
whoosh(28.2, -15, True, 14)

# she leaves, humming, and stops
fx('hum', 28.45, -17, (0.1, 0), a=0.3, b=0.3 + STOP - 28.45, sync='start', lo=250, room=0.2, fade=0.02)
fx('trolley', 28.35, -19, a=1.9, b=5.3, sync='start', fade=0.4)
fx('trolley', 31.35, -20, a=1.9, b=1.9 + STOP - 31.35, sync='start', fade=0.02)
for k, t in enumerate(T['steps'][:-1]):
    heel(k, t, -14 if t < LIGHT else -19 if t < 33.4 else -10, 0.08 * (-1) ** k, 0.35 if t < 33.4 else 0.12)
heel(1, STOP, -8, 0, 0.3)
fx('trolley', STOP + 0.02, -17, a=5.95, b=6.7)
fx('chime', LIGHT, -7, b=2.4, sync='start', lo=200, room=0.2)
hit(LIGHT + 0.02, -10, 1.0)
stamp(30.86)
whoosh(32.0, -22, seed=15)
crack(32.45, -19, 0.8, 0.4)
fx('leather', 32.75, -23, 0.4, a=1.95, b=2.5)
whoosh(33.46, -19, True, 16)

# only her head
turn = TURNED - TURN
crack(TURN + 0.01, -13, 0.9)
crack(TURN + 0.36 * turn, -11, 0.8)
crack(TURN + 0.44 * turn, -14, 1.05)
fx('creak2', TURN + 0.8 * turn, -17, a=0.3, b=0.95, rate=0.8, room=0.3)
crack(TURN + 0.76 * turn, -8, 0.7)
crack(TURN + 0.86 * turn, -9, 0.95)
hit(TURNED - 0.02, -7, 1.1)
fx('violin', TURNED - 0.02, -10, a=0.1)

# lipstick
whoosh(39.27, -14, False, 17)
fx('lipstick', 39.95, -8, a=1.3, b=1.62, lo=150, drive=0.6, room=0.12)
click(40.45, -21, 0.7, 0.2)
fx('lipstick', 40.35, -21, a=0.4, b=1.35, sync='start', lo=300)
heart(39.75, 45.9, (-19, -13), (0.8, 0.42))
whoosh(42.2, -21, seed=18)
fx('breath-ear', 43.0, -18, (0.4, 0.05), a=0.2, b=2.7, sync='start', lo=200, fade=0.3)
whoosh(45.62, -20, seed=19)

# the napkin
whoosh(45.95, -19, True, 20)
fx('writing', WRITE - 0.02, -13, (-0.1, 0.1), b=WROTE - WRITE + 0.1, sync='start', lo=250, drive=0.4, fade=0.05)
hit(WROTE + 0.12, -11, 1.3)

# he can see it
whoosh(50.15, -14, False, 21)
fx('intercom', 50.2, -13, a=0.36, b=0.9, sync='start')
hit(50.42, -9, 0.9)
for t, lv in ((50.4, -15), (51.0, -18)):
    fx('glitch', t, lv, a=0.1, b=0.3, sync='start', lo=90, drive=0.6, fade=0.01)
whoosh(51.6, -21, seed=22)
heart(51.75, 53.2, (-16, -15), (0.5, 0.45))
for t in (51.72, 52.1, 52.6):  # your eyes
    click(t, -27, 1.6)

# along the cord
whoosh(53.26, -17, True, 23)
fx('cord', 53.95, -15, (-0.1, 0.1), a=0.3, b=2.6, sync='start', rate=0.85, fade=0.2)
air(54.3, -19, 0.8, (300, 1600), seed=24)
fx('cord', 56.35, -22, a=0.9, b=2.4, sync='start', rate=1.15, fade=0.2)
air(56.95, -18, 0.9, (300, 2000), seed=25)
fx('leather', 57.62, -22, a=0.8, b=1.4)

# he is right there
hit(REVEAL, -3, 1.5)
fx('violin', REVEAL + 0.06, -4, a=0.24)
fx('leather', 58.5, -17, -0.4, a=0.7, b=1.45)
fx('breath-ear', 58.42, -19, -0.5, a=0.3, b=0.95, sync='start', lo=200, fade=0.1)
heart(58.7, 60.6, (-16, -15), (0.6, 0.5))

# him or her
whoosh(60.57, -16, True, 26)
stamp(60.92, -11)
for k in (61.65, 62.55):  # her finger on the napkin
    click(k, -21, 0.5, -0.2)
stamp(CUES['him']['at'], -12)
stamp(CUES['her']['at'], -12)
stamp(until(CUES['her']) + 0.31, -9)
for t, lv in ((64.9, -23), (65.45, -22), (66.3, -21), (66.95, -19), (67.35, -18)):  # everything on the tray starts to slide
    glass(t, lv, -0.2, 0.95 + 0.1 * np.sin(9 * t))
heart(64.5, END - 0.1, (-18, -14), (0.55, 0.4))
fx('riser', END, -9, a=1.2, fade=0.002)

# ---------------------------------------------------------------- the plane

# engines: their pitch climbs as the nose goes down, and nobody mentions it
hum = bed_of('cabin', 0, 14, [(0, -37), (34.4, -37), (35.2, -45), (TURNED - 0.05, -45), (TURNED, -36), (53.3, -36), (54, -34), (57.4, -34), (57.8, -44), (57.98, -44), (58.02, -37), (END, -30)], rate=[(0, 1), (50, 1), (58, 1.08), (END, 1.5)])
fall = bed_of('dive', 0, 4.8, [(0, -80), (54, -80), (58.2, -38), (62, -32), (END, -20)], lo=70, rate=[(0, 1), (58, 1), (END, 1.35)])
rattle = bed_of('trolley', 1.9, 5.3, [(0, -80), (60.6, -80), (62, -36), (END, -23)], lo=250)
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
mix *= ramp([(0, 1), (END - 0.004, 1), (END, 0)])[:, None]  # no fade: the video loops

# ---------------------------------------------------------------- master, then check

if '--stems' in sys.argv:
    np.savez(ROOT / 'cache/no-crew-tonight.npz', voice=voice.astype(np.float32), music=bed.astype(np.float32), world=world.astype(np.float32))
out, lufs, peak = finish(mix, Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1][0] != '-' else ROOT / 'cache/no-crew-tonight.wav', 'no-crew-tonight')
last = CUES['behind']  # its final breath runs into the hit, on purpose
bad = clear({**CUES, 'behind': {**last, 'out': last['out'] - (until(last) - REVEAL)}}, voice, world)
hush, loud = level_of(world, 35.4, 36.1), level_of(world, TURNED - 0.05, TURNED + 0.4)
before, reveal = level_of(world, 57.5, 57.85), level_of(world, REVEAL, REVEAL + 0.4)
print(f'she stands still {hush:.1f} dB, her face {loud:.1f} dB; along the cord {before:.1f} dB, him {reveal:.1f} dB')
assert not bad, f'voice buried in: {bad}'
assert loud - hush > 12, 'the silence before her face is not quiet enough'
assert reveal - before > 12, 'the reveal does not jump'
