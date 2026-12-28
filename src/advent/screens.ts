import {F, H, W, type Phone} from '../three/phone';
import {eout, hit, ss} from '../three/util';
import {calls, click, opens, storyClock, tap} from './timeline';

type Picture = HTMLCanvasElement;

/** An unknown number sends you a calendar. */
export const chat = (p: Phone, t: number, small: Picture) =>
  p.page(storyClock(t), true, () => {
    const {g} = p;
    const seen = t > calls.seen;
    let y = p.thread('Unknown Number', '?', seen ? 'typing...' : 'online', [
      ['I made you something.', false, '12:24 AM', 0],
      ['who is this', true, seen ? 'Seen 12:24 AM' : 'Delivered', calls.reply],
    ], t);
    if (t < calls.link) return;
    const k = eout(calls.link, calls.link + 0.25, t);
    const press = 1 - 0.05 * hit(tap[0], t, 0.12);
    g.save();
    g.globalAlpha = k;
    g.translate(44 + 310, y + 215 + (1 - k) * 50);
    g.scale(press, press);
    g.beginPath();
    g.roundRect(-310, -215, 620, 430, 40);
    g.clip();
    g.fillStyle = '#222a35';
    g.fillRect(-310, -215, 620, 430);
    g.drawImage(small, 0, small.height * 0.24, small.width, small.width * 0.44, -310, -215, 620, 273);
    g.fillStyle = '#f3f7fd';
    g.font = F(56, 700);
    g.fillText('Advent Calendar', -272, 124);
    g.fillStyle = '#93a6bf';
    g.font = F(40, 500);
    g.fillText('24 doors. Made for you.', -272, 180);
    g.restore();
    y += 446;
    if (t > calls.open) p.bubble('Open door 1.', false, '', y, eout(calls.open, calls.open + 0.25, t));
  });

/** The calendar in the app. `note` is the line at the top. */
export const calendar = (p: Phone, t: number, wall: Picture, note: string | null, dim = 1) =>
  p.page(storyClock(t), true, () => {
    const {g} = p;
    g.globalAlpha = dim;
    g.drawImage(wall, 0, 110, W, H - 110);
    g.globalAlpha = 1;
    if (!note) return;
    g.fillStyle = 'rgba(8,11,17,.9)';
    g.beginPath();
    g.roundRect(90, 132, W - 180, 108, 54);
    g.fill();
    g.fillStyle = '#e9eef6';
    g.font = F(52, 600);
    g.textAlign = 'center';
    g.fillText(note, W / 2, 205);
    g.textAlign = 'left';
  });

/** Where a thumb came down. */
export const ripple = (p: Phone, x: number, y: number, t: number, t0: number) => {
  if (t < t0 || t > t0 + 0.5) return;
  const {g} = p;
  const k = eout(t0, t0 + 0.5, t);
  g.strokeStyle = `rgba(255,255,255,${0.9 * (1 - k)})`;
  g.lineWidth = 16 * (1 - k) + 3;
  g.beginPath();
  g.arc(x, y, 30 + 110 * k, 0, 7);
  g.stroke();
};

/** Hours, minutes and seconds until the next door unlocks. */
export const wait = (t: number) => {
  const c = storyClock(t);
  const left = (24 * 3600 + 1440 - ((Number(c.hh) % 12) * 3600 + Number(c.mm) * 60 + Number(c.ss))) % 86400;
  const pad = (n: number) => String(Math.floor(n)).padStart(2, '0');
  return `${pad(left / 3600)}:${pad((left / 60) % 60)}:${pad(left % 60)}`;
};

/** A message that wakes the phone at night. */
export const wake = (p: Phone, t: number, lines: string[], t0: number) =>
  p.page(storyClock(t), true, () => {
    const {g} = p;
    const c = storyClock(t);
    g.textAlign = 'center';
    g.fillStyle = '#e9eef6';
    g.font = F(250, 600);
    g.fillText(`${c.hh}:${c.mm}`, W / 2, 470);
    const k = eout(t0, t0 + 0.3, t);
    g.globalAlpha = k;
    g.fillStyle = '#222a35';
    g.beginPath();
    g.roundRect(40, 640 + (1 - k) * 60, W - 80, 190 + lines.length * 190, 60);
    g.fill();
    g.textAlign = 'left';
    g.fillStyle = '#93a6bf';
    g.font = F(58, 600);
    g.fillText('Unknown Number', 100, 750 + (1 - k) * 60);
    g.fillStyle = '#ffffff';
    g.font = F(168, 700);
    g.font = F(Math.min(168, (168 * (W - 200)) / Math.max(...lines.map((l) => g.measureText(l).width))), 700);
    lines.forEach((l, i) => g.fillText(l, 100, 935 + i * 185 + (1 - k) * 60));
    g.globalAlpha = 1;
  });

/** The face behind door 23, and Dad, who is wrong or right. */
export const alone = (p: Phone, t: number, face: Picture, t0: number) =>
  p.page(storyClock(t), true, () => {
    const {g} = p;
    g.drawImage(face, 0, 110, W, H - 110);
    if (t > t0) p.banner(eout(t0, t0 + 0.28, t, 4), 'DAD', 'It’s just you, buddy.', 'I checked every camera.', (y) => p.face(118, y, 60, 'D'));
  });

/** All that is left when door 24 has unlocked. */
export const last = (t: number) => (t < click ? `Door 24 opens in ${wait(t)}` : ss(click, click + 1, t) > 0 ? 'Door 24 is unlocked' : null);
