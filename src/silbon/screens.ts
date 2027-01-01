import {F, H, W} from '../three/phone';
import type {Stage} from '../three/stage';
import {eout, ss} from '../three/util';
import {barely, loud, run, seen, sent, storyClock, typing} from './timeline';

/** What you type, and when: [first key, last key, send, text]. */
const DRAFTS: [number, number, number, string][] = [
  [33.5, 34.5, sent[0], 'the whistle is SO LOUD'],
  [34.92, 35.74, sent[1], 'loud = far. ur safe'],
  [48.55, 49.05, run, 'RUN'],
];
type Msg = {t: number; me?: boolean; text: string; px: number; meta?: (t: number) => string};
const LIST: Msg[] = [
  {t: -9, text: 'cant find toro', px: 64, meta: () => '1:31 AM'},
  {t: -9, me: true, text: 'did u try the road', px: 64, meta: () => 'Seen 1:33 AM'},
  {t: -9, text: 'he stopped barking', px: 64, meta: () => '1:47 AM'},
  {t: sent[0], me: true, text: DRAFTS[0][3], px: 80},
  {t: sent[1], me: true, text: DRAFTS[1][3], px: 80, meta: (t) => (t < seen ? 'Delivered' : 'Seen 1:47 AM')},
  {t: loud, text: 'loud?', px: 128},
  {t: barely, text: 'i can barely hear it', px: 104},
  {t: run, me: true, text: 'RUN', px: 170, meta: () => 'Delivered'},
];
const dots = (t: number) => t > typing[0] && t < typing[1] || (t > loud + 0.5 && t < barely) || t > run + 0.5;

const HEAD = 296; // where the top bar ends
const FLOOR = 960; // where the newest line ends: above the captions
const KEYS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

/** Your chat with Nico, as it is at `t`. */
export const chat = (s: Stage, t: number) => {
  const {phone} = s;
  const {g} = phone;
  phone.page(storyClock(t), false, () => {
    const lines = (m: Msg) => {
      g.font = F(m.px, 600);
      const out = [''];
      for (const word of m.text.split(' ')) {
        const next = `${out[out.length - 1]} ${word}`.trim();
        if (g.measureText(next).width > 640) out.push(word);
        else out[out.length - 1] = next;
      }
      return out;
    };
    const tall = (m: Msg) => lines(m).length * m.px * 1.18 + 52 + (m.meta ? 62 : 0) + 24;
    const here = LIST.filter((m) => t >= m.t);
    const typingNow = dots(t);
    // everything slides up as the newest one comes in
    let y = FLOOR - here.reduce((a, m) => a + tall(m) * eout(m.t, m.t + 0.2, t), 0) - (typingNow ? 130 : 0);
    g.save();
    g.beginPath();
    g.rect(0, HEAD, W, H); // old ones go away under the top bar
    g.clip();
    for (const m of here) {
      const k = eout(m.t, m.t + 0.2, t);
      let top = y;
      y += tall(m) * k;
      if (y < HEAD) continue;
      g.globalAlpha = k;
      g.textAlign = 'left';
      const ls = lines(m);
      const [bw, bh] = [Math.max(...ls.map((l) => g.measureText(l).width)) + 84, ls.length * m.px * 1.18 + 52];
      const x = m.me ? W - 44 - bw : 44;
      g.fillStyle = m.me ? '#1f6fe0' : '#262f3b';
      g.beginPath();
      g.roundRect(x, top, bw, bh, 46);
      g.fill();
      g.fillStyle = '#f6f9fd';
      ls.forEach((l, i) => g.fillText(l, x + 42, top + 26 + m.px * (0.93 + 1.18 * i)));
      top += bh;
      if (m.meta) {
        g.fillStyle = '#9fb0c8';
        g.font = F(m.t > 0 ? 42 : 34, 600);
        g.textAlign = m.me ? 'right' : 'left';
        g.fillText(m.meta(t), m.me ? W - 56 : 56, top + 46);
      }
      g.globalAlpha = 1;
    }
    g.restore();
    if (typingNow) {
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
    // your little brother
    g.fillStyle = '#0e131b';
    g.fillRect(0, 100, W, HEAD - 100);
    g.fillStyle = '#2f8f86';
    g.beginPath();
    g.arc(106, 212, 58, 0, 7);
    g.fill();
    g.fillStyle = '#eef6f5';
    g.font = F(60, 700);
    g.textAlign = 'center';
    g.fillText('N', 106, 234);
    g.textAlign = 'left';
    g.fillStyle = '#f0f5fb';
    g.fillText('Nico', 190, 212);
    g.fillStyle = typingNow ? '#7fd6cd' : '#8d9bb0';
    g.font = F(40, 600);
    g.fillText(typingNow ? 'typing…' : 'online', 190, 264);
    // the line you type in, and the keys
    const d = DRAFTS.find(([a, , c]) => t >= a && t < c);
    const draft = d ? d[3].slice(0, Math.ceil(d[3].length * ss(d[0], d[1], t))) : '';
    g.fillStyle = '#141a23';
    g.beginPath();
    g.roundRect(36, FLOOR + 22, W - 72, 100, 50);
    g.fill();
    g.fillStyle = draft ? '#f3f7fd' : '#5e6b7e';
    g.font = F(50, 600);
    g.fillText(draft || 'Message', 84, FLOOR + 90);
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

/** What lights up on the sill: one message that came in while you were not looking. */
export const notice = (s: Stage, t: number, t0: number) => {
  const {g} = s.phone;
  s.phone.page(storyClock(t), false, () => {
    g.textAlign = 'center';
    g.fillStyle = '#eef4fc';
    g.font = F(230, 600);
    g.fillText('1:47', W / 2, 500);
    const k = eout(t0, t0 + 0.2, t, 4);
    g.globalAlpha = k;
    g.fillStyle = '#28323f';
    g.beginPath();
    g.roundRect(30, 640 + 50 * (1 - k), W - 60, 400, 60);
    g.fill();
    g.fillStyle = '#2f8f86';
    g.beginPath();
    g.arc(140, 745 + 50 * (1 - k), 66, 0, 7);
    g.fill();
    g.textAlign = 'left';
    g.fillStyle = '#fff';
    g.font = F(80, 700);
    g.fillText('Nico', 236, 772 + 50 * (1 - k));
    g.font = F(88, 600);
    g.fillText('he stopped', 76, 900 + 50 * (1 - k));
    g.fillText('barking', 76, 1000 + 50 * (1 - k));
    g.globalAlpha = 1;
  });
};
