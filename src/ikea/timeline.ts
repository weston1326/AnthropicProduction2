import {script, type Clock} from '../timeline';
import data from './timeline.json';

export const END = data.end;
export const TOTAL = Math.round(END * data.fps);
export const {dots, found, photo, seen, typing, lamps, eye, nolight, passing, names, coming, buzz, wrote, it, tag, ask, write} = data;
export const {at, until, captions} = script(data.voice);

/** It runs in real time and hits nine o'clock, closing time, on the frame the first lamp dies. */
export const storyClock = (t: number): Clock => {
  const s = 60 * 60 * 9 + Math.floor(t - lamps[0] + 1e-6);
  const pad = (n: number) => String(Math.floor(n) % 60).padStart(2, '0');
  return {hh: String(Math.floor(s / 3600)), mm: pad(s / 60), ss: pad(s), ap: 'PM', red: t >= lamps[0]};
};
/** The one next to you is talking. He whispers, so the screen has to say who it is. */
export const whisper = (t: number) => data.voice.some((x) => x.src === 'f7-erik' && t >= x.at && t < x.at + x.out - x.in + 0.28);
/** Who is still hiding: you, then you and the one next to you, then everybody it ever kept. 32,000 is how many signed up for the real game. */
export const hiding = (t: number) => {
  if (t < eye) return 1;
  if (t < names) return 2;
  if (t >= write) return 32001;
  return Math.round(2 * Math.pow(16000, Math.min(1, (t - names) / 2.6)));
};
