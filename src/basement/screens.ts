import {F, H, RED, W, type Phone} from '../three/phone';
import {clamp, eout, hit, ss} from '../three/util';
import {storyClock} from './timeline';

type G = CanvasRenderingContext2D;
const cctv = (g: G, x: number, y: number, r: number) => {
  g.fillStyle = '#0f8f86';
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
  g.fillStyle = '#fff';
  g.beginPath();
  g.roundRect(x - r * 0.52, y - r * 0.3, r * 0.72, r * 0.6, r * 0.16);
  g.fill();
  g.beginPath();
  g.moveTo(x + r * 0.26, y - r * 0.08);
  g.lineTo(x + r * 0.56, y - r * 0.28);
  g.lineTo(x + r * 0.56, y + r * 0.28);
  g.lineTo(x + r * 0.26, y + r * 0.08);
  g.fill();
};

/** The lock screen, with the alert that drops in at `t0` and names the room at `t1`. */
export const alert = (p: Phone, t: number, room: string, t0: number, t1: number, red = false) =>
  p.page(storyClock(t), false, () => {
    const {g} = p;
    const c = storyClock(t);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#0a1424');
    sky.addColorStop(0.55, '#122036');
    sky.addColorStop(1, '#070b13');
    g.globalCompositeOperation = 'lighten';
    g.fillStyle = sky;
    g.fillRect(0, 100, W, H);
    g.globalCompositeOperation = 'source-over';
    g.textAlign = 'center';
    g.fillStyle = '#c9d6ea';
    g.font = F(50, 500);
    g.fillText('Thursday, November 12', W / 2, 262);
    g.fillStyle = '#f2f6fd';
    g.font = F(236, 600);
    g.fillText(`${c.hh}:${c.mm}`, W / 2, 486);
    const k = eout(t0, t0 + 0.3, t, 4);
    if (k <= 0) return;
    const y = 640 + (1 - k) * -120;
    const punch = 1 + 0.05 * hit(t0 + 0.05, t, 0.12) + 0.05 * hit(t1, t, 0.12);
    g.save();
    g.globalAlpha = clamp(k * 2);
    g.translate(W / 2, y + 250);
    g.scale(punch, punch);
    g.translate(-W / 2, -250);
    g.shadowColor = 'rgba(0,0,0,.8)';
    g.shadowBlur = 60;
    g.fillStyle = '#26303d';
    g.beginPath();
    g.roundRect(26, 0, W - 52, 520, 62);
    g.fill();
    g.shadowBlur = 0;
    g.textAlign = 'left';
    cctv(g, 122, 102, 54);
    g.fillStyle = '#9fb1c9';
    g.font = F(44, 600);
    g.fillText('HOME CAMERAS', 204, 118);
    g.textAlign = 'right';
    g.fillText('now', W - 76, 118);
    g.textAlign = 'left';
    g.fillStyle = '#fff';
    g.font = F(84, 700);
    g.fillText('Motion detected', 72, 268);
    g.fillStyle = '#c4d2e4';
    g.font = F(84, 500);
    g.fillText('Room:', 72, 414);
    const x = 72 + g.measureText('Room: ').width;
    const kr = eout(t1, t1 + 0.12, t);
    if (kr > 0) {
      g.font = F(104, 700);
      const w = g.measureText(room).width;
      g.save();
      g.translate(x + w / 2, 382);
      g.scale(1.5 - 0.5 * kr, 1.5 - 0.5 * kr);
      g.globalAlpha = clamp(kr * 2);
      if (red) {
        g.fillStyle = RED;
        g.beginPath();
        g.roundRect(-w / 2 - 22, -62, w + 44, 124, 26);
        g.fill();
      }
      g.fillStyle = red ? '#fff' : RED;
      g.textAlign = 'center';
      g.fillText(room, 0, 38);
      g.restore();
    }
    g.restore();
  });

/** The camera list. The pictures themselves are set on top of it in 3D. `n` counts how many tiles are there. */
export const cameras = (p: Phone, t: number, n: number, fourth: number) =>
  p.page(storyClock(t), false, () => {
    const {g} = p;
    g.textAlign = 'left';
    g.fillStyle = '#f2f6fd';
    g.font = F(84, 700);
    g.fillText('Cameras', 40, 222);
    const on = t >= fourth;
    const k = eout(fourth, fourth + 0.14, t);
    g.textAlign = 'right';
    g.save();
    g.translate(W - 118, 196);
    g.scale(1 + 0.5 * hit(fourth, t, 0.16), 1 + 0.5 * hit(fourth, t, 0.16));
    g.textAlign = 'center';
    g.fillStyle = on ? RED : '#1b2431';
    g.beginPath();
    g.roundRect(-74, -58, 148, 116, 40);
    g.fill();
    g.fillStyle = '#fff';
    g.font = F(84, 700);
    g.fillText(on ? '4' : String(Math.min(3, Math.floor(n))), 0, 31);
    g.restore();
    g.textAlign = 'left';
    ['Front door', 'Driveway', 'Hallway', 'Basement'].forEach((name, i) => {
      const [x, y] = [36 + (i % 2) * 432, 288 + Math.floor(i / 2) * 460];
      const a = i < 3 ? clamp(n - i) : k;
      if (a <= 0) return;
      g.globalAlpha = a;
      const strange = i === 3;
      g.fillStyle = '#131a25';
      g.beginPath();
      g.roundRect(x - 6, y - 6, 408, 438, 34);
      g.fill();
      if (strange) {
        g.strokeStyle = RED;
        g.lineWidth = 9 + 5 * hit(fourth, t, 0.2);
        g.stroke();
      }
      g.fillStyle = strange ? RED : '#43d17c';
      g.beginPath();
      g.arc(x + 26, y + 404, 10, 0, 7);
      g.fill();
      g.fillStyle = strange ? '#fff' : '#c9d6ea';
      g.font = F(44, strange ? 700 : 600);
      g.fillText(name, x + 50, y + 419);
      g.globalAlpha = 1;
    });
  });

/** One camera, full screen on the phone. */
export const viewer = (p: Phone, t: number, room: string) =>
  p.page(storyClock(t), false, () => {
    const {g} = p;
    g.textAlign = 'left';
    g.fillStyle = '#f2f6fd';
    g.font = F(74, 700);
    g.fillText(room, 40, 208);
    g.fillStyle = `rgba(255,74,61,${0.55 + 0.45 * ss(-0.2, 0.2, Math.sin(t * 6))})`;
    g.beginPath();
    g.roundRect(W - 218, 144, 178, 84, 26);
    g.fill();
    g.fillStyle = '#fff';
    g.font = F(50, 700);
    g.textAlign = 'center';
    g.fillText('LIVE', W - 129, 204);
    g.textAlign = 'left';
    // buttons nobody presses
    ['Talk', 'Siren', 'Record'].forEach((s, i) => {
      g.fillStyle = '#18212e';
      g.beginPath();
      g.roundRect(36 + i * 282, 1536, 264, 150, 44);
      g.fill();
      g.fillStyle = '#c9d6ea';
      g.font = F(50, 600);
      g.textAlign = 'center';
      g.fillText(s, 168 + i * 282, 1628);
    });
    g.textAlign = 'left';
  });
