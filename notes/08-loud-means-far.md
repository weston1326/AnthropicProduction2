# 08 Loud means far (El Silbón)

- **Video:** `out/08-loud-means-far.mp4` (63.6 s, 1080x1920, 30 fps)
- **Thumbnail:** `out/08-loud-means-far.jpg`
- **Ending:** comment choice, COMMENT A OR B: A WHISTLE BACK (he comes for you) or B STAY QUIET (he keeps Nico). The last picture runs into the first one, so the video loops.
- **Voices (ElevenLabs plugin):** narrator Brian `nPczCjzI2devNBz1zQrb`. Your little brother Nico is "VALF - Child, Young, Playful & Sarcastic" `loY1uopAz31XyhAEhNSa`, pitched up a little in `scripts/mix8.py`.
- **Music:** the track of video 07 (`audio/f7-music.mp3`), slowed down and lower, plus a low drone made in `scripts/mix8.py`. There is no new track because the ElevenLabs credits were almost used up. The whistle is one recorded sound, bent to pitch in the same script, so that it climbs and never comes to rest. Everything stops dead when Nico says "it stopped".
- **Two rules bent:** he has a mouth, because he is the Whistler. Nobody else has one. The house is on the plains and not the house of the series, so there is no "Night" label.

## What is real

- The legend is real. It comes from the plains of Venezuela, most of all from Guanarito in the state of Portuguesa, and people tell it in Colombia too ([Wikipedia](https://en.wikipedia.org/wiki/El_Silb%C3%B3n)). One source dates it to the 19th century ([Cultura Genial](https://www.culturagenial.com/es/el-silbon/)). On screen this moment is marked "A REAL LEGEND" (0:15).
- Loud means far and quiet means near. That is the real legend, not a twist ([Wikipedia](https://en.wikipedia.org/wiki/El_Silb%C3%B3n), [Colombia.com](https://www.colombia.com/tecnologia/redes/paranormal-el-silbon-297717)).
- He killed his father and has to carry the bones in a sack forever ([Wikipedia](https://en.wikipedia.org/wiki/El_Silb%C3%B3n)). How it happened changes from telling to telling.
- A barking dog, chili or a whip keeps him away ([Colombia.com](https://www.colombia.com/tecnologia/redes/paranormal-el-silbon-297717)). That is why chilies hang at your window and Nico is looking for a dog.
- Made up: "never whistle back", Nico, and the dB numbers.

## Script

> Imagine a whistle so loud... it shakes your window.
> Good. Loud means he's far away.
> It's when it goes quiet... that he's right behind you.
>
> On the plains of Venezuela, they call him El Silbón. The Whistler.
> He killed his own father. Now he carries the bones.
> And you never... ever... whistle back. He comes to whoever answers.
>
> Tonight, it's louder than ever. So you relax.
> But your little brother is still out there, looking for the dog.
> You text him: it's loud. You're safe.
>
> *Nico: Loud? I can barely hear it.*
>
> He IS far away. From YOU.
> Loud for you. Quiet... for HIM.
> You type one word: RUN.
>
> *Nico: It's okay... it stopped.*
>
> Whistle back... and he leaves your brother. And comes for YOU.
> Or stay quiet... and it stays loud.
> Choose fast.

## Clues nobody says out loud

- In the very first picture he already holds a small one by the hand. That is what B looks like, and the video loops into it (0:00).
- A dog barks far away in the first seconds (0:05) and never again. Then Nico writes "he stopped barking" (0:30).
- The water in the glass tells you where he is. It jumps when he is far (0:03). It is dead still when he is at your window (0:11).
- The crickets stop whenever he is near.
- The hat he wears today was his father's (0:17).
- The bag has a face. Nobody says whose (0:19).
- He already stands in the mist behind Nico when you hear "your little brother" (0:31). In that shot you can hardly hear the whistle.
- After "it stopped" the meter stands at 0 dB for both of you (0:52). Nobody can tell where he is now.

## Caption

> If it's loud, you're safe. If it goes quiet, he's behind you. So do you WHISTLE BACK or STAY QUIET?
> Comment A or B.
>
> El Silbón is a real legend. Nico isn't.
>
> #elsilbon #urbanlegend #scarystories #horrortok #stickman

Pin this comment: Who saw him at 0:31?

YouTube title: Imagine a Whistle So Loud It Shakes Your Window (El Silbón)

## Rebuild

The render takes about 18 minutes in a cloud session when it is split into parts that run three at a time. In one go it takes over an hour.

```bash
npm install
```

```bash
python3 scripts/mix8.py
```

```bash
npx remotion render LoudMeansFar out/08-loud-means-far.mp4 --crf=25 --max-rate=8M --buffer-size=16M --audio-bitrate=320k
```

```bash
npx remotion still LoudMeansFarCover out/08-loud-means-far.jpg
```
