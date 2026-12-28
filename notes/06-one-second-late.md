# 06 One second late

- **Video:** `out/06-one-second-late.mp4` (67.2 s, 1080x1920, 30 fps)
- **Thumbnail:** `out/06-one-second-late.jpg`
- **Ending:** comment choice, BREAK (get out, or vanish) or COPY (stay alive, stay his). The light goes out, comes back on, and the last picture runs into the first one, so the video loops.
- **Voice (ElevenLabs plugin):** narrator Brian `nPczCjzI2devNBz1zQrb`, whispering on the last word
- **Music:** one ElevenLabs track, a low drone with bowed glass tones and one long swell (`audio/f6-music.mp3`). It stops dead before the slam, when you miss one, and before you see it from his side.
- **One rule bent, on purpose:** this is a bathroom you have not seen before, so there is no "Night" label. There is no phone in this one either.

## Script

> Imagine if your reflection was late.
> You wave. It waves back. One second later.
> You're just tired. So you do it again.
> This time... it doesn't move. It just stares at you.
>
> Then it breathes on the glass. And it writes three rules.
> One. Copy me.
> Two. Don't be late.
> Three. Don't open your door.
>
> It tilts its head. You tilt yours. It blinks. You blink. Faster.
> Then you miss one. And your hand... is gone.
>
> So you run. But there's no hallway. There's just you. And you. And you.
>
> Now look at the sign behind you. It's backwards. It's been backwards this whole time.
> He wasn't late. You were early.
> That's not your reflection. You're his.
> And when he turns off the light... you go back in there.
>
> So. Do you break the glass? Or keep copying... me?

## Clues nobody says out loud

- The clock at the top says 12:50 for the first 47 seconds. That is what 02:51 looks like in a mirror. The little clock next to the sink says the same.
- The sign behind you is backwards the first time you see it (0:07). In the mirror you can read it.
- His light is warm and his door has a hallway behind it. Your light is cold and your door is shut.
- Your hand stays gone until the video starts over. The ones in the doorways are missing the same hand. The ones that grab you are not.
- At 0:48 the start of the video plays again from his side. Now you are the one who moves first.
- The whispered "me" comes back one second later, from behind the glass.
- When the lamp goes out, there are more eyes than there should be (1:06).

## Caption

> Your reflection is one second late. Then it stops copying you. So do you BREAK the glass, or keep COPYING it?
> Comment one.
>
> #scarystories #horrortok #stickman #whatwouldyoudo #mirror

Pin this comment: Look at the clock at the top. Now look at it in a mirror.

YouTube title: Your Reflection Is One Second Late

## Rebuild

The render takes about 20 minutes in a cloud session when it is split into three parts that run together.

```bash
npm install
```

```bash
python3 scripts/mix6.py
```

```bash
npx remotion render Mirror out/06-one-second-late.mp4 --crf=25 --max-rate=8M --buffer-size=16M --audio-bitrate=320k
```

```bash
npx remotion still MirrorCover out/06-one-second-late.jpg
```
