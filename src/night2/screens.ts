import {F, H, RED, W, type Entry, type Phone} from '../three/phone';
import {ss} from '../three/util';
import {at, storyClock, until} from './timeline';

export type Screen2 = 'listen' | 'loud' | 'left' | 'whisper' | 'both';

const talk = (id: string, t: number) => ss(at(id) - 0.05, at(id) + 0.05, t) * (1 - ss(until(id) - 0.15, until(id) + 0.05, t));
const AWAKE: Entry = {who: 'DAD', dist: '4 ft away', time: '3:14 AM', text: 'You awake, buddy?', t0: at('awake'), t1: at('awake') + 1.15};
const WHISPER: Entry = {who: 'UNKNOWN VOICE', dist: '2 ft away', time: '3:16 AM', text: 'It’s me, buddy.', t0: at('whisper'), t1: at('whisper') + 0.8, unknown: true};
const ITS_ME: Entry = {who: 'DAD', dist: '6 ft away', time: '3:16 AM', text: 'It’s me, buddy.', t0: at('itsme'), t1: at('itsme') + 0.6};
/** When the phone stops hearing him leave and starts hearing someone else. */
export const SWITCH_TO_BREATHING = at('hears') + 0.95;

/** The one-number card, a little smaller than on Night 1: it has to end above the captions. */
const card = (p: Phone, label: string, ft: number, stop: boolean, sub: string) => {
  const {g} = p;
  g.save();
  g.translate(W * 0.1, 462);
  g.scale(0.8, 0.8);
  p.big(label, ft, 0, stop, sub);
  g.restore();
};

/** What the phone shows on Night 2. */
export const draw = (p: Phone, kind: Screen2, t: number) =>
  p.page(storyClock(t), false, () => {
    const saved = '1 saved voice: Dad (Dec 25)'; // the wrong dad had the phone that day
    if (kind === 'loud') {
      p.header(0.75 + 0.25 * Math.sin(t * 2.6), t, '255,74,61', saved);
      card(p, 'BREATHING', 0, true, 'TOO LOUD');
    } else if (kind === 'left') {
      const you = t > SWITCH_TO_BREATHING;
      p.header(you ? 0.42 : 0.16, t, you ? '255,74,61' : undefined, saved);
      if (you) card(p, 'BREATHING', 2, true, 'right next to you');
      else card(p, 'FOOTSTEPS', Math.min(19, 15 + Math.floor((t - 44.1) * 5)), false, 'going away');
    } else {
      const both = kind === 'both';
      p.header(kind === 'listen' ? talk('awake', t) * 0.65 : Math.max(talk('whisper', t) * 0.3, talk('itsme', t) * 0.65), t, undefined, saved);
      let y = 480;
      if (kind === 'listen') y = p.chip('footsteps', '4 ft', y, 1);
      p.list(kind === 'listen' ? [AWAKE] : both ? [WHISPER, ITS_ME] : [WHISPER], y, t);
    }
    const {g} = p;
    g.fillStyle = '#121a25';
    g.beginPath();
    g.roundRect(44, H - 214, W - 88, 120, 60);
    g.fill();
    g.fillStyle = RED;
    g.beginPath();
    g.arc(118, H - 154, 20 + 4 * Math.sin(t * 6), 0, 7);
    g.fill();
    g.fillStyle = '#a9bad0';
    g.font = F(44, 600);
    g.fillText('Listening for you', 168, H - 138);
  });
