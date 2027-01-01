# src/: Remotion and React code

**What this is:** the picture code for every video.

| Path | What it is |
|------|------------|
| `index.ts`, `Root.tsx` | entry point. `Root.tsx` registers every composition. |
| `Film.tsx`, `timeline.ts`, `timeline.json` | video 01 (two-flickers) |
| `night2/` | video 02 (dad-came-home-twice) |
| `flight/` | video 03 (no-crew-tonight) |
| `three/` | shared 3D scene code |
| `ui/` | shared on-screen text and overlay |

Each `timeline.json` holds cue times that the matching mix script reads. Keep them in sync with `../scripts/`.

**Do not move or rename** files here without updating their imports. Check with `npm run typecheck`.
