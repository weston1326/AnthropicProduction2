# 09 He's leaving (El Silbón)

- **Video:** `out/09-hes-leaving.mp4` (71.2 s, 1080x1920, 30 fps)
- **Thumbnail:** `out/09-hes-leaving.jpg`
- **Replaces video 08** ("Loud means far"), which was finished but never posted. What had to get better: the story, and how El Silbón looks.
- **Ending:** comment choice, COMMENT A OR B: A PRETEND TO SLEEP or B RUN. The end card says "THE WINNER IS PART 2". The last picture runs into the first one, so the video loops.
- **Voices (ElevenLabs plugin):** narrator Brian `nPczCjzI2devNBz1zQrb`. Grandma is "Luisa - Narradora de Cuentos" `efcRUax7uSa9kpBwtDPe`, whispering.
- **Music:** one new suspense track (`audio/f9-music.mp3`), made with the ElevenLabs plugin for the timing of this script, plus a low note made in `scripts/mix9.py`. It stops dead when the wet feet reach your bed, and stays away until his eyes open.
- **The whistle:** one recorded sound, bent in the same script into the tune of the legend: do, re, mi, fa, sol, la, si, in the key of the music.
- **Rules bent:** he has a mouth, because he is the Whistler. There is no "Night" label, because this is one story with its own part 2.

## Script

> *(ear-piercing whistle)*
> At 3:14 AM, you wake up to an ear-piercing whistle.
> So loud... your window shakes.
>
> You look outside. At the end of the street... there's a man.
> A hat. A sack. He isn't moving.
> He's so far away. How can it be this loud?
>
> You hide under your blanket. You wait.
> It gets quieter. And quieter.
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
>
> *Grandma: don't let him know you're awake*
> Your phone... has been glowing this whole time.
>
> Pretend you're asleep... and hope he didn't see the light.
> Or run... while you can still hear him.

Only on screen: your first text ("theres a man outside. hes whistling"), two old messages ("que duermas bien mi amor", "goodnight abuela"), a sound line that gets flatter as he comes closer, the three rules (LOUD = FAR AWAY, QUIET = NEXT TO YOU, DON'T LET HIM KNOW), "A REAL LEGEND" and "THE WINNER IS PART 2".

## What is real

The facts come from web searches and from the sources in the notes of video 08 ([Wikipedia](https://en.wikipedia.org/wiki/El_Silb%C3%B3n), [Colombia.com](https://www.colombia.com/tecnologia/redes/paranormal-el-silbon-297717), [Cultura Genial](https://www.culturagenial.com/es/el-silbon/)).

- The legend is real. It comes from the plains of Venezuela, and people tell it in Colombia too.
- Loud means far and quiet means near. That is the real legend, not a twist.
- He killed his father and carries the bones in a sack.
- He whistles do, re, mi, fa, sol, la, si.
- Made up: the street, Grandma, and the third rule.

## Clues nobody says out loud

- The lamps go out one after the other, toward your house, while you hear "it gets quieter" (0:22).
- Each time the whistle gets quieter it also has less echo. It sounds closer, not farther.
- Wet bare feet walk through your hall before you hear "he's leaving" (0:24). Your door opens behind those words (0:25).
- While you text, the door stands open behind you, and soft wet steps come closer (0:31, 0:33, 0:35). It opens all the way while you ask what is in the sack (0:38).
- Bones knock right after "his father" (0:40).
- The crickets stop when the lamps go out, and never come back into your room.
- On the end card he turns to the viewer, and the whistle has stopped (1:08). So nobody can hear him anymore.
- The tune stops one note early. That missing note is the first sound of the video.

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

The render takes about 25 minutes in a cloud session when it is split into parts that run three at a time. The finished file (63 MB) was joined from single pictures with ffmpeg at crf 22.5 and at most 7 Mbit/s. At crf 25 the darkest parts got blocky.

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
