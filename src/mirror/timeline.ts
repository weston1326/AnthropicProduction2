import {script} from '../timeline';
import data from './timeline.json';

/** The opening was put in front of a finished film, so it runs in negative seconds: 0 is where the old first line was. */
export const START = data.start;
export const END = data.end;
export const FROM = Math.round(START * data.fps);
export const TOTAL = Math.round(END * data.fps) - FROM;
export const {open, vest, tap, stop, late, wave, again, slam, breath, write, tilt, blinks, moves, lag, miss, crack, gone, run, fling, lamps, turn, flips, hud, first, pull, off} = data;
export const {at, until, captions} = script(data.voice);
