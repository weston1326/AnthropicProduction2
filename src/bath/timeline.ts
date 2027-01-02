import {lerp} from '../three/util';
import {script, type Clock} from '../timeline';
import data from './timeline.json';

export const END = data.end;
export const TOTAL = Math.round(END * data.fps);
/** From here on the first picture is back, so that the film runs in a circle. */
export const LOOP = END - 0.45;
/** `dies` is when each candle goes out, `sent` and `typing` are the chat, `slap` her hand on the glass, `tap` the water, `quiet` when everything stops. */
export const {knocks, hush, lift, rise, dies, buzz, sent, typing, slap, tap, quiet, lock, opens} = data;
export const ask = data.end_card;
export const {at, until, captions} = script(data.voice);
/** Close-ups of the chat. Its top line runs behind the big clock there. */
export const CLOSE = [[25.7, 27.35], [29.25, 31.95], [70.85, ask]];

const sample = (list: number[], from: number, perSecond: number) => (t: number) => {
  const k = (t - from) * perSecond;
  return k < 0 || k >= list.length - 1 ? 0 : lerp(list[Math.floor(k)], list[Math.floor(k) + 1], k % 1);
};
/** How loud she cries, 0..1, and how far her mouth is open while she speaks, both measured from the recordings. */
export const sob = sample(data.sob, 0, 15);
export const jaw = sample(data.jaw, 65.3, 30);

/** Seconds past 3:12 AM. */
const START = 7;
/** When she writes that she is nine minutes away, the clock turns into a countdown. */
export const countdown = at('m-nine') + 0.06;
export const storyClock = (t: number): Clock => {
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  const s = 12 * 60 + START + (t >= LOOP ? t - LOOP : t);
  return {hh: '3', mm: pad(s / 60), ss: pad(s % 60), ap: 'AM', red: true};
};
/** Minutes and seconds until Mom is home, or nothing while nobody is coming. */
export const home = (t: number) => {
  if (t < countdown || t >= LOOP) return null;
  const s = Math.ceil(540 - (t - countdown));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
