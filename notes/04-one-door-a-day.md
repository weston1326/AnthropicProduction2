# 04 One door a day

- **Video:** `out/04-one-door-a-day.mp4` (78.9 s, 1080x1920, 30 fps)
- **Thumbnail:** `out/04-one-door-a-day.jpg`
- **Ending:** comment choice, OPEN (let him out) or DROP (break rule 3). The last picture stops at 12:23:19 and the first one starts at 12:23:20, so the video loops.
- **Voices (ElevenLabs plugin):** narrator Brian `nPczCjzI2devNBz1zQrb`, him Callum `N2lVS1w4EtoT3dr4eOWO` (a whisper, with the same whisper pitched down under it)
- **Music:** one ElevenLabs track (`audio/a4-music.mp3`): a lonely music box, a slow push, a chase, and one big hit. It goes silent twice: before his eyes open and before he comes out. The single music box notes, one for each door, are made in `scripts/mix4.py`.
- **One rule bent, on purpose:** the label is DOOR and not Night 4, because the doors are the countdown.

## Script

> He's two feet away. Can you find him?
>
> It started with an unknown number and an advent calendar. 24 doors. Behind door one, a man in the snow. Almost 1,600 miles away.
> Rule one: one door a day. Rule two: never skip a day. Rule three: keep me close.
>
> And every door cuts the distance in half. Door five, 99 miles. Door ten, 3 miles. Door fourteen, 1,000 feet. That's your street. Nobody's there.
> So you skip a day. Two doors open by themselves.
> Door twenty, 16 feet. That's inside your house. You check every room. Nobody. Dad checks the cameras. Just you.
> Door twenty-two, 4 feet. You run. Still 4 feet.
>
> Door twenty-three. 2 feet. Your back is against the wall. The cameras say you're alone. The calendar says you're not. What if they're both right?
> 12:24. 1 foot. So what's one foot from your face right now? You're holding it.
>
> Do you open it? Or drop it?
> *Him, whisper: Keep me close.*

## Clues nobody says out loud

- He is in the phone. The first picture already shows the answer: the thing two feet from your face is in your hands.
- The picture behind the doors is never your street. It is always the same road, and only he gets nearer.
- When you run, the number does not change, because you take the phone with you.
- He holds a phone too. From door 20 on, your own face is on it.
- The cameras say 2 PEOPLE for a moment, twice. The second box is around your phone.
- Rule three says "me". He wrote the rules.
- The distance is exact: every door halves it, from 1,589 miles down to one foot.
- The doors unlock at 12:24 AM, and the last one is on 12/24.
- Door 24 is your own front door, seen from the outside.
- At the end he disappears from all the other windows, one by one. The number drops to 0 FT when his fingers come out.

## Caption

> One door a day. Every door cuts the distance in half. Door 24 just unlocked, so do you OPEN it or DROP it?
> Comment one.
>
> #scarystories #horrortok #stickman #whatwouldyoudo #adventcalendar

Pin this comment: Look at the phone in his hand behind door 20.

YouTube title: Don't Open Door 24

## Rebuild

The render takes about 20 minutes in a cloud session when it is split into three parts that run together.

```bash
npm install
```

```bash
python3 scripts/mix4.py
```

```bash
npx remotion render Advent out/04-one-door-a-day.mp4 --crf=25
```

```bash
npx remotion still AdventCover out/04-one-door-a-day.jpg
```
