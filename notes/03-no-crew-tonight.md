# 03 No crew tonight

- **Video:** `out/03-no-crew-tonight.mp4` (67.7 s, 1080x1920, 30 fps)
- **Thumbnail:** `out/03-no-crew-tonight.jpg`
- **Ending:** comment choice, HIM (he gave you the rules) or HER (she gave you the warning). The last line runs back into the first one, so the video loops.
- **Voices (ElevenLabs plugin):** narrator Brian `nPczCjzI2devNBz1zQrb`, the captain "David - Airline Captain" `EaCGZNIZYoLgxVzmLOPI` (through a loudspeaker, then with no loudspeaker when he is behind you)
- **Music:** one ElevenLabs track, a warped vibraphone over a low drone (`audio/f3-music.mp3`). It swells until she stops, goes silent while only her head turns, then climbs to one hit on the captain's face.
- **Stands alone:** it is on a plane, not in the house, so it is labeled FLIGHT 341 and not Night 3.

## Script

> There's no flight attendant on this plane. So who just poured your drink?
> *Captain, loudspeaker: This is your captain. If you're awake... listen. One. Don't drink it. Two. Don't call for her. Three. If she smiles... smile back.*
>
> Everyone else drank theirs. Now they're all smiling. And now, she's smiling at you.
> So smile back. But you don't have a mouth. And neither does she. That's lipstick.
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
> *Captain, whisper: Smile back.*
>
> So who do you trust? Him? Or her?
> *Captain, whisper: Smile... back.*

## Clues nobody says out loud

- He is there from the first frame: a captain's hat and two small eyes in the seat behind you.
- His fingertips are red. He pressed your call light, and his hand slides away when it comes on.
- The height at the top of the screen starts to fall when the light comes on, and it never stops. Nobody mentions it.
- Her icon on the call button already has the smile.
- She puts one finger up before she wipes her mouth. She was telling you to be quiet, because he was listening.

## Caption

> There's no flight attendant on this plane. So who do you trust, HIM or HER?
> Comment one.
>
> #scarystories #horrortok #stickman #whatwouldyoudo #flightattendant

Pin this comment: Look at his fingers. Then look at the altitude.

YouTube title: There's No Flight Attendant On This Plane

## Rebuild

The render takes about 25 minutes in a cloud session when it is split into three parts that run together, and over an hour in one go.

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
