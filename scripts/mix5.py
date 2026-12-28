#!/usr/bin/env python3
"""Sound mix for video 05. Reads the cue times the picture uses (src/basement/timeline.json) and the takes in audio/.

    python3 scripts/mix5.py [out.wav]     writes the wav and public/audio/no-basement.mp3, then checks itself
"""
import json
import sys
from pathlib import Path

import numpy as np

from sound import ROOMS, ROOT, SR, TONE, air, clear, click, colour, db, env, filt, finish, fx, lay, level_of, load, ramp, say, start, stereo, whoosh

T = json.loads((ROOT / 'src/basement/timeline.json').read_text())
CUES = {c['id']: c for c in T['voice']}
END, BLINK, BOLT, LAMPOFF, NOTIF, FREEZE, BACK, FOURTH, LOWER = (T[k] for k in ('end', 'blink', 'bolt', 'lampoff', 'notif', 'freeze', 'back', 'fourth', 'lower'))
STEP, STEPBACK = T['steps']
SIT = 20.52  # the camera's own light comes on, and the chair is not empty
GAP = 31.3  # through the crack in the floor
SNAP = 33.5  # it finds the camera
OUT, IN = T['dark']  # the light over the rules goes out and comes back
HUSH, BEHIND = 65.97, 66.55  # everything stops, and then the bedroom camera
NEAR, STREET = 68.95, 69.65  # its fingers, and the window from outside
N, voice, sfx = start(END)


def until(c):
    return c['at'] + c['out'] - c['in']


def phone(x):
    return 10 * np.log10((filt(x, 300, 4000) ** 2).mean() / (x**2).mean())


# ---------------------------------------------------------------- voices

for c in CUES.values():
    kind = c.get('fx')
    x = colour(load(c['src'], '' if kind else TONE)[int(c['in'] * SR) : int(c['out'] * SR)], kind)
    lift = np.clip(-3 - phone(x), 0, 3) + 1.5 * (c['id'] == 'moves')  # a phone speaker cannot follow a line that is all chest
    say(x, c['at'], (-18.5 if kind else -17.5) + lift, ROOMS.get(kind))

# ---------------------------------------------------------------- music

x = load('f4-music')
song = 1.6 * (filt(x, 38) - 0.6 * filt(x, 38, 110))  # less sub: phones cannot play it, and it eats headroom
# In the song a chord falls every 8 seconds and swells for 2.3 more. Laid so that the swell breaks off on a cut.
SWELL = 2.32
music = np.zeros(N)
for t, src, gain, fout in (
    (0.0, 64.02, -4, 1.0),  # breaks off as you turn away from the window
    (4.9, 16.02, -1, 0.5),
    (13.42, 56.02, -1, 0.02),
    (18.2, 40.02, 0, 0.02),  # four cameras; breaks off when the light comes on
    (SIT, 72.02, -4, 0.6),
    (BACK, 24.0, 0, 1.0),
    (38.78, 48.04, -5, 0.02),
    (42.45, 8.02, -3, 0.8),
    (48.15 - SWELL, 32.0, 0, 0.02),
    (OUT - SWELL, 64.02, -4, 0.01),  # breaks off with the light
    (IN, 24.0, 2, 1.2),
    (BEHIND, 80.02, -7, 0.02),
    (STREET, 0.02, 0, 2.0),
    (73.0, 24.0, -2, 1.5),
):
    lay(music, song, t, min(t + (SWELL if fout < 0.1 else 3.6), END), src, gain, fin=0.003, fout=fout)
for t, gain in ((10.95, 0), (63.05, 2), (END, 4)):  # a chord played backwards, into the next cut
    lay(music, song, t - 2.05, t, 20.4, gain, fin=0.4, fout=0.01)
lay(music, song, 24.9, GAP - 0.1, 95.45 - (GAP - 0.1 - 24.9), -1, fin=1.8, fout=0.01)  # climbs while it follows you, and stops at the crack
music *= ramp([(0, 1), (24.9, 1), (25, 0.35), (GAP, 1.1), (GAP + 0.01, 1), (END, 1)])


def smear(points, win=1.3):
    """The same chords without attack or breath: windows of the song with their phases shuffled. `points` maps film time to song time."""
    n = int(win * SR)
    w = np.hanning(n)
    rng = np.random.default_rng(5)
    out = np.zeros(N + n)
    for i in range(0, N, n // 4):
        s = int(np.interp(i / SR, *zip(*points)) * SR)
        f = np.abs(np.fft.rfft(song[s : s + n] * w))
        out[i : i + n] += np.fft.irfft(f / np.sqrt((f**2).mean()) * np.exp(2j * np.pi * rng.random(len(f))), n) * w
    return out[:N] / np.sqrt((out**2).mean())


# never quite silent, except where it is meant to be; brighter as the night goes on
pad = smear([(0, 65), (9, 18), (13, 57), (24, 74), (GAP, 91), (36, 25), (50, 58), (60, 82), (66, 92), (70, 2), (END, 66)])
pad *= db(ramp([(0, -34), (2.7, -36), (4.9, -33), (9, -32), (10.9, -36), (13.8, -36), (14, -31), (19, -32), (SIT, -30), (24.9, -33), (GAP - 0.1, -26), (GAP, -40), (SNAP - 0.2, -33), (SNAP, -30), (FREEZE, -30), (FREEZE + 0.01, -80), (BACK, -80), (BACK + 0.3, -33), (41, -31), (48, -31), (OUT, -31), (OUT + 0.01, -80), (IN, -80), (IN + 0.2, -36), (55.5, -40), (58.7, -70), (FOURTH + 0.3, -70), (FOURTH + 1.2, -36), (63, -32), (HUSH, -26), (HUSH + 0.01, -80), (BEHIND, -80), (BEHIND + 0.02, -28), (NEAR, -26), (STREET, -24), (STREET + 0.02, -36), (END, -32)]))

# ---------------------------------------------------------------- effects


def hit(t, level, tail=1.3):
    """An impact with enough overtones for a phone to play it."""
    fx('impact', t, level, b=tail, drive=4, fade=tail * 0.6)


def stamp(t, level=-15):
    """Something printed on the screen."""
    fx('step2', t, level, drive=1.2, lo=90, b=0.35)
    click(t, level - 4, 0.6)


def crack(t, level, rate=1.0, pan=0.0):
    """Bones."""
    fx('joints', t, level, pan, a=1.15, b=1.45, rate=rate, lo=150, room=0.3, sync='start')


def glitch(t, level, long=0.25):
    fx('glitch', t, level, a=0.1, b=0.1 + long, sync='start', lo=90, drive=0.6, fade=0.01)


def board(t, level, k=0, hi=None, room=0.15, rate=1.0, pan=0.0):
    """Weight on an old floor."""
    a, b = ((0.75, 1.5), (0.6, 1.3))[k % 2]
    fx(('board1', 'board2')[k % 2], t, level, pan, a=a, b=b, rate=rate, hi=hi, drive=2.5, room=room, fade=0.3)


def lamp(t, level, rate=1.0, room=0.35):
    fx('lights', t, level, a=0.72, b=1.5, rate=rate, lo=45, drive=1, room=room)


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
    f = int(0.3 * SR)  # the end fades into the start
    x = np.concatenate([x[:f] * np.linspace(0, 1, f) + x[-f:] * np.linspace(1, 0, f), x[f:-f]])
    gain = db(ramp(points)) * (ramp(points) > -70)
    return np.resize(x, N) / np.sqrt((x**2).mean()) * gain


# somebody is already inside
hit(0.03, -3, 1.5)
fx('violin', until(CUES['window']) + 0.02, -9, a=0.12, b=0.75, sync='start', fade=0.25)
hit(until(CUES['window']) + 0.04, -6)
air(1.45, -22, 0.6, seed=1)
whoosh(2.72, -15, True, 1)
click(BLINK, -27, 1.6)
whoosh(3.62, -15, False, 2)
fx('blanket', 3.85, -24, -0.3, a=0.2, b=0.9)  # the curtain is still moving
fx('violin', 3.75, -23, rate=0.6)

# home
whoosh(4.92, -15, True, 3)
fx('deadbolt', BOLT, -10, 0.1, a=0.3, room=0.35)
board(5.98, -23, 1, 900, 0.3, 0.8, 0.6)  # whoever stood in the doorway does not any more
fx('step3', 6.0, -24, -0.2, room=0.3)
fx('tie', 6.42, -23, 0.1)
click(6.36, -21, 1.4, 0.1)
whoosh(7.02, -17, False, 4)
fx('springs', 7.2, -24, -0.3, a=0.35, b=1.0)
click(LAMPOFF, -13, 0.8, 0.3)
fx('springs', 8.62, -20, -0.3, a=1.2, b=1.9)
fx('blanket', 8.85, -24, -0.3, a=0.2, b=0.9)
fx('violin', 8.78, -19, rate=0.5)  # eyes, under the bed
fx('breath-ear', 9.1, -25, a=0.8, b=2.0, rate=0.7, lo=120)

# motion detected
for t in T['buzz']:
    fx('buzz', t, -13, b=0.5, sync='start', drive=1.2, fade=0.08)
    fx('glass', t + 0.1, -29, 0.2, a=0.55, b=0.9, rate=1.5, lo=900)
whoosh(10.12, -18, False, 5)
fx('inhale', 10.3, -20, rate=1.1)
fx('alert', 10.6, -17, a=0.33, b=1.0, sync='start', lo=150)
whoosh(10.92, -16, True, 6)
stamp(13.42, -14)
hit(13.78, -5)
air(14.15, -21, 0.4, seed=7)
heart(14.15, 15.8, (-20, -18), (0.8, 0.7))

# three cameras, and one more
whoosh(15.92, -15, False, 8)
for k, t in enumerate((16.1, 16.45, 16.8)):
    click(t, -18 + k, 1.1 + 0.06 * k)
glitch(18.18, -11, 0.35)
hit(18.22, -5)
whoosh(19.17, -17, True, 9)

# the chair
hit(19.2, -12, 1.0)
click(SIT - 0.06, -14, 0.5)
glitch(SIT - 0.03, -18)
fx('violin', SIT + 0.02, -8, a=0.1)
hit(SIT + 0.02, -5, 1.4)
air(22.32, -20, 0.4, seed=10)
fx('chaircreak', 21.7, -24, a=1.25, b=2.3, sync='start', lo=200, room=0.4)

# one step
whoosh(23.57, -17, False, 11)
board(STEP, -7, 0)
crack(STEP + 0.14, -9, 0.8)
fx('violin', STEP + 0.17, -13, rate=0.85, a=0.1)
heart(25.0, 29.4, (-20, -16), (0.85, 0.65))
whoosh(26.62, -18, True, 12)
board(STEPBACK, -9, 0, 700, 0.5, 0.85, 0.3)  # heard from below
fx('snow', STEPBACK + 0.25, -30, 0.3, b=0.8, lo=500, room=0.4)  # dust
fx('chaircreak', 28.35, -13, (0, 0.3), a=1.25, b=2.3, lo=200, rate=0.85, room=0.4)
crack(28.55, -17, 0.75, 0.2)

# its ceiling
air(30.2, -23, 1.8, (200, 900), seed=13)
fx('riser', GAP - 0.08, -13, a=1.4, fade=0.002)
air(GAP - 0.12, -13, 0.5, (400, 2600), seed=14)
fx('impact', GAP + 0.02, -7, b=1.6, rate=0.6, drive=4, room=0.5, fade=1.0)
crack(31.6, -16, 1.2)  # its pupils
heart(31.5, 33.2, (-15, -14), (0.6, 0.55))
fx('breath-ear', 32.5, -21, a=0.3, b=1.6, sync='start', rate=0.72, lo=120, room=0.4, fade=0.2)
click(32.55, -26, 1.2)

# the feed
whoosh(33.22, -16, False, 15)
crack(SNAP - 0.02, -7, 0.8)
fx('violin', SNAP, -6, a=0.12, b=0.12 + FREEZE - SNAP, sync='start', fade=0.004)
hit(SNAP, -6, 0.5)
glitch(FREEZE, -11, 0.12)
for k in range(9):  # the same tenth of a second, again and again
    glitch(FREEZE + 0.15 + 0.15 * k, -27 + 0.7 * k, 0.05)
click(35.16, -14, 0.5)
glitch(BACK - 0.01, -11, 0.3)
hit(BACK + 0.02, -9)
fx('creak', 35.95, -14, -0.4, a=0.7, b=1.7, lo=150, room=0.4)  # the ladder
board(36.12, -14, 1, 900, 0.4, 0.8, -0.4)
fx('hatch', 36.42, -12, -0.4, a=1.6, b=2.5, drive=1, room=0.4)
fx('chaircreak', 36.72, -16, 0.2, a=1.25, b=2.3, lo=200, room=0.4)
fx('chaircreak', 37.5, -21, 0.2, a=1.25, b=2.0, lo=200, room=0.4)
whoosh(38.8, -16, True, 16)
hit(38.86, -10)
whoosh(40.05, -19, False, 17)
stamp(40.08, -12)

# rules about you
whoosh(41.12, -17, True, 18)
for t, a in ((41.3, 0.7), (41.75, 1.15), (42.1, 1.6)):
    fx('scratch', t, -18, a=a, b=a + 0.35, lo=300, room=0.2)
whoosh(42.42, -15, False, 19)
stamp(CUES['one']['at'] + 0.02)
for k, t in enumerate(T['rule1']):  # yours, and right under it, its
    board(t, -9, k, pan=0.1)
    fx('step3', t + 0.035, -9, b=0.6, rate=0.62, hi=900, drive=3, room=0.7, fade=0.3)
whoosh(45.32, -15, True, 20)
stamp(CUES['two']['at'] + 0.02)
whoosh(48.17, -14, False, 21)
fx('glitch', 48.12, -19, a=0.1, b=0.35, sync='start', lo=90)
for k, t in enumerate((48.25, 48.85, 49.45)):  # you, on the wet path, through the glass
    fx(('step1', 'step2')[k % 2], t, -20, 0.2, hi=1400, room=0.2)
fx('violin', 49.42, -14, rate=0.8, a=0.1)
fx('blanket', 49.75, -18, -0.4, a=0.2, b=0.9)
whoosh(50.42, -15, True, 22)
stamp(CUES['threeth']['at'] + 0.02)
lamp(OUT, -11, 0.9)
for t, a in ((0.17, 0.75), (0.29, 1.2), (0.42, 1.6)):  # in the dark, somebody crosses it out
    fx('scratch', OUT + t, -15, a=a, b=a + 0.16, lo=250, drive=1, fade=0.02)
lamp(IN, -10, 1.1)
hit(IN + 0.02, -2, 1.4)

# you test it
whoosh(55.12, -18, False, 23)
fx('breath-ear', 55.5, -27, a=0.3, b=1.4, sync='start', lo=250, fade=0.2)
whoosh(56.32, -19, True, 24)
board(56.36, -17, 1)
for k, t in enumerate(T['test']):
    board(t, -9, k, pan=0.1 * k)
board(FOURTH, -2, 0, rate=0.84, room=0.4, pan=-0.35)
fx('impact', FOURTH + 0.02, -11, b=1.2, rate=0.7, drive=3, room=0.5, fade=0.8)
heart(FOURTH + 0.9, 63.0, (-21, -13), (0.8, 0.5))
fx('gasp', 62.56, -17)
air(62.52, -20, 0.3, seed=25)

# and one more camera
whoosh(63.07, -16, True, 26)
fx('alert', 62.86, -17, a=0.33, b=1.0, sync='start', lo=150)
stamp(65.67, -12)
hit(BEHIND + 0.01, 0, 1.6)
fx('violin', BEHIND, -3, a=0.12, b=0.6, sync='start', fade=0.25)
glitch(BEHIND, -12)
fx('blanket', LOWER + 0.2, -21, 0.2, a=0.2, b=0.8)
fx('leather', LOWER + 0.32, -20, -0.1, a=0.7, b=1.3, rate=0.8)
crack(68.36, -8, 0.8)
crack(68.47, -11, 1.0)
fx('creak2', 68.5, -17, a=0.3, b=0.95, rate=0.8, room=0.2)

# never touch him
fx('breath-ear', NEAR + 0.02, -13, 0.6, a=0.6, b=1.3, sync='start', rate=0.85, lo=150, fade=0.05)
for t, lv, r in ((69.05, -16, 1.2), (69.17, -15, 1.05), (69.3, -13, 1.15), (69.42, -12, 0.95)):  # one finger after another
    crack(t, lv, r, 0.5)
fx('riser', STREET - 0.01, -9, a=1.9, fade=0.002)
heart(NEAR, STREET - 0.1, (-13, -11), (0.33, 0.3))

# from the street
fx('impact', STREET + 0.02, -9, b=1.6, rate=0.7, drive=3, room=0.5, fade=1.0)
stamp(CUES['so']['at'] + 0.02, -18)
stamp(CUES['run']['at'], -11)
stamp(CUES['still']['at'] + 0.2, -11)
stamp(until(CUES['still']) + 0.36, -8)
heart(71.0, 74.4, (-20, -17), (0.95, 0.8))
for t in (END - 0.65, -0.65):  # a car, whose tail runs into the start of the video again
    fx('carpass', t, -14, (-0.8, 0.8), lo=80, drive=0.5)

# ---------------------------------------------------------------- the places

indoors = [(4.92, -44), (18.9, -44), (19.15, -80), (55.1, -80), (55.15, -42), (58.6, -44), (58.8, -52), (FOURTH, -52), (FOURTH + 0.4, -43), (HUSH, -42), (HUSH + 0.02, -60), (BEHIND, -60), (NEAR, -80), (END, -80)]
rain = bed_of('rain', 0, 14, [(0, -29), (2.7, -28), (3.6, -30), (4.88, -30), (4.92, -80), (48.13, -80), (48.17, -31), (50.38, -31), (50.42, -80), (STREET - 0.02, -80), (STREET + 0.02, -30), (END, -29)], lo=150)
roof = bed_of('rain', 3, 13, [(0, -80), (4.9, -80), *indoors], hi=600)
hum = bed_of('feedhum', 0, 10, [(0, -80), (19.1, -80), (19.17, -35), (23.55, -35), (23.6, -44), (26.6, -44), (26.65, -35), (29.5, -35), (29.6, -80), (33.2, -80), (33.22, -35), (FREEZE, -35), (FREEZE + 0.02, -29), (35.15, -27), (35.17, -80), (BACK, -80), (BACK + 0.01, -34), (41.1, -36), (41.15, -80), (BEHIND, -80), (BEHIND + 0.02, -33), (NEAR, -33), (NEAR + 0.02, -80), (END, -80)])
cellar = bed_of('room', 0, 12, [(0, -80), (29.5, -80), (GAP, -36), (33.2, -36), (33.25, -80), (41.1, -80), (41.2, -38), (48.1, -38), (48.15, -80), (50.4, -80), (50.5, -38), (OUT, -38), (OUT + 0.02, -46), (IN, -46), (IN + 0.02, -38), (55.1, -40), (55.15, -80), (END, -80)])

# ---------------------------------------------------------------- the world bends around the words

talk = np.zeros(N)
for c in CUES.values():
    a, b = c['at'], until(c)
    talk = np.maximum(talk, ramp([(0, 0), (max(a - 0.1, 0), 0), (a, 1), (b, 1), (b + 0.35, 0), (END, 0)]))
bed = stereo(music * (1 - (1 - db(-12)) * talk) + pad * (1 - (1 - db(-7)) * talk))
bed[:, 1] = np.roll(bed[:, 1], int(0.011 * SR)) * 0.96  # a little width
wide = stereo(rain)
wide[:, 1] = np.roll(wide[:, 1], 3 * SR)  # rain is all around you
world = bed + sfx * (1 - (1 - db(-9)) * talk)[:, None] + (wide + stereo(roof + hum + cellar)) * (1 - (1 - db(-5)) * talk)[:, None]

mix = filt(voice + world, 28)
mix *= ramp([(0, 0), (0.004, 1), (END - 0.004, 1), (END, 0)])[:, None]  # no fade: the video loops

# ---------------------------------------------------------------- master, then check

if '--stems' in sys.argv:
    np.savez(ROOT / 'cache/no-basement.npz', voice=voice.astype(np.float32), music=bed.astype(np.float32), world=world.astype(np.float32))
finish(mix, Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1][0] != '-' else ROOT / 'cache/no-basement.wav', 'no-basement')
bad = clear(CUES, voice, world, {'window': 4, 'comes': 6, 'thatone': 6, 'moves': 5})  # a scare lands inside these, on purpose
JUMPS = {'the fourth step': (59.2, FOURTH - 0.05, FOURTH), 'it is behind you': (HUSH + 0.06, BEHIND - 0.05, BEHIND), 'the feed is back': (35.3, BACK - 0.06, BACK)}
for name, (a, b, t) in JUMPS.items():
    before, after = level_of(world, a, b), level_of(world, t, t + 0.35)
    print(f'{name}: {before:.1f} dB, then {after:.1f} dB')
    assert after - before > 12, f'{name}: the silence before it is not quiet enough'
print(f'loop: {level_of(world, END - 0.5, END):.1f} into {level_of(world, 0, 0.1):.1f} dB')
assert not bad, f'voice buried in: {bad}'
