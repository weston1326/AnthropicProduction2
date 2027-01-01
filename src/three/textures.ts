import * as THREE from 'three';
import {fbm, n2, rng} from './util';

type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

export const tex = (w: number, h: number, draw: Draw, srgb = true, repeat: [number, number] = [1, 1]) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
};

export const pixels = (g: CanvasRenderingContext2D, w: number, h: number, f: (x: number, y: number) => number) => {
  const im = g.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4;
      im.data[k] = im.data[k + 1] = im.data[k + 2] = f(x, y) * 255;
      im.data[k + 3] = 255;
    }
  g.putImageData(im, 0, 0);
};

/** Tiling grey noise for bump and roughness. */
export const grime = (cells: number, seed: number, repeat: [number, number]) =>
  tex(256, 256, (g, w, h) => pixels(g, w, h, (x, y) => fbm((x / w) * cells, (y / h) * cells, seed, 4, cells)), false, repeat);

export const weave = (repeat: [number, number]) =>
  tex(128, 128, (g, w, h) => pixels(g, w, h, (x, y) => 0.45 + 0.28 * Math.sin((x / w) * Math.PI * 32) * Math.sin((y / h) * Math.PI * 32) + 0.25 * n2(x / 3, y / 3, 4)), false, repeat);

export const planks = (rgb: [number, number, number], seed: number, repeat: [number, number], boards = 8) =>
  tex(1024, 1024, (g, w, h) => {
    const R = rng(seed);
    const bw = w / boards;
    for (let i = 0; i < boards; i++) {
      let y = -R() * 500;
      while (y < h) {
        const len = 380 + R() * 520;
        const l = 0.72 + R() * 0.42;
        const warm = 1 + (R() - 0.5) * 0.14;
        g.fillStyle = `rgb(${rgb[0] * l * warm},${rgb[1] * l},${(rgb[2] * l) / warm})`;
        g.fillRect(i * bw, y, bw, len);
        for (let k = 0; k < 46; k++) {
          const x = i * bw + R() * bw;
          g.strokeStyle = R() > 0.4 ? `rgba(20,8,0,${0.05 + R() * 0.16})` : `rgba(255,225,180,${R() * 0.09})`;
          g.lineWidth = 0.6 + R() * 1.8;
          g.beginPath();
          g.moveTo(x, y);
          g.bezierCurveTo(x + (R() - 0.5) * 14, y + len * 0.3, x + (R() - 0.5) * 14, y + len * 0.7, x + (R() - 0.5) * 8, y + len);
          g.stroke();
        }
        g.fillStyle = 'rgba(0,0,0,0.75)';
        g.fillRect(i * bw, y + len - 2, bw, 3);
        y += len;
      }
      g.fillStyle = 'rgba(0,0,0,0.8)';
      g.fillRect(i * bw - 1.5, 0, 3, h);
    }
  }, true, repeat);

export const wallpaper = (a: string, b: string, repeat: [number, number]) =>
  tex(512, 512, (g, w, h) => {
    g.fillStyle = a;
    g.fillRect(0, 0, w, h);
    g.fillStyle = b;
    for (let i = 0; i < 8; i++) {
      g.fillRect(i * 64, 0, 26, h);
      g.globalAlpha = 0.55;
      g.fillRect(i * 64 + 31, 0, 3, h);
      g.globalAlpha = 1;
    }
    const R = rng(5);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '0,0,0'},${R() * 0.05})`;
      g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 9);
    }
  }, true, repeat);

export const plaid = (repeat: [number, number]) =>
  tex(512, 512, (g, w, h) => {
    g.fillStyle = '#3a4a66';
    g.fillRect(0, 0, w, h);
    const bands: [number, number, string][] = [[0, 110, 'rgba(14,20,38,.72)'], [150, 26, 'rgba(214,220,232,.42)'], [250, 90, 'rgba(18,26,48,.6)'], [390, 12, 'rgba(226,190,120,.55)'], [430, 40, 'rgba(214,220,232,.2)']];
    for (const [p, s, c] of bands) {
      g.fillStyle = c;
      g.fillRect(p, 0, s, h);
      g.fillRect(0, p, w, s);
    }
    const R = rng(8);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '0,0,0'},${R() * 0.09})`;
      if (R() > 0.5) g.fillRect(R() * w, R() * h, 1, 5);
      else g.fillRect(R() * w, R() * h, 5, 1);
    }
  }, true, repeat);

export const rug = () =>
  tex(1024, 1024, (g, w) => {
    const c = w / 2;
    const cols = ['#c9b79a', '#7d2f2b', '#d9cbb0', '#31405c', '#cdbb9d', '#7d2f2b', '#d9cbb0', '#31405c', '#bfae90'];
    cols.forEach((s, i) => {
      g.fillStyle = s;
      g.beginPath();
      g.arc(c, c, c * (1 - i / cols.length), 0, 7);
      g.fill();
    });
    const R = rng(12);
    for (let i = 0; i < 42000; i++) {
      const a = R() * 6.283;
      const r = Math.sqrt(R()) * c;
      g.strokeStyle = `rgba(${R() > 0.5 ? '255,245,220' : '10,5,0'},${R() * 0.16})`;
      g.beginPath();
      g.arc(c, c, r, a, a + 0.03);
      g.stroke();
    }
  });

/** Our code, taped beside the light switch. */
export const note = () =>
  tex(640, 800, (g, w, h) => {
    g.fillStyle = '#f1e6c8';
    g.fillRect(0, 0, w, h);
    const R = rng(3);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = `rgba(90,60,20,${R() * 0.06})`;
      g.fillRect(R() * w, R() * h, 1 + R() * 4, 1);
    }
    g.strokeStyle = 'rgba(90,130,190,.35)';
    g.lineWidth = 3;
    for (let y = 170; y < h; y += 92) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(w, y);
      g.stroke();
    }
    g.fillStyle = '#27303f';
    g.textAlign = 'center';
    g.font = '104px "Gochi Hand"';
    g.fillText('OUR CODE', w / 2, 138);
    g.font = '96px "Gochi Hand"';
    g.fillText('2 flickers', w / 2 + 26, 290);
    g.fillText('= goodnight', w / 2, 384);
    g.fillText('3 flickers', w / 2 + 26, 548);
    g.fillStyle = '#b3201b';
    g.font = '150px "Gochi Hand"';
    g.fillText('= HIDE', w / 2, 690);
    g.strokeStyle = '#b3201b';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(120, 722);
    g.quadraticCurveTo(320, 704, 528, 728);
    g.stroke();
  });

/** Red label-maker sticker. */
export const ruleTag = (n: number) =>
  tex(384, 130, (g, w, h) => {
    g.fillStyle = '#c8201b';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.10)';
    g.fillRect(0, 0, w, 9);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = '900 104px Archivo';
    g.fillText(`RULE ${n}`, w / 2, 102, w - 30);
  });

export const poster = () =>
  tex(512, 720, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#121a3a');
    s.addColorStop(1, '#44305c');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    const R = rng(21);
    for (let i = 0; i < 160; i++) {
      g.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.7})`;
      g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3);
    }
    g.fillStyle = '#d9a45a';
    g.beginPath();
    g.arc(330, 250, 96, 0, 7);
    g.fill();
    g.strokeStyle = '#e9d6b0';
    g.lineWidth = 16;
    g.beginPath();
    g.ellipse(330, 250, 170, 36, -0.35, 0, 7);
    g.stroke();
    g.fillStyle = '#d8dde6';
    g.beginPath();
    g.moveTo(160, 380);
    g.quadraticCurveTo(230, 480, 200, 610);
    g.lineTo(120, 610);
    g.quadraticCurveTo(90, 480, 160, 380);
    g.fill();
    g.fillStyle = '#c0392b';
    g.fillRect(118, 600, 84, 18);
  });

export const segments: Record<string, number> = {'0': 0x3f, '1': 0x06, '2': 0x5b, '3': 0x4f, '4': 0x66, '5': 0x6d, '6': 0x7d, '7': 0x07, '8': 0x7f, '9': 0x6f, ' ': 0};

/** Red seven-segment clock face, drawn into an existing canvas. */
export const drawClock = (g: CanvasRenderingContext2D, w: number, h: number, hhmm: string, colon: boolean) => {
  g.fillStyle = '#050101';
  g.fillRect(0, 0, w, h);
  const [hh, mm] = hhmm.split(':');
  const digits = (hh.padStart(2, ' ') + mm).split('');
  const dw = w * 0.17;
  const dh = h * 0.68;
  const xs = [w * 0.06, w * 0.27, w * 0.56, w * 0.77];
  const y0 = h * 0.16;
  const t = dw * 0.2;
  const seg = (x: number, i: number, on: boolean) => {
    const S: [number, number, number, number][] = [
      [x + t * 0.6, y0, dw - t * 1.2, t],
      [x + dw - t, y0 + t * 0.6, t, dh / 2 - t * 0.9],
      [x + dw - t, y0 + dh / 2 + t * 0.3, t, dh / 2 - t * 0.9],
      [x + t * 0.6, y0 + dh - t, dw - t * 1.2, t],
      [x, y0 + dh / 2 + t * 0.3, t, dh / 2 - t * 0.9],
      [x, y0 + t * 0.6, t, dh / 2 - t * 0.9],
      [x + t * 0.6, y0 + dh / 2 - t / 2, dw - t * 1.2, t],
    ];
    g.fillStyle = on ? '#ff2a1c' : 'rgba(255,40,28,.07)';
    g.beginPath();
    g.roundRect(...S[i], t * 0.45);
    g.fill();
  };
  digits.forEach((d, k) => {
    for (let i = 0; i < 7; i++) seg(xs[k], i, Boolean(segments[d] & (1 << i)));
  });
  g.fillStyle = colon ? '#ff2a1c' : 'rgba(255,40,28,.1)';
  for (const yy of [0.36, 0.62]) {
    g.beginPath();
    g.roundRect(w * 0.488, h * yy, t * 0.9, t * 0.9, 4);
    g.fill();
  }
};
