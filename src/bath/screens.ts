import {F, H, W} from '../three/phone';
import type {Stage} from '../three/stage';
import {eout, ss} from '../three/util';
import {at, buzz, CLOSE, sent, storyClock, typing} from './timeline';

/** What you type, and when: [first key, last key, send, text]. */
export const DRAFTS: [number, number, number, string][] = [
  [25.98, 27.05, sent[0], 'then whos in our bathroom'],
  [31.02, 31.8, sent[1], 'i called her mom'],
  [68.72, 69.72, sent[2], 'she wants me to get in the water'],
];
type Msg = {t: number; me?: boolean; text: string; px: number; meta?: (t: number) => string};
const seen = (i: number, wait: number, when: string) => (t: number) => (t < sent[i] + wait ? 'Delivered' : `Seen ${when}`);
const LIST: Msg[] = [
  {t: -9, text: 'off to work mijo. food is in the fridge', px: 62, meta: () => '9:47 PM'},
  {t: -9, me: true, text: 'ok goodnight', px: 62, meta: () => 'Seen 9:49 PM'},
  {t: at('m-work') - 0.05, text: 'still at work.', px: 122},
  {t: at('m-awake') - 0.05, text: 'why are you awake?', px: 116},
  {t: sent[0], me: true, text: DRAFTS[0][3], px: 96, meta: seen(0, 0.3, '3:12 AM')},
  {t: at('m-say') - 0.05, text: 'did you say anything to her?', px: 126},
  {t: sent[1], me: true, text: DRAFTS[1][3], px: 104, meta: seen(1, 0.25, '3:12 AM')},
  {t: at('m-home') - 0.05, text: 'im coming home', px: 112},
  {t: at('m-nine') - 0.04, text: '9 minutes', px: 158},
  {t: at('m-until') - 0.05, text: 'until then', px: 112},
  {t: at('m-does') - 0.05, text: 'do what she says', px: 126},
  {t: sent[2], me: true, text: DRAFTS[2][3], px: 92, meta: seen(2, 0.22, '3:13 AM')},
  {t: at('m-in') - 0.08, text: 'get in', px: 236},
];
const LAST = LIST[LIST.length - 1];
export const dots = (t: number) => typing.some(([a, b]) => t >= a && t < b);

const HEAD = 296; // where the top bar ends
const FLOOR = 1000; // where the newest line ends: above the captions
const KEYS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

const mom = (g: CanvasRenderingContext2D, face: HTMLCanvasElement, x: number, y: number, r: number) => {
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.clip();
  g.drawImage(face, x - r, y - r, 2 * r, 2 * r);
  g.restore();
};

/** The lock screen when her first message comes in. */
export const locked = (s: Stage, t: number, face: HTMLCanvasElement) => {
  const {phone} = s;
  const {g} = phone;
  const c = storyClock(t);
  phone.page(c, false, () => {
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#0b1420');
    bg.addColorStop(1, '#05070b');
    g.fillStyle = bg;
    g.fillRect(0, 110, W, H);
    g.textAlign = 'center';
    g.fillStyle = '#eef4fb';
    g.font = F(250, 600);
    g.fillText(`${c.hh}:${c.mm}`, W / 2, 460);
    g.font = F(48, 500);
    g.fillStyle = '#93a6bf';
    g.fillText('Tuesday', W / 2, 212);
    const k = eout(buzz, buzz + 0.28, t, 4);
    const y = 600 + 90 * (1 - k);
    g.globalAlpha = k;
    g.fillStyle = '#232e3b';
    g.beginPath();
    g.roundRect(30, y, W - 60, 340, 64);
    g.fill();
    mom(g, face, 166, y + 170, 92);
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = F(128, 700);
    g.fillText('Mom', 300, y + 178);
    g.fillStyle = '#b9c8db';
    g.font = F(54, 500);
    g.fillText('1 new message', 304, y + 262);
    g.textAlign = 'right';
    g.fillStyle = '#8d9bb0';
    g.font = F(42, 500);
    g.fillText('now', W - 84, y + 84);
    g.globalAlpha = 1;
    g.textAlign = 'left';
  });
};

/** Your chat with Mom, as it is at `t`. */
export const chat = (s: Stage, t: number, face: HTMLCanvasElement) => {
  const {phone} = s;
  const {g} = phone;
  phone.page(storyClock(t), false, () => {
    const lines = (m: Msg) => {
      g.font = F(m.px, 600);
      const out = [''];
      for (const word of m.text.split(' ')) {
        const next = `${out[out.length - 1]} ${word}`.trim();
        if (g.measureText(next).width > 650) out.push(word);
        else out[out.length - 1] = next;
      }
      return out;
    };
    const tall = (m: Msg) => lines(m).length * m.px * 1.16 + 54 + (m.meta ? 64 : 0) + 24;
    const here = LIST.filter((m) => t >= m.t);
    const hers = dots(t);
    // everything slides up as the newest one comes in
    let y = FLOOR - here.reduce((a, m) => a + tall(m) * eout(m.t, m.t + 0.2, t), 0) - (hers ? 130 : 0);
    g.save();
    g.beginPath();
    g.rect(0, HEAD, W, FLOOR + 14 - HEAD); // old ones go away under the top bar, new ones come up from behind the text field
    g.clip();
    for (const m of here) {
      const k = eout(m.t, m.t + 0.2, t);
      let top = y;
      y += tall(m) * k;
      if (y < HEAD) continue;
      g.globalAlpha = k * (m === LAST ? 1 : 1 - 0.8 * eout(LAST.t, LAST.t + 0.25, t)); // her last words stand alone
      g.textAlign = 'left';
      const ls = lines(m);
      const [bw, bh] = [Math.max(...ls.map((l) => g.measureText(l).width)) + 88, ls.length * m.px * 1.16 + 54];
      const x = m.me ? W - 44 - bw : 44;
      g.fillStyle = m.me ? '#1f6fe0' : '#262f3b';
      g.beginPath();
      g.roundRect(x, top, bw, bh, 48);
      g.fill();
      g.fillStyle = '#f6f9fd';
      ls.forEach((l, i) => g.fillText(l, x + 44, top + 27 + m.px * (0.92 + 1.16 * i)));
      top += bh;
      if (m.meta) {
        g.fillStyle = '#9fb0c8';
        g.font = F(m.t > 0 ? 44 : 34, 600);
        g.textAlign = m.me ? 'right' : 'left';
        g.fillText(m.meta(t), m.me ? W - 56 : 56, top + 48);
      }
      g.globalAlpha = 1;
    }
    g.restore();
    if (hers) {
      g.fillStyle = '#262f3b';
      g.beginPath();
      g.roundRect(44, FLOOR - 118, 196, 98, 49);
      g.fill();
      for (let i = 0; i < 3; i++) {
        const up = Math.max(0, Math.sin(t * 9 - i * 0.9));
        g.fillStyle = `rgba(214,226,242,${0.45 + 0.55 * up})`;
        g.beginPath();
        g.arc(98 + i * 44, FLOOR - 69 - 10 * up, 13, 0, 7);
        g.fill();
      }
    }
    g.textAlign = 'left';
    g.fillStyle = '#0e131b';
    g.fillRect(0, 100, W, HEAD - 100);
    mom(g, face, 110, 198, 66);
    g.fillStyle = '#f0f5fb';
    g.font = F(68, 700);
    g.fillText('Mom', 204, 200);
    g.fillStyle = hers ? '#7fd6cd' : '#8d9bb0';
    g.font = F(40, 600);
    if (!CLOSE.some(([a, b]) => t >= a && t < b)) g.fillText(hers ? 'typing…' : 'online', 206, 258);
    // the line you type in, and the keys
    const d = DRAFTS.find(([a, , c]) => t >= a && t < c);
    const draft = d ? d[3].slice(0, Math.ceil(d[3].length * ss(d[0], d[1], t))) : '';
    g.fillStyle = '#141a23';
    g.beginPath();
    g.roundRect(36, FLOOR + 22, W - 72, 100, 50);
    g.fill();
    g.fillStyle = '#f3f7fd';
    g.font = F(50, 600);
    g.fillText(draft.length > 27 ? `…${draft.slice(-26)}` : draft, 84, FLOOR + 90); // empty it stays blank: the captions lie on top of it
    g.fillStyle = '#0d1118';
    g.fillRect(0, FLOOR + 146, W, H);
    KEYS.forEach((row, j) => {
      const x0 = W / 2 - (row.length * 86) / 2;
      [...row].forEach((c, i) => {
        g.fillStyle = draft.slice(-1).toLowerCase() === c ? '#5d7da8' : '#232b36';
        g.beginPath();
        g.roundRect(x0 + i * 86 + 5, FLOOR + 170 + j * 122, 76, 104, 14);
        g.fill();
        g.fillStyle = '#aab7c8';
        g.textAlign = 'center';
        g.font = F(46);
        g.fillText(c, x0 + i * 86 + 43, FLOOR + 238 + j * 122);
      });
    });
    g.fillStyle = '#232b36';
    g.beginPath();
    g.roundRect(210, FLOOR + 536, W - 420, 104, 14);
    g.fill();
    g.textAlign = 'left';
  });
};
