# 05 You don't have a basement

- **Video:** `out/05-no-basement.mp4` (75.6 s, 1080x1920, 30 fps)
- **Thumbnail:** `out/05-no-basement.jpg`
- **Ending:** comment choice, RUN (it runs too) or STAND STILL (it's right behind you). The last picture turns back into the first one, so the video loops.
- **Voices (ElevenLabs plugin):** narrator Brian `nPczCjzI2devNBz1zQrb`, the camera app "Eryn - AI Assistant, Customer Service" `DXFkLCBUTmvXpp2QwZjA` (through a phone speaker)
- **Music:** one ElevenLabs track, a low drone with single deep chords that swell (`audio/f4-music.mp3`). It stops dead when the feed freezes, when the light goes out over the rules, before the fourth step, and before the bedroom camera.
- **One rule bent, on purpose:** this is a new man in a new house, so there is no "Night" label.

## Script

> You live alone. So who's in your window?
> You blink, and it's gone.
> Twelve hours at work. You just need sleep.
> Then your phone buzzes.
>
> *Camera app: Motion detected. Room: Basement.*
>
> You don't have a basement. You own three cameras. The app shows four.
> There's a chair. Something is sitting in it, looking up.
> You take one step. Its head turns. You step back. It follows.
> Its ceiling is your floor.
>
> The feed freezes. When it comes back, the chair is empty. But there are rules on the wall. Three rules, about you.
> One. Only walk when he walks.
> Two. Hide before 12:40. You got home at 12:38.
> Three. Never touch him. That one is crossed out.
>
> So you test it. Three steps. You heard four.
>
> *Camera app: Motion detected. Room: Bedroom.*
>
> It only moves when you move. So do you run? Or stand still?

## Clues nobody says out loud

- You normally get home at 12:40. Tonight it is 12:38. You came home two minutes early, and that is why you saw it.
- After you blink, the curtain is still moving.
- While you lock the front door, it is watching from the dark room. Its arm is across the doorway.
- When the lamp goes out, two small eyes open under your bed (0:08). The way down is right there.
- In the drawing on its wall, the man has a red tie. You hung yours on the hook. When the bedroom camera comes on, it is wearing it.
- There are photos of you on its wall. In two of them you are asleep.
- The first time you see the wall, rule three is not crossed out. The light goes out for half a second, and then it is.
- You own three cameras. The basement is number four and the bedroom is number five. Somebody has been adding them.

## Caption

> Motion detected. Room: Basement. But you don't have a basement. So do you RUN or STAND STILL?
> Comment one.
>
> #scarystories #horrortok #stickman #whatwouldyoudo #securitycamera

Pin this comment: Look under the bed at 0:08. Then look at the tie.

YouTube title: Motion Detected: Basement. You Don't Have One.

## Rebuild

The render takes about 20 minutes in a cloud session when it is split into three parts that run together. The rate cap (8M) matters: without it the grain in the camera shots pushes the file over GitHub's 100 MB limit.

```bash
npm install
```

```bash
python3 scripts/mix5.py
```

```bash
npx remotion render Basement out/05-no-basement.mp4 --crf=25 --max-rate=8M --buffer-size=16M --audio-bitrate=320k
```

```bash
npx remotion still BasementCover out/05-no-basement.jpg
```
