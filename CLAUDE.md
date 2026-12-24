# AI Videos — project rules

Before starting, thoroughly research and watch well-performing reels. Study their style, format, hooks, and everything else. Copy the style only (hooks, pacing, structure, format), never their script, footage, or audio. Use them to your advantage.

Short suspense videos for a faceless horror-style account, "60secondstickman".

Each video you produce should be a semi realistic, 3d animated professionally produced short that is designed to keep viewers hooked throughout the whole video, and include a call to action or a choice for part 2 at the end of the video.

Built with Remotion + React. The viewer should keep asking "what happens next?" the whole time. Constant eerie suspense should be maintained throughout the whole story.

## Non-negotiables
- Every project is built with **Remotion + React**.
- Use these motion/video skills on every project: **bang-motion**, **motion-design-skill-main** (motion-design), and any other applicable motion design skill.
- **Do NOT use** the `animation-skills:stick-figure` skill. Build stick figures directly in the Remotion/React code.
- Voice: **always ElevenLabs, through the ElevenLabs plugin, not Composio.** No other TTS.
- Music: always include one suspense track. Pick the track that fits each video's mood.
- Sound effects: semi-heavy. Use them to back up key visual moments (phone buzz, footsteps, drips, door creaks, breaths, heartbeat).

## Look (use if necessary for storyline)
- **Stick figure:** white eyes (a round white eye each; they change shape to show emotion). No mouth. Thin limbs, a rounded head.
- **Backgrounds:** e.g., dark and near-black. Dim rooms, hallways, doorframes, a window.
- **Accent:** one red (digital clocks, alerts). Use a cold blue glow for phone light and sound waves.
- **Phones:** white chat screens with blue outgoing bubbles and grey incoming bubbles. Show timestamps and "Delivered" / "Seen" receipts; they drive the suspense.
- **Colors:** minimal. Mainly black, dark grey, white, one red, one cold blue. Other colors are allowed.
- **Camera:** swift moves. Quick push-ins, snap cuts, whip pans between rooms, and sudden zooms on eyes or clocks if necessary.
- **First-person POV:** strongly encouraged. Use it for every video unless another view is truly necessary for the story.
- **Captions:** short lines (1–5 words), white, with one key word in yellow-orange. Appear on the beat of the voice. Bold, low on the frame.
- **Not a slideshow:** every scene must move. Use camera motion, object motion, or transitions in every scene, if necessary.

## Story and suspense
- Target length: **45–75 seconds** (aim for about 60).
- Hook in the first 3 seconds: a question or a disturbing fact the viewer can't ignore.
- Start with the threat already there. No setup before the hook.
- Build the scare on something familiar being wrong (Mom's voice at the door, a text from your own number, a double of you).
- Make it a series: same character, same house, labeled Night 1, Night 2, Night 3.
- Open a question early. Answer part of it late. Never fully answer it in the video.
- Use a clock or a time stamp as a running tension cue. Use an exact, odd time (3:34 AM), not "late at night".
- Each scene should raise a new question.
- Flow: scenes connect with transitions (whip cut, blur, match cut). Never hard-stop between scenes.
- Pace: fast in the middle, slower and quieter just before the reveal, then a hard cut.
- Each video must include at least one "something is wrong" beat (a sound, a message, a glitch, a door).

## Ending (choose one per video)
Default to the comment choice. Use the part 2 card only if it fits the story better:
1. **Part 2 card:** a screen that says "follow for part 2" (white text on black, clear and short).
2. **Comment choice:** a screen that asks viewers to comment one choice (for example "A or B?"). Name the two options on screen.

Say which one you picked in the video's notes file.

## Voice
- Default voice: a deep, calm, low-pitch narrator from the ElevenLabs library, chosen through the ElevenLabs plugin. Record its name and voice ID here once picked: `VOICE_NAME = Brian`, `VOICE_ID = nPczCjzI2devNBz1zQrb`.
- Voice is slow, close, and quiet. Never shouting. Breaths are fine.
- Narration style: choose what's better between (a) second-person narration ("You looked at the phone.") or (b) pure dialogue (no narrator, only spoken lines). If you choose pure dialogue, the camera should always be first person POV the whole time.

## Music
- One suspense track per video, low drone with rising tension.
- Keep music under the voice. Duck it during voice lines and push it up during silences and reveals.
- Silence is allowed and used on purpose before the reveal.

## Format and output
- Resolution: 1080x1920 (9:16), 30 fps.
- Output: MP4, H.264.
- Save finished videos to `out/`. Name each file `<NN>-<short-slug>.mp4` (for example `01-read-receipt.mp4`).
- Keep a short notes file per video in `notes/<NN>-<short-slug>.md`: the script, the ending picked, the voice used, and the music track.
- Generate a thumbnail and a caption, and ask to post on TikTok, YouTube, and Instagram through Composio.

## Rules for Claude
- Read this file at the start of every session.
- Before building a new video, check it against every rule above: Remotion + React, no stick-figure skill, stick figures allowed, ElevenLabs via its plugin, music, sound effects, ending choice, length 45–75 s, suspense throughout.
- If a rule conflicts with a request, follow the request and mention the conflict in one line.
- Ask before changing any "Non-negotiables" rule.
