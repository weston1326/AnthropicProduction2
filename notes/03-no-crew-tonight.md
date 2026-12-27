# 03 No crew tonight

- **Video:** `out/03-no-crew-tonight.mp4` (108.6 s, 1080x1920, 30 fps). Version 2: slower, with a new opening and a new flight attendant. Version 1 is in commit `6c90cfb`.
- **Thumbnail:** `out/03-no-crew-tonight.jpg`
- **Ending:** comment choice, HIM (he gave you the rules) or HER (she gave you the warning). Then you fall asleep again, and the last picture is the first one, so the video loops.
- **Voices (ElevenLabs plugin):** narrator Brian `nPczCjzI2devNBz1zQrb`, the captain "David - Airline Captain" `EaCGZNIZYoLgxVzmLOPI` (through a loudspeaker, then with no loudspeaker when he is behind you)
- **Music:** one ElevenLabs track, a low drone that climbs slowly (`audio/f3-music.mp3`). It stops dead twice: when she stops walking, and just before he opens his eyes. The lullaby at the start and the end is an original tune made in `scripts/mix3.py`.
- **Two rules bent, on purpose:** it is longer than 85 seconds, because the new opening needed the room. It is on a plane and not in the house, so it is labeled FLIGHT 341 and not Night 3.

## Script

> Imagine you fall asleep on an overnight flight. When you wake up, the cabin is pitch black. And everyone around you is smiling.
> Then you notice something in the seat pocket. A safety card. It says: if the flight attendant smiles at you, smile back.
>
> *Captain, loudspeaker: This is your captain. There is no flight attendant on this flight. If you see one... follow these rules. One. Don't drink what she pours. Two. Don't call for her. Three. Never smile back.*
>
> Then someone pours you a drink. Everyone else drank theirs. And now, she's smiling at you.
> The card says: smile back. The captain says: never.
> But you can't smile. You don't have a mouth. And neither does she. That's lipstick.
>
> She's leaving. Then your call light turns on. You didn't touch it.
> She stops. Only her head turns.
>
> She's going to draw you a smile. And you can't even scream.
> But she writes something on your napkin.
> *Napkin, in lipstick: HE'S NOT THE CAPTAIN*
> *Captain, loudspeaker: Don't read that.*
>
> How can he see you? That voice isn't coming from the cockpit. It's coming from the seat behind you.
> *Captain, whisper: You read it... didn't you?*
>
> So who do you trust? Him? Or her?
> *Captain, whisper: Go back to sleep.*

## The flight attendant

- Almost human: pale skin, wet eyes with tiny pupils, thin veins, hair pulled back too tight. She has a nose but no mouth, only lipstick.
- Too tall and too thin. Standing up, her head almost touches the ceiling.
- She moves wrong. She stands still, then she is suddenly closer. She never blinks.
- Her smile is wider every time you see her.

## Clues nobody says out loud

- He is there from the first frame: a captain's hat and two small eyes in the seat behind you.
- The people next to you are already smiling in their sleep.
- The safety card has one more line, "IF YOU CAN'T SMILE", and the rest of it is blacked out.
- The woman printed on the card turns her head and looks at you.
- Her picture on the call button is smiling.
- His fingertips are red. He pressed your call light, and his hand slides away when it comes on.
- She puts one finger up before she wipes her mouth. She was telling you to be quiet, because he was listening.
- The height at the top of the screen starts to fall when the light comes on. Nobody mentions it.

## Caption

> The card says smile back. The captain says never. So who do you trust, HIM or HER?
> Comment one.
>
> #scarystories #horrortok #stickman #whatwouldyoudo #flightattendant

Pin this comment: Look at his fingers. Then look at the altitude.

YouTube title: There's No Flight Attendant On This Plane

## Rebuild

The render takes about 40 minutes in a cloud session when it is split into three parts that run together, and about two hours in one go.

```bash
npm install
```

```bash
python3 scripts/mix3.py
```

```bash
npx remotion render Flight out/03-no-crew-tonight.mp4
```

```bash
npx remotion still FlightCover out/03-no-crew-tonight.jpg
```
