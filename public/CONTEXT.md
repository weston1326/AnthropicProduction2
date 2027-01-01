# public/: files the player loads

**What this is:** files served to the Remotion player at runtime. Nothing here is hand-edited.

- `audio/<slug>.mp3`: final mixed soundtrack per video. Written by `scripts/mix*.py` and `scripts/sound.py`. `src/Root.tsx` loads these by name. **Do not rename**: the file names are hard-coded.
- `fonts/*.woff2`: web fonts. `src/Film.tsx` loads them by name. **Do not rename.**
