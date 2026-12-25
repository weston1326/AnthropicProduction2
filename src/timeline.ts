import data from './timeline.json';

export const FPS = data.fps;
export const END = data.end;
export const TOTAL = Math.round(END * FPS);
export const {flicks, night, steps, buzz, black} = data;

const cue = (id: string) => {
  const c = data.voice.find((x) => x.id === id);
  if (!c) throw new Error(`No voice cue called ${id}`);
  return c;
};
/** When a line starts, in seconds. */
export const at = (id: string) => cue(id).at;
export const until = (id: string) => cue(id).at + cue(id).out - cue(id).in;

export interface Cap {
  t0: number;
  t1: number;
  text: string;
}
export const captions: Cap[] = data.voice.flatMap((c) => {
  const caps = (c.caps ?? []) as [number, string][];
  const end = c.at + c.out - c.in;
  return caps.map(([s, text], i) => ({t0: c.at + s - c.in - 0.03, t1: caps[i + 1] ? c.at + caps[i + 1][0] - c.in - 0.03 : end + 0.28, text}));
});

/** The story clock in the top bar. */
export const storyClock = (t: number): {hh: string; mm: string; ss: string; ap: string; red: boolean} => {
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  if (t < 10.2) return {hh: '9', mm: '04', ss: pad(12 + t), ap: 'PM', red: false};
  if (t < 16.72) return {hh: '7', mm: '46', ss: pad(20 + t), ap: 'AM', red: false};
  const s = 7 + (t - 16.72) * 4.1; // a little over three minutes pass before the end
  return {hh: '3', mm: pad(14 + Math.floor(s / 60)), ss: pad(s % 60), ap: 'AM', red: true};
};
