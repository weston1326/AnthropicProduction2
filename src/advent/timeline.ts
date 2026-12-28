import {script, type Clock} from '../timeline';
import data from './timeline.json';

export const END = data.end;
export const TOTAL = Math.round(END * data.fps);
export const {rewind, click, crack, reveal, run, buzz, tap, knock, facedown, eyes, bump, fingers, calls} = data;
export const {at, until, captions} = script(data.voice);

/** When door `n` opens. */
export const opens = (n: number) => data.opens[n - 1][1];
/** The last door that opened. The film starts on the last night and then goes back to the first. */
export const door = (t: number) => (t < rewind ? 23 : data.opens.filter(([, o]) => t >= o).length);
/** Every door cuts the distance in half, down to one foot behind door 24. */
export const distance = (n: number) => {
  const ft = 2 ** (24 - n);
  return ft < 5280 ? `${ft.toLocaleString('en-US')} FT` : `${Math.round(ft / 5280).toLocaleString('en-US')} MI`;
};

/** Doors unlock at 12:24 AM. From each of these film seconds on, the clock runs from that many seconds after midnight. */
const MIDNIGHT24 = 1440;
const JUMPS: [number, number][] = [
  [0, 1400],
  [rewind, MIDNIGHT24],
  [18.18, 11230],
  ...[2, 3, 4, 5, 10, 14].map((n): [number, number] => [opens(n), MIDNIGHT24]),
  [30.48, 2412],
  [33.05, MIDNIGHT24 - 1],
  [opens(15), MIDNIGHT24],
  [opens(20), MIDNIGHT24],
  [41.7, 1890],
  [44.6, 3127],
  [opens(21), MIDNIGHT24],
  [opens(22), MIDNIGHT24],
  [opens(23), MIDNIGHT24],
  [55.75, MIDNIGHT24 - (click - 55.75)],
  [END - 0.7, 1400 - 0.7],
];
export const storyClock = (t: number): Clock => {
  const [t0, s0] = JUMPS.filter(([a]) => t >= a).pop()!;
  const s = s0 + t - t0 + 1e-3;
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return {hh: String(Math.floor(s / 3600) || 12), mm: pad((s / 60) % 60), ss: pad(s % 60), ap: 'AM', red: t < rewind || t > 33};
};
/** When the clock jumps, for a small kick on screen. */
export const jumps = JUMPS.slice(1).map(([t]) => t);
