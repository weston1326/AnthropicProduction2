# 06 One second late

- **Video:** `out/06-one-second-late.mp4` (75.9 s, 1080x1920, 30 fps)
- **Thumbnail:** `out/06-one-second-late.jpg`
- **Ending:** comment choice, BREAK (get out, or vanish) or COPY (stay alive, stay his). The light goes out, the diner lamps come back on, and the last picture runs into the first one, so the video loops.
- **Voice (ElevenLabs plugin):** narrator Brian `nPczCjzI2devNBz1zQrb`, whispering on the last word
- **Music:** one ElevenLabs track, a low drone with bowed glass tones and one long swell (`audio/f6-music.mp3`). It stops dead when your hands stop, before the slam, when you miss one, and before you see it from his side.
- **Two rules bent:** the new hook sets the scene first ("Imagine that you just got off your shift at Waffle House"), so the threat is not there in the first 3 seconds. That is the hook that was asked for. And this is a bathroom you have not seen before, so there is no "Night" label. There is no phone in this one either.
- **Version 2:** the old opening ("Imagine if your reflection was late") made way for the Waffle House opening. From "You wave" on, only two short moments changed: the replay at 0:57 and the last half second.

## Script

> Imagine that you just got off your shift at Waffle House.
> You walk into the bathroom.
> When you go to wash your hands, you notice something.
> His hands. They were late.
>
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

- Jim's name tag is backwards, and the sign in the window is not. From inside it should be the other way round (0:00).
- In the diner window he still has his vest on for one more second (0:00).
- You turn on the tap. In the mirror it stays dry for one second (0:05).
- The clock at the top says 12:50 for the first 55 seconds. That is what 02:51 looks like in a mirror. The little clock next to the sink says the same.
- The sign behind you is backwards the first time you see it (0:15). In the mirror you can read it.
- His light is warm and his door has a hallway behind it. Your light is cold and your door is shut.
- Your hand stays gone until the video starts over. The ones in the doorways are missing the same hand. The ones that grab you are not.
- At 0:57 you wash your hands again, seen from his side. Now you are the one who moves first.
- The whispered "me" comes back one second later, from behind the glass.
- When the lamp goes out, there are more eyes than there should be (1:14).

## Caption

> You just got off your shift at Waffle House. You wash your hands. Your reflection is one second late. So do you BREAK the glass, or keep COPYING it?
> Comment one.
>
> #wafflehouse #scarystories #horrortok #stickman #whatwouldyoudo

Pin this comment: Look at the clock at the top. Now look at it in a mirror.

YouTube title: After Your Shift at Waffle House, Your Reflection Is One Second Late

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
