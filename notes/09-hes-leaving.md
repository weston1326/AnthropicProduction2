# 09 He's leaving (El Silbón)

- **Video:** `out/09-hes-leaving.mp4` (80.7 s, 1080x1920, 30 fps, version 3)
- **Thumbnail:** `out/09-hes-leaving.jpg`
- **Replaces video 08** ("Loud means far"), which was finished but never posted. What had to get better: the story, and how El Silbón looks.
- **Ending:** comment choice, COMMENT A OR B: A PRETEND TO SLEEP or B RUN. The end card says "THE WINNER IS PART 2". The last picture runs into the first one, so the video loops.
- **Voices (ElevenLabs plugin):** narrator Brian `nPczCjzI2devNBz1zQrb`. Grandma is "Luisa - Narradora de Cuentos" `efcRUax7uSa9kpBwtDPe`, whispering.
- **Music:** one new suspense track (`audio/f9-music.mp3`), made with the ElevenLabs plugin for the timing of this script, plus a low note made in `scripts/mix9.py`. It stops dead when the wet feet reach your bed, and stays away until his eyes open.
- **The whistle:** he whistles four times, each time the same four long notes in one breath of 3.2 seconds: do, mi flat, fa, and then a slow slide down to si. The tune is made up for this video, it is not the scale from the legend. One recorded whistle, bent in the same script. Under the two loud ones lies a second voice, an octave lower. Each whistle stays at one volume, nobody speaks over it, and the music and the crickets stop for it:
  1. 0:05, loud, right after the words "ear-piercing whistle". Your hands fly to your ears.
  2. 0:18, just as loud, while he stands under the street lamp. His head sinks to one side with the last note.
  3. 0:31, quiet, in your hall. One wet footstep on every note.
  4. 1:01, barely there, at your ear. It breaks off, and then his eyes open.
- **Changed in version 3:** the whistle had to be slower and creepier. In version 2 it was four quick notes in about a second, and the first one came before the first word. To make room, the story waits three times while he whistles (`holds` in `src/leaving/timeline.json`), which makes the video 7 seconds longer.
- **Changed in version 2:** in version 1 he whistled in nearly every scene, and the whistle got quieter and louder around every spoken line. That was unpleasant to listen to. Since then he whistles only four times.
- **Rules bent:** he has a mouth, because he is the Whistler. There is no "Night" label, because this is one story with its own part 2.

## Script

> At 3:14 AM, you wake up to an ear-piercing whistle.
> *(whistle 1, loud)*
> So loud... your window shakes.
>
> You look outside. At the end of the street... there's a man.
> A hat. A sack. He isn't moving.
> *(whistle 2, loud)*
> He's so far away. How can it be this loud?
>
> You hide under your blanket. You wait.
> It gets quieter. And quieter.
> *(whistle 3, quiet)*
> He's leaving. You can breathe again.
>
> You text your grandma. She grew up in Venezuela.
> It's 3:16 in the morning. She answers right away.
>
> *Grandma: did he have a sack?*
> *You: yes. whats in it*
> *Grandma: his father*
> *Grandma: that's El Silbón. the whistler*
> *Grandma: when he's loud, he's far away*
> *Grandma: when he's quiet, he's next to you*
>
> *(silence)* You can barely hear him.
> *(whistle 4, right at your ear)*
>
> *Grandma: don't let him know you're awake*
> Your phone... has been glowing this whole time.
>
> Pretend you're asleep... and hope he didn't see the light.
> Or run... while you can still hear him.

Only on screen: your first text ("theres a man outside. hes whistling"), two old messages ("que duermas bien mi amor", "goodnight abuela"), a sound line while he whistles (tall on the street, nearly flat in your hall), the three rules (LOUD = FAR AWAY, QUIET = NEXT TO YOU, DON'T LET HIM KNOW), "A REAL LEGEND" and "THE WINNER IS PART 2".

## What is real

The facts come from web searches and from the sources in the notes of video 08 ([Wikipedia](https://en.wikipedia.org/wiki/El_Silb%C3%B3n), [Colombia.com](https://www.colombia.com/tecnologia/redes/paranormal-el-silbon-297717), [Cultura Genial](https://www.culturagenial.com/es/el-silbon/)).

- The legend is real. It comes from the plains of Venezuela, and people tell it in Colombia too.
- Loud means far and quiet means near. That is the real legend, not a twist.
- He killed his father and carries the bones in a sack.
- He whistles do, re, mi, fa, sol, la, si.
- Made up: the street, Grandma, the third rule, and the tune he whistles here.

## Clues nobody says out loud

- The lamps go out one after the other, toward your house, while you hear "it gets quieter" (0:28).
- The quieter the whistle, the less echo it has. It sounds closer, not farther.
- Wet bare feet walk through your hall before you hear "he's leaving" (0:30), and the third whistle comes from there. Your door opens behind those words (0:35).
- While you text, the door stands open behind you, and soft wet steps come closer (0:40, 0:42, 0:44). It opens all the way while you ask what is in the sack (0:47).
- Bones knock right after "his father" (0:49).
- The crickets stop when the lamps go out, and never come back into your room.
- After 1:05 he never whistles again. So "run... while you can still hear him" already comes too late.
- On the end card he turns to the viewer (1:18).

## Interview answers

- **Look:** 3D, almost black.
- **El Silbón:** first tiny and far away under a street lamp, then only wet footprints, then once clearly, bent over your bed.
- **His face:** a dried-out corpse. Cracked grey skin over a skull, long wet hair under the hat, deep black eyes, teeth behind lips shaped for whistling.
- **You:** the plain pale stickman, no beanie.
- **Grandma:** an old woman's whisper with a light Venezuelan accent.
- **Scare:** slow reveal, no jump scare.
- **Thumbnail:** him bent over your bed while you look at your phone.

## Caption

> When he's loud, he's far away. When he's quiet, he's next to you. So do you PRETEND TO SLEEP or RUN?
> Comment A or B. The winner is part 2.
>
> El Silbón is a real legend from Venezuela.
>
> #elsilbon #urbanlegend #scarystories #horrortok #stickman

Pin this comment: Nobody pick C: whistle back.

YouTube title: When He's Quiet, He's Next to You (El Silbón)

## Rebuild

The render takes about 25 minutes in a cloud session when it is split into parts that run three at a time. The finished file (74 MB) was joined from single pictures with ffmpeg at crf 22.5 and at most 7 Mbit/s. At crf 25 the darkest parts got blocky.

```bash
npm install
```

```bash
python3 scripts/mix9.py
```

```bash
npx remotion render HesLeaving out/09-hes-leaving.mp4 --crf=22.5 --max-rate=7M --buffer-size=14M
```

```bash
npx remotion still HesLeavingCover out/09-hes-leaving.jpg
```

El Silbón's head and hands (`public/models/`) come out of `python3 scripts/sculpt.py`. That only has to run again if you want to change his face.
