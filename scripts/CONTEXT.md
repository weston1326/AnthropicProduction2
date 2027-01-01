# scripts/: sound mix and mastering

**What this is:** Python scripts that build each video's soundtrack from the takes in `../audio/`.

| Script | Video | Writes |
|--------|-------|--------|
| `sound.py` | shared library (loads, shapes, places and masters takes) | none on its own |
| `mix.py` | 01 two-flickers | `public/audio/two-flickers.mp3` |
| `mix2.py` | 02 dad-came-home-twice | `public/audio/dad-came-home-twice.mp3` |
| `mix3.py` | 03 no-crew-tonight | `public/audio/no-crew-tonight.mp3` |

Each mix reads cue times from its video's timeline JSON in `../src/`. Change the picture timing there, then re-run the mix.

**Usage:** `python3 scripts/mixN.py [out.wav]`
