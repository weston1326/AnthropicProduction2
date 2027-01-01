# audio/: raw sound takes

**What this is:** the sound effects, breaths, music and voice takes used in the mixes. These are inputs. The mix scripts read them and write the finished tracks to `public/audio/`.

**Who uses it:** `scripts/sound.py` (loads each take by name) and `scripts/mix.py`, `mix2.py`, `mix3.py` (place takes on the timeline).

## Load rules

- Takes are referenced by file name in the mix scripts. **Do not rename a take** unless you also update every script that names it.
- Some takes have unclear names and are not yet labeled: `unknown.mp3`, `unknown-whisper.mp3`, `dad-a.mp3`, `dad-b.mp3`, `creak2.mp3`. Check their use in `scripts/` before renaming.
- Prefixes show the video a take belongs to: `f3-` = video 03 (flight), `n2-` = video 02 (night 2). Others are shared.
