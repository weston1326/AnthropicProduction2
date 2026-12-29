# 06 One second late

- **Video:** `out/06-one-second-late.mp4` (68.9 s, 1080x1920, 30 fps)
- **Thumbnail:** `out/06-one-second-late.jpg`
- **Ending:** comment choice, BREAK (get out, or vanish) or COPY (stay alive, stay his). The light goes out, the diner lamps come back on, and the last picture runs into the first one, so the video loops.
- **Voice (ElevenLabs plugin):** narrator Brian `nPczCjzI2devNBz1zQrb`, whispering on the last word. The coworker is Caroline ("Southern Wit & Warmth") `Ou96MaMLWxIDqzG2RCH8`.
- **Music:** one ElevenLabs track, a low drone with bowed glass tones and one long swell (`audio/f6-music.mp3`). It stops dead when your hands stop, before the slam, for the knock, when you miss one, when you touch the door handle, and before "You're his."
- **Two rules bent:** the new hook sets the scene first ("Imagine that you just got off your shift at Waffle House"), so the threat is not there in the first 3 seconds. That is the hook that was asked for. And this is a bathroom you have not seen before, so there is no "Night" label. There is no phone in this one either.
- **Version 2:** the old opening ("Imagine if your reflection was late") made way for the Waffle House opening.
- **Version 3:** 75.9 s became 68.9 s. A coworker knocks at the bathroom door while the mirror makes you copy it, so there are two voices to choose between: hers, and rule three. The slow parts went: "You're just tired", the rule numbers, the slow tilts and blinks. The twist is down to "That's not your reflection. You're his." The question at the end is asked from five angles. The Waffle House sign is on the thumbnail. A small "COWORKER" label sits above her captions, for people who watch without sound.

## Script

> Imagine that you just got off your shift at Waffle House.
> You walk into the bathroom.
> When you go to wash your hands, you notice something.
> His hands. They were late.
>
> You wave. It waves back. One second later.
> So you do it again.
> This time... it doesn't move. It just stares at you.
>
> Then it breathes on the glass. And it writes three rules.
> Copy me.
> Don't be late.
> Don't open your door.
>
> COWORKER, behind the door: "Jim? You still in there?"
> It shakes its head. You shake yours. Faster.
> COWORKER: "Jim!"
> Then you miss one. And your hand... is gone.
> COWORKER: "Open the door!"
>
> So you run. But there's no hallway. There's just you. And you. And you.
>
> Now look at the sign behind you. It's backwards. It's been backwards this whole time.
> That's not your reflection. You're his.
> And when he turns off the light... you go back in there.
>
> So. Do you break the glass? Or keep copying... me?
>
> COWORKER, in the dark, right next to you: "There you are."

## Clues nobody says out loud

- Jim's name tag is backwards, and the sign in the window is not. From inside it should be the other way round (0:00).
- In the diner window he still has his vest on for one more second (0:00).
- You turn on the tap. In the mirror it stays dry for one second (0:05).
- The clock at the top says 12:50 for the first 53 seconds. That is what 02:51 looks like in a mirror. The little clock next to the sink says the same.
- The sign behind you is backwards every time you can see it, first at the edge of the picture (0:07), then in full (0:33). In the mirror you can read it.
- Somebody knocks at your door. In the mirror that same door is open, and nobody is there (0:30).
- The pounding stops the moment your hand is on the handle (0:43). There is no hallway behind the door, so where was she standing?
- The last thing you hear is her voice in the dark, and it is not behind a door anymore (1:07).
- His light is warm and his door has a hallway behind it. Your light is cold and your door is shut.
- Your hand stays gone until the video starts over. The ones in the doorways are missing the same hand. The ones that grab you are not.
- The whispered "me" comes back one second later, from behind the glass.
- When the lamp goes out, there are more eyes than there should be (1:07).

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
