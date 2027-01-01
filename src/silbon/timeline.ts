import {script, type Clock} from '../timeline';
import data from './timeline.json';

export const END = data.end;
export const TOTAL = Math.round(END * data.fps);
export const {notes, blast, hush, face, steps, son, rattle, answer, gone, louder, buzz, sent, seen, typing, loud, barely, red, legs, run, stopped, turned, closer, ask} = data;
export const {at, until, captions} = script(data.voice);

/** 1:47 AM, in real time. It turns red when Nico can barely hear it. */
export const storyClock = (t: number): Clock => {
  const s = 3 + Math.floor(t + 1e-6);
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return {hh: '1', mm: pad(47 + s / 60), ss: pad(s % 60), ap: 'AM', red: t >= red};
};

/** How loud the whistle is where you are, 0 to 1. Picture and sound both read it: a loud note shakes the window. */
export const shake = (t: number) => {
  if (t < blast) return 0.16 * notes.reduce((a, n) => Math.max(a, t < n ? 0 : Math.exp(-(t - n) / 0.3)), 0);
  if (t < hush) return Math.exp(-(t - blast) / 0.9);
  if (t < louder[0]) return 0;
  if (t < loud) return 0.85 * louder.reduce((a, n) => Math.max(a, t < n ? 0 : Math.exp(-(t - n) / 0.5)), 0) + 0.12;
  if (t < at('foryou') - 0.1) return 0.3;
  if (t < at('quieter') - 0.1) return Math.exp(-(t - at('foryou') + 0.1) / 0.8);
  return t > at('stays') ? 0.35 : 0;
};
