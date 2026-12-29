import {script} from '../timeline';
import data from './timeline.json';

/** The opening was put in front of a finished film, so it runs in negative seconds: 0 is where the old first line was. */
export const START = data.start;
export const END = data.end;
export const FROM = Math.round(START * data.fps);
/** The film's frames that made it into the video. `skip` was cut out later, in whole frames; every time in the film still counts them. */
const kept = Array.from({length: Math.round(END * data.fps) - FROM}, (_, i) => i).filter((i) => !data.skip.some(([a, b]) => i + FROM >= a && i + FROM < b));
export const TOTAL = kept.length;
export const shown = (frame: number) => kept[frame];
export const {open, vest, tap, stop, late, wave, again, slam, breath, write, knock, no, moves, lag, pound, miss, crack, gone, run, fling, lamps, turn, flips, hud, twist, pull, off} = data;
const said = script(data.voice);
export const {at, until} = said;
/** The lines follow each other closely here, so a caption makes way as soon as the next one is spoken. */
export const captions = said.captions.map((c, i, all) => ({...c, t1: Math.min(c.t1, all[i + 1]?.t0 ?? c.t1)}));
