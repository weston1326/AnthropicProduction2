import {script, type Clock} from '../timeline';
import data from './timeline.json';

export const END = data.end;
export const TOTAL = Math.round(END * data.fps);
export const {steps, leave, back, pillow, shut} = data;
export const [HOLD, GASP] = data.hold;
export const {at, until, captions} = script(data.voice);

/** Seconds since 3:00 AM. Runs fast, except while you hold your breath. It ends where the hook begins, so the video loops. */
const small = (t: number) => {
  const fast = 4.1;
  const quiet = [HOLD, at('gone')];
  const slow = Math.min(Math.max(t - quiet[0], 0), quiet[1] - quiet[0]);
  return 14 * 60 + 7 + (t - 6.4 - slow) * fast + slow;
};
export const storyClock = (t: number): Clock => {
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  if (t >= 2.1 && t < 3.3) return {hh: '9', mm: '02', ss: pad(14 + t), ap: 'PM', red: false};
  if (t >= 3.3 && t < 6.4) return {hh: '12', mm: '07', ss: pad(31 + t), ap: 'AM', red: false};
  const s = t < 2.1 ? small(END) + t * 4.1 : small(t);
  return {hh: '3', mm: pad(s / 60), ss: pad(s % 60), ap: 'AM', red: true};
};
