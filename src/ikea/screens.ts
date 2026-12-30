import {F, H, W} from '../three/phone';
import type {Stage} from '../three/stage';
import {eout, ss} from '../three/util';
import type {Store} from './store';
import {found, photo, seen, storyClock, typing, wrote} from './timeline';

/** When you press send. */
export const SENT = 18.62;

type Msg = {t: number; who?: string; tint?: string; text?: string; px?: number; pic?: boolean; meta?: (t: number) => string};
const SAM = {who: 'Sam', tint: '#ff9d86'};
const LIST: Msg[] = [
  {t: -9, who: 'Leo', tint: '#8fd0b4', text: 'last round, they close at 9', px: 62},
  {t: -9, text: 'ur never finding me', px: 62, meta: () => 'Seen 8:42 PM'},
  {t: found, ...SAM, text: 'FOUND YOU', px: 104},
  {t: photo, ...SAM, pic: true},
  {t: SENT, text: 'thats not me', px: 84, meta: (t) => (t < seen ? 'Delivered' : 'Seen by Sam · now')},
  {t: wrote[0], ...SAM, text: 'it made me write a name', px: 84},
  {t: wrote[1], ...SAM, text: 'im so sorry', px: 84},
];
/** Sam is typing: before the first text, after yours, and at the end. */
const dots = (t: number) => (t > 5.4 && t < found) || (t > typing[0] && t < typing[1]) || (t > 57 && t < wrote[0]) || (t > wrote[0] + 0.35 && t < wrote[1]);

const HEAD = 296; // where the top bar ends
const FLOOR = 960; // where the newest line ends: above the captions
const PIC = {y: 138, h: 594, w: 620, tall: 575}; // the part of the photo that is not just dark, and its size in the chat
const KEYS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

/** The group chat, as it is at `t`. The newest line always ends above the keyboard. */
export const chat = (s: Stage, b: Store, t: number) => {
  const {phone} = s;
  const {g} = phone;
  phone.page(storyClock(t), false, () => {
    const lines = (m: Msg) => {
      g.font = F(m.px!, 600);
      const out = [''];
      for (const w of m.text!.split(' ')) {
        const next = `${out[out.length - 1]} ${w}`.trim();
        if (g.measureText(next).width > 620) out.push(w);
        else out[out.length - 1] = next;
      }
      return out;
    };
    const tall = (m: Msg) => (m.who ? 54 : 0) + (m.pic ? PIC.tall : lines(m).length * m.px! * 1.18 + 52) + (m.meta ? 60 : 0) + 26;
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
      const from = y;
      y += tall(m) * k;
      if (y < HEAD) continue;
      let top = from;
      g.globalAlpha = k;
      g.textAlign = 'left';
      if (m.who) {
        g.fillStyle = m.tint!;
        g.font = F(38, 700);
        g.fillText(m.who, 66, top + 36);
        top += 54;
      }
      if (m.pic) {
        g.save();
        g.beginPath();
        g.roundRect(44, top, PIC.w, PIC.tall, 40);
        g.clip();
        g.drawImage(b.photo, 0, PIC.y, b.photo.width, PIC.h, 44, top, PIC.w, PIC.tall);
        g.restore();
      } else {
        const ls = lines(m);
        const [bw, bh] = [Math.max(...ls.map((l) => g.measureText(l).width)) + 84, ls.length * m.px! * 1.18 + 52];
        const x = m.who ? 44 : W - 44 - bw;
        g.fillStyle = m.who ? '#262f3b' : '#1f6fe0';
        g.beginPath();
        g.roundRect(x, top, bw, bh, 44);
        g.fill();
        g.fillStyle = '#f6f9fd';
        ls.forEach((l, i) => g.fillText(l, x + 42, top + 26 + m.px! * (0.93 + 1.18 * i)));
        top += bh;
      }
      if (m.meta) {
        g.fillStyle = t > seen && m.t === SENT ? '#cfe0f7' : '#8391a6';
        g.font = F(m.t === SENT ? 44 : 34, 600);
        g.textAlign = 'right';
        g.fillText(m.meta(t), W - 56, top + 48);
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
    // who is in it
    g.fillStyle = '#0e131b';
    g.fillRect(0, 100, W, HEAD - 100);
    ['#8fd0b4', '#d7a7e8', '#ff9d86'].forEach((c, i) => {
      g.fillStyle = '#0e131b';
      g.beginPath();
      g.arc(86 + i * 46, 200, 48, 0, 7);
      g.fill();
      g.fillStyle = c;
      g.beginPath();
      g.arc(86 + i * 46, 200, 42, 0, 7);
      g.fill();
      g.fillStyle = '#10151c';
      g.font = F(42, 700);
      g.textAlign = 'center';
      g.fillText('LMS'[i], 86 + i * 46, 215);
    });
    g.textAlign = 'left';
    g.fillStyle = '#c3cedd';
    g.font = F(44, 600);
    g.fillText(typingNow ? 'Sam is typing…' : 'Sam, Mia, Leo', 262, 252); // low: the counter stands above it
    // the line you type in, and the keys
    const draft = 'thats not me'.slice(0, Math.floor(12 * ss(16.9, 18.4, t)));
    g.fillStyle = '#141a23';
    g.beginPath();
    g.roundRect(36, FLOOR + 22, W - 72, 100, 50);
    g.fill();
    g.fillStyle = draft && t < SENT ? '#f3f7fd' : '#5e6b7e';
    g.font = F(48);
    g.fillText(t < SENT && draft ? draft : 'Message', 84, FLOOR + 88);
    g.fillStyle = '#0d1118';
    g.fillRect(0, FLOOR + 146, W, H);
    KEYS.forEach((row, j) => {
      const x0 = W / 2 - (row.length * 86) / 2;
      [...row].forEach((c, i) => {
        g.fillStyle = '#232b36';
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
