#!/usr/bin/env python3
"""Sound mix for video 09. Reads the cue times the picture uses (src/leaving/timeline.json) and the takes in audio/.
Every time in here is story time, like in shots.ts. `film` turns it into seconds of the film.

    python3 scripts/mix9.py [out.wav]     writes the wav and public/audio/hes-leaving.mp3, then checks itself
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.signal import hilbert

import sound
from sound import ROOMS, ROOT, SR, TONE, clear, colour, db, edges, env, filt, finish, load, put, space, start, stereo

T = json.loads((ROOT / 'src/leaving/timeline.json').read_text())
CUES = {c['id']: c for c in T['voice']}
END, BREATH, TUNE, WHISTLES, SHAKES, FLIP, CRACK, LAMPS, STEPS, OPENS, SENT, SEEN, TYPING, RUG, HUSH, DROPS, LIGHT, EYES, OFF, ASK = (T[k] for k in ('end', 'breath', 'tune', 'whistles', 'shakes', 'flip', 'crack', 'lamps', 'steps', 'opens', 'sent', 'seen', 'typing', 'rug', 'hush', 'drops', 'light', 'eyes', 'off', 'ask'))
CUT = ASK - 0.06  # everything stops here, and the end card comes up


def film(t):
    """When a moment of the story is on screen: the same as in timeline.ts."""
    x = t
    for a, b, more in T['holds']:
        u = np.clip((t - a) / (b - a), 0, 1)
        x = x + more * u * u * (3 - 2 * u)
    return x


GRID = np.arange(0, END + 1, 1e-4)
FILM = film(GRID)


def later(t, seconds):
    """The moment of the story that is on screen so many `seconds` of film after `t`. While he whistles, that is hardly any later."""
    return np.interp(film(t) + seconds, FILM, GRID)


def timed(tool, *which):
    """The same tool from sound.py, but these of its arguments are moments of the story."""
    return lambda *a, **k: tool(*(film(x) if i in which else x for i, x in enumerate(a)), **k)


say, fx, click, air, whoosh = timed(sound.say, 1), timed(sound.fx, 1), timed(sound.click, 0), timed(sound.air, 0), timed(sound.whoosh, 0)
lay, level_of = timed(sound.lay, 2, 3), timed(sound.level_of, 1, 2)
N, voice, sfx = start(film(END))


def ramp(points):
    return sound.ramp([(film(x), y) for x, y in points])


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

tune = np.zeros((N, 2))
take = filt(load('whistle')[int(4.0 * SR) : int(7.1 * SR)], 600)
take /= env(take, 0.05)  # the recording swells, his whistle does not
smooth = np.hanning(int(0.25 * SR))
turns = np.gradient(np.unwrap(np.angle(hilbert(filt(take, 900, 2000)))))
phase = np.cumsum(np.convolve(np.pad(turns, len(smooth) // 2, 'edge'), smooth / smooth.sum(), 'valid')[: len(take)])  # without its small wobble, so that the wobble stays in: a person whistles


def tone(f):
    """The recorded whistle, bent until it has the pitch `f` (Hz, one value for every sample)."""
    turn = phase[0] + 2 * np.pi * np.cumsum(f) / SR
    assert turn[-1] < phase[-1], 'the recorded breath is too short for these notes'
    return np.interp(np.interp(turn, phase, np.arange(len(take))), np.arange(len(take)), take)


def melody(t, stops):
    """His tune: long notes, slow slides in between. He holds the last one until it shakes, and then it sinks away."""
    octave = np.full(len(t), np.log2(TUNE[0][1]))
    for (_, last, _), (begins, note, slide) in zip(TUNE, TUNE[1:]):
        u = np.clip((t - begins + slide) / slide, 0, 1)
        octave += np.log2(note / last) * u * u * (3 - 2 * u)
    held = t - np.max([np.where(t >= begins, begins, 0) for begins, *_ in TUNE], 0)
    cents = 32 * np.clip((held - 0.15) / 0.5, 0, 1) * np.sin(2 * np.pi * 4.6 * t) - 120 * np.exp(-t / 0.07)
    return 2 ** (octave + (cents - (0 if stops else 170) * np.clip((t - BREATH + 0.55) / 0.55, 0, 1) ** 2) / 1200)


def whistle(t0, level, low, breath, pan, secs, wet, stops=False):
    """The tune in one breath, at one steady `level` from the first note to the last. `low` is how loud a second voice an octave below is, and most of the echo is on that one: the tone itself stays clear.
    With `stops` it breaks off in the middle of the last note."""
    t = np.arange(round(BREATH * SR)) / SR
    f = melody(t, stops)
    noise = filt(np.random.default_rng(3).standard_normal(len(t)), 900, 5000)
    end = 0.02 if stops else 0.35
    out = 0
    for y, loud, echo in ((tone(f) + breath * noise / noise.std(), 1, wet), (tone(f / 2), low, 4 * wet)):
        x = space(stereo(edges(y, 0.09, end)), secs, echo, 250, 2800)
        steady = np.clip(np.arange(len(x)), int(0.12 * SR), int((BREATH - end - 0.05) * SR))
        for _ in range(2):  # the echo beats against the tone: even that out, for each voice on its own
            x = x / env(x.mean(1), 0.04)[steady, None]
        out = out + x * loud / np.hypot(1, low)
    mid = out.mean(1)
    after = np.clip((np.arange(len(out)) / SR - BREATH) / 0.3, 0, 1)
    out = stereo(mid, pan) + (out - mid[:, None]) * after[:, None]  # both ears hear the same while he whistles, or it wavers from ear to ear. Only the echo he leaves is all around you.
    put(tune, out * db(level), film(t0))


# Four times, always with nobody speaking: two loud ones with him far away, a quiet one in your hall, and one at your ear.
# The nearer he is, the quieter it gets, with less echo and more breath. The second voice, like something with a much bigger chest, is only strong far away.
WAYS = (-16, 0.9, 0.05, 0.0, 2.5, 0.45), (-16, 0.9, 0.05, 0.0, 2.5, 0.45), (-26, 0.3, 0.25, 0.3, 0.9, 0.3), (-31, 0.0, 0.8, 0.45, 0.4, 0.12, True)
for (t, _), how in zip(WHISTLES, WAYS):
    whistle(t, *how)

# ---------------------------------------------------------------- music

song = load('f9-music')
power = np.sqrt((song**2).mean())
song = filt(song, 40) + 0.45 * filt(np.tanh(1.8 * song / power), 350, 4000) * power  # overtones, or a phone plays next to nothing of it
music = np.zeros(N)
for t0, t1, gain, fin, fout in (
    (0, 5.0, -4, 0.003, 0.35),  # it holds its breath while he whistles
    (5.15, 14.93, -4, 0.4, 0.35),
    (15.2, 18.9, -4, 0.4, 0.1),
    (18.9, 24.75, -4, 0.1, 0.5),
    (25.3, 28.4, -4, 0.5, 0.1),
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
drone = bed_of(low, [(0, -25), (2, -27), (SHAKES[1][0], -25), (7.72, -33), (10.5, -31), (13.6, -28), (15.2, -34), (17, -30), (18.9, -26), (19.5, -36), (22, -33), (23.5, -30), (25.4, -29), (26.7, -38), (29, -38), (35.4, -36), (38.4, -31), (40.6, -25), (43.4, -30), (44.7, -28), (46.2, -25), (46.3, -33), (HUSH - 0.05, -25), (HUSH, -80), (EYES - 0.1, -80), (EYES, -46), (56.0, -33), (58.2, -33), (60.5, -27), (OFF, -25), (OFF + 0.05, -40), (63.5, -33), (65.8, -28), (67.9, -24), (CUT - 0.02, -23), (CUT, -80), (ASK - 0.01, -80), (ASK, -26), (70.3, -30), (END, -25)])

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
    rng = np.random.default_rng(int(film(t) * 10))
    u = 0.0
    while u < long:
        clink(later(t, 0.03 + u), level - 8 - 14 * u / long, pan + 0.3 * rng.random(), 1.5 + 0.9 * rng.random())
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


hit(0.02, -12, 0.9)
click(FLIP, -17, 2.2, 0.3)
fx('blanket', 1.35, -27, -0.1, b=0.9, lo=200)
fx('gasp', at('wake') + 0.05, -17, a=0.18, b=0.55, lo=200)
whoosh(3.08, -17, True, 2)
fx('blanket', 3.12, -20, a=0.4, b=0.95, lo=150)  # you sit up and listen
# The first whistle: so loud that everything in the room moves, as long as it lasts
fx('blanket', later(WHISTLES[0][0], 0.12), -22, a=0.4, b=0.95, lo=150)
fx('step3', later(WHISTLES[0][0], 0.2), -22, b=0.3, rate=1.3)  # your hands, over your ears
window(later(WHISTLES[0][0], 0.1), -23, BREATH - 0.4)
for k in range(16):  # the water jumps
    clink(later(WHISTLES[0][0], 1.7 + 0.1 * k), -26 - 0.5 * k, 0.1, 1.5 + 0.35 * (k % 3))
whoosh(6.27, -15, False, 3)
hit(CRACK, -18, 0.6)
crack(CRACK, -12)
hit(SHAKES[1][0] + 0.05, -11, 1.0)
window(SHAKES[1][0] + 0.06, -13, 0.25)
crack(SHAKES[1][0] + 0.02, -13)

# Outside
fx('breathing', 8.1, -27, 0.1, a=1.6, b=2.5, lo=350, sync='start', fade=0.3)  # your breath on the glass
whoosh(9.08, -15, True, 4)
hit(10.5, -17, 0.5)
whoosh(11.64, -18, True, 6)
hit(11.72, -15, 0.8)
hit(12.64, -16, 0.8)
bones(13.44, -17, 0, 0.1, room=0.4)
whoosh(15.22, -14, False, 5)
for k in range(3):
    beat(17.1 + 0.62 * k, -19 + k)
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
    wet(t, -19 + k if k < 2 else -25 + k, k, 0.1 + 0.05 * k)
fx('drag', 23.8, -25, 0.3, a=1.05, b=2.0, lo=150, room=0.3, sync='start', fade=0.3)
fx('creak', OPENS, -17, 0.5, a=0.42, b=1.75, lo=180, room=0.25, sync='start', fade=0.2)
bones(26.45, -24, 1, 0.4)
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
for k, t in enumerate(RUG):  # right up to your bed
    wet(t, -13 + 1.5 * k, k + 1, 0.45 + 0.1 * k, 0.12)
fx('creak2', 48.42, -24, 0.6, a=0.82, b=1.0, lo=200)

# Nothing. Then water, from above you.
drip(DROPS[0], -11, 0, 0.1)
drip(DROPS[1], -13, 1, 0.15)
fx('rattle-breath', WHISTLES[3][0] - 0.5, -29, 0.45, a=0.28, b=0.75, lo=300, sync='start', fade=0.12)  # he takes a breath
for k in range(3):  # his neck, when he tilts his head
    joint(EYES + 0.15 + 0.17 * k, -32 + k, 0.7, 0.35, room=0.0)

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
crickets = around(filt(load('plains'), 250), [(0, -44), (7.7, -43), (7.73, -35), (17.0, -35), (17.1, -38), (18.9, -38), (18.95, -48), (22.02, -50), (22.06, -36), (23.3, -40), (23.46, -80), (40.6, -80), (40.66, -38), (43.38, -38), (43.42, -80), (44.73, -80), (44.76, -36), (46.27, -36), (46.3, -80), (END, -80)])
outdoors = around(filt(load('street'), 80), [(0, -80), (7.7, -80), (7.73, -32), (9.1, -30), (17.0, -30), (17.1, -36), (18.9, -36), (18.95, -80), (22.03, -80), (22.06, -30), (23.4, -33), (23.62, -80), (40.6, -80), (40.66, -32), (43.38, -32), (43.42, -80), (44.73, -80), (44.76, -30), (46.27, -30), (46.3, -80), (END, -80)])
gusts = around(filt(load('wind'), 80), [(0, -46), (7.7, -44), (7.73, -36), (10.5, -33), (17.0, -33), (18.9, -40), (18.95, -48), (22.03, -46), (22.06, -33), (23.6, -34), (23.64, -46), (28.4, -46), (40.6, -48), (40.66, -32), (43.38, -32), (43.42, -48), (44.73, -48), (44.76, -33), (46.27, -33), (46.3, -46), (HUSH - 0.02, -42), (HUSH, -80), (56.0, -80), (58.0, -48), (65.8, -46), (CUT, -40), (CUT + 0.02, -80), (ASK, -46), (END, -46)])
lamps = around(filt(load('hum'), 90, 2600), [(0, -80), (9.08, -80), (9.12, -41), (13.66, -40), (13.7, -33), (15.2, -33), (15.25, -42), (17.0, -42), (17.03, -80), (22.03, -80), *((t + d, v) for k, t in enumerate(sorted(LAMPS)) for d, v in ((-0.01, -30 - 2.5 * k), (0.01, -32.5 - 2.5 * k if k < 4 else -80))), (40.63, -80), (40.66, -35), (43.38, -34), (43.42, -80), (44.73, -80), (44.76, -36), (46.27, -36), (46.3, -80), (END, -80)])
room = around(filt(load('room'), 60), [(0, -42), (7.7, -42), (7.73, -80), (18.93, -80), (18.96, -42), (22.02, -40), (22.06, -80), (23.6, -80), (23.64, -38), (40.6, -42), (40.66, -80), (43.38, -80), (43.42, -42), (44.73, -42), (44.76, -80), (46.27, -80), (46.3, -42), (HUSH - 0.02, -40), (HUSH + 0.02, -56), (56.0, -56), (58.2, -46), (CUT - 0.02, -44), (CUT, -56), (ASK, -44), (END, -42)])

# ---------------------------------------------------------------- the world bends around the words


words = [(film(c['at']), film(until(c)) - 0.07) for c in CUES.values()]  # the takes end a little after the last sound
whistles = [(film(t), film(t) + BREATH) for t, _ in WHISTLES]


def during(spans, lead, rest):
    """1 in these stretches of the film, 0 elsewhere. `lead` and `rest`: how long the way there and back takes."""
    return np.max([sound.ramp([(a - lead, 0), (a, 1), (b, 1), (b + rest, 0)]) for a, b in spans], 0)


speech, steady = during(words, 0.08, 0.1), during(words + whistles, 0.3, 0.6)  # what never stops moves slowly, or it pumps
hushed = during(whistles, 0.15, 1.5)


def under(x, depth, talk):
    """Pulls a sound down by `depth` where `talk` is 1."""
    return x * (1 - (1 - db(depth)) * (talk[:, None] if x.ndim == 2 else talk))


bed = stereo(under(music, -8, steady) + under(drone, -5, steady))
bed[:, 1] = np.roll(bed[:, 1], int(0.011 * SR)) * 0.96  # a little width
night = under(crickets, -40, hushed) + outdoors + gusts + lamps + room  # when he whistles, nothing else dares to sing
world = bed + tune + under(sfx, -8, speech) + under(night, -4, steady)
mix = filt(voice + world, 28)
mix *= ramp([(0, 0), (0.003, 1), (END - 0.004, 1), (END, 0)])[:, None]  # no fade: the video loops

# ---------------------------------------------------------------- master, then check

if '--stems' in sys.argv:
    (ROOT / 'cache').mkdir(exist_ok=True)
    np.savez(ROOT / 'cache/hes-leaving.npz', voice=voice.astype(np.float32), bed=bed.astype(np.float32), tune=tune.astype(np.float32), sfx=sfx.astype(np.float32), night=night.astype(np.float32))
finish(mix, Path(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1][0] != '-' else ROOT / 'cache/hes-leaving.wav', 'hes-leaving')
bad = clear({k: {**c, 'at': film(c['at'])} for k, c in CUES.items()}, voice, world)

# He whistles four times: each time at one volume, in tune, never while somebody speaks, and quieter when he is near.
heard = []
high = np.stack([filt(tune.mean(1), 880, 1700)] * 2, 1)  # the tone alone, without the voice below it: that is what the ear follows
for a, b in whistles:
    steps, alone = ([sound.level_of(x, u, u + 0.1) for u in np.arange(a + 0.1, b - 0.5, 0.1)] for x in (tune, high))
    heard.append(np.mean(steps))
    off = [900 + np.abs(np.fft.rfft(tune[round((a + u + 0.1) * SR) : round((a + u + 0.4) * SR)].mean(1) * np.hanning(round(0.3 * SR)), SR))[900:1800].argmax() - f for u, f, _ in TUNE]
    print(f'whistle {a:5.2f} to {b:5.2f} s: {heard[-1]:.1f} dB, moves by {max(steps) - min(steps):.1f} dB, the tone alone by {max(alone) - min(alone):.1f} dB, notes off by', ' '.join(f'{x:.0f}' for x in off), 'Hz')
    assert max(steps) - min(steps) < 1 and max(alone) - min(alone) < 2, 'the whistle changes its volume'
    assert max(map(abs, off)) < 15, 'the whistle is out of tune'
    assert all(d < a or c > b for c, d in words), 'somebody speaks over the whistle'
assert abs(heard[0] - heard[1]) < 1 and heard[1] - 9 > heard[2] > heard[3] + 4, 'loud, loud, quiet, barely there'
assert np.allclose([film(x) - whistles[2][0] for x in STEPS[2:]], [u for u, *_ in TUNE], atol=0.02), 'his steps in the hall are not on the notes'
quiet = level_of(world, 48.85, 49.2), level_of(world, CUT + 0.01, ASK - 0.03)
print(f'nothing left: {quiet[0]:.1f} and {quiet[1]:.1f} dB')
assert max(quiet) < -45, 'no silence'
assert not bad, f'voice buried in: {bad}'
