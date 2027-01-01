# 60secondstickman: file map and routing

Read this first when you enter the repo. Rules for making videos are in `CLAUDE.md`.

## Routing

| You want to... | Go to |
|----------------|-------|
| Change a video's picture | `src/<video>/` (see table below) |
| Change a video's sound | `scripts/mix*.py` and `audio/` |
| Review or check a finished video | `out/` and `notes/` |
| Change the shared 3D scene code | `src/three/` |
| Change the on-screen text and UI | `src/ui/`, `src/*/Overlay.tsx` |
| Check fonts or final audio the player loads | `public/` (see `public/CONTEXT.md`) |

## Videos

| NN | Slug | Picture code | Sound mix | Final video | Notes |
|----|------|--------------|-----------|-------------|-------|
| 01 | two-flickers | `src/` root (`Film.tsx`, `timeline.ts`) | `scripts/mix.py` | `out/01-two-flickers.mp4` | `notes/01-two-flickers.md` |
| 02 | dad-came-home-twice | `src/night2/` | `scripts/mix2.py` | `out/02-dad-came-home-twice.mp4` | `notes/02-dad-came-home-twice.md` |
| 03 | no-crew-tonight | `src/flight/` | `scripts/mix3.py` | `out/03-no-crew-tonight.mp4` | `notes/03-no-crew-tonight.md` |

Each video's composition is registered in `src/Root.tsx`.

## Folder contexts

- `audio/`: raw sound takes (input). See `audio/CONTEXT.md`.
- `public/`: files the player loads at runtime (mixed audio, fonts).
- `out/`: finished renders (output). Do not edit by hand.
- `notes/`: one notes file per video (script, ending, voice, music).
- `scripts/`: sound mix and mastering scripts.
- `src/`: Remotion and React code.
