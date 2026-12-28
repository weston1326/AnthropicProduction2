import {script, type Clock} from '../timeline';
import {lerp, ss} from '../three/util';
import data from './timeline.json';

export const END = data.end;
export const TOTAL = Math.round(END * data.fps);
export const {blink, bolt, lampoff, buzz, notif, steps, freeze, back, rule1, dark, test, fourth, lower} = data;
export const {at, until, captions} = script(data.voice);
/** The flashback to 12:38. */
export const [THEN, NOW] = [at('home') - 0.25, at('threeth') - 0.2];

/** 12:38 AM when you get home, 12:51 when the phone buzzes. From there the night runs four times too fast, and rewinds when the video loops. */
export const storyClock = (t: number): Clock => {
  const early = (x: number) => 38 * 60 + 11 + x;
  let s = early(t);
  if (t >= bolt - 0.5) s = 39 * 60 + 4 + (t - bolt) * 7;
  if (t >= lampoff) s = 41 * 60 + 40 + (t - lampoff) * 9;
  const night = t >= buzz[0];
  if (night) s = 51 * 60 + 7 + (t - buzz[0]) * 4.1;
  const then = t >= THEN && t < NOW;
  if (then) s = early(t - THEN + 1);
  const rewind = ss(END - 0.55, END - 0.05, t);
  s = Math.floor(lerp(s, early(t - END), rewind));
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return {hh: '12', mm: pad((s / 60) % 60), ss: pad(s % 60), ap: 'AM', red: night && !then && rewind < 0.5};
};
