import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {at, storyClock, until, type Clock} from '../timeline';
import {Tube, bend} from './figure';
import {clamp, eout, n1, ss, v} from './util';

export const W = 900;
export const H = 1920;
export const F = (px: number, w = 500) => `${w} ${px}px Inter`;
export const RED = '#ff4a3d';
export const BLUE = '#4aa3ff';

export interface Entry {
  who: string;
  dist: string;
  time: string;
  text: string;
  t0: number;
  t1: number;
  unknown?: boolean;
}

export type Screen = 'xmas' | 'chat' | 'live' | 'steps' | 'awake' | 'off';

/** The phone: a slab with a live, hand-drawn dark-mode screen. */
export class Phone {
  readonly group = new THREE.Group();
  readonly hands = new THREE.Group();
  readonly screen: THREE.MeshBasicMaterial;
  readonly g: CanvasRenderingContext2D;
  private map: THREE.CanvasTexture;

  constructor(env: THREE.Texture | null, skin: THREE.Material) {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    this.g = c.getContext('2d')!;
    this.map = new THREE.CanvasTexture(c);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    const body = new THREE.Mesh(new RoundedBoxGeometry(0.0775, 0.1615, 0.0085, 5, 0.0042), new THREE.MeshStandardMaterial({color: '#15171b', roughness: 0.32, metalness: 0.7, envMap: env, envMapIntensity: 0.8}));
    body.castShadow = true;
    this.group.add(body);
    const w = 0.0725;
    const h = w * (H / W);
    const r = 0.0085;
    const s = new THREE.Shape();
    s.moveTo(-w / 2 + r, -h / 2);
    s.lineTo(w / 2 - r, -h / 2).quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    s.lineTo(w / 2, h / 2 - r).quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    s.lineTo(-w / 2 + r, h / 2).quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    s.lineTo(-w / 2, -h / 2 + r).quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    const sg = new THREE.ShapeGeometry(s, 10);
    const p = sg.attributes.position;
    const uv = sg.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
    this.screen = new THREE.MeshBasicMaterial({map: this.map});
    const face = new THREE.Mesh(sg, this.screen);
    face.position.z = 0.0044;
    this.group.add(face);
    const cam = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.032, 0.004, 3, 0.002), body.material);
    cam.position.set(-0.018, 0.058, -0.0055);
    this.group.add(cam);

    // clay hands gripping the lower half, for looking down at the screen
    const tube = (a: THREE.Vector3, b: THREE.Vector3, c2: THREE.Vector3, r0: number, r1: number, n = 14) => {
      const t = new Tube(n, 14);
      t.set(bend(a, b, c2, n, 0.45), (k) => r0 + (r1 - r0) * k);
      const m = new THREE.Mesh(t.geo, skin);
      m.castShadow = m.receiveShadow = true;
      this.hands.add(m);
    };
    for (const s2 of [-1, 1]) {
      const X = 0.03875 * s2;
      tube(v(X * 1.6, -0.092, -0.012), v(X * 1.5, -0.062, 0.012), v(X * 0.84, -0.046, 0.0125), 0.0092, 0.0074, 16); // thumb
      for (let k = 0; k < 4; k++) {
        const y = -0.026 - k * 0.0155;
        tube(v(X * 0.6, y - 0.004, -0.014), v(X * 1.27, y, -0.012), v(X * 1.06, y + 0.002, 0.0062), 0.0068, 0.006);
      }
      tube(v(X * 0.9, -0.03, -0.02), v(X * 1.3, -0.075, -0.018), v(X * 1.9, -0.15, -0.03), 0.018, 0.0135, 18); // palm and wrist
      tube(v(X * 1.9, -0.15, -0.03), v(X * 2.3, -0.24, -0.02), v(X * 3.0, -0.36, 0.02), 0.0135, 0.015, 14);
    }
    this.group.add(this.hands);
    this.hands.visible = false;
  }

  draw(kind: Screen, t: number) {
    this.page(storyClock(t), kind === 'xmas', kind === 'off' ? null : () => (kind === 'chat' ? this.chat(t) : this.live(kind, t)));
  }

  /** The status bar, then whatever `body` draws. No body is a black screen. */
  page(now: Clock, charged: boolean, body: (() => void) | null) {
    const {g} = this;
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#07090d';
    g.fillRect(0, 0, W, H);
    this.map.needsUpdate = true;
    if (!body) return;
    g.fillStyle = '#e9eef6';
    g.textAlign = 'left';
    g.font = F(44, 600);
    g.fillText(`${now.hh}:${now.mm}`, 62, 82);
    g.fillStyle = '#e9eef6';
    g.fillRect(W - 178, 48, 9, 34);
    g.fillRect(W - 192, 58, 9, 24);
    g.fillRect(W - 206, 66, 9, 16);
    g.strokeStyle = '#e9eef6';
    g.lineWidth = 4;
    g.strokeRect(W - 146, 48, 72, 34);
    g.fillStyle = charged ? '#e9eef6' : RED;
    g.fillRect(W - 140, 54, charged ? 58 : 14, 22);
    body();
  }

  private wrap(text: string, font: string, max: number) {
    const {g} = this;
    g.font = font;
    const lines: string[] = [];
    let cur = '';
    for (const w of text.split(' ')) {
      const n = cur ? `${cur} ${w}` : w;
      if (g.measureText(n).width > max && cur) {
        lines.push(cur);
        cur = w;
      } else cur = n;
    }
    return [...lines, cur];
  }

  private chat(t: number) {
    this.thread('Max', 'M', 'Active 2m ago', [
      ['what did u get??', false, '3:09 AM', 0],
      ['A PHONE', true, '', 0],
      ['it types what ppl say', true, '', 0],
      ['so u can hear now??', false, '3:12 AM', 0],
      ['i can READ now lol', true, 'Seen 3:13 AM', 0],
      ['go to sleep dude', false, '3:14 AM', 19.3],
    ], t);
    const n0 = at('notif') - 0.52;
    if (t > n0) this.banner(eout(n0, n0 + 0.28, t, 4), 'LIVE LISTEN', 'Your dad is talking', '31 ft away · tap to read', (y) => this.mic(118, y, 60, BLUE));
  }

  /** A chat with one person: text, whether it is yours, the small line under it, and when it arrives. Returns where the next thing goes. */
  thread(name: string, initial: string, active: string, items: [string, boolean, string, number][], t: number) {
    const {g} = this;
    g.fillStyle = '#0e131b';
    g.fillRect(0, 110, W, 170);
    this.face(116, 195, 54, initial);
    g.textAlign = 'left';
    g.font = F(54, 700);
    g.fillText(name, 196, 190);
    g.fillStyle = '#7d8a9c';
    g.font = F(36);
    g.fillText(active, 196, 240);
    let y = 350;
    for (const [text, mine, meta, t0] of items) {
      if (t < t0) break;
      y = this.bubble(text, mine, meta, y, t0 ? eout(t0, t0 + 0.25, t) : 1);
    }
    g.fillStyle = '#141a23';
    g.beginPath();
    g.roundRect(40, H - 190, W - 80, 104, 52);
    g.fill();
    g.fillStyle = '#5e6b7e';
    g.font = F(44);
    g.fillText('Message', 92, H - 122);
    return y;
  }

  /** A round contact picture with one letter. */
  face(x: number, y: number, r: number, initial: string) {
    const {g} = this;
    g.fillStyle = '#33465f';
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    g.fillStyle = '#dfe8f5';
    g.font = F(52, 700);
    g.textAlign = 'center';
    g.fillText(initial, x, y + 19);
    g.textAlign = 'left';
  }

  /** One message; `k` 0..1 slides it in. */
  bubble(text: string, mine: boolean, meta: string, y: number, k: number) {
    const {g} = this;
    const lines = this.wrap(text, F(58, 500), 560);
    const bw = Math.max(...lines.map((l) => g.measureText(l).width)) + 76;
    const bh = lines.length * 70 + 48;
    const x = mine ? W - 44 - bw : 44;
    g.globalAlpha = k;
    g.fillStyle = mine ? '#1f6fe0' : '#222a35';
    g.beginPath();
    g.roundRect(x, y + (1 - k) * 40, bw, bh, 40);
    g.fill();
    g.fillStyle = '#f3f7fd';
    lines.forEach((l, i) => g.fillText(l, x + 38, y + (1 - k) * 40 + 70 + i * 70));
    y += bh + 14;
    if (meta) {
      g.fillStyle = '#76839a';
      g.font = F(32);
      g.textAlign = mine ? 'right' : 'left';
      g.fillText(meta, mine ? W - 54 : 56, y + 28);
      g.textAlign = 'left';
      y += 58;
    }
    g.globalAlpha = 1;
    return y;
  }

  /** A notification that drops in from the top; `k` 0..1. `icon` draws at x 118 and the height it is given. */
  banner(k: number, app: string, title: string, text: string, icon: (y: number) => void) {
    const {g} = this;
    const yy = -330 + k * 372;
    g.save();
    g.shadowColor = 'rgba(0,0,0,.8)';
    g.shadowBlur = 60;
    g.fillStyle = '#28323f';
    g.beginPath();
    g.roundRect(26, yy, W - 52, 268, 56);
    g.fill();
    g.restore();
    icon(yy + 134);
    g.fillStyle = '#93a6bf';
    g.font = F(38, 600);
    g.fillText(app, 212, yy + 78);
    g.textAlign = 'right';
    g.fillText('now', W - 70, yy + 78);
    g.textAlign = 'left';
    g.fillStyle = '#ffffff';
    g.font = F(62, 700);
    g.fillText(title, 212, yy + 154);
    g.fillStyle = '#c4d2e4';
    g.font = F(46, 500);
    g.fillText(text, 212, yy + 218);
  }

  private mic(x: number, y: number, r: number, color: string) {
    const {g} = this;
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.roundRect(x - r * 0.17, y - r * 0.5, r * 0.34, r * 0.62, r * 0.17);
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = r * 0.1;
    g.beginPath();
    g.arc(x, y - r * 0.06, r * 0.33, 0, Math.PI);
    g.stroke();
    g.beginPath();
    g.moveTo(x, y + r * 0.27);
    g.lineTo(x, y + r * 0.48);
    g.stroke();
  }

  private live(kind: Screen, t: number) {
    const {g} = this;
    const talk = (id: string) => ss(at(id) - 0.05, at(id) + 0.05, t) * (1 - ss(until(id) - 0.15, until(id) + 0.05, t));
    const lines: Entry[] = [
      {who: 'DAD', dist: '31 ft away', time: '3:14 AM', text: 'He’s asleep.', t0: at('asleep'), t1: at('asleep') + 0.62},
      {who: 'UNKNOWN VOICE', dist: '31 ft away', time: '3:14 AM', text: 'Does he know?', t0: at('know'), t1: at('know') + 0.85, unknown: true},
      {who: 'DAD', dist: '31 ft away', time: '3:15 AM', text: 'No. He still thinks I’m his dad.', t0: at('no'), t1: at('thinks') + 1.2},
    ];
    const list: Entry[] =
      kind === 'xmas'
        ? [{who: 'DAD', dist: '3 ft away', time: '7:46 AM', text: 'Merry Christmas, buddy.', t0: at('merry'), t1: at('merry') + 1.15}]
        : kind === 'awake'
          ? [{who: 'UNKNOWN VOICE', dist: '1 ft away', time: '3:17 AM', text: 'He’s awake.', t0: at('awake'), t1: at('awake') + 0.5, unknown: true}]
          : lines;
    const loud = Math.max(...['merry', 'asleep', 'know', 'awake'].map(talk), talk('no'), talk('thinks'), kind === 'steps' ? 0.35 : 0);

    this.header(loud, t);

    let y = 480;
    if (kind === 'xmas') {
      y = this.chip('fire crackling', '6 ft', y, 1);
      y = this.chip('paper tearing', '1 ft', y, ss(13.1, 13.3, t));
    }
    if (kind === 'steps') {
      const d = t < at('stopped') ? Math.max(4, Math.round(31 - 27 * clamp((t - 37.9) / 4.1))) : 4;
      const stop = t >= at('stopped') - 0.25;
      this.big(stop ? 'FOOTSTEPS STOPPED' : 'FOOTSTEPS', d, 520, stop, stop ? 'behind your door' : 'and getting closer');
      return;
    }
    // the newest line stays clear of the thumbs: older ones scroll up and away
    if (kind === 'live') y -= 270 * eout(at('no') - 0.2, at('no') + 0.15, t);
    this.list(list, y, t);
  }

  /** "Live Listen" and its waveform; `loud` 0..1. */
  header(loud: number, t: number, color = '74,163,255', note = 'Listening to the room') {
    const {g} = this;
    this.mic(98, 196, 46, BLUE);
    g.fillStyle = '#eef4fc';
    g.font = F(54, 700);
    g.textAlign = 'left';
    g.fillText('Live Listen', 168, 190);
    g.fillStyle = Math.sin(t * 7) > -0.2 ? BLUE : '#2a5f99';
    g.beginPath();
    g.arc(180, 229, 10, 0, 7);
    g.fill();
    g.fillStyle = '#8ea0b8';
    g.font = F(36, 500);
    g.fillText(note, 204, 242);
    const wy = 352;
    for (let i = 0; i < 56; i++) {
      const x = 48 + i * 14.6;
      const env = Math.sin(((i + 0.5) / 56) * Math.PI);
      const a = 5 + (12 + 118 * loud) * env * Math.abs(n1(t * 13 + i * 0.63, 3) * 0.7 + n1(t * 27 + i * 1.9, 5) * 0.5);
      g.fillStyle = `rgba(${color},${0.45 + 0.55 * env})`;
      g.beginPath();
      g.roundRect(x, wy - a, 8, a * 2, 4);
      g.fill();
    }
  }

  /** Transcript lines, each appearing at its own time. */
  list(list: Entry[], y: number, t: number) {
    const {g} = this;
    g.save();
    g.beginPath();
    g.rect(0, 462, W, H);
    g.clip();
    for (const e of list) {
      if (t < e.t0 - 0.12) break;
      y = this.entry(e, y, t);
    }
    g.restore();
  }

  chip(text: string, dist: string, y: number, k: number) {
    const {g} = this;
    g.globalAlpha = k;
    g.font = `italic ${F(44, 500)}`;
    const w = g.measureText(`[${text}]`).width;
    g.fillStyle = '#121a25';
    g.beginPath();
    g.roundRect(44, y, w + 200, 84, 42);
    g.fill();
    g.fillStyle = '#a9bad0';
    g.fillText(`[${text}]`, 84, y + 57);
    g.fillStyle = '#5f7290';
    g.font = F(38, 500);
    g.fillText(dist, 104 + w, y + 57);
    g.globalAlpha = 1;
    return y + 112;
  }

  private entry(e: Entry, y: number, t: number) {
    const {g} = this;
    const k = eout(e.t0 - 0.12, e.t0 + 0.12, t);
    const shown = e.text.slice(0, Math.ceil(e.text.length * clamp((t - e.t0) / (e.t1 - e.t0))));
    const font = F(92, 600);
    const all = this.wrap(e.text, font, W - 190);
    const bh = all.length * 108 + 66;
    g.globalAlpha = k;
    const oy = y + (1 - k) * 50;
    g.textAlign = 'left';
    g.font = F(42, 700);
    g.fillStyle = e.unknown ? RED : BLUE;
    g.fillText(e.who, 58, oy + 44);
    const ww = g.measureText(e.who).width;
    g.fillStyle = '#8294ac';
    g.font = F(40, 500);
    g.fillText(e.dist, 58 + ww + 22, oy + 44);
    g.fillStyle = e.unknown ? '#2b1416' : '#1c2531';
    g.beginPath();
    g.roundRect(44, oy + 68, W - 88, bh, 48);
    g.fill();
    if (e.unknown) {
      g.strokeStyle = 'rgba(255,74,61,.55)';
      g.lineWidth = 4;
      g.stroke();
    }
    g.fillStyle = '#fbfdff';
    g.font = font;
    let left = shown.length;
    all.forEach((l, i) => {
      g.fillText(l.slice(0, Math.max(0, left)), 92, oy + 68 + 116 + i * 108);
      left -= l.length + 1;
    });
    g.fillStyle = '#6d7f97';
    g.font = F(34, 500);
    if (t > e.t1) g.fillText(`Heard ${e.time}`, 58, oy + 68 + bh + 46);
    g.globalAlpha = 1;
    return y + bh + 144;
  }

  big(label: string, ft: number, y: number, stop: boolean, sub: string) {
    const {g} = this;
    g.fillStyle = stop ? '#2b1416' : '#121a25';
    g.beginPath();
    g.roundRect(44, y, W - 88, 560, 56);
    g.fill();
    g.strokeStyle = stop ? 'rgba(255,74,61,.8)' : 'rgba(74,163,255,.35)';
    g.lineWidth = 5;
    g.stroke();
    g.textAlign = 'center';
    g.fillStyle = stop ? RED : '#a9bad0';
    g.font = F(60, 700);
    g.fillText(`[ ${label} ]`, W / 2, y + 112);
    g.fillStyle = '#fff';
    g.font = F(300, 700);
    g.fillText(`${ft} ft`, W / 2, y + 408);
    g.fillStyle = '#7f92ab';
    g.font = F(46, 500);
    g.fillText(sub, W / 2, y + 498);
    g.textAlign = 'left';
  }
}
