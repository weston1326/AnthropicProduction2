# 07 Hide and seek

- **Video:** `out/07-hide-and-seek.mp4` (72.4 s, 1080x1920, 30 fps)
- **Thumbnail:** `out/07-hide-and-seek.jpg`
- **Ending:** comment choice, COMMENT A NAME: YOURSELF (you stay in there) or A FRIEND (you walk out, they don't). The pencil touches the tag, the counter goes up by one, and the last picture runs into the first one, so the video loops.
- **Voices (ElevenLabs plugin):** narrator Brian `nPczCjzI2devNBz1zQrb`. The whisper from the next wardrobe is Whispering Joe `JZpc1bnONUh6seOuLjQe`. A small "NEXT WARDROBE" label sits above his captions, for people who watch without sound.
- **Music:** one ElevenLabs track, a low drone that climbs (`audio/f7-music.mp3`). It stops dead when you look at your hand, when the last lamp goes out, before the phone lights up, and before the face. The cheerful shop music from the ceiling (`audio/muzak.mp3`) slows down and dies with the lamps. It comes back when you write a name.
- **One rule bent:** it is in a store and not in the house, so there is no "Night" label.

## What is real

- The ban is real. In March 2015 IKEA stopped hide and seek games in its Dutch stores, after more than 32,000 people signed up for one in Eindhoven ([NPR](https://www.npr.org/blogs/thetwo-way/2015/03/17/393564712/ikea-to-32-000-people-no-hide-and-seek-at-our-stores), [TIME](https://time.com/3746278/ikea-32000-people-hide-and-seek-game)). IKEA said it cannot keep people safe if it does not know where they are. On screen this moment is marked "THIS PART IS REAL" (0:32).
- The BILLY bookcase is from 1979 and is named after a real employee, Billy Liljedahl ([Wikipedia](https://en.wikipedia.org/wiki/IKEA_Billy)).
- Everything else is made up. The caption says so, because the video uses a real company's name.

## Script

> Imagine if this is why IKEA banned hide and seek.
>
> You're hiding in a wardrobe. Your friends text: "Found you."
> But you're still hiding.
> They send a photo. Everyone's in it. Even you.
> Look at your hand.
> You type: "That's not me."
> Sam sees it. No reply.
>
> *Whisper: They found me, too.*
> It's coming from the wardrobe next to yours.
> *Whisper: In 2015.*
> The year IKEA banned hide and seek.
> *Whisper: It sends a copy home. So nobody comes looking.*
> *Whisper: Rule one: no light. Rule two: never give it a name.*
>
> Then you see the tag on that door. Erik. The next one: Klara. Billy.
> Ever wonder why the furniture has names?
>
> Your phone lights up. It's Sam. "It made me write a name."
> Sam wrote yours.
> Now it's your turn.
>
> So who do you write down? Yourself? Or a friend?

## Clues nobody says out loud

- The tag in the first picture says YOU. Two taps of a wooden finger put dots on the O, and it is a product name (0:00).
- The prices are years: ERIK 2015.–, KLARA 1996.–, BILLY 1979.–
- STILL HIDING goes from 1 to 2 to 32,000. That is how many signed up for the real game. At the end it says 32,001.
- In the photo somebody much taller stands behind the wardrobes, over everyone's heads (0:11).
- In the photo your copy has a wooden hand and a wooden neck, and its eyes are the only ones not smiling (0:14).
- In the car park its head turns all the way round to look at you (0:36). Nobody walking next to it notices.
- The wall of his wardrobe is full of tally marks (0:27), and half of his face is wood already (0:28).
- When your phone lights up, the eye in the hole shuts. He knows rule one (0:56).
- Sam's message breaks rule one. Sam has already broken rule two. Now it wants you to break it too.
- Each piece of furniture opens its eyes when its name is read out (0:46).
- The seeker covers its face to count, but it has no eyes to cover.

## Caption

> Your friends text "found you." But you're still hiding. So who do you write down, YOURSELF or A FRIEND?
> Comment a name.
>
> The ban is real. The story isn't.
>
> #ikea #hideandseek #scarystories #horrortok #stickman

Pin this comment: The ban is real. 32,000 people signed up to hide in one IKEA in 2015. And Billy is named after a real man.

YouTube title: Imagine If THIS Is Why IKEA Banned Hide and Seek

## Rebuild

The render takes about 25 minutes in a cloud session when it is split into three parts that run together.

```bash
npm install
```

```bash
python3 scripts/mix7.py
```

```bash
npx remotion render HideAndSeek out/07-hide-and-seek.mp4 --crf=25 --max-rate=8M --buffer-size=16M --audio-bitrate=320k
```

```bash
npx remotion still HideAndSeekCover out/07-hide-and-seek.jpg
```
