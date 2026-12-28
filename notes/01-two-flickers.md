# 01 Two flickers (Night 1)

- **Video:** `out/01-two-flickers.mp4` (68.4 s, 1080x1920, 30 fps)
- **Thumbnail:** `out/01-two-flickers.jpg`
- **Ending:** comment choice, HIDE (trust the light) or RUN (trust the phone)
- **Voices (ElevenLabs plugin):** narrator Brian `nPczCjzI2devNBz1zQrb`, Dad Chris `iP95p4xoKVk53GoZ742B`, unknown voice Callum `N2lVS1w4EtoT3dr4eOWO` pitched down with a whisper layer from Schmitz `chQx45TGebwefgePtdqT`
- **Music:** one ElevenLabs track, "cinematic horror underscore", cut into a music box start, a low drone and a rising part (`audio/music.mp3`)
- **Rule bent on purpose:** the narration is first person ("I'm deaf") because the given script is. `CLAUDE.md` asks for "you" or pure dialogue.

## Script

> I'm deaf. Every night, my dad comes in my room to "say" goodnight. He flickers the light twice. It's our code.
> This year for Christmas, he got me a phone. And it can listen to... everything.
> *Phone, DAD: Merry Christmas, buddy.*
>
> It was 3:14 AM. I was up late on my phone. One new notification.
> *Phone, DAD, 31 ft away: He's asleep.*
> It's just me and Dad in this house. So who was he talking to?
> *Phone, UNKNOWN VOICE, 31 ft away: Does he know?*
> *Phone, DAD: No. He still thinks I'm his dad.*
>
> I've never heard my dad's voice. How would I know?
> I can't hear footsteps. But I can feel them... through the floor. They stopped. Right outside my door.
> So I hid the phone... and shut my eyes.
> The light flickered. Once. Twice. Three times.
> Three means... hide. And only my real dad knows that.
> *Phone, UNKNOWN VOICE, 1 ft away: He's awake.*
>
> Do I hide... or do I run?

## Clues to use in Night 2

None of these are said out loud, so comments can find them.

- The real dad wears round glasses: at the goodnight wave, in the photo, and at the switch on the third flicker.
- The "Dad" on Christmas morning, in the hall and at the bed has no glasses.
- The lamp on the end card flickers three times too. Then the tall one is behind the kid.

## Caption

> My dad says goodnight by flickering the light. Two means goodnight. Three means hide.
> Would you HIDE or RUN? Comment one.
>
> #scarystories #horrortok #stickman #scary #whatwouldyoudo

YouTube title: My Phone Heard Something I Couldn't (Night 1)

## Rebuild

The render takes about 75 minutes in a cloud session, because it has no graphics card.

```bash
npm install
```

```bash
python3 scripts/mix.py /tmp/mix.wav
```

```bash
npx remotion render Video out/01-two-flickers.mp4
```
