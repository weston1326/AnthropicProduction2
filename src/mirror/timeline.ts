import {script} from '../timeline';
import data from './timeline.json';

export const END = data.end;
export const TOTAL = Math.round(END * data.fps);
export const {late, wave, again, slam, breath, write, tilt, blinks, moves, lag, miss, crack, gone, run, fling, lamps, turn, flips, hud, first, pull, off} = data;
export const {at, until, captions} = script(data.voice);
