import {F, H, W} from '../three/phone';
import type {Stage} from '../three/stage';
import {eout, hit, ss} from '../three/util';
import {at, drops, seen, sent, storyClock, typing} from './timeline';

/** What you type, and when: [first key, last key, send, text]. */
const DRAFTS: [number, number, number, string][] = [
  [28.7, 29.95, sent[0], 'theres a man outside. hes whistling'],
  [37.14, 38.16, sent[1], 'yes. whats in it'],
];
type Msg = {t: number; me?: boolean; text: string; px: number; meta?: (t: number) => string};
const LIST: Msg[] = [
  {t: -9, text: 'que duermas bien mi amor', px: 62, meta: () => '9:31 PM'},
  {t: -9, me: true, text: 'goodnight abuela', px: 62, meta: () => 'Seen 9:31 PM'},
  {t: sent[0], me: true, text: DRAFTS[0][3], px: 84, meta: (t) => (t < seen ? 'Delivered' : 'Seen 3:16 AM')},
  {t: at('g-sack') - 0.05, text: 'did he have a sack?', px: 116},
  {t: sent[1], me: true, text: DRAFTS[1][3], px: 92, meta: (t) => (t < sent[1] + 0.3 ? 'Delivered' : 'Seen 3:16 AM')},
  {t: at('g-father') - 0.03, text: 'his father', px: 150},
  {t: at('g-silbon') - 0.03, text: 'that’s El Silbón. the whistler', px: 104},
  {t: at('g-loud') - 0.03, text: 'when he’s loud, he’s far away', px: 112},
  {t: at('g-quiet') - 0.03, text: 'when he’s quiet, he’s next to you', px: 112},
  {t: at('g-awake') - 0.05, text: 'don’t let him know you’re awake', px: 116},
];
/** She types between two messages, and for seven long seconds before the last one. */
const HERS = LIST.filter((m) => !m.me && m.t > 0).map((m) => m.t);
const dots = (t: number) => t > typing && t < HERS[HERS.length - 1] && !HERS.some((x) => t >= x && t < x + 0.75) && !(t > HERS[0] && t < sent[1] + 0.35);

const HEAD = 296; // where the top bar ends
const FLOOR = 1000; // where the newest line ends: above the captions
const KEYS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

/** Water on the glass: a lens that turns the letters under it. */
const copy = document.createElement('canvas').getContext('2d')!;
const drop = (g: CanvasRenderingContext2D, t: number, t0: number, x: number, y: number, r: number) => {
  if (t < t0) return;
  const k = eout(t0, t0 + 0.09, t, 2);
  const w = r * (1.5 - 0.5 * k) * (1 + 0.1 * hit(t0 + 0.05, t, 0.09) * Math.sin((t - t0) * 70));
  const [rx, ry] = [w, r * (0.55 + 0.45 * k)];
  const size = Math.ceil(r * 4);
  copy.canvas.width = copy.canvas.height = size;
  copy.drawImage(g.canvas, x - size / 2, y - size / 2, size, size, 0, 0, size, size);
  const body = () => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0.2, 0, 7);
  };
  // spray
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + x;
    const d = r * (1.15 + 1.5 * k * (0.5 + 0.5 * Math.sin(i * 7.3)));
    g.fillStyle = 'rgba(206,222,246,.45)';
    g.beginPath();
    g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.035 + 0.05 * Math.abs(Math.sin(i * 3.1))), 0, 7);
    g.fill();
  }
  g.save();
  g.shadowColor = 'rgba(0,0,0,.85)';
  g.shadowBlur = r * 0.4;
  g.shadowOffsetY = r * 0.12;
  g.fillStyle = '#141b26';
  body();
  g.fill();
  g.restore();
  g.save();
  body();
  g.clip();
  const z = 1.7; // upside down and larger, the way a drop shows it
  g.translate(x, y);
  g.scale(-z, -z);
  g.drawImage(copy.canvas, -size / 2, -size / 2);
  g.setTransform(1, 0, 0, 1, 0, 0);
  const s = g.createRadialGradient(x, y - r * 0.15, r * 0.35, x, y, r * 1.04);
  s.addColorStop(0, 'rgba(120,160,220,.1)');
  s.addColorStop(0.7, 'rgba(8,12,20,.18)');
  s.addColorStop(1, 'rgba(0,0,0,.62)');
  g.fillStyle = s;
  g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  const low = g.createRadialGradient(x + r * 0.2, y + r * 0.62, 0, x + r * 0.2, y + r * 0.62, r * 0.6);
  low.addColorStop(0, 'rgba(190,214,255,.5)');
  low.addColorStop(1, 'rgba(190,214,255,0)');
  g.fillStyle = low;
  g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4);
  g.fillStyle = 'rgba(255,255,255,.95)';
  g.beginPath();
  g.ellipse(x - rx * 0.38, y - ry * 0.46, r * 0.19, r * 0.11, -0.6, 0, 7);
  g.fill();
  g.restore();
};

/** Grandma: a pale stick face with a grey bun, and the flag of where she grew up. */
const abuela = (g: CanvasRenderingContext2D, x: number, y: number) => {
  const dot = (c: string, a: number, b: number, r: number, r2 = r) => {
    g.fillStyle = c;
    g.beginPath();
    g.ellipse(x + a, y + b, r, r2, 0, 0, 7);
    g.fill();
  };
  g.save();
  dot('#7c3f4c', 0, 0, 62);
  g.clip();
  dot('#a9a7a3', 0, -42, 19);
  dot('#a9a7a3', 0, -6, 39, 41);
  dot('#ece7dd', 0, 6, 33, 36);
  dot('#12100f', -13, 6, 8, 10);
  dot('#12100f', 13, 6, 8, 10);
  dot('#fff', -12, 5, 2.6);
  dot('#fff', 14, 5, 2.6);
  g.restore();
};
const flag = (g: CanvasRenderingContext2D, x: number, y: number) => {
  g.save();
  g.beginPath();
  g.roundRect(x, y, 66, 44, 6);
  g.clip();
  ['#f4c91f', '#1f3f9a', '#c9182b'].forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(x, y + i * 14.7, 66, 15);
  });
  g.fillStyle = '#fff';
  for (let i = 0; i < 8; i++) {
    const a = Math.PI * (1.14 + (0.72 * i) / 7);
    g.beginPath();
    g.arc(x + 33 + Math.cos(a) * 15, y + 32 + Math.sin(a) * 13, 1.9, 0, 7);
    g.fill();
  }
  g.restore();
};

/** Your chat with her, as it is at `t`. */
export const chat = (s: Stage, t: number) => {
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
      g.globalAlpha = k;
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
    abuela(g, 110, 206);
    g.fillStyle = '#f0f5fb';
    g.font = F(64, 700);
    g.fillText('Abuela', 198, 206);
    flag(g, 212 + g.measureText('Abuela').width, 162);
    g.fillStyle = hers ? '#7fd6cd' : '#8d9bb0';
    g.font = F(40, 600);
    g.fillText(hers ? 'typing…' : 'online', 198, 262);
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
    drop(g, t, drops[0], 776, 640, 92);
    drop(g, t, drops[1], 846, 872, 58);
  });
};
