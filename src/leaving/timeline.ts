import {script, type Clock} from '../timeline';
import data from './timeline.json';

export const END = data.end;
export const TOTAL = Math.round(END * data.fps);
/** `calls` are the top notes of his tune: start, length, how hard they shake your room. `lamps` is when each street lamp dies, nearest first. `steps` fall in the hall, `rug` next to your bed. */
export const {calls, flip, crack, lamps, steps, opens, sent, seen, typing, rug, hush, drops, light, eyes, off, ask} = data;
export const {at, until, captions} = script(data.voice);

/** Seconds since 3:00 AM: 3:14 when you wake up, 3:16 when you write, 3:17 when the screen goes dark. */
const night = (t: number) => {
  const marks = [[0, 839.5], [flip, 840], [at('sixteen') - 0.3, 960], [off, 1020], [END, 1031]];
  const i = Math.max(1, marks.findIndex(([x]) => t < x)) || marks.length - 1;
  const [[a, x], [b, y]] = [marks[i - 1], marks[i]];
  return x + ((y - x) * (t - a)) / (b - a);
};
export const storyClock = (t: number): Clock => {
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  const s = night(Math.min(t, END - 0.01));
  return {hh: '3', mm: pad(s / 60), ss: pad(s % 60), ap: 'AM', red: true};
};
