import {ss} from '../three/util';
import {script, type Clock} from '../timeline';
import data from './timeline.json';

/** All times are story time, except in `film` and `story`.
 *  `whistles`: start, how tall the line on the screen gets. He whistles four times, each time the same slow `tune` in one `breath`: seconds after the start, pitch in Hz, how long the slide to it takes.
 *  `shakes`: start, length in seconds of film, how hard your room shakes. `lamps` is when each street lamp dies, nearest first. `steps` fall in the hall: two, then one on every note he whistles there. `rug` next to your bed. */
export const {holds, breath, tune, whistles, shakes, flip, crack, lamps, steps, opens, sent, seen, typing, rug, hush, drops, light, eyes, off, ask} = data;
export const END = data.end;
/** When a moment of the story is on screen. The story nearly stands still in the `holds`: that gives his whistle time without a word on top. What has to keep moving there runs on `film(t)`. */
export const film = (t: number) => holds.reduce((x, [a, b, more]) => x + more * ss(a, b, t), t);
/** And back: which moment of the story a second of the film shows. */
export const story = (x: number) => {
  let [a, b] = [0, END + 1];
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    if (film(m) < x) a = m;
    else b = m;
  }
  return Math.round(b * 1e6) / 1e6;
};
export const TOTAL = Math.round(film(END) * data.fps);
const words = script(data.voice);
export const {at, until} = words;
/** One caption at a time: it goes when the next one starts, or his whistle. */
export const captions = words.captions.map((c, i, all) => ({...c, t1: Math.min(c.t1, all[i + 1]?.t0 ?? END, whistles.find(([x]) => x > c.t0)?.[0] ?? END)}));

/** From here on the picture is the first one again. */
export const LOOP = END - 0.45;
/** Seconds since 3:00 AM: 3:14 when you wake up, 3:16 when you write, 3:17 when the screen goes dark. It runs on while he whistles. */
const marks = [[0, 839.5], [flip, 840], [25.36, 936.871], [at('sixteen') - 0.3, 960], [off, 1020], [END, 1031]].map(([t, s]) => [film(t), s]);
const night = (t: number) => {
  const i = Math.max(1, marks.findIndex(([x]) => film(t) < x));
  const [[a, x], [b, y]] = [marks[i - 1], marks[i]];
  return x + ((y - x) * (film(t) - a)) / (b - a);
};
export const storyClock = (t: number): Clock => {
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  const s = night(Math.min(t, END - 0.01));
  return {hh: '3', mm: pad(s / 60), ss: pad(s % 60), ap: 'AM', red: true};
};
