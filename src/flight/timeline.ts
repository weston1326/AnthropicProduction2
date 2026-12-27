import {script, type Clock} from '../timeline';
import {clamp, lerp, n1, ss} from '../three/util';
import data from './timeline.json';

export const END = data.end;
export const TOTAL = Math.round(END * data.fps);
export const {dark, flash, ding, light, stop, reveal, steps} = data;
export const [TURN, TURNED] = data.turn;
export const [WRITE, WROTE] = data.write;
export const {at, until, captions} = script(data.voice);

/** 11:52 PM until the lights die, then 3:41 AM. The night runs four times too fast, and rewinds when the video loops. */
export const storyClock = (t: number): Clock => {
  const asleep = (x: number) => x - 466;
  const awake = (x: number) => 13267 + (x - 5) * 4.1;
  const gone = ss(dark, dark + 1.35, t);
  const back = ss(END - 0.6, END - 0.05, t);
  const s = (Math.floor(lerp(lerp(asleep(t), awake(t), gone), asleep(t - END), back)) + 86400) % 86400;
  const h = Math.floor(s / 3600);
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return {hh: String(((h + 11) % 12) + 1), mm: pad((s / 60) % 60), ss: pad(s % 60), ap: h < 12 ? 'AM' : 'PM', red: t > dark && back < 0.5};
};

/** How fast the plane is falling, 0..1. It starts when the call light comes on. Nobody says so. At the end it is level again, for the loop. */
export const dive = (t: number) => (0.12 * clamp((t - light) / 6) + 0.88 * Math.pow(clamp((t - until('dontread')) / (END - until('dontread'))), 1.3)) * (1 - ss(END - 1, END - 0.1, t));
export const altitude = (t: number) => {
  let fall = 0;
  for (let x = light; x < t; x += 0.1) fall += dive(x) * 0.1;
  return Math.round((34100 + 9 * n1(t * 1.3, 4) - fall * lerp(420, 1650, dive(t)) * (1 - ss(END - 0.6, END - 0.05, t))) / 10) * 10;
};

/** How loud the voice from the ceiling is, 0..1. */
export const captainTalks = (t: number) => (data.voice.some((c) => c.fx === 'phone' && t > c.at && t < c.at + c.out - c.in) ? 0.55 + 0.45 * Math.abs(n1(t * 11, 9)) : 0);
