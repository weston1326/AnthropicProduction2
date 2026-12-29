import * as THREE from 'three';
import {facing, fit, jolt, snap} from '../flight/shots';
import {walk} from '../night2/shots';
import type {Eyes, Figure, Hand, Pose} from '../three/figure';
import {blink} from '../three/shots';
import type {Cam, Shot, Stage} from '../three/stage';
import {clamp, ein, eout, hit, lerp, mix, n1, ss, v, V3} from '../three/util';
import {Bath, bath, CORD, D, DOORMID, flip, H, next, pen, SIGN, W} from './bath';
import {COUNTER, diner, FAR, letters, type Diner} from './diner';
import {again, at, breath, crack, END, fling, flips, gone, hud, knock, lag, lamps, late, miss, moves, no, off, open, pound, pull, run, slam, START, stop, tap, turn, twist, vest, wave, write} from './timeline';

type P3 = [number, number, number];
const WARM = '#ffe2bb';
const COOL = '#cddfff';
/** Pupils like pinholes. */
const PIN: Partial<Eyes> = {size: 0.13};
const WIDE: Partial<Eyes> = {size: 0.17, open: 1.16};
/** How far from the glass you stand. */
const Z = 0.64;
const FEET: [P3, P3] = [[0.085, 0, 0.03], [-0.085, 0, -0.02]];
const EYES = v(0, 1.655, -0.42);

// ---------------------------------------------------------------- hands

type Grip = {to: P3; pole: P3; dir: P3; palm: P3; curl: number; spread: number};
const P = (a: P3, b: P3, k: number): P3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const blend = (a: Grip, b: Grip, k: number): Grip => ({to: P(a.to, b.to, k), pole: P(a.pole, b.pole, k), dir: P(a.dir, b.dir, k), palm: P(a.palm, b.palm, k), curl: lerp(a.curl, b.curl, k), spread: lerp(a.spread, b.spread, k)});
const neg = (p: P3): P3 => [-p[0], p[1], p[2]];
/** The same grip for the left hand. */
const left = (g: Grip): Grip => ({...g, to: neg(g.to), pole: neg(g.pole), dir: neg(g.dir), palm: neg(g.palm)});
const shift = (g: Grip, x: number, y: number, z = 0): Grip => ({...g, to: [g.to[0] + x, g.to[1] + y, g.to[2] + z]});

// Right hands, in the space of the body they belong to.
const SINK: Grip = {to: [-0.2, 0.9, 0.2], pole: [-1, -0.2, -0.5], dir: [0.12, -0.1, 1], palm: [0, -1, 0.05], curl: 0.3, spread: 0.2};
const TAP: Grip = {to: [-0.135, 1.0, 0.49], pole: [-1, -0.2, -0.3], dir: [0.22, -0.55, 0.8], palm: [0.1, -0.8, -0.55], curl: 0.75, spread: 0.16};
const SOAP: Grip = {to: [-0.066, 0.936, 0.345], pole: [-1, -0.3, -0.4], dir: [0.78, -0.08, 0.62], palm: [0.05, -1, 0], curl: 0.55, spread: 0.05};
const UNDER: Grip = {...SOAP, to: [-0.066, 0.889, 0.345], dir: [0.78, 0, 0.62], palm: [0.05, 1, 0.1], curl: 0.28};
const WAVE: Grip = {to: [-0.25, 1.46, 0.33], pole: [-0.6, -1, -0.1], dir: [-0.05, 1, 0.05], palm: [0, 0, 1], curl: 0.08, spread: 0.24};
const PANE: Grip = {to: [-0.26, 1.47, 0.612], pole: [-0.5, -1, 0], dir: [-0.02, 1, 0.02], palm: [0, 0, 1], curl: 0.02, spread: 0.3};
const LOOK: Grip = {to: [-0.03, 1.38, 0.37], pole: [-0.8, -1, 0.1], dir: [-0.06, 1, 0.14], palm: [0.3, 0.05, -1], curl: 0.2, spread: 0.24};
const STUMP: Grip = {...LOOK, to: [-0.235, 1.43, 0.42], dir: [0.05, 1, 0.12]};
const FIST: Grip = {to: [-0.23, 1.6, 0.33], pole: [-0.7, -1, -0.2], dir: [0.05, 0.35, 1], palm: [0.5, -0.9, 0.2], curl: 1.65, spread: 0};
const RUB: Grip = {to: [-0.05, 1.545, 0.25], pole: [-1, -0.5, 0.3], dir: [0.42, 1, -0.05], palm: [0.2, 0.1, -1], curl: 1.15, spread: 0.04};

// ---------------------------------------------------------------- what you do, and what the mirror makes of it

const rise = (t: number, a: number, b: number) => ss(a, a + 0.3, t) * (1 - ss(b, b + 0.32, t));
/** You at the mirror until it stops playing along. The other one does all of this exactly `late` seconds later. */
const me = (t: number, o: Partial<Pose> = {}): Pose => {
  const busy = 1 - ss(0.95, 1.55, t);
  const down = 1 - ss(-1.3, -0.95, t);
  const scared = ss(-1.1, -0.85, t) * busy;
  const a = Math.min(t, stop) * 12; // your hands stop dead
  const up = Math.max(rise(t, wave, wave + 1.65), rise(t, again, again + 1.3));
  const sway = Math.sin((t - (t > 7 ? again : wave)) * 14);
  const rub = rise(t, wave + 4.0, wave + 4.95);
  const hand = blend(SINK, {...shift(WAVE, 0.035 * sway, 0), dir: [-0.05 + 0.34 * sway, 1, 0.05]}, up);
  const knob = shift(TAP, 0.012 * ss(tap - 0.03, tap + 0.1, t), 0);
  return {
    at: [0, 0, Z],
    yaw: Math.PI,
    lean: 0.1 + 0.03 * busy + 0.008 * Math.sin(t * 1.9),
    curve: 0.6,
    head: [0.05 * n1(t * 0.4, 12), 0.02 + 0.42 * down + 0.1 * rub, 0.05 * n1(t * 0.35, 13) + 0.1 * rub],
    R: blend(blend(hand, knob, ss(tap - 0.45, tap - 0.12, t) * busy), shift(SOAP, 0.02 * Math.sin(a), 0.003 * Math.cos(2 * a), 0.016 * Math.cos(a)), ss(tap + 0.12, tap + 0.42, t) * busy),
    L: left(blend(blend(SINK, shift(RUB, 0.01 * Math.cos(t * 15), 0.008 * Math.sin(t * 15)), rub), shift(UNDER, 0.02 * Math.sin(a), 0, -0.016 * Math.cos(a)), ss(tap - 0.1, tap + 0.3, t) * busy)),
    foot: FEET,
    eyes: {size: lerp(0.3, 0.19, scared), open: Math.max(0.02, Math.min(blink(t, -1.55, 1.75, 5.1), 1 - 0.62 * rub)) * (1 + 0.14 * scared), cut: lerp(1.5, 0.34, ss(wave + 3.6, wave + 4.0, t) * (1 - ss(again - 0.1, again + 0.3, t)))},
    ...o,
  };
};
/** Both taps. His is one second late too. */
const washing = (b: Bath, t: number) => {
  b.you.pose(me(t));
  b.he.pose(flip(me(t - late)));
  for (const [r, T] of [[b.yours, t], [b.his, t - late]] as const) r.water.set(t, ss(tap, tap + 0.14, T) * (1 - ss(1.0, 1.12, T)), T > tap + 0.3 ? 0.948 : 0.772);
};

// ---------------------------------------------------------------- Jim, after his shift

const EDGE: Grip = {to: [-0.06, 1.13, 0.16], pole: [-1, -0.5, -0.2], dir: [0.42, 0.85, -0.12], palm: [0.25, 0, -1], curl: 0.9, spread: 0.06};
const APART: Grip = {to: [-0.25, 1.17, 0.17], pole: [-1, -0.6, -0.1], dir: [0.25, 1, -0.1], palm: [0.7, 0, -1], curl: 0.95, spread: 0.06};
const SHRUG: Grip = {to: [-0.3, 1.16, -0.02], pole: [-1, -0.6, -0.3], dir: [0.1, 0.9, -0.3], palm: [1, 0, -0.2], curl: 0.8, spread: 0.06};
const BEHIND: Grip = {to: [-0.2, 0.92, -0.24], pole: [-1, 0, -0.5], dir: [0.05, -1, -0.15], palm: [0.5, 0, -1], curl: 0.5, spread: 0.1};
const PULL: Grip = {to: [-0.36, 1.0, 0.02], pole: [-1, -0.1, -0.5], dir: [-0.1, -0.8, 0.5], palm: [1, 0, 0], curl: 1.3, spread: 0.02};
const TOSS: Grip = {to: [-0.08, 1.42, 0.5], pole: [-1, -0.6, 0], dir: [0.1, 0.5, 1], palm: [0.4, -0.9, 0.3], curl: 1.3, spread: 0.1};
const HANG: Grip = {to: [-0.17, 0.84, 0.04], pole: [-0.7, -0.4, -0.8], dir: [-0.05, -1, 0.1], palm: [1, 0, 0.2], curl: 0.35, spread: 0.1};
/** Out of the vest and onto the counter with it. */
const jim = (t: number): Pose => {
  const {snap: x, slip, off: free, toss} = vest;
  const both = [[APART, eout(x, x + 0.22, t)], [SHRUG, ss(slip - 0.08, slip + 0.14, t)], [BEHIND, ss(slip + 0.1, free, t)]] as const;
  const g = both.reduce((q, [to, k]) => blend(q, to, k), EDGE);
  const swing = ein(free + 0.24, toss, t, 2);
  const R = blend(blend(blend(g, PULL, ss(free, free + 0.24, t)), TOSS, swing), HANG, ss(toss + 0.08, toss + 0.5, t));
  const tug = hit(x, t, 0.12) - 0.6 * ss(slip, free, t) * (1 - swing);
  return {
    at: [0, 0, 1.45],
    yaw: -0.18 + 0.12 * swing,
    lean: 0.08 - 0.07 * tug + 0.12 * swing,
    side: 0.05 * Math.sin((t - slip) * 5) * ss(slip, slip + 0.2, t) * (1 - ss(free, free + 0.4, t)),
    curve: 0.4,
    head: [-0.1 + 0.14 * swing, 0.3 - 0.22 * ss(x + 0.1, slip + 0.1, t) + 0.16 * swing, 0.05 + 0.12 * ss(slip, free, t) * (1 - swing)],
    foot: [[0.1, 0, 0.04], [-0.1, 0, -0.02]],
    R: {...R, curl: t > toss ? lerp(1.3, 0.2, eout(toss, toss + 0.08, t)) : R.curl},
    L: left(blend(g, HANG, ss(free + 0.02, free + 0.34, t))),
    eyes: {size: 0.27, open: 0.76 * blink(t, slip + 0.28)},
  };
};

// The game: whatever he does, you have to do.
const rolls = (t: number, by: number[]) => snap(t, 0, ...moves.map((m, i): [number, number] => [m + by[i], i % 2 ? 0.04 : -0.78]));
const hisRoll = (t: number) => rolls(t, moves.map(() => 0));
const yourRoll = (t: number) => rolls(t, lag);
/** Shaking your head, slowly. The pupils stay where they are. */
const shaking = (t: number, a: number): Pick<Pose, 'head' | 'eyes'> => {
  const yaw = 0.52 * Math.sin((t - a) * 8.6) * ss(a, a + 0.14, t) * (1 - ss(a + 0.86, a + 1.08, t));
  return {head: [yaw, 0.03, 0], eyes: {x: -0.75 * yaw}};
};
/** How far you have turned to the door, at the moment that counts. */
const heed = (t: number) => eout(at('shout'), at('shout') + 0.16, t) * (1 - eout(miss + 0.44, miss + 0.6, t));
const REST: Partial<Pose> = {lean: 0.12, curve: 0.6, foot: FEET, R: SINK, L: left(SINK)};
/** Him, at the glass, setting the pace. */
const leader = (t: number, o: Partial<Pose> = {}): Pose => ({
  at: [0, 0, -Z],
  yaw: 0,
  ...REST,
  head: [0, 0.02, hisRoll(t)],
  L: blend(left(SINK), left(PANE), eout(miss, miss + 0.13, t)),
  eyes: {...PIN, size: 0.17, open: blink(t, moves[1] + 0.12)},
  ...o,
});
/** You, keeping up. Your right hand comes up too late. */
const follower = (t: number, o: Partial<Pose> = {}): Pose => {
  const reach = eout(crack - 0.36, crack - 0.08, t);
  const back = ss(crack + 0.05, crack + 0.42, t);
  const shiver = back * 0.0022;
  return {
    at: [0, 0, Z],
    yaw: Math.PI,
    ...REST,
    head: [1.15 * heed(t) - 0.24 * back, 0.02 + 0.13 * back, -yourRoll(t) * (1 - back) * (1 - heed(t))],
    R: blend(blend(SINK, PANE, reach), shift(LOOK, shiver * Math.sin(t * 71), shiver * Math.sin(t * 83)), back),
    eyes: {...WIDE, size: lerp(0.27, 0.12, ss(miss + 0.1, miss + 0.4, t)), open: blink(t, moves[1] + lag[1] + 0.12) * lerp(1, 1.16, ss(miss + 0.1, miss + 0.3, t)), x: 0.55 * Math.max(heed(t), ss(miss + 0.5, miss + 0.7, t)) * (1 - back), y: -0.3 * back},
    ...o,
  };
};
/** Him with his face and hands against the glass, bent over the sink. */
const pressed = (k: number, o: Partial<Pose> = {}): Pose => ({
  at: [0, 0, lerp(-Z, -0.53, k)],
  yaw: 0,
  hip: [0, lerp(0.94, 1.0, k), 0],
  lean: lerp(0.12, 0.64, k),
  curve: 0.5,
  foot: [[0.1, 0, -0.14 * k], [-0.1, 0, -0.1 * k]],
  head: [0, 0.02, 0],
  R: k < 0.02 ? SINK : {world: true, to: [-0.19, lerp(1.2, 1.5, k), lerp(-0.4, -0.016, k)], pole: [-0.6, -1, 0], dir: [-0.05, 1, 0.02], palm: [0, 0, 1], curl: 0.02, spread: 0.32},
  L: k < 0.02 ? left(SINK) : {world: true, to: [0.19, lerp(1.2, 1.48, k), lerp(-0.4, -0.016, k)], pole: [0.6, -1, 0], dir: [0.07, 1, 0.02], palm: [0, 0, 1], curl: 0.02, spread: 0.32},
  eyes: PIN,
  ...o,
});

// ---------------------------------------------------------------- light

interface Mood {
  his?: number;
  yours?: number;
  hall?: number;
  amb?: number;
  fog?: number;
  open?: number;
  /** Leaves the lamps to the shot. */
  bare?: boolean;
  /** Where your lamp is turned to. */
  aim?: V3;
  /** Whose shot it is: 1 yours, -1 his. */
  side?: 1 | -1;
}
/** Both rooms, tidied up. His light is a little warmer than yours. */
const begin = (s: Stage, t: number, o: Mood = {}): Bath => {
  const b = bath(s);
  const {his = 1, yours = 1, hall = 1, fog = 0, side = -1} = o;
  s.room.group.visible = false;
  for (const r of [b.his, b.yours]) {
    r.group.visible = r.near.visible = true;
    r.cord.position.y = H;
    r.cord.rotation.set(0.012 * n1(t * 0.9, 7), 0, 0.014 * n1(t * 0.8, 8));
    r.water.set(t, 0);
  }
  b.you.head.visible = true;
  b.glass.visible = true;
  b.his.hall.visible = true;
  b.yours.hall.visible = false;
  b.his.open(0.95);
  b.yours.open(o.open ?? 0);
  b.you.shade(1);
  b.he.shade(1);
  b.hand();
  b.his.tube.color.set('#ffefd6').multiplyScalar(0.02 + 7 * his);
  b.yours.tube.color.set('#e2edff').multiplyScalar(0.02 + 7 * yours);
  b.hallGlow.color.setScalar(1.1 * hall);
  b.fog.mat.color.set('#b9cad4').multiplyScalar(0.46 * (0.25 + 0.75 * yours));
  b.smear.color.setScalar(clamp(Math.max(his, yours)));
  b.fog.set(t, fog);
  b.fog.group.visible = fog > 0;
  b.ring.visible = b.under.visible = false;
  b.ring.position.set(SIGN.x, SIGN.y, D - 0.05);
  b.ring.rotation.set(0, 0, 0);
  b.ring.scale.set(1, 1, 1);
  b.tick(Math.floor(t * 2) % 2 === 0);
  if (!o.bare) {
    // the first lamp has the finer shadow map: it goes to whoever the shot is about
    [side, -side].forEach((k, i) => {
      const mine = k > 0;
      s.spot({from: v(0, 2.17, 0.1 * k), to: (mine && o.aim) || v(0, 0.75, 1.05 * k), color: mine ? COOL : WARM, power: 6.2 * (mine ? yours : his), angle: 1.1, soft: 0.9, near: 0.06, radius: i ? 1.8 : 3.2, bias: 0.05});
    });
    if (hall > 0) s.spot({from: v(-W - 0.95, 2.3, -DOORMID - 0.1), to: v(0.4, 0.2, -DOORMID + 0.25), color: '#ffb060', power: 16 * hall, angle: 0.72, soft: 0.6, radius: 4, bias: 0.03});
    s.point({at: v(0.5, 1.9, -1.7), color: WARM, power: 1.2 * his});
    s.point({at: v(0.5, 1.9, 1.7), color: COOL, power: 1.2 * yours});
  }
  s.ambient('#8fa9d0', '#1a1b1f', o.amb ?? 0.27);
  s.rim('#a9c8ff', 0.05, [b.you, ...b.row]);
  s.rim('#ffd9a8', 0.04, [b.he]);
  return b;
};
/** A tube that cannot make up its mind. */
const stutter = (t: number, ...cuts: [number, number][]) => (cuts.some(([a, b]) => t >= a && t < b) ? 0.12 : 1);
/** The same camera, on the other side of the glass. */
const across = (c: Cam): Cam => ({...c, pos: v(c.pos.x, c.pos.y, -c.pos.z), look: v(c.look.x, c.look.y, -c.look.z), focus: c.focus instanceof THREE.Vector3 ? v(c.focus.x, c.focus.y, -c.focus.z) : c.focus, roll: c.roll && -c.roll});

// ---------------------------------------------------------------- framings used more than once

const atTheSink = (t: number): Cam => {
  const k = ss(open[3], open[4] + 0.6, t);
  return {pos: v(lerp(0.98, 0.86, k), lerp(1.76, 1.69, k), lerp(1.3, 1.2, k)), look: v(0.03, 1.21, 0.05), fov: 46, focus: v(0, 1.0, 0.1), blur: 6, shake: 0.6};
};
const closeOnHim = (k = 0, w = 0.56): Cam => ({pos: v(-0.25, 1.66, lerp(0.42, 0.36, k)), look: v(-0.12, 1.64, -0.5), fov: fit(w, 0.96), focus: v(0, 1.65, -0.42), blur: 9, shake: 0.5});
/** You as the mirror sees you. The sign hangs behind you. */
const closeOnYou = (k = 0, w = 0.56): Cam => across(closeOnHim(k, w));
/** From the side, with the wall and the glass edge-on between you. */
const sawnOpen = (s: Stage, t: number, o: Mood = {}) => {
  const b = begin(s, t, o);
  b.his.near.visible = b.yours.near.visible = false;
  b.cut.visible = true;
  return b;
};
const stump = (b: Bath) => b.hand(0.02);
const clockingOff = (t: number): Cam => {
  const k = ss(open[0], open[1] + 0.3, t);
  return {pos: v(lerp(-0.6, -0.5, k), 1.38, lerp(3.65, 3.4, k)), look: v(-0.15, lerp(1.33, 1.36, k), 1.45), fov: 39, focus: v(0, 1.4, 1.5), blur: 11, shake: 0.7};
};
/** Jim gets out of his vest. In the window he still has it on. */
const shiftEnds = (s: Stage, t: number, on: number) => {
  const d = serve(s, t, on);
  const b = bath(s);
  b.you.pose(jim(t));
  b.he.pose(flip(jim(t - late)));
  b.he.shade(0.42);
  d.vest.show(d.vest.late, t - late);
  s.spot({from: v(-1.0, 2.4, 2.9), to: v(0, 1.2, 1.45), color: '#ffd9a6', power: 17 * on, angle: 0.62, soft: 0.8, radius: 3.2, bias: 0.03});
  s.spot({from: v(0.62, 2.0, 0.6), to: v(0.05, 1.1, 1.5), color: '#ffb35c', power: 6 * on, angle: 1.0, soft: 0.8, radius: 1.8, bias: 0.04});
  s.point({at: v(-0.1, 2.0, 0.35), color: '#ffc21a', power: 0.9 * on});
  s.point({at: v(-1.3, 1.6, -0.7), color: '#6f95ff', power: 1.6 * on});
};
const PUSH: Grip = {to: [-0.12, 1.2, 0.46], pole: [-1, -0.6, 0], dir: [0, 1, 0.12], palm: [0, 0, 1], curl: 0.05, spread: 0.16};
/** The diner, lit for the night shift. The shot adds its own lamps. */
const serve = (s: Stage, t: number, on = 1): Diner => {
  const b = bath(s);
  const d = diner(s, b.you, jim);
  s.room.group.visible = false;
  d.group.visible = true;
  b.hand();
  b.you.shade(1);
  b.he.shade(1);
  b.you.head.visible = true;
  d.vest.show(d.vest.worn, t);
  d.bulbs.color.set('#ffb45a').multiplyScalar(0.02 + 3.2 * on);
  d.sign.color.setScalar(0.03 + 1.75 * on);
  d.street.color.setScalar(0.9);
  s.ambient('#8fa0c8', '#2a1a10', 0.36 * on);
  s.rim('#ffcf9a', 0.05 * on, [b.you]);
  return d;
};

// ---------------------------------------------------------------- shots that come back later

const NOTICE: Shot = {
  t0: open[5],
  cam: (t) => ({pos: v(-0.2, 1.5, lerp(-0.52, -0.46, ss(open[5], open[6], t))), look: v(-0.03, lerp(1.52, 1.56, eout(-1.3, -0.95, t)), 0.4), fov: 43 - 5 * eout(-1.1, -0.8, t), focus: v(0, 1.62, 0.42), blur: 8, shake: 0.6}),
  set: (t, s) => {
    const b = begin(s, t, {bare: true, amb: 0.3});
    washing(b, t);
    b.he.group.visible = false;
    s.spot({from: v(0.02, 2.17, 0.1), to: v(0, 0.9, 0.3), color: COOL, power: 6.2, angle: 0.62, soft: 0.9, radius: 3, bias: 0.012});
    s.point({at: v(0.5, 1.9, 1.7), color: COOL, power: 1.2});
  },
};
const YOURSHAKE: Shot = {
  t0: 25.8,
  cam: (t) => ({...closeOnYou(ss(25.8, 27, t), 0.58), blur: 8}),
  set: (t, s) => {
    const b = begin(s, t, {side: 1});
    b.he.group.visible = false;
    const {head, eyes} = shaking(t, no[1]);
    b.you.pose(follower(t, {head, eyes: {...WIDE, size: 0.2, ...eyes}}));
  },
};
const HANDGONE: Shot = {
  t0: crack,
  enter: 'push',
  cam: (t) => ({pos: v(-0.15, 1.56, lerp(-0.24, -0.18, ss(crack, gone, t))), look: v(-0.045, 1.43, 0.42), fov: 63, focus: v(0.03, 1.46, 0.27), blur: 9, shake: 0.9}),
  set: (t, s) => {
    const b = begin(s, t, {yours: stutter(t, [crack + 0.03, crack + 0.07], [crack + 0.16, crack + 0.2]), amb: 0.2, side: 1});
    b.he.group.visible = false;
    b.you.pose(follower(crack + 0.7));
    b.shards.from(b.you.grips[1]);
    const from = crack + 0.62;
    const loose = (y: number) => lerp(gone - 0.12, from, clamp((y - 0.02) / 0.12));
    b.shards.set(t, loose);
    b.you.pose(follower(t));
    b.hand(t < from ? 1 : lerp(0.15, 0.02, clamp((t - from) / (gone - 0.12 - from))));
    return {exposure: 1 + 0.9 * hit(crack, t, 0.05)};
  },
};

/** A look back at an earlier shot, held still, with the sign ringed in red. */
const caught = (i: number, was: Shot, T: number): Shot => ({
  t0: flips[i],
  cam: (t, s) => {
    const c = was.cam(T, s);
    const to = v(SIGN.x, SIGN.y, D);
    return {...c, look: mix(c.look, to, 0.5), fov: c.fov * (1 - 0.1 * eout(flips[i], flips[i] + 0.4, t)), focus: to, blur: 2, shake: 0};
  },
  set: (t, s) => {
    was.set(T, s);
    bath(s).ring.visible = true;
    return {exposure: 1.1 + 1.6 * hit(flips[i], t, 0.045), sat: 0.75, vignette: 0.8, grain: 0.08};
  },
});

// ---------------------------------------------------------------- the door, and what is behind it

/** The word itself, in "You're HIS". */
const HIS = at('his') + 0.35;
/** His neck, on the way round to you. */
const cracks = [54.66, 54.8, 54.94];
/** Right after the second knock. */
const KNOCKING = 21.95;
/** Somebody stands behind your door and hits it. */
const caller = (s: Stage, b: Bath, t: number) => {
  const shut = 0.012 * jolt(t, [...knock, ...pound], 0.07);
  b.yours.open(shut);
  b.under.visible = true;
  s.room.leak(new THREE.Color('#ffb060').multiplyScalar(2.4));
  s.room.feet([-0.15, 0.09], 0.05);
};
/** You at the sink, turned round to the door by `k`. */
const turned = (b: Bath, k: number, o: Partial<Pose> = {}): Pose => {
  const p = follower(20, {yaw: Math.PI + 0.85 * k, eyes: WIDE, ...o});
  const [x, y, z] = facing(b.you, p, v(-W, 1.4, DOORMID));
  return {...p, head: [x * k, y * k, z * k]};
};

const standing = (i: number, o: Partial<Pose> = {}): Pose => {
  const n = next(i);
  return {
    at: [n.x - 0.93, 0, DOORMID + 0.17 + n.z],
    yaw: -Math.PI / 2,
    lean: 0.08,
    curve: 0.6,
    foot: [[0.1, 0, 0.05], [-0.09, 0, -0.06]],
    L: {to: [0.22, 1.24, 0.3], dir: [0.3, 1, 0.25], palm: [1, -0.2, 0.3], curl: 0.35, spread: 0.24, pole: [0.8, -1, -0.3]},
    eyes: WIDE,
    ...o,
  };
};
/** Rooms behind rooms, each with you in the doorway. A room exists once its lamp is on. */
const endless = (s: Stage, t: number, look: (f: Figure, p: Pose, i: number) => Pose = (_f, p) => p) => {
  const b = begin(s, t, {bare: true, open: 1.72, yours: 0.5, amb: 0.1});
  b.he.group.visible = false;
  const on = lamps.map((x) => (t < x ? 0 : stutter(t, [x + 0.05, x + 0.09], [x + 0.14, x + 0.17])));
  b.copyTube.color.set('#e2edff').multiplyScalar(6);
  b.you.pose(look(b.you, standing(0), 0));
  stump(b);
  b.you.shade(0.8);
  b.copies.forEach((c, i) => {
    c.visible = on[i] > 0;
    if (!on[i]) return;
    const f = b.row[i];
    f.shade(1);
    f.pose(look(f, standing(i + 1), i + 1));
    f.grips[1].visible = false;
  });
  s.spot({from: v(0, 2.17, 0.1), to: v(-0.5, 0.6, 1.4), color: COOL, power: 5, angle: 1.1, soft: 0.9, near: 0.06, radius: 3.2, bias: 0.05});
  [1, 2].forEach((i) => {
    const n = next(i);
    s.spot({from: n.clone().add(v(0, 2.17, 0.12)), to: n.clone().add(v(-0.55, 0.7, 1.5)), color: COOL, power: 20 * on[i - 1], angle: 1.1, soft: 0.9, near: 0.06, radius: 1.8, bias: 0.05});
  });
  s.point({at: next(3).add(v(-0.1, 2.0, 0.9)), color: COOL, power: 4 * on[2]});
  s.point({at: next(5).add(v(0.6, 2.0, 0.9)), color: COOL, power: 7 * on[4]});
  return b;
};
const lineUp = (t: number, near: number): Cam => ({pos: v(lerp(0.3, 0.02, near), 1.72, 1.64), look: v(-2.6, lerp(1.3, 1.36, near), 1.82), fov: 48, focus: v(lerp(-0.93, -3.4, ss(lamps[0], lamps[0] + 0.3, t)), 1.5, DOORMID), blur: 8, shake: 0.8});

// ---------------------------------------------------------------- the film

export const SHOTS: Shot[] = [
  {
    // Imagine that you just got off your shift at Waffle House.
    t0: open[0],
    cam: clockingOff,
    set: (t, s) => shiftEnds(s, t, 1),
  },
  {
    t0: open[1],
    cam: (t) => {
      const k = ss(open[1] - 0.4, open[2] + 0.2, t);
      return {pos: v(lerp(1.24, 1.06, k), 1.35, 2.95), look: v(FAR.x, 0.92, FAR.z), fov: 45, focus: mix(v(-0.1, COUNTER.y, 2.55), v(-2.4, 1.3, 1.4), ss(open[1] + 0.35, open[1] + 0.75, t)), blur: 9, shake: 0.7};
    },
    set: (t, s) => {
      serve(s, t);
      const b = bath(s);
      const beats = [0, 1, 2, 3, 4, 5].map((i) => open[1] - 0.2 + i * 0.4);
      const arm = 0.16 * Math.sin(((t - beats[0]) * Math.PI) / 0.4);
      const knock = ss(open[2] - 0.55, open[2] - 0.1, t);
      b.you.pose({...walk(t, beats, v(-0.85, 0, 1.52), v(-3.05, 0, 1.3)), lean: 0.09, curve: 0.5, head: [0.05, 0.16, 0.06], eyes: {size: 0.27}, L: {to: [0.17, 0.87, 0.06 - arm]}, R: blend({...HANG, to: [-0.17, 0.87, 0.06 + arm]}, PUSH, knock)});
      s.spot({from: v(-0.1, 2.5, 2.3), to: v(-0.1, 0.9, 2.5), color: '#ffd9a6', power: 9, angle: 0.8, soft: 0.8, radius: 3.2, bias: 0.02});
      s.spot({from: v(FAR.x + 0.5, 2.6, FAR.z + 0.1), to: v(FAR.x + 0.15, 0.6, FAR.z), color: '#ffc27a', power: 15, angle: 0.75, soft: 0.8, radius: 2, bias: 0.03});
      s.spot({from: v(-1.5, 2.7, 1.2), to: v(-1.8, 0, 1.45), color: '#ffcf96', power: 7, angle: 0.8, soft: 0.9, radius: 2, bias: 0.03});
      s.point({at: v(-1.0, 1.9, 0.5), color: '#ffb35c', power: 1.4});
      s.point({at: v(0.4, 1.6, 0.3), color: '#6f95ff', power: 0.8});
    },
  },
  {
    // You walk into the bathroom.
    t0: open[2],
    exit: 'whipL',
    cam: (t) => ({pos: v(0.72, 1.5, lerp(0.42, 0.34, ss(open[2], open[3], t))), look: v(-1.12, 1.2, 1.72), fov: 48, focus: v(lerp(-1.5, -0.6, ss(open[2] + 0.3, open[3], t)), 1.5, 1.6), blur: 8, shake: 0.8}),
    set: (t, s) => {
      const a = open[2];
      const on = t < a + 0.5 ? 0.02 : stutter(t, [a + 0.56, a + 0.64], [a + 0.72, a + 0.78]);
      const b = begin(s, t, {bare: true, open: 1.7 * eout(a - 0.05, a + 0.42, t, 2.2), yours: on, amb: 0.06 + 0.16 * on});
      b.he.group.visible = false;
      b.yours.hall.visible = true;
      const beats = [0, 1, 2, 3, 4].map((i) => a + 0.12 + i * 0.38);
      const arm = 0.14 * Math.sin(((t - beats[0]) * Math.PI) / 0.38);
      b.you.pose({...walk(t, beats, v(-2.0, 0, 1.95), v(-0.22, 0, 0.98)), lean: 0.1, curve: 0.5, head: [0.1, 0.14, 0.06], eyes: {size: 0.27, open: 0.8}, R: {to: [-0.17, 0.87, 0.06 + arm]}, L: {to: [0.17, 0.87, 0.06 - arm]}});
      s.spot({from: v(0, 2.17, 0.1), to: v(-0.3, 0.6, 1.2), color: COOL, power: 7 * on, angle: 1.1, soft: 0.9, near: 0.06, radius: 3.2, bias: 0.05});
      s.spot({from: v(-W - 1.05, 2.25, DOORMID + 0.3), to: v(0.1, 0.4, DOORMID - 0.5), color: '#ffb060', power: 26, angle: 0.72, soft: 0.6, radius: 4, bias: 0.03});
      s.point({at: v(0.5, 1.9, 1.7), color: COOL, power: 1.2 * on});
    },
  },
  {
    // When you go to wash your hands. In the mirror the tap is still off.
    t0: open[3],
    enter: 'whipL',
    cam: atTheSink,
    set: (t, s) => washing(begin(s, t, {side: 1}), t),
  },
  {
    t0: open[4],
    enter: 'push',
    cam: (t) => {
      const k = ss(open[4], open[5], t);
      return {pos: v(lerp(0.33, 0.29, k), lerp(1.45, 1.4, k), lerp(0.53, 0.49, k)), look: v(0.01, 0.915, 0.235), fov: 38, focus: v(0, 0.94, 0.26), blur: 9, shake: 0.6};
    },
    set: (t, s) => {
      const b = begin(s, t, {bare: true, amb: 0.3});
      washing(b, t);
      b.he.group.visible = false;
      s.spot({from: v(0.02, 2.17, 0.1), to: v(0, 0.9, 0.3), color: COOL, power: 6.2, angle: 0.62, soft: 0.9, radius: 3, bias: 0.012});
      s.point({at: v(0.5, 1.9, 1.7), color: COOL, power: 1.2});
    },
  },
  // you notice something.
  NOTICE,
  {
    // His hands. They were late.
    t0: open[6],
    enter: 'push',
    cam: (t) => {
      const k = eout(0.98, 1.3, t);
      const near = ss(1.3, 2.7, t);
      return {pos: mix(v(0.3, 1.55, 0.6), v(0.12, 1.62, 0.5 - 0.08 * near), k), look: mix(v(0.03, 1.0, -0.05), v(-0.01, 1.535, -0.42), k), fov: lerp(62, 54 - 4 * near, k), focus: mix(v(0, 0.95, -0.2), v(0, 1.6, -0.42), k), blur: 6, shake: 0.7};
    },
    set: (t, s) => {
      const b = begin(s, t, {his: stutter(t, [2.0, 2.07], [2.3, 2.34])});
      washing(b, t);
      b.you.head.visible = false; // you look through your own eyes
    },
  },
  {
    // You wave. One second later it waves back.
    t0: 2.62,
    enter: 'push',
    cam: (t) => ({pos: v(lerp(3.3, 2.95, ss(2.6, 4.9, t)), 1.52, lerp(0.34, 0.12, ss(2.6, 4.9, t))), look: v(0, 1.45, 0), fov: fit(1.62, 3.1), focus: v(0.1, 1.5, 0.4), blur: 5, shake: 0.7}),
    set: (t, s) => {
      const b = sawnOpen(s, t);
      b.you.pose(me(t));
      b.he.pose(flip(me(t - late)));
    },
  },
  {
    t0: 4.92,
    cam: (t) => ({pos: v(0.55, 1.6, lerp(0.7, 0.6, ss(4.9, 6.5, t))), look: v(0.13, 1.57, -0.5), fov: fit(0.66, 1.2), focus: v(0.1, 1.6, -0.46), blur: 10, shake: 0.6}),
    set: (t, s) => {
      const b = begin(s, t);
      b.you.pose(me(t));
      const p = flip(me(t - late));
      b.he.pose({...p, eyes: {...p.eyes, size: 0.17, cut: 1.5}});
    },
    t1: 6.55,
    exit: 'whipR',
  },
  {
    // So you do it again.
    t0: 8.0,
    enter: 'whipR',
    cam: (t) => ({pos: v(lerp(1.1, 1.0, ss(8, 9.9, t)), 1.64, lerp(1.36, 1.26, ss(8, 9.9, t))), look: v(0.12, 1.5, 0), fov: 44, focus: mix(v(0.25, 1.55, 0.31), v(0, 1.65, -0.45), ss(9.1, 9.5, t)), blur: 11, shake: 0.6}),
    set: (t, s) => {
      const b = begin(s, t);
      b.you.pose(me(t));
      b.he.pose(leader(t, {eyes: {...PIN, size: 0.24}}));
    },
  },
  {
    // It doesn't move.
    t0: 9.92,
    enter: 'push',
    cam: (t) => ({...closeOnHim(ss(9.9, 11.2, t), 0.62), blur: 8}),
    set: (t, s) => {
      const b = begin(s, t);
      b.you.group.visible = false;
      b.he.pose(leader(t, {eyes: {size: 0.22}}));
    },
  },
  {
    // It just stares at you.
    t0: 11.14,
    cam: (t) => ({pos: v(lerp(0.12, 0.03, ss(11.1, 13.2, t)), 1.665, lerp(0.34, -0.02, ss(11.1, 13.2, t))), look: EYES.clone().add(v(0, -0.01, 0)), fov: 34, blur: 12, shake: 0.35}),
    set: (t, s) => {
      const b = begin(s, t, {his: lerp(1, 0.72, ss(11.4, 13, t)) * stutter(t, [12.62, 12.66]), hall: 0.6});
      b.you.group.visible = false;
      b.he.pose(leader(t, {head: [0, 0.03, 0.09 * ss(12.55, 13.1, t)], eyes: {size: lerp(0.22, 0.095, eout(11.36, 11.62, t)), open: lerp(1, 1.12, eout(11.36, 11.62, t))}}));
    },
  },
  {
    // The slam.
    t0: slam - 0.06,
    cam: (t) => {
      const k = eout(slam, slam + 0.2, t);
      return {pos: v(0.04, 1.62, lerp(0.55, 0.96, k) - 0.06 * ss(slam + 0.4, 14.8, t)), look: v(0, 1.52 + 0.02 * jolt(t, [slam], 0.12), 0), fov: 50, focus: v(0, 1.6, -0.1), blur: 9, roll: 0.05 * jolt(t, [slam], 0.1), shake: 1.4};
    },
    set: (t, s) => {
      const b = begin(s, t, {his: 0.85 * stutter(t, [slam + 0.05, slam + 0.1], [slam + 0.2, slam + 0.24]), yours: 0.8 * stutter(t, [slam + 0.02, slam + 0.07]), hall: 0.7});
      b.you.group.visible = false;
      b.he.pose(pressed(eout(slam - 0.09, slam + 0.01, t, 2), {head: [0, 0.02, 0.32 * ss(slam + 0.55, slam + 1.4, t)]}));
    },
  },
  {
    // Then it breathes on the glass.
    t0: 14.72,
    cam: (t) => ({pos: v(lerp(-0.1, -0.04, ss(14.7, 16.8, t)), 1.6, lerp(0.7, 0.62, ss(14.7, 16.8, t))), look: v(0, 1.585, 0), fov: 41, focus: 0.68, blur: 10, shake: 0.6}),
    set: (t, s) => {
      const b = begin(s, t, {his: 0.62, yours: 0.8, hall: 0.6, fog: 1});
      b.you.group.visible = false;
      b.he.pose(pressed(1, {head: [0, 0.02 + 0.05 * Math.sin((t - breath) * 3.2) * ss(breath, breath + 0.4, t), 0.32]}));
    },
  },
  ...[0, 1, 2].map((r): Shot => {
    // And it writes three rules.
    const [a, z] = write[r];
    const t0 = r ? a - 0.1 : 16.86;
    const end = r < 2 ? write[r + 1][0] - 0.1 : KNOCKING;
    const from: Cam[] = [
      {pos: v(-0.3, 1.78, 0.42), look: v(-0.13, 1.8, 0), fov: fit(0.34, 0.45)},
      {pos: v(0.42, 1.56, 0.66), look: v(-0.05, 1.64, 0), fov: fit(0.46, 0.8)},
      {pos: v(-0.2, 1.36, 0.6), look: v(-0.02, 1.42, 0), fov: fit(0.5, 0.64)},
    ];
    const to: Cam[] = [
      {pos: v(-0.03, 1.72, 0.84), look: v(-0.005, 1.74, 0), fov: fit(0.49, 0.85)},
      {pos: v(0.1, 1.61, 0.78), look: v(-0.02, 1.61, 0), fov: fit(0.48, 0.79)},
      {pos: v(0.03, 1.56, 1.22), look: v(0.02, 1.475, 0), fov: fit(0.72, 1.24)},
    ];
    return {
      t0,
      enter: r ? undefined : 'push',
      exit: r < 2 ? undefined : 'whipL',
      cam: (t) => {
        const k = ss(t0, end - 0.1, t);
        const [p, q] = [from[r], to[r]];
        return {pos: mix(p.pos, q.pos, k), look: mix(p.look, q.look, k), fov: lerp(p.fov, q.fov, k), focus: v(0, 1.6, -0.01), blur: 9, shake: 0.7};
      },
      set: (t, s) => {
        const b = begin(s, t, {his: 0.34, yours: 0.95, hall: 0.35, fog: 1, amb: 0.1});
        b.you.group.visible = false;
        // the hand glides along the line; only the fingertip makes the strokes
        let [x, y] = [0, 0];
        for (let i = -5; i <= 5; i++) {
          const q = pen(t + i / 30);
          x += q[0] / 11;
          y += q[1] / 11;
        }
        const d = v(-0.34, 0.62, 0.72).normalize();
        const back = r < 2 ? 0 : ss(z + 0.02, z + 0.4, t);
        const wrist = v(x, y, -0.004).addScaledVector(d, -0.145).add(v(0.02, -0.18 * back, -0.12 * back));
        const p = pressed(1, {
          at: [0.03, 0, -0.6],
          lean: 0.42,
          R: {world: true, to: [-0.24, 1.18, -0.016], pole: [-0.7, -1, 0], dir: [-0.15, 1, 0.02], palm: [0, 0, 1], curl: 0.03, spread: 0.3},
          L: {world: true, to: wrist.toArray(), pole: [0.9, -0.8, -0.2], dir: d.toArray(), palm: [-0.55, -0.62, 0.3], curl: [0.9, 0.06, 1.5, 1.6, 1.6], spread: 0.05},
          eyes: PIN,
        });
        p.head = facing(b.he, p, v(0, 1.62, 0.9), 0.12);
        b.he.pose(p);
      },
    };
  }),
  {
    // Three knocks. They come from your side.
    t0: KNOCKING,
    enter: 'whipL',
    cam: (t) => ({pos: v(lerp(1.14, 1.02, ss(KNOCKING, 23.3, t)), 1.62, 0.3), look: v(-W, 0.95, 1.5), fov: 54 - 3 * eout(22.72, 22.95, t), focus: v(-W, 1.1, DOORMID), blur: 7, shake: 1.2}),
    set: (t, s) => {
      const b = begin(s, t, {hall: 0, aim: v(-0.8, 0.7, 1.6), side: 1});
      b.he.group.visible = false;
      caller(s, b, t);
      b.you.pose(turned(b, eout(KNOCKING + 0.12, 22.5, t)));
    },
  },
  {
    // In the mirror that door is open, and nobody is there.
    t0: 23.3,
    enter: 'push',
    cam: (t) => ({pos: v(lerp(0.8, 0.74, ss(23.3, 24.6, t)), 1.6, lerp(0.8, 0.7, ss(23.3, 24.6, t))), look: v(-0.35, 1.42, -0.9), fov: 50, focus: mix(v(0, 1.65, -Z), v(-W, 1.2, -DOORMID), ss(23.55, 23.85, t)), blur: 7, shake: 0.4}),
    set: (t, s) => {
      const b = begin(s, t, {hall: 1.3, fog: 0.3 * (1 - ss(23.3, 24.2, t))});
      b.you.group.visible = false;
      b.he.pose(leader(t));
      b.ring.visible = t > 23.85;
      b.ring.position.set(-0.86, 1.17, -1.29);
      b.ring.lookAt(0.77, 1.6, 0.75);
      b.ring.scale.set(0.62, 2.5, 1).multiplyScalar(1.25 - 0.25 * eout(23.85, 23.98, t));
    },
  },
  {
    // It shakes its head.
    t0: 24.6,
    enter: 'push',
    cam: (t) => ({...closeOnHim(ss(24.6, 25.8, t), 0.58), blur: 8}),
    set: (t, s) => {
      const b = begin(s, t);
      b.you.group.visible = false;
      const {head, eyes} = shaking(t, no[0]);
      b.he.pose(leader(t, {head, eyes: {...PIN, size: 0.17, ...eyes}}));
    },
  },
  YOURSHAKE,
  // Faster.
  ...([[26.95, 0], [27.23, 1], [27.49, 0], [27.71, 1]] as const).map(([t0, who]): Shot => ({
    t0,
    cam: (t) => {
      const c = (who ? closeOnYou : closeOnHim)(0.5 + ss(t0, t0 + 0.3, t), 0.64);
      return {...c, look: c.look.setX(0.02), blur: 9};
    },
    set: (t, s) => {
      const b = begin(s, t, {side: who ? 1 : -1});
      b.he.group.visible = !who;
      b.you.group.visible = Boolean(who);
      if (who) b.you.pose(follower(t));
      else b.he.pose(leader(t));
    },
  })),
  {
    // It does not wait for an answer.
    t0: 27.93,
    enter: 'push',
    cam: (t) => ({pos: v(0.6, 1.3, 1.2), look: v(-W, 0.84 + 0.03 * jolt(t, pound, 0.06), DOORMID + 0.02), fov: 50 - 3 * ss(27.93, 28.4, t), focus: v(-W, 1.1, DOORMID), blur: 7, shake: 2, roll: 0.03 * jolt(t, pound, 0.07)}),
    set: (t, s) => {
      const b = begin(s, t, {hall: 0, aim: v(-0.8, 0.7, 1.6), side: 1, yours: stutter(t, [28.16, 28.2], [28.36, 28.39])});
      b.he.group.visible = b.you.group.visible = false;
      caller(s, b, t);
    },
  },
  {
    // You look at the door.
    t0: 28.38,
    enter: 'push',
    cam: (t) => ({...closeOnYou(0.4 + 0.5 * ss(28.4, 29.1, t), 0.66), blur: 8, shake: 1}),
    set: (t, s) => {
      const b = begin(s, t, {side: 1});
      b.he.group.visible = false;
      b.you.pose(follower(t));
    },
  },
  {
    // Then you miss one.
    t0: 29.06,
    enter: 'push',
    cam: (t) => {
      const k = ss(29, 30.1, t);
      const z = eout(miss + 0.02, miss + 0.24, t);
      return {pos: v(lerp(2.75, 2.6, k), 1.62, 0.06), look: v(0, lerp(1.52, 1.55, z), lerp(0, 0.02, z)), fov: fit(lerp(1.62, 1.46, z), 2.7), focus: v(0.1, 1.6, 0.3), blur: 5, shake: 0.9};
    },
    set: (t, s) => {
      const b = sawnOpen(s, t, {his: stutter(t, [miss + 0.3, miss + 0.35], [miss + 0.78, miss + 0.82]), yours: stutter(t, [miss + 0.12, miss + 0.17], [miss + 0.24, miss + 0.27], [miss + 0.48, miss + 0.52])});
      b.you.pose(follower(t));
      b.he.pose(leader(t));
    },
  },
  HANDGONE,
  {
    // It still has its own.
    t0: gone - 0.08,
    cam: (t) => ({pos: v(0.27, 1.62, lerp(0.9, 0.8, ss(gone, gone + 1.2, t))), look: v(0.11, 1.5, 0), fov: 52, focus: v(0.26, 1.57, -0.02), blur: 9, shake: 0.8}),
    set: (t, s) => {
      const b = begin(s, t, {yours: 0.9});
      b.you.pose(follower(t, {R: shift(STUMP, 0.004 * n1(t * 9, 3), 0.004 * n1(t * 9, 4))}));
      stump(b);
      const curl = [0, 1, 2, 3, 4].map((i) => 0.05 + 0.5 * Math.max(0, Math.sin((t - gone) * 10 - i * 0.85)) * ss(gone + 0.15, gone + 0.4, t));
      const p = leader(t, {L: {...left(PANE), curl}});
      p.head = facing(b.he, p, v(0.4, 1.62, 0.8), 0.34);
      b.he.pose(p);
    },
    exit: 'whipL',
  },
  {
    // Whoever is out there wants in.
    t0: 33.4,
    enter: 'whipL',
    cam: (t) => {
      const k = 0.1 * ss(33.4, 34.1, t) + 0.8 * eout(34.06, 34.32, t) + 0.1 * ss(34.2, 35.05, t);
      return {pos: mix(v(1.1, 1.55, 0.2), v(-0.3, 1.22, 1.62), k), look: mix(v(-W, 0.9, 1.55), v(-W, 0.98, DOORMID + 0.2), k).add(v(0, 0.025 * jolt(t, pound, 0.06), 0)), fov: 48, focus: v(-W, 1.0, DOORMID + 0.2), blur: 8, shake: 2.4, roll: 0.03 * jolt(t, pound, 0.07)};
    },
    set: (t, s) => {
      const b = begin(s, t, {hall: 0, aim: v(-0.8, 0.7, 1.6), side: 1, yours: stutter(t, [33.66, 33.7], [34.06, 34.09], [34.64, 34.7])});
      b.he.group.visible = false;
      caller(s, b, t);
      b.you.pose(turned(b, 1, {at: [0.12, 0, Z], R: STUMP}));
      stump(b);
    },
    exit: 'whipL',
  },
  {
    // So you run. It only watches.
    t0: run,
    enter: 'whipL',
    cam: (t) => ({pos: v(-0.74, 0.34, 2.36), look: v(lerp(-0.02, -0.3, ss(run, 35.9, t)), lerp(0.98, 0.9, ss(run, 35.9, t)), 0.6), fov: 56, focus: 1.6, blur: 4, shake: 2.4}),
    set: (t, s) => {
      const b = begin(s, t, {aim: v(-0.3, 0.4, 1.3), side: 1});
      const beats = [0, 1, 2, 3, 4, 5].map((i) => run - 0.02 + i * 0.185);
      b.you.pose({...walk(t, beats, v(0.2, 0, 0.62), v(-0.98, 0, 1.78)), lean: 0.42, curve: 0.3, head: [0, -0.18, 0], eyes: {...WIDE, size: 0.12}, L: {to: [0.2, 1.05 + 0.1 * Math.sin(t * 17), 0.26 + 0.14 * Math.sin(t * 17)]}, R: {to: [-0.2, 1.05 - 0.1 * Math.sin(t * 17), 0.26 - 0.14 * Math.sin(t * 17)]}});
      stump(b);
      const p = leader(t, {L: left(PANE)});
      p.head = facing(b.he, p, b.you.headWorld(), 0.2);
      b.he.pose(p);
    },
  },
  {
    t0: 35.92,
    cam: (t) => ({pos: v(lerp(0.3, 0.12, ss(35.9, 37, t)), 1.66, 1.62), look: v(-1.25, 1.2, 1.98), fov: 46, focus: v(-1.0, 1.4, 1.9), blur: 7, shake: 1.6}),
    set: (t, s) => {
      const swing = eout(fling, fling + 0.26, t, 2.4);
      const b = begin(s, t, {open: 1.72 * swing, hall: 0, aim: v(-0.8, 0.7, 1.7), side: 1});
      b.he.group.visible = false;
      const grab = eout(35.95, 36.2, t);
      const p = standing(0, {lean: 0.16 + 0.14 * swing});
      p.at[2] = DOORMID + 0.04;
      p.L = {world: true, to: mix(v(-0.75, 1.1, 2.1), v(lerp(-1.155, -1.42, swing), 1.01, lerp(2.12, 1.98, swing)), grab).toArray(), dir: [-1, 0.05, 0.25], palm: [0.1, -0.7, -0.5], curl: lerp(0.4, 1.2, grab) - 1.0 * swing, pole: [0.8, -0.6, -0.2]};
      p.head = [0, 0.12, 0];
      b.you.pose(p);
      stump(b);
    },
  },
  {
    // But there's no hallway.
    t0: fling + 0.32,
    cam: (t) => ({pos: v(lerp(-2.15, -3.5, ss(37, 38.4, t)), lerp(1.62, 1.5, ss(37, 38.4, t)), 1.76), look: v(-1.1, 1.36, 1.88), fov: 44, focus: v(-0.95, 1.6, DOORMID), blur: 6, shake: 0.8}),
    set: (t, s) => {
      const b = begin(s, t, {open: 1.72, bare: true, amb: 0.07});
      b.he.group.visible = false;
      const p = standing(0);
      p.at[0] -= 0.14;
      p.head = facing(b.you, p, v(-3.4, 1.5, 1.7 + 0.5 * Math.sin((t - 37) * 3.4)));
      b.you.pose({...p, eyes: {...WIDE, size: 0.12}});
      stump(b);
      s.spot({from: v(0, 2.17, 0.1), to: v(-0.8, 0.6, 1.6), color: COOL, power: 8, angle: 1.1, soft: 0.9, near: 0.06, radius: 3.2, bias: 0.05, beam: 0.06});
      s.point({at: v(0.4, 1.9, 1.7), color: COOL, power: 1.4});
      s.point({at: v(-2.1, 1.8, 1.5), color: COOL, power: 0.8});
    },
  },
  {
    // There's just you. And you. And you.
    t0: 38.3,
    cam: (t) => {
      const near = 0.34 * eout(lamps[1], lamps[1] + 0.3, t) + 0.66 * eout(lamps[2], lamps[2] + 0.75, t);
      return lineUp(t, near);
    },
    set: (t, s) => void endless(s, t),
  },
  {
    // Now look at the sign behind you.
    t0: 42.5,
    cam: (t) => ({...lineUp(t, 1), pos: v(lerp(0.02, -0.1, ss(42.5, 44, t)), 1.7, 1.64), look: v(-2.6, 1.36, 1.98), fov: 47}),
    set: (t, s) => {
      const c = v(-0.05, 1.7, 1.64);
      endless(s, t, (f, p, i) => {
        const k = eout(turn + i * 0.09, turn + i * 0.09 + 0.34, t, 2.4);
        const q = {...p, yaw: p.yaw - 0.55 * k};
        const h = facing(f, q, c, 0.12 * (i % 2 ? 1 : -1));
        return {...q, head: [h[0] * k, h[1] * k, h[2] * k], eyes: {...WIDE, size: 0.2, glow: 1 + 0.6 * k}};
      });
    },
    exit: 'whipR',
  },
  {
    // It's backwards.
    t0: 44.12,
    enter: 'whipR',
    cam: (t) => {
      const z = eout(44.66, 44.86, t);
      return {pos: mix(v(-0.2, 1.6, 0.5), v(-0.4, 1.82, 1.32), z), look: v(SIGN.x, SIGN.y - 0.1, D), fov: 52 - 2 * ss(44.9, 45.6, t), blur: 6, shake: 0.7, roll: -0.04 * z};
    },
    set: (t, s) => {
      const b = begin(s, t, {hall: 0, open: 1.72, aim: v(-0.4, 1.7, D), side: 1});
      b.he.group.visible = b.you.group.visible = false;
      return {exposure: 1.4};
    },
  },
  {
    // In the mirror you can read it.
    t0: 45.6,
    enter: 'push',
    cam: (t) => ({pos: v(-0.12, 1.66, 0.6), look: v(-0.2, 1.7, -1.2), fov: 40, focus: mix(v(0, 1.6, -0.5), v(SIGN.x, SIGN.y, -D), ss(45.66, 45.86, t)), blur: 7, shake: 0.4}),
    set: (t, s) => {
      const b = begin(s, t);
      b.you.group.visible = false;
      b.he.pose(leader(t, {at: [0.1, 0, -Z], head: [-0.2, 0.02, 0.1], L: left(SINK)}));
    },
  },
  caught(0, NOTICE, -0.9),
  caught(1, YOURSHAKE, 26.45),
  caught(2, HANDGONE, crack + 0.5),
  {
    t0: hud + 0.22,
    enter: 'push',
    cam: (t) => ({...across({pos: v(0.06, 1.665, lerp(0.02, -0.1, ss(47.3, 48.4, t))), look: EYES.clone(), fov: 36}), blur: 11, shake: 0.6}),
    set: (t, s) => {
      const b = begin(s, t, {yours: 0.5, hall: 0, side: 1});
      b.he.group.visible = false;
      b.you.pose(follower(20, {head: [0, 0.02, 0], eyes: {size: lerp(0.24, 0.1, eout(47.45, 47.8, t)), open: lerp(1, 1.2, eout(47.45, 47.8, t)) * blink(t, 47.4)}}));
    },
  },
  {
    // That's not your reflection. It goes on from the shot before, out through the glass.
    t0: twist,
    cam: (t) => {
      const k = ss(twist, HIS + 0.3, t);
      const a = v(0.06, 1.665, 0.1);
      const m = v(0.16, 1.67, -0.5);
      const z = v(0.52, 1.69, -0.95);
      return {pos: mix(mix(a, m, k), mix(m, z, k), k), look: mix(v(0, 1.655, 0.42), v(-0.02, 1.52, 0.2), k), fov: lerp(36, 47, k), focus: v(0, 1.62, 0.42), blur: 11, shake: 0.6};
    },
    set: (t, s) => {
      const k = ss(twist, twist + 0.9, t);
      const b = through(s, t, k);
      b.he.pose({...flip(yoursTruly(t, k)), L: left(SINK), R: SINK, head: [0, 0.02, 0]});
    },
  },
  {
    // You're HIS.
    t0: HIS,
    cam: (t) => ({pos: v(0.64, 1.74, lerp(-2.05, -1.9, ss(HIS, 55.4, t))), look: v(0.0, 1.44, -0.2), fov: 44, focus: v(0, 1.62, -0.62), blur: 6, shake: 0.7}),
    set: (t, s) => {
      const b = through(s, t, 1);
      const p: Pose = {...flip(yoursTruly(t, 1)), L: left(SINK), R: SINK, head: [0, 0.02, 0]};
      const k = snap(t, 0, ...cracks.map((x, i): [number, number] => [x, [0.34, 0.68, 1][i]]));
      const h = facing(b.he, p, v(0.64, 1.74, -1.95), 0.16);
      b.he.pose({...p, head: [h[0] * k, h[1] * k, h[2] * k], eyes: {...PIN, size: 0.17}});
    },
  },
  {
    // And when he turns off the light
    t0: 55.6,
    enter: 'push',
    cam: (t) => ({pos: v(lerp(-0.2, -0.24, ss(55.6, 57.6, t)), 1.52, lerp(0.3, 0.2, ss(55.6, 57.6, t))), look: v(-0.32, 1.5, -0.42), fov: fit(0.66, 0.76), focus: v(CORD.x, CORD.y, -CORD.z), blur: 13, shake: 0.5}),
    set: (t, s) => {
      const b = begin(s, t);
      b.you.group.visible = false;
      b.he.pose(onCord(t, 55.75));
    },
  },
  {
    // you go back in there.
    t0: 57.62,
    cam: (t) => ({pos: v(0.42, 1.6, lerp(-0.42, -0.34, ss(57.6, 59.6, t))), look: v(-0.09, 1.45, 0.8), fov: 50, focus: v(0, 1.6, 0.5), blur: 7, shake: 0.9}),
    set: (t, s) => {
      const b = begin(s, t, {hall: 0, yours: lerp(0.8, 0.26, ss(57.7, 59.4, t)) * stutter(t, [58.0, 58.05], [58.62, 58.7], [59.0, 59.04]), open: 1.72, amb: 0.06, side: 1});
      b.he.group.visible = false;
      const drag = 0.3 * ein(58.75, 59.7, t, 2);
      const grab = eout(58.1, 58.5, t);
      b.you.pose(me(20, {at: [0, 0, Z + drag], lean: 0.12 - 0.3 * drag, R: SINK, eyes: {...WIDE, size: 0.12, x: 0.5 * Math.sin((t - 58) * 5)}, head: [0.35 * ss(58, 58.3, t) * (1 - ss(58.6, 58.8, t)), 0, 0]}));
      stump(b);
      const S = b.you.bones.S.map((p) => b.you.group.localToWorld(p.clone()));
      [0, 1].forEach((i) => {
        const e = i ? 1 : -1; // -1 stands behind your left shoulder
        const f = b.row[i];
        f.shade(0.8);
        const at: P3 = [e * 0.33, i ? 0.02 : -0.05, 1.12 + drag + 0.2 * (1 - grab)];
        const hand = (x: number, y: number, z: number, d: P3, palm: P3): Hand => ({world: true, to: mix(v(at[0], 1.2, at[2] - 0.2), S[i].clone().add(v(x, y, z)), grab).toArray(), dir: d, palm, curl: 0.55, spread: 0.2, pole: [e * 0.4, -1, -0.4]});
        const on = hand(e * 0.045, 0.045, 0.07, [-e * 0.2, -0.05, -1], [0, -1, -0.1]);
        const arm = hand(e * 0.13, -0.2, 0.05, [-e * 0.8, 0.1, -0.6], [-e * 0.5, 0, -0.8]);
        const p: Pose = {at, yaw: Math.PI, lean: 0.18, curve: 0.6, foot: FEET, L: i ? on : arm, R: i ? arm : on, eyes: {size: 0.2, glow: 1.5}};
        p.head = facing(f, p, v(0.3, 1.6, -0.3), e * 0.3);
        f.pose(p);
        f.grips[1].visible = true;
      });
      [2, 3, 4].forEach((i) => {
        const f = b.row[i];
        f.shade(0.35);
        const p: Pose = {at: [-W - 0.12 - 0.34 * (i - 2), 0, DOORMID + [0, 0.2, -0.16][i - 2] + 0.14], yaw: Math.PI / 2 + 0.5, lean: 0.14, foot: FEET, eyes: {size: 0.2, glow: 1.5}};
        p.head = facing(f, p, v(0.3, 1.6, -0.3), 0.2 * (i - 3));
        f.pose(p);
      });
    },
  },
  {
    // So. Do you break the glass? Or keep copying me?
    t0: 59.62,
    enter: 'push',
    cam: (t) => ({pos: v(lerp(-0.16, -0.12, ss(59.6, 65.6, t)), 1.62, lerp(0.94, 0.7, ss(59.6, 65.6, t))), look: v(-0.22, lerp(1.32, 1.36, ss(59.6, 65.6, t)), -0.4), fov: 48, focus: v(0, 1.63, -0.45), blur: 9, shake: 0.5}),
    set: (t, s) => asked(s, t),
  },
  {
    // Do you break the glass?
    t0: at('break') - 0.06,
    enter: 'push',
    cam: (t) => ({pos: v(-0.1, 1.6, lerp(-0.36, -0.31, ss(60.4, 61.9, t))), look: v(-0.11, 1.44, 0.5), fov: 58, focus: v(-0.2, 1.62, 0.24), blur: 6, shake: 0.9}),
    set: (t, s) => {
      const b = begin(s, t, {hall: 0, open: 1.72, side: 1});
      b.he.group.visible = false;
      const up = eout(60.42, 60.75, t);
      const tense = 0.004 * up;
      b.you.pose(follower(20, {lean: 0.12 - 0.06 * up, head: [-0.12, 0.02, 0.06], L: blend(left(SINK), left(shift(FIST, tense * Math.sin(t * 61), tense * Math.sin(t * 73), 0.05 * ss(60.9, 61.8, t))), up), eyes: WIDE}));
      stump(b);
    },
  },
  {
    // Or keep copying...
    t0: at('copying') - 0.06,
    enter: 'push',
    cam: (t) => ({pos: v(lerp(2.7, 2.6, ss(61.9, 63.4, t)), 1.5, 0), look: v(0, 0.99, 0), fov: fit(1.46, 2.7), focus: v(0, 1.6, 0.3), blur: 5, shake: 0.6}),
    set: (t, s) => {
      const b = sawnOpen(s, t, {side: 1, open: 1.72});
      const tilt = {head: [0, 0.02, 0.1 + 0.3 * ss(62.7, 63.05, t)] as P3};
      b.he.pose({...onCord(t, 0), ...tilt});
      b.you.pose({...flip({...onCord(t, at('copying') + 0.08), ...tilt}), eyes: WIDE});
      stump(b);
    },
  },
  {
    // ...me?
    t0: at('me') - 0.04,
    cam: (t) => ({pos: v(-0.1, 1.62, lerp(0.07, 0.03, ss(63.4, 64, t))), look: v(-0.11, 1.58, -0.42), fov: 44, focus: v(-0.1, 1.65, -0.42), blur: 10, shake: 0.4}),
    set: (t, s) => asked(s, t),
  },
  {
    // Your turn.
    t0: 64.0,
    enter: 'push',
    cam: (t) => ({pos: v(-0.14, 1.62, lerp(0.84, 0.72, ss(64, 65.4, t))), look: v(-0.22, 1.35, -0.4), fov: 48, focus: v(0, 1.63, -0.45), blur: 9, shake: 0.5}),
    set: (t, s) => asked(s, t),
  },
  {
    t0: off,
    // Only eyes are left. More of them than there should be.
    cam: () => ({pos: v(-0.12, 1.62, 0.7), look: v(-0.22, 1.36, -0.4), fov: 48, focus: v(0, 1.63, -0.45), blur: 6, shake: 0.5}),
    set: (t, s) => {
      asked(s, t);
      const b = bath(s);
      b.he.shade(0);
      s.rim('#000', 0, [b.he, ...b.row]);
      const spots: P3[] = [[0.42, -0.12, -1.3], [-0.5, 0.05, -1.5], [0.12, 0.16, -2.1], [-0.2, -0.3, -1.2], [0.75, 0.1, -2.2], [-0.95, -0.05, -2.2]];
      spots.forEach((at, i) => {
        if (t < off + 0.24 + i * 0.075) return;
        const f = b.row[i];
        f.shade(0);
        const p: Pose = {at, yaw: 0, eyes: {size: 0.2, glow: 1.3}};
        p.head = facing(f, p, v(-0.12, 1.62, 0.7), 0.3 * n1(i * 3.1, 2));
        f.pose(p);
      });
    },
  },
  {
    // The lamps come back on over the counter, and your shift ends again. This runs straight into the first frame.
    t0: END - 0.46,
    cam: () => clockingOff(START),
    set: (t, s) => {
      const T = t - END;
      shiftEnds(s, T + START, T > -0.1 ? 1 : T > -0.34 && T < -0.27 ? 0.7 : 0.03);
    },
  },
];

/** You, on the wrong side of the glass: your one hand on it. */
function yoursTruly(t: number, k: number): Pose {
  return me(20, {R: SINK, L: blend(left(SINK), left(PANE), k), lean: lerp(0.12, 0.16, k), head: [0.04 * k, 0.02, -0.12 * k], eyes: {size: lerp(0.1, 0.15, k), open: 1.18 * blink(t, 53.4)}});
}
/** You, seen from his room. */
function through(s: Stage, t: number, k: number): Bath {
  const b = begin(s, t, {his: 1 + 0.15 * k, hall: 1.1 * k, yours: lerp(0.5, 0.9, k), open: 1.72, side: 1});
  b.you.pose(yoursTruly(t, k));
  stump(b);
  return b;
}
/** His hand on the cord of the lamp. */
function onCord(t: number, from: number): Pose {
  const k = eout(from, from + 0.7, t, 2.6);
  const down = 0.07 * ss(pull, pull + 0.1, t);
  return leader(t, {
    head: [0, 0.02, 0.1],
    eyes: {...PIN, size: 0.17},
    R: {world: true, to: mix(v(-0.32, 1.1, -0.52), v(CORD.x - 0.022, CORD.y - 0.075 - down, -CORD.z - 0.012), k).toArray(), dir: [0.12, 1, 0.12], palm: [1, 0, 0.25], curl: lerp(0.3, 1.25, ss(0.75, 1, k)), spread: 0.04, pole: [-0.8, -1, -0.2]},
    L: left(SINK),
  });
}
/** He waits for your answer. When the lamp goes out, only eyes are left. */
function asked(s: Stage, t: number) {
  const lit = t < off ? 1 : 0;
  const b = begin(s, t, {his: 0.9 * lit, yours: 0.7 * lit, hall: 0.55 * lit, amb: 0.12 * lit});
  b.you.group.visible = false;
  const p = onCord(t, 0);
  const lean = 0.12 + 0.16 * ss(64.1, 64.8, t);
  b.he.pose({...p, at: [-0.1, 0, -Z], lean, head: [0, 0.03, 0.08 + 0.24 * ss(64.05, 64.6, t)], eyes: {...PIN, size: lerp(0.17, 0.12, ss(63.45, 63.7, t)), x: 0.34 * (1 - ss(60, 60.3, t)), glow: 1 + 0.4 * (1 - lit)}});
  b.his.cord.position.y = H - 0.07 * ss(pull, pull + 0.1, t) * (1 - ss(off + 0.05, off + 0.2, t));
}

/** For the thumbnail: you only stand there, and it is up against the glass. */
export const COVER: Shot = {
  t0: 0,
  cam: () => ({pos: v(0.45, 1.7, 1.42), look: v(-0.02, 1.45, 0), fov: 43, focus: v(0, 1.6, -0.12), blur: 7, shake: 0}),
  set: (_, s) => {
    const b = begin(s, 2, {his: 1.15, hall: 1.3, amb: 0.42});
    b.you.pose(me(2, {at: [-0.07, 0, Z + 0.12]}));
    b.he.pose(pressed(1, {head: [0.14, 0.02, 0.32], eyes: {...PIN, open: 1.1}}));
    // the sign from the diner, so that nobody has to guess where this is
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.4, 0.06), new THREE.MeshStandardMaterial({color: '#0b0906', roughness: 0.6}));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.367), new THREE.MeshBasicMaterial({map: letters(), color: new THREE.Color().setScalar(1.5)}));
    face.position.z = 0.032;
    sign.position.set(-0.72, 1.985, -D + 0.12);
    s.extra.add(sign.add(face));
  },
};
