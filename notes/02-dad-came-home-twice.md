# 02 Dad came home twice (Night 2)

- **Video:** `out/02-dad-came-home-twice.mp4` (65.8 s, 1080x1920, 30 fps)
- **Thumbnail:** `out/02-dad-came-home-twice.jpg`
- **Ending:** comment choice, VOICE (the phone says Dad) or GLASSES (the rules say Dad)
- **Voices (ElevenLabs plugin):** narrator Brian `nPczCjzI2devNBz1zQrb`, both dads Chris `iP95p4xoKVk53GoZ742B` (the one under the bed is the same voice, whispering)
- **Music:** ElevenLabs music box over a slow pulse (`audio/n2-music.mp3`), then a rising string swell (`audio/n2-tension.mp3`). It drops out while you hold your breath.
- **Stands alone:** Night 1 is not needed to follow it. It does not say the audience voted.

## Script

> Your dad came home twice tonight. Once at nine. Once at midnight. And you let both of them in.
> Now one of them is looking for you.
>
> Dad taped three rules under your bed. Don't make a sound. No glasses? Not Dad. And trust the phone.
> You're deaf. So the phone listens for you.
> *Phone, DAD, 4 ft away: You awake, buddy?*
> The phone says that's Dad. But he's not wearing glasses.
>
> He just found the pillows.
> *Phone, BREATHING, 0 ft, too loud.*
> That breathing is you. You're too loud. Hold your breath.
> He's listening. Not yet. Not yet. He's gone.
>
> But the phone still hears breathing. And you're still holding yours.
> He's wearing Dad's glasses.
> *Phone, UNKNOWN VOICE, 2 ft away: It's me, buddy.*
> And the other one heard you gasp.
> *Phone, DAD, 6 ft away: It's me, buddy.*
>
> One has Dad's glasses. One has Dad's voice. Which one is Dad?

## Clues to use in Night 3

None of these are said out loud, so comments can find them.

- Rule 3 is written under "love, Dad", in different handwriting. Dad did not write it.
- The phone's saved voice for Dad is dated Dec 25. That is the day the man without glasses gave it to him (Night 1).
- The man under the bed only whispers, so the phone cannot match him to anyone.
- He is there from the first frame: the cracked lens shines in the dark on the left.
- On the end card the man under the bed blinks three times. On Night 1, three flickers meant hide.
- The kid is deaf, and both of them speak out loud to him. The real dad uses the light.

## Caption

> Glasses can be stolen. Voices can be copied. So which one is Dad?
> Comment VOICE or GLASSES.
>
> #scarystories #horrortok #stickman #scary #whatwouldyoudo

Pin this comment: Look at rule 3 again.

YouTube title: Your Dad Came Home Twice (Night 2)

## Rebuild

The render takes about 25 minutes in a cloud session when it is split into three parts that run together, and over an hour in one go.

```bash
npm install
```

```bash
python3 scripts/mix2.py
```

```bash
npx remotion render Night2 out/02-dad-came-home-twice.mp4
```

```bash
npx remotion still Night2Cover out/02-dad-came-home-twice.jpg
```
