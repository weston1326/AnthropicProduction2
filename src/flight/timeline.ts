import {script, type Clock} from '../timeline';
import {clamp, lerp, n1} from '../three/util';
import data from './timeline.json';

export const END = data.end;
export const TOTAL = Math.round(END * data.fps);
export const {ding, light, stop, reveal, steps} = data;
export const [TURN, TURNED] = data.turn;
export const [WRITE, WROTE] = data.write;
export const {at, until, captions} = script(data.voice);

/** Seconds since 3:41 AM. The night runs four times too fast, and joins up with itself when the video loops. */
export const storyClock = (t: number): Clock => {
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  const s = 7 + t * 4.1;
  return {hh: '3', mm: pad(41 + Math.floor(s / 60)), ss: pad(s % 60), ap: 'AM', red: true};
};

/** How fast the plane is falling, 0..1. It starts when the call light comes on. Nobody says so. */
export const dive = (t: number) => 0.12 * clamp((t - light) / 6) + 0.88 * Math.pow(clamp((t - until('dontread')) / (END - until('dontread'))), 1.3);
export const altitude = (t: number) => {
  let fall = 0;
  for (let x = light; x < t; x += 0.1) fall += dive(x) * 0.1;
  return Math.round((34100 + 9 * n1(t * 1.3, 4) - fall * lerp(420, 1650, dive(t))) / 10) * 10;
};

/** How loud the voice from the ceiling is, 0..1. */
export const captainTalks = (t: number) => (data.voice.some((c) => c.fx === 'phone' && t > c.at && t < c.at + c.out - c.in) ? 0.55 + 0.45 * Math.abs(n1(t * 11, 9)) : 0);
