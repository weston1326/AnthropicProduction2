#!/usr/bin/env python3
"""Sound mix for video 10. Reads the cue times the picture uses (src/bath/timeline.json) and the takes in audio/.

    python3 scripts/mix10.py [out.wav]     writes the wav and public/audio/your-bath-is-ready.mp3, then checks itself
"""
import json
import sys
from pathlib import Path

import numpy as np

from sound import ROOMS, ROOT, SR, TONE, air, clear, click, colour, db, edges, env, filt, finish, fx, lay, level_of, load, put, ramp, say, space, start, stereo, whoosh

T = json.loads((ROOT / 'src/bath/timeline.json').read_text())
CUES = {c['id']: c for c in T['voice']}
END, KNOCKS, HUSH, LIFT, RISE, DIES, BUZZ, SENT, TYPING, SLAP, TAP, QUIET, LOCK, OPENS, ASK, CRY = (T[k] for k in ('end', 'knocks', 'hush', 'lift', 'rise', 'dies', 'buzz', 'sent', 'typing', 'slap', 'tap', 'quiet', 'lock', 'opens', 'end_card', 'cry'))
LOOP = END - 0.45  # the first picture is back, and so is the crying
FEET = (3.95, 4.5, 5.05, 5.6, 6.02, 6.6, 7.2)  # where your feet land, as in shots.ts
RIVER, YOU, DOOR, TUB = 39.1, 49.5, 52.2, 64.85  # cuts to the river, to your eyes, back to the door, to the tub
N, voice, sfx = start(END)
behind = np.zeros((N, 2))  # everything she does in there


def at(cue):
    """When the first sound of a line is heard."""
    return CUES[cue]['at'] + 0.06


def until(c):
    return c['at'] + c['out'] - c['in']


def phone(x):
    return 10 * np.log10((filt(x, 300, 4000) ** 2).mean() / (x**2).mean())


# ---------------------------------------------------------------- voices

HERE = ('m-mijo', 'm-bath')  # the lines she says in the room, not on the phone
for c in CUES.values():
    mom = c['src'] == 'l10-mom'
    raw = load(c['src'], TONE)[int(c['in'] * SR) : int(c['out'] * SR)]
    x = colour(raw, 'phone' if mom and c['id'] not in HERE else None)
    lift = np.clip(-3 - phone(x), 0, 3)  # a phone speaker cannot follow a line that is all chest
    say(x, c['at'], (-16.5 if c['id'] in HERE else -18 if mom else -17.5) + lift, (0.9, 0.35) if c['id'] in HERE else ROOMS['phone'] if mom else None)
    if c['id'] == 'm-in':  # the same voice, at the same moment, from the tub in front of you
        say(filt(raw, 200, 4200), c['at'] + 0.01, -27, (1.1, 0.6))

# ---------------------------------------------------------------- her, behind the door

GLASS = 240, 3400  # what a door lets through: with less than that nobody would know what it is


def cried(a, b, t, level, secs=1.0, wet=0.5, fade=0.012):
    x = filt(load('l10-crying')[int(a * SR) : int(b * SR)], *GLASS)
    put(behind, space(stereo(edges(x, 0.02, fade)) * db(level), secs, wet, 250, 2600), t)


loud = env(filt(load('l10-crying'), *GLASS), 0.05).max()


def even(a, b):
    """The gain that evens out loud and quiet sobs: a steady crying needs no ducking under the words."""
    x = filt(load('l10-crying')[int(a * SR) : int(b * SR)], *GLASS)
    return -31.4 - 8 * np.log10((x**2).mean())


for a, b, t in CRY:  # you walk up to her: the crying gets a little louder and the hall around it smaller
    k = np.clip(t / 7.6, 0, 1)
    cried(a, b, t, even(a, b) + 2.5 * k, 1.1 - 0.6 * k, 0.6 - 0.35 * k)
behind[round(HUSH * SR) :] = 0  # in the middle of a sob, and nothing rings on
a, b, _ = CRY[0]
cried(a - (END - LOOP), a, LOOP, even(a, b), 1.1, 0.6)


def hum(t0, t1, src, points):
    """Her lullaby, from `src` seconds in, as loud as (second, dB) points say."""
    x = load('l10-lullaby')[int(src * SR) : int((src + t1 - t0) * SR)]
    x = filt(x, *GLASS) / env(filt(load('l10-lullaby'), *GLASS), 0.05).max()
    i = round(t0 * SR)
    put(behind, space(stereo(edges(x, 0.25, 0.006) * db(ramp(points)[i : i + len(x)])), 1.4, 0.55, 250, 3000), t0)


hum(55.35, QUIET, 0.36, [(55.35, -34), (57.1, -27), (58.0, -25), (59.3, -18), (QUIET, -16)])


def door(name, t, level, pan=0.0, lo=240, hi=2200, room=0.35, **how):
    fx(name, t, level, pan, lo=lo, hi=hi, room=room, bus=behind, **how)


door('squeak', LIFT + 0.1, -33, a=0.5, b=0.85, rate=0.7)  # wet skin on the rim of the tub: she sits up
door('drip', LIFT - 0.55, -23, a=0.88, b=1.16)
door('drip', 15.1, -26, a=3.18, b=3.4)
door('joints', 15.6, -29, a=1.15, b=1.7, rate=0.7, sync='start')  # her neck, as she turns to you
door('soaked', RISE + 0.05, -17.5, a=0.35, b=2.7, sync='start', fade=0.6, drive=0.5)  # the water runs out of her dress
for k, t in enumerate((19.35, 19.8, 20.15)):
    door('drip', t, -27, a=0.88, b=1.16, rate=0.9 + 0.08 * k)
for t in SENT[:2]:  # your text arrives somewhere: in the bathroom
    door('buzz', t + 0.2, -22, lo=150, hi=1500, b=0.42, drive=3, sync='start')
door('tap', TAP - 0.22, -21, a=0.0, b=0.42, sync='start', hi=3400, fade=0.12)
x = load('tap')[int(0.42 * SR) : int(7.3 * SR)]
x = np.concatenate([x, x[::-1]])[: int((QUIET - TAP - 0.2) * SR)]
x = filt(x, 200, 3000) / env(x, 0.2).max()
water = ramp([(TAP, -80), (TAP + 0.22, -50), (TAP + 0.7, -27), (56.5, -27), (58.5, -31), (QUIET, -31)])
i = round((TAP + 0.2) * SR)
put(behind, space(stereo(x * db(water[i : i + len(x)])), 0.5, 0.3), TAP + 0.2)
behind[round(QUIET * SR) : round(LOOP * SR)] = 0  # everything stops, in the middle of a note

# ---------------------------------------------------------------- music

song = load('l10-music')
power = np.sqrt((song**2).mean())
song = filt(song, 40) + 0.45 * filt(np.tanh(1.8 * song / power), 350, 4000) * power  # overtones, or a phone plays next to nothing of it
music = np.zeros(N)
for t0, t1, src, gain, fin, fout in (
    (0.0, HUSH, 12.0, 1, 0.003, 0.012),
    (13.0, BUZZ, 20.4, 3, 1.5, 0.05),
    (BUZZ, 29.25, 7.0, 6, 0.05, 0.05),
    (29.25, SLAP + 1.05, 23.6, -3, 0.05, 0.06),
    (RIVER, YOU, 40.1, -4, 0.02, 0.02),
    (DOOR, 57.4, 52.0, -8, 0.3, 0.8),
    (57.0, QUIET, 62.0, -6, 0.8, 0.006),
    (OPENS, ASK, 61.5, -3, 0.8, 0.02),
    (ASK, LOOP, 28.2, -4, 0.003, 0.02),
):
    lay(music, song, t0, t1, src, gain, fin=fin, fout=fout)
# the strings of the second take hold two high notes that hurt a little: only where the water rises
lay(music, filt(load('l10-drone'), 60), DOOR + 0.1, QUIET, 50.0, -25, fin=5.0, fout=0.006)

# Her tune is in the music long before she hums it: an octave lower and slower, so that nobody notices
A2 = 110.0
TUNE = [(A2 * 2 ** (k / 12), long) for k, long in ((0, 1.76), (3, 0.7), (7, 1.1), (5, 0.7), (3, 1.3))]


def hidden(t0, slow, level, notes=5, octave=1):
    """The first notes of the lullaby, bowed on something that isn't there."""
    for f, long in TUNE[:notes]:
        n = int((long * slow + 0.9) * SR)
        s = np.arange(n) / SR
        wave = sum(np.sin(2 * np.pi * f * octave * k * s + 2.2 * k + 0.35 * k**0.5 * np.sin(2 * np.pi * 4.3 * s + k)) / k**1.1 for k in range(1, 9))
        x = wave * np.interp(s, [0, 0.35 * slow, long * slow, n / SR], [0, 1, 0.8, 0]) ** 1.5 * db(level - 6)
        i = round(t0 * SR)
        music[i : i + n] += x[: max(0, N - i)]
        t0 += long * slow


hidden(14.5, 1.05, -30)
hidden(30.0, 1.3, -31)
hidden(RIVER + 0.1, 0.95, -28, octave=2)
hidden(44.3, 0.9, -26, octave=2)
hidden(ASK + 0.3, 0.9, -28, 4)
music[round(LOOP * SR) :] = 0
lay(music, song, LOOP, END, 11.55, 1, fin=0.003, fout=0.003)


def bed_of(x, points):
    """A looping sound whose loudness follows (second, dB) points."""
    f = int(0.3 * SR)  # the end fades into the start
    x = np.concatenate([x[:f] * np.linspace(0, 1, f) + x[-f:] * np.linspace(1, 0, f), x[f:-f]])
    level = ramp(points)
    return np.resize(x, N) / np.sqrt((x**2).mean()) * db(level) * (level > -70)


# One low D under it all, out of partials that drift against each other. The upper ones are for phones.
s = np.arange(12 * SR) / SR
low = sum(np.sin(2 * np.pi * (round(73.4 * k * 12) / 12 + d) * s + k * d) * (0.6 + 0.4 * np.sin(2 * np.pi * s / 12 * (1 + k % 3) + k)) / k**0.8 for k in range(1, 12) for d in (-0.25, 1 / 3))
drone = bed_of(low, [(0, -31), (7, -29), (HUSH - 0.01, -27), (HUSH, -80), (12.6, -80), (12.7, -50), (14.4, -36), (16.6, -32), (18.8, -25), (BUZZ, -24), (BUZZ + 0.05, -36), (26, -36), (29.2, -32), (34, -31), (SLAP, -24), (RIVER - 0.02, -25), (RIVER, -32), (41.3, -27), (44, -30), (48, -27), (YOU - 0.02, -25), (YOU, -38), (DOOR, -33), (55, -31), (58, -33), (QUIET, -31), (QUIET + 0.004, -80), (62.6, -80), (62.7, -50), (OPENS, -38), (65, -28), (67.6, -27), (68.3, -33), (70.8, -27), (ASK, -24), (74.6, -29), (LOOP - 0.02, -25), (LOOP, -31), (END, -31)])

# ---------------------------------------------------------------- effects


def hit(t, level, tail=1.3):
    """An impact with enough overtones for a phone to play it."""
    fx('impact', t, level, b=tail, drive=4, fade=tail * 0.6)


def stamp(t, level=-13):
    """Something printed on the screen."""
    fx('step2', t, level, drive=1.2, lo=90, b=0.35)
    click(t, level - 4, 0.6)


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


def drip(t, level, k, pan=0.0, room=0.5):
    """Into the tub."""
    a, b = ((0.88, 1.16), (3.18, 3.4))[k % 2]
    fx('drip', t, level, pan, a=a, b=b, lo=300, room=room)


# You walk up to the door, barefoot
hit(0.0, -19, 0.7)
fx('gasp', at('wake') + 0.1, -25, a=0.18, b=0.55, lo=200)
whoosh(3.68, -19, False, 2)
for k, t in enumerate(FEET):
    fx(f'step{k % 4 + 1}', t, -21 + 0.5 * k, 0.15 * (-1) ** k, rate=0.95, drive=0.8, b=0.4, room=0.25)
    fx('skin', t, -31, 0.15 * (-1) ** k, lo=300, b=0.3)
for t, n in zip(KNOCKS, (1.28, 1.52, 1.76)):
    fx('knock', t, -11, 0.1, a=n - 0.04, b=n + 0.19, lo=70, drive=0.8, room=0.22)
fx('kid-breath', 10.95, -30, a=1.0, b=1.7, lo=250, sync='start', fade=0.2)

# She stands up. The candles go out, one by one.
hit(RISE, -24, 1.4)
for k, t in enumerate(DIES):
    fx('candle', t - 0.04, -17 + 0.7 * k, 0.5 - 0.1 * k, a=0.1, b=0.6, rate=1.05 - 0.07 * k, lo=150, drive=0.6, sync='start', fade=0.3)
    fx('impact', t, -27 + 1.5 * k, b=0.5, drive=4, fade=0.3)
hit(18.82, -13, 1.6)
fx('inhale', 19.3, -27, -0.2, a=0.35, b=0.95, lo=250, sync='start', fade=0.1)

# Mom writes
message(BUZZ, -12)
message(BUZZ + 0.62, -17)
whoosh(22.18, -16, True, 3)
hit(22.22, -16, 0.9)
for cue, level in (('m-work', -16), ('m-awake', -18), ('m-say', -15), ('m-home', -17), ('m-nine', -16), ('m-until', -18), ('m-does', -17)):
    message(at(cue) - 0.08, level)
for a, b, n, level in ((25.98, 27.05, 25, -24), (31.02, 31.8, 16, -25), (68.72, 69.72, 32, -25)):
    for t in typed(a, b, n):
        click(t, level, 2.1, room=0.0)
for k, t in enumerate(SENT):
    air(t + 0.05, -20, 0.28, (900, 3000), seed=16 + k)
    click(t, -18, 1.5)
whoosh(29.22, -17, False, 4)
hit(29.27, -17, 0.9)
fx('kid-breath', 30.55, -31, a=1.0, b=1.8, rate=0.95, lo=250, sync='start', fade=0.2)
stamp(at('m-nine') + 0.02, -15)  # the countdown starts
hit(at('m-nine') + 0.02, -17, 0.9)
for k in range(4):
    beat(35.45 + 0.62 * k, -22 + 1.5 * k)

# Her hand, wet, on the glass
fx('riser', SLAP - 0.05, -25, a=0.0, lo=120, fade=0.03)
fx('wetstep', SLAP, -12, -0.05, lo=120, b=1.0, drive=1.2, room=0.2)
hit(SLAP + 0.01, -11, 1.3)
fx('pane', SLAP + 0.015, -19, 0, a=1.4, b=1.9, drive=3, lo=70, sync='start', fade=0.2)
fx('squeak', SLAP + 0.42, -27, -0.05, a=1.5, b=1.88, rate=0.8, lo=500, sync='start', fade=0.1, room=0.2)

# The river
whoosh(RIVER - 0.02, -14, True, 7)
fx('trickle', 40.2, -33, 0.3, lo=300, b=5.5, sync='start', fade=1)
for t, tail, level in ((at('llorona') + 0.03, 2.0, -8), (at('weeping') + 0.02, 1.0, -13)):
    hit(t, level, tail)
    stamp(t, level - 4)
stamp(at('weeping') + 0.62, -17)
x = filt(load('l10-crying')[int(1.55 * SR) : int(4.65 * SR)], 300, 3000)
put(sfx, space(stereo(edges(x, 0.1, 0.5), -0.3) * db(-31) / loud, 3.0, 1.4, 300, 2600), 42.3)  # from the other bank
fx('soaked', 44.35, -28, (-0.5, 0.2), a=0.35, b=2.4, lo=250, sync='start', fade=0.8)  # her dress, past the shoes
fx('stir', 46.4, -32, 0.1, a=1.4, b=4.9, lo=200, sync='start', fade=0.8)
for k, t in enumerate((48.25, 48.5, 48.72, 48.98, 49.2)):  # she heard you
    fx('joints', t, -29 + 1.5 * k, 0, a=1.15, b=1.45, rate=0.72 - 0.02 * k, lo=150, room=0.4, sync='start')
fx('riser', YOU - 0.03, -22, lo=120, fade=0.02)

# You
whoosh(YOU - 0.02, -16, False, 8)
hit(YOU + 0.03, -15, 0.9)
for k in range(5):
    beat(50.02 + 0.46 * k, -17 + 1.2 * k, 1.2)
fx('inhale', at('called') + 0.72, -23, a=0.35, b=0.95, lo=250, sync='start', fade=0.06)
whoosh(DOOR - 0.03, -16, True, 9)

# The water comes out to you
for k, t in enumerate((54.0, 54.45, 54.95)):
    fx('trickle', t, -27, 0.1 * k, a=2.05 + 0.4 * k, b=2.4 + 0.4 * k, lo=250, fade=0.15)
fx('trickle', 58.1, -31, a=0.4, b=2.8, lo=250, sync='start', fade=0.5)

# Nothing. Then the door.
sfx *= ramp([(0, 1), (HUSH, 1), (HUSH + 0.012, 0), (HUSH + 0.2, 0), (HUSH + 0.21, 1), (END, 1)])[:, None]
fx('lock', LOCK, -11, 0.2, a=0.28, b=0.7, lo=70, drive=1, room=0.3, fade=0.1)
beat(62.2, -27, 1.0)
beat(63.06, -26, 1.0)
fx('lock', LOCK + 1.28, -19, 0.2, a=1.3, b=1.6, lo=100, room=0.25, sync='start', fade=0.08)
fx('lock', LOCK + 1.72, -15, 0.2, a=1.82, b=2.0, lo=100, drive=0.6, room=0.25, fade=0.06)
fx('creak', OPENS, -18, (0.3, -0.4), a=0.42, b=1.95, rate=0.92, lo=160, room=0.35, sync='start', fade=0.3)
air(OPENS + 0.9, -31, 1.8, (250, 900), seed=5)  # the steam comes out
hit(TUB, -18, 1.6)
fx('stir', TUB + 0.05, -30, 0.1, a=0.3, b=5.2, lo=200, sync='start', fade=0.8, room=0.4)
for k, t in enumerate((64.5, 65.2, 66.35, 67.75, 68.3, 69.1, 71.75, 74.0, 75.6, 76.7)):
    drip(t, -27 + 2 * (k % 2), k, 0.25 - 0.12 * (k % 4))
hit(at('m-bath') - 0.14, -16, 1.5)
fx('joints', at('m-bath') - 0.1, -31, a=1.15, b=1.7, rate=0.7, lo=150, room=0.4, sync='start')
# You write to Mom. It buzzes on the edge of the tub.
fx('buzz', SENT[2] + 0.2, -15, 0.0, a=0.0, b=0.5, drive=3, lo=130, sync='start', room=0.5)
whoosh(70.8, -19, True, 10)
message(at('m-in') - 0.14, -19)
hit(until(CUES['m-in']) - 0.02, -9, 1.4)  # after her words, not on them
# A or B
whoosh(ASK - 0.02, -15, False, 11)
hit(ASK, -8, 1.6)
stamp(at('callmom') + 0.04, -14)
stamp(at('run') + 0.18, -13)
stamp(at('run') + 0.62, -11)
for k in range(4):
    beat(at('run') + 1.32 + 0.62 * k, -16 + k, 1.1)
fx('stir', ASK + 0.6, -27, 0.1, a=1.4, b=4.9, lo=200, sync='start', fade=0.8, room=0.4)  # her hand comes out to you
sfx[round(LOOP * SR) :] = 0
hit(LOOP, -19, 0.45)

# ---------------------------------------------------------------- places


def around(x, points):
    """A place, all around you: each ear hears its own moment of it."""
    return np.stack([bed_of(np.roll(x, k * SR), points) for k in (0, 3)], 1)


hall = around(filt(load('room'), 60), [(0, -44), (HUSH, -43), (HUSH + 0.01, -54), (13, -50), (RIVER - 0.02, -44), (RIVER, -80), (YOU - 0.01, -80), (YOU, -48), (DOOR, -44), (QUIET, -44), (QUIET + 0.004, -80), (LOCK - 0.05, -80), (LOCK, -56), (OPENS, -52), (TUB, -42), (ASK, -42), (LOOP, -44), (END, -44)])
bank = around(filt(load('river'), 120), [(0, -80), (RIVER - 0.02, -80), (RIVER, -31), (44.05, -32), (44.1, -29), (46.3, -33), (YOU - 0.02, -35), (YOU, -80), (END, -80)])
bathroom = around(filt(load('trickle'), 200), [(0, -80), (OPENS, -80), (OPENS + 0.2, -50), (TUB, -42), (LOOP - 0.02, -42), (LOOP, -80), (END, -80)])
lamp = around(filt(load('hum'), 90, 2600), [(0, -80), (OPENS, -80), (OPENS + 0.3, -54), (TUB, -44), (LOOP - 0.02, -44), (LOOP, -80), (END, -80)])
places = hall + bank + bathroom + lamp

# ---------------------------------------------------------------- the world bends around the words

talk, calm = np.zeros(N), np.zeros(N)
groups = []
for c in sorted(CUES.values(), key=lambda c: c['at']):
    a, b = c['at'], until(c) - 0.07  # the takes end a little after the last sound
    talk = np.maximum(talk, ramp([(a - 0.08, 0), (a, 1), (b, 1), (b + 0.1, 0)]))
    if groups and a - groups[-1][1] < 1.5:
        groups[-1][1] = b
    else:
        groups.append([a, b])
for a, b in groups:
    calm = np.maximum(calm, ramp([(a - 0.6, 0), (a, 1), (b, 1), (b + 0.9, 0)]))


def under(x, depth, when):
    """Pulls a sound down while somebody speaks."""
    return x * (1 - (1 - db(depth)) * (when[:, None] if x.ndim == 2 else when))


# A sound that lasts must not jump back up after every line, that is tiring to listen to. It goes down once, slowly, for a whole
# group of lines, and the crying, the water and the humming behind the door never do. Only short effects make room for single words.
bed = stereo(under(music, -5, calm) + under(drone, -4, calm))
bed[:, 1] = np.roll(bed[:, 1], int(0.011 * SR)) * 0.96  # a little width
world = bed + behind + under(sfx, -7, talk) + under(places, -3, calm)
mix = filt(voice + world, 28)
gone = [(HUSH, HUSH + 0.5), (QUIET, LOCK - 0.09)]
mix *= ramp([(0, 0), (0.003, 1), (QUIET, 1), (QUIET + 0.006, 0), (LOCK - 0.09, 0), (LOCK - 0.08, 1), (END - 0.004, 1), (END, 0)])[:, None]  # no fade at the end: the video loops

# ---------------------------------------------------------------- master, then check

if '--stems' in sys.argv:
    (ROOT / 'cache').mkdir(exist_ok=True)
    np.savez(ROOT / 'cache/your-bath-is-ready.npz', voice=voice.astype(np.float32), bed=bed.astype(np.float32), behind=behind.astype(np.float32), sfx=sfx.astype(np.float32), places=places.astype(np.float32))
out, *_ = finish(mix, Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1][0] != '-' else ROOT / 'cache/your-bath-is-ready.wav', 'your-bath-is-ready')
bad = clear(CUES, voice, world)
quiet = [level_of(out, a + 0.03, b) for a, b in gone]
before = [level_of(out, a - 0.5, a) for a, _ in gone]
print('silence: ' + ' '.join(f'{b:.1f} -> {q:.1f} dB' for b, q in zip(before, quiet)))
assert all(b - q > 18 for b, q in zip(before, quiet)) and quiet[1] < -60, 'she does not go quiet'
print(f'loop: {level_of(out, END - 0.2, END):.1f} into {level_of(out, 0, 0.2):.1f} dB')
tune, cry = (level_of(filt(behind.mean(1), 300, 4000), *v) for v in ((58.2, 60.5), (5.2, 7.1)))
print(f'on a phone: the humming {tune:.1f} dB, the crying {cry:.1f} dB')
assert not bad, f'voice buried in: {bad}'
