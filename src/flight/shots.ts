import * as THREE from 'three';
import {KID, type Build, type Eyes, type Figure, type Hand, type Pose} from '../three/figure';
import {blink, COLD, FEAR} from '../three/shots';
import type {Cam, Shot, Stage} from '../three/stage';
import {clamp, ein, eout, hit, lerp, mix, n1, ss, v, V3} from '../three/util';
import {BUTTON, Cabin, cabin, cordAt, CUP, GRILLE, HOOK, type Letter, NAPKIN, NOSE, pen, PITCH, SEAT, TRAY} from './cabin';
import {crew, HER} from './crew';
import {at, captainTalks, dive, light, reveal, stop, steps, TURN, TURNED, until, WRITE, WROTE} from './timeline';

type P3 = [number, number, number];
const yawed = (a: number) => new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), a);

/** Head angles that make a figure turned by `q` look along `dir`, tipped over by `roll`. */
const gaze = (q: THREE.Quaternion, dir: V3, roll = 0): P3 => {
  const inv = q.clone().invert();
  const d = dir.clone().normalize();
  const z = d.clone().applyQuaternion(inv);
  const x = v().crossVectors(v(0, 1, 0).applyAxisAngle(d, roll).applyQuaternion(inv), z).normalize();
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, v().crossVectors(z, x), z), 'YXZ');
  return [e.y, e.x, e.z];
};
/** The same, for a point in the plane: poses the figure once to find out where its head ends up. */
const facing = (f: Figure, p: Pose, to: V3, roll = 0): P3 => {
  f.pose(p);
  return gaze(yawed(p.yaw), to.clone().sub(f.headWorld()), roll);
};
/** Vertical angle that makes the picture `w` metres wide at distance `d`. */
const fit = (w: number, d: number) => (Math.atan((w * 8) / 9 / d) * 360) / Math.PI;
const jolt = (t: number, beats: number[], k = 0.08) => beats.reduce((a, b) => a + hit(b, t, k) * Math.sin((t - b) * 95), 0);

// ---------------------------------------------------------------- who sits where

interface You {
  to?: V3;
  eyes?: Partial<Eyes>;
  L?: Hand;
  R?: Hand;
  lean?: number;
  side?: number;
  up?: number;
  roll?: number;
}
/** You, in 14C. Your left hand is on the window side. */
const you = (s: Stage, o: You = {}) => {
  const rest = (k: number): Hand => ({to: [k * 0.236, 0.688, 0.13], dir: [0, -0.1, 1], palm: [0, -1, 0], curl: 0.6, pole: [k, -0.2, -0.4]});
  const p: Pose = {
    at: [SEAT.C, o.up ?? 0, 0],
    yaw: Math.PI,
    hip: [0, 0.505, -0.05],
    lean: o.lean ?? -0.12,
    side: o.side,
    curve: 0.2,
    foot: [[0.075, 0.17, 0.26], [-0.075, 0.17, 0.25]],
    knee: [0, 0.4, 1],
    L: o.L ?? rest(1),
    R: o.R ?? rest(-1),
    eyes: {...FEAR, ...o.eyes},
  };
  p.head = facing(s.kid, p, o.to ?? v(SEAT.C, 1, -3), o.roll);
  s.kid.pose(p);
};
interface Her {
  x: number;
  z: number;
  yaw: number;
  y?: number;
  hip?: number;
  lean?: number;
  side?: number;
  to?: V3;
  head?: P3;
  roll?: number;
  L?: Hand;
  R?: Hand;
  eyes?: Partial<Eyes>;
  foot?: [P3, P3];
  smear?: number | null;
}
const her = (s: Stage, o: Her) => {
  const w = crew(s);
  const p: Pose = {
    at: [o.x, o.y ?? 0, o.z],
    yaw: o.yaw,
    hip: [0, o.hip ?? 1.06, 0],
    lean: o.lean ?? 0.05,
    side: o.side,
    curve: 0.35,
    foot: o.foot ?? [[0.055, 0.055, 0.02], [-0.055, 0.055, 0]],
    L: o.L,
    R: o.R,
    eyes: {...COLD, ...o.eyes},
  };
  p.head = o.head ?? (o.to ? facing(w.her, p, o.to, o.roll) : [0, 0, 0]);
  w.hostess(p, o.smear === undefined ? 0 : o.smear);
};
interface Him {
  x?: number;
  z?: number;
  hip?: number;
  lean?: number;
  side?: number;
  to?: V3;
  roll?: number;
  L?: Hand;
  R?: Hand;
  eyes?: Partial<Eyes>;
  /** how much light he lets fall on himself, and on his hands */
  lit?: number;
  hands?: number;
}
/** The man in 15C. He is there from the first picture on. */
const him = (s: Stage, o: Him = {}) => {
  const w = crew(s);
  const p: Pose = {
    at: [o.x ?? SEAT.C, 0, o.z ?? PITCH],
    yaw: Math.PI,
    hip: [0, o.hip ?? 0.5, -0.04],
    lean: o.lean ?? 0.05,
    side: o.side,
    curve: 0.3,
    foot: [[0.09, 0, 0.42], [-0.09, 0, 0.4]],
    knee: [0, 0.5, 1],
    L: o.L ?? {to: [0.2, 0.7, 0.3], dir: [0, -0.1, 1], palm: [0, -1, 0]},
    R: o.R ?? {to: [-0.2, 0.7, 0.3], dir: [0, -0.1, 1], palm: [0, -1, 0]},
    eyes: {...COLD, size: 0.12, tall: 1.3, ...o.eyes},
  };
  p.head = facing(w.him, p, o.to ?? v(SEAT.C, 1.1, -2), o.roll);
  w.captain(p, o.lit, o.hands);
};
/** Somebody who drank theirs. */
const sleeper = (s: Stage, i: number, seat: Letter, row: number, o: {to?: V3; roll?: number; eyes?: Partial<Eyes>; L?: Hand; R?: Hand; smile?: boolean} = {}) => {
  const w = crew(s);
  const p: Pose = {
    at: [SEAT[seat], 0, row * PITCH],
    yaw: Math.PI,
    hip: [0, 0.495, -0.05],
    lean: -0.13,
    curve: 0.2,
    foot: [[0.09, 0, 0.36], [-0.09, 0, 0.34]],
    knee: [0, 0.5, 1],
    L: o.L ?? {to: [0.17, 0.53, 0.2], dir: [-0.2, -0.3, 1], palm: [0, -1, 0]},
    R: o.R ?? {to: [-0.17, 0.53, 0.2], dir: [0.2, -0.3, 1], palm: [0, -1, 0]},
    eyes: {open: 0, ...o.eyes},
  };
  p.head = facing(w.pax[i], p, o.to ?? v(SEAT[seat] + 0.2, 0.75, row * PITCH - 1), o.roll ?? 0.2);
  w.passenger(i, p, o.smile ?? true);
};

// ---------------------------------------------------------------- light

const WARM = '#ffc887';
const COLD_BLUE = '#8fb4ff';
interface Night {
  amb?: number;
  moon?: number;
  cove?: number;
  floor?: number;
  maps?: number;
  nose?: boolean;
  hide?: (row: number, seat: Letter) => boolean;
}
/** The cabin at 3:41 AM: blue from the windows and the bins. Leaves two spotlights, three without the moon. */
const night = (s: Stage, t: number, o: Night = {}): Cabin => {
  s.room.group.visible = false;
  const c = cabin(s);
  const w = crew(s); // both hide everything the first time, so they come before show()
  c.show(t, {cove: o.cove ?? 0.8, floor: o.floor, maps: o.maps, nose: o.nose, hide: o.hide, tilt: dive(t) * 0.25});
  s.ambient('#7f9fdc', '#141c2e', o.amb ?? 0.42);
  const moon = o.moon ?? 0.7;
  if (moon) s.spot({from: v(-4.4, 2.5, 0.9), to: v(-0.2, 0.75, -0.25), color: COLD_BLUE, power: 60 * moon, angle: 0.34, soft: 0.6, beam: 0.16 * moon, radius: 6, bias: 0.03});
  s.rim('#7fa4e8', 0.08, [s.kid, w.her, w.him, ...w.pax]);
  return c;
};
/** The reading light over your seat. */
const lamp = (s: Stage, k = 1, to = v(-0.45, 0.9, -0.1), from = v(-0.66, 1.62, -0.6)) => s.spot({from, to, color: WARM, power: 5.2 * k, angle: 0.72, soft: 0.9, beam: 0.16 * k, near: 0.08, radius: 7, bias: 0.04});
/** The rows that would stand between the camera and you. */
const cleared = (row: number, seat: Letter) => row < 0 && row > -4 && 'ABC'.includes(seat);

// ---------------------------------------------------------------- what they hold

/** Tips the pot so that its lip is at `lip`. Returns the hand that holds it. */
const tip = (c: Cabin, lip: V3, yaw: number, tilt: number, side: number): Hand => {
  const q = yawed(yaw).multiply(new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), tilt));
  const on = (x: number, y: number, z: number) => v(x, y, z).applyQuaternion(q);
  c.pot.visible = true;
  c.pot.quaternion.copy(q);
  c.pot.position.copy(lip).sub(on(0, 0.17, 0.108));
  const dir = on(side, 0.1, 0.05).normalize();
  const palm = on(0, 0, 1);
  const wrist = c.pot.position.clone().add(on(0, 0.1, -0.114)).addScaledVector(dir, -0.09).addScaledVector(palm, -0.03);
  return {world: true, to: wrist.toArray(), dir: dir.toArray(), palm: palm.toArray(), curl: [0.9, 1.15, 1.2, 1.2, 1.25], spread: 0};
};
/** Right hand, thumb and first finger around a lipstick whose tip is at `at` and points along `dir`. The fingers go toward `up`. */
const pinch = (at: V3, dir: V3, up: V3): Hand => {
  const d = dir.clone().normalize();
  const u = up.clone().addScaledVector(d, -up.dot(d)).normalize();
  const x = v().crossVectors(u, d);
  const y = u.clone().multiplyScalar(0.866).addScaledVector(d, -0.5);
  const z = u.clone().multiplyScalar(0.5).addScaledVector(d, 0.866);
  const to = at.clone().addScaledVector(d, -0.046).addScaledVector(x, -0.038).addScaledVector(y, -0.093).addScaledVector(z, -0.063).addScaledVector(u, -0.004);
  return {world: true, to: to.toArray(), dir: y.toArray(), palm: z.toArray(), curl: [1.2, 0.8, 0.86, 1.1, 1.3], spread: 0};
};
/** A hand whose first fingertip is at `at`. `side` 1 left, -1 right. */
const point = (b: Build, side: number, at: V3, dir: V3, palm: V3, curl = [1.2, 0.05, 1.5, 1.6, 1.6]): Hand => {
  const d = dir.clone().normalize();
  const p = palm.clone().addScaledVector(d, -palm.dot(d)).normalize();
  const x = v().crossVectors(d, p);
  const to = at.clone().addScaledVector(d, -b.hand * (0.78 + 0.62 * b.finger)).addScaledVector(x, side * b.hand * 0.32);
  return {world: true, to: to.toArray(), dir: d.toArray(), palm: p.toArray(), curl, spread: 0};
};

// ---------------------------------------------------------------- walking

/** Feet that land on the beats, `len` further each time, and come together at the last one. */
const gait = (t: number, beats: number[], len: number) => {
  let i = 0;
  while (i < beats.length && t >= beats[i]) i++;
  const lands = (n: number) => (n < 0 ? 0 : (Math.min(n, beats.length - 2) + 1) * len);
  const from = i ? beats[i - 1] : beats[0] - 0.5;
  const k = i < beats.length ? ss(from + 0.06, beats[i], t) : 1;
  const foot = (j: number) => {
    const swings = i < beats.length && i % 2 === j;
    let n = i - 1;
    while (n >= 0 && n % 2 !== j) n--;
    return swings ? {d: lerp(lands(n), lands(i), k), up: Math.sin(k * Math.PI) * 0.045} : {d: lands(n), up: 0};
  };
  const [a, b] = [foot(0), foot(1)];
  const d = (a.d + b.d) / 2;
  return {d, bob: -0.012 * Math.abs(a.d - b.d) / len, foot: [[0.05, 0.055 + a.up, a.d - d], [-0.05, 0.055 + b.up, b.d - d]] as [P3, P3]};
};
const STRIDE = 0.24;
/** Where she stops. */
const HALT = -1.2 - (steps.length - 1) * STRIDE;
const pushing = (c: Cabin, t: number) => {
  const g = gait(t, steps, STRIDE);
  const z = -1.2 - g.d;
  c.cart.visible = true;
  c.cart.position.set(0, 0.0015 * n1(t * 21, 8) * (t < stop ? 1 : 0), z - 0.6);
  const hold = (k: number): Hand => ({world: true, to: [-k * 0.085, 1.03, z - 0.14], dir: [0, -0.1, -1], palm: [0, -1, 0], curl: [0.6, 1.2, 1.2, 1.2, 1.2], pole: [k, -0.4, -0.5]});
  return {z, pose: {x: 0, z, yaw: Math.PI, hip: 1.05 + g.bob, foot: g.foot, L: hold(1), R: hold(-1), lean: 0.1} as Her};
};

// ---------------------------------------------------------------- cameras

const onYou = (w: number, d: number, o: {yaw?: number; y?: number; x?: number; up?: number} = {}): Cam => {
  const a = o.yaw ?? 0;
  return {pos: v(SEAT.C + Math.sin(a) * d, 1.05 + (o.up ?? 0), 0.05 - Math.cos(a) * d), look: v(SEAT.C + (o.x ?? 0), 1.05 - ((0.5 - (o.y ?? 0.4)) * w * 16) / 9, 0.05), fov: fit(w, d), focus: d - 0.13, blur: 16, shake: 0.5};
};
const speakerCam = (k: number, roll = 0, up = 0.035): Cam => ({pos: v(GRILLE.x + 0.03, 1.36, 0.18), look: v(GRILLE.x + 0.012, 1.64, GRILLE.z + up), fov: lerp(37, 31, k), focus: v(GRILLE.x, GRILLE.y, GRILLE.z), blur: 10, roll, shake: 0.5});
const buttonCam = (k: number): Cam => ({pos: v(BUTTON.x + lerp(0.1, 0.05, k), lerp(1.37, 1.43, k), 0.12), look: v(BUTTON.x + 0.005, 1.63, BUTTON.z), fov: 30, focus: v(BUTTON.x, 1.63, BUTTON.z), blur: 14, shake: 0.5});

/** When each picture starts. */
export const CUT = {hook: 0, pour: 2.3, speaker: 3.62, up: 5.25, drink: 7.1, button: 9.1, aisle: 11.25, grin: 13.5, cups: 15.45, faces: 17.05, you: 19.1, blank: 21.85, close: 24.7, wax: 26.2, leave: 28.25, light: 30.1, touch: 32.0, stop: 33.5, turn: 36.0, near: 39.3, lens: 42.2, napkin: 45.9, dont: 50.2, see: 51.6, cord: 53.3, him: reveal, both: 60.6};

/** Her, bent over you from the aisle with the pot. */
const pouring = (s: Stage, c: Cabin, t: number, o: {lip: V3; tilt: number; to: V3; roll?: number; eyes?: Partial<Eyes>}) =>
  her(s, {x: 0.166, y: -0.18, z: 0.24, yaw: -2.35, lean: 0.8, to: o.to, roll: o.roll, eyes: o.eyes, R: {...tip(c, o.lip, -1.9, o.tilt, -1), pole: [0.4, 0.8, -0.6]}, L: {to: [0.2, 0.8, 0.12]}});
/** Her face in front of yours, seen from your seat. */
const EYE = v(-0.5, 1.02, 0.02);
const bent = (k: number, roll: number, more: Partial<Her> = {}): Her => ({x: lerp(0.22, 0.115, k), y: lerp(-0.25, -0.43, k), z: -0.94, yaw: -0.7, lean: lerp(0.5, 0.72, k), to: EYE, roll, ...more});
/** Warm on her smile, cold behind her. */
const onHer = (s: Stage, from = v(-0.74, 1.4, 0.12)) => {
  s.spot({from, to: v(-0.17, 1.26, -0.6), color: WARM, power: 5.2, angle: 0.5, soft: 0.9, near: 0.1, radius: 7, bias: 0.045});
  s.spot({from: v(0.25, 2.05, -2.4), to: v(-0.15, 1.35, -0.6), color: COLD_BLUE, power: 26, angle: 0.4, soft: 0.8, beam: 0.1});
};

export const SHOTS: Shot[] = [
  {
    // There's no flight attendant on this plane.
    t0: CUT.hook,
    cam: (t) => {
      const k = eout(0, 2.4, t, 2);
      return {pos: v(lerp(-0.17, -0.21, k), 1.16, lerp(-1.64, -1.46, k)), look: v(-0.33, 1.12, 0.05), fov: 50 + 14 * (1 - eout(0, 0.5, t, 3)), focus: 1.6, blur: 9, shake: 0.6};
    },
    set: (t, s) => {
      const c = night(s, t, {hide: cleared});
      s.spot({from: v(-0.62, 1.5, -1.25), to: v(-0.3, 1.2, 0), color: WARM, power: 7, angle: 0.62, soft: 0.9, beam: 0.1, near: 0.08, radius: 7, bias: 0.02});
      s.spot({from: v(0.5, 2.1, 1.9), to: v(-0.15, 1.35, 0), color: COLD_BLUE, power: 26, angle: 0.5, soft: 0.8, radius: 6});
      const turn = ss(1.35, 2.1, t);
      you(s, {to: mix(v(-0.35, 1.1, -1.6), v(-0.18, 1.45, -0.35), turn), eyes: {x: 0.1 + 0.35 * turn, open: blink(t, 0.95) * 1.16}});
      him(s, {lit: 0.16, eyes: {glow: 0.35}});
      const lip = v(-0.392, 0.92, -0.42);
      pouring(s, c, t, {lip, tilt: 0.95, to: mix(v(-0.17, 1.16, -1.62), v(-0.4, 1.0, -0.6), turn), roll: lerp(0.06, 0.24, ss(0.2, 1.8, t)), eyes: {open: blink(t, 1.42)}});
      c.tray.visible = c.napkin.visible = true;
      c.write(0);
      const fill = lerp(0.12, 0.45, t / 2.3);
      c.drink(t, {fill, ring: 1});
      c.pour(t, lip, fill, 1);
      c.dust(t, v(-0.4, 1.2, -0.5), v(0.9, 0.9, 0.9));
      return {exposure: 1.3, vignette: 0.45};
    },
    exit: 'push',
  },
  {
    // So who just poured your drink?
    t0: CUT.pour,
    cam: (t) => {
      const k = ss(2.3, 3.6, t);
      return {pos: v(lerp(-0.2, -0.24, k), lerp(0.86, 0.8, k), lerp(-0.94, -0.82, k)), look: v(-0.4, lerp(0.775, 0.74, k), -0.42), fov: 28, focus: v(-0.4, 0.74, -0.45), blur: 16, shake: 0.5};
    },
    set: (t, s) => {
      const c = night(s, t, {hide: cleared, moon: 0.5, amb: 0.3});
      s.spot({from: v(-0.75, 1.3, -0.8), to: v(-0.41, 0.72, -0.41), color: WARM, power: 2.6, angle: 0.34, soft: 0.9, near: 0.08, radius: 7, bias: 0.015});
      s.spot({from: v(0.15, 1.15, 0.35), to: v(-0.4, 0.73, -0.42), color: COLD_BLUE, power: 8, angle: 0.4, soft: 0.8});
      you(s, {to: v(-0.4, 0.75, -0.42)});
      const off = ss(2.98, 3.4, t);
      const lip = mix(v(-0.392, 0.875, -0.42), v(-0.33, 0.95, -0.42), off);
      const fill = lerp(0.45, 0.95, ss(2.3, 3.2, t));
      pouring(s, c, t, {lip, tilt: lerp(1.0, 0.45, off), to: v(-0.45, 1, -0.4)});
      c.tray.visible = c.napkin.visible = true;
      c.write(0);
      c.drink(t, {fill, ring: 1 - 0.7 * ss(3.0, 3.6, t)});
      c.pour(t, lip, fill, 1 - ss(2.95, 3.12, t));
      return {exposure: 1.3, vignette: 0.5};
    },
    enter: 'push',
    exit: 'whipL',
  },
  {
    // This is your captain.
    t0: CUT.speaker,
    cam: (t) => speakerCam(ss(3.62, 5.3, t)),
    set: (t, s) => {
      const c = night(s, t, {amb: 0.5, moon: 0});
      s.spot({from: v(-0.35, 1.25, 0.6), to: v(-1.0, 1.64, -0.12), color: COLD_BLUE, power: 5, angle: 0.6, soft: 0.8});
      s.spot({from: v(-1.25, 1.2, -0.7), to: v(-1.0, 1.64, -0.12), color: WARM, power: 2.2, angle: 0.6, soft: 0.8});
      s.point({at: v(-0.95, 1.6, -0.08), color: '#ff2a18', power: 0.01 * captainTalks(t)});
      c.speaker(captainTalks(t), hit(CUT.speaker, t, 1.6));
      return {exposure: 1.3, vignette: 0.55, glitch: 0.25 * hit(4.0, t, 0.12)};
    },
    enter: 'whipL',
  },
  {
    // If you're awake, listen.
    t0: CUT.up,
    cam: (t) => onYou(lerp(0.34, 0.29, ss(5.25, 7.1, t)), 0.86, {yaw: -0.12, y: 0.42}),
    set: (t, s) => {
      night(s, t, {hide: cleared, moon: 0.5});
      lamp(s, 1.1, v(-0.48, 0.98, 0), v(-0.75, 1.6, -0.55));
      s.spot({from: v(0.3, 1.7, 0.9), to: v(-0.5, 1.1, 0.1), color: COLD_BLUE, power: 9, angle: 0.5, soft: 0.8});
      const k = eout(5.42, 5.75, t);
      const m = eout(6.35, 6.6, t);
      you(s, {to: mix(v(-0.42, 0.9, -0.8), v(-0.8, 1.35, -0.6), k), eyes: {x: lerp(0.1, 0.45, k), y: lerp(-0.85, 0.5, k), open: 1.16 * blink(t, 5.38, 6.5), size: lerp(0.15, 0.12, m)}});
      him(s, {x: -0.6, lit: 0.1, eyes: {glow: 0.45, open: blink(t, 6.1)}});
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // One. Don't drink it.
    t0: CUT.drink,
    cam: (t) => {
      const k = ss(7.1, 9.1, t);
      return {pos: v(lerp(-0.6, -0.54, k), lerp(0.79, 0.75, k), lerp(0.05, -0.02, k)), look: v(lerp(-0.43, -0.415, k), lerp(0.755, 0.748, k), -0.42), fov: lerp(30, 24, k), focus: v(-0.4, 0.72, -0.4), blur: 16, shake: 0.5};
    },
    set: (t, s) => {
      const c = night(s, t, {moon: 0.3, maps: 1.5, amb: 0.28});
      s.spot({from: v(-0.72, 1.25, -0.2), to: v(-0.4, 0.71, -0.42), color: WARM, power: 2.4, angle: 0.24, soft: 0.9, near: 0.08, radius: 7, bias: 0.015});
      s.spot({from: v(0.15, 1.0, -0.34), to: v(-0.4, 0.72, -0.42), color: COLD_BLUE, power: 4.5, angle: 0.34, soft: 0.8});
      const back = eout(7.85, 8.15, t);
      you(s, {R: {world: true, to: mix(v(-0.345, 0.735, -0.26), v(-0.24, 0.72, -0.05), back).toArray(), dir: [-0.28, 0.02, -1], palm: [-1, -0.1, 0.25], curl: lerp(0.5, 0.25, back), pole: [1, 0.2, 0.3]}});
      c.tray.visible = c.napkin.visible = true;
      c.write(0);
      c.drink(t, {fill: 0.92, ring: 0.9 * hit(7.9, t, 0.6) + 0.12});
      return {exposure: 1.35, vignette: 0.55};
    },
    enter: 'whipR',
  },
  {
    // Two. Don't call for her.
    t0: CUT.button,
    cam: (t) => buttonCam(ss(9.1, 11.2, t)),
    set: (t, s) => {
      const c = night(s, t, {moon: 0, amb: 0.45});
      s.spot({from: v(-0.35, 1.25, 0.5), to: v(-0.88, 1.64, -0.1), color: COLD_BLUE, power: 4, angle: 0.6, soft: 0.8, shadow: false});
      s.spot({from: v(-1.25, 1.15, 0.2), to: v(-0.86, 1.6, -0.1), color: WARM, power: 2.6, angle: 0.6, soft: 0.8, shadow: false});
      c.speaker(captainTalks(t));
      // you reach, and think again
      const near = eout(9.1, 9.6, t);
      const away = eout(10.2, 10.5, t);
      const shy = near * (1 - away);
      const finger = BUTTON.clone().add(v(lerp(0.13, 0.016, near) + 0.075 * away + 0.0012 * n1(t * 9, 5) * shy, lerp(-0.07, -0.0125, near) - 0.045 * away + 0.0012 * n1(t * 9, 6) * shy, lerp(-0.03, 0.002, near) - 0.02 * away));
      you(s, {up: 0.5, L: {...point(KID, 1, finger, v(-0.75, 0.5, 0.28), v(-0.35, 0.72, -0.6), [0.9, 0.06 + 0.5 * away, lerp(1.45, 1, away), 1.55, 1.6]), pole: [-1, -0.5, 0]}});
      return {exposure: 1.12, vignette: 0.55, ao: 0.3};
    },
    exit: 'whipL',
  },
  {
    // Three. If she smiles...
    t0: CUT.aisle,
    cam: (t) => ({pos: v(0.0, 1.38, lerp(0.35, -0.25, ss(11.25, 13.5, t))), look: v(0.0, 1.62, -3), fov: 34, focus: v(0, 1.5, -2.6), blur: 12, shake: 0.7}),
    set: (t, s) => {
      night(s, t, {nose: true, moon: 0});
      s.spot({from: v(0.75, 1.62, -2.05), to: v(0.05, 1.5, -2.65), color: WARM, power: 9, angle: 0.65, soft: 0.9, beam: 0.3});
      s.spot({from: v(0.04, 2.13, NOSE + 0.95), to: v(0, 1.3, -2.6), color: COLD_BLUE, power: 66, angle: 0.32, soft: 0.9, beam: 0.14});
      const k = ss(12.0, 13.2, t);
      her(s, {x: lerp(-0.18, 0.02, ss(11.3, 12.4, t)), z: -2.65, yaw: 2.0, lean: lerp(0.5, 0.1, ss(11.3, 12.4, t)), to: mix(v(1.0, 1.1, -2.4), v(0, 1.38, 0), k), roll: 0.12 * ss(12.6, 13.4, t), L: {to: [0.2, 0.95, 0.2]}, R: {to: [-0.2, 0.95, 0.2]}});
      cabin(s).dust(t, v(0.2, 1.4, -2.3), v(0.9, 0.9, 1.2));
      return {exposure: 1.3, vignette: 0.55};
    },
    enter: 'whipL',
    exit: 'push',
  },
  {
    // ...smile back.
    t0: CUT.grin,
    cam: (t, s) => {
      const k = ss(13.5, 15.5, t);
      const c = s.inFront(crew(s).her, lerp(0.86, 0.6, k), lerp(-0.25, -0.08, k), -0.04);
      return {...c, look: c.look.add(v(0, lerp(-0.1, -0.08, k), 0)), fov: 40, blur: 14, shake: 0.4};
    },
    set: (t, s) => {
      night(s, t, {nose: true, moon: 0});
      s.spot({from: v(0.62, 1.62, -1.9), to: v(0.0, 1.62, -2.6), color: WARM, power: 7, angle: 0.65, soft: 0.9, beam: 0.2});
      s.spot({from: v(-0.45, 2.1, -4.2), to: v(0, 1.6, -2.6), color: COLD_BLUE, power: 34, angle: 0.4, soft: 0.8});
      her(s, {x: 0.02, z: -2.65, yaw: 2.0, lean: 0.1, to: v(0, 1.38, 0), roll: lerp(0.12, -0.26, ss(13.9, 15.1, t)), eyes: {open: blink(t, 14.0)}});
      return {exposure: 1.3, vignette: 0.55};
    },
    enter: 'push',
    exit: 'whipR',
  },
  {
    // Everyone else drank theirs.
    t0: CUT.cups,
    cam: (t) => {
      // one tray, then the next: a cut hidden in the move, because sliding past the seat between them flickers
      const z = -1.99 + (t < 16.24 ? 0.16 * ein(16.0, 16.24, t, 3) : PITCH - 0.16 * (1 - eout(16.24, 16.6, t, 3))) + 0.05 * (t - 16.2);
      return {pos: v(-0.02, 1.3, z - 0.06), look: v(0.6, 0.67, z + 0.02), fov: 34, focus: v(0.52, 0.69, z), blur: 12, shake: 0.7};
    },
    set: (t, s) => {
      const c = night(s, t, {moon: 0.3, amb: 0.36});
      s.spot({from: v(0.9, 1.62, -1.9), to: v(0.55, 0.67, -1.75), color: WARM, power: 6, angle: 0.95, soft: 0.9});
      s.spot({from: v(-0.5, 1.7, -1.0), to: v(0.6, 0.7, -1.6), color: COLD_BLUE, power: 10, angle: 0.6, soft: 0.8});
      c.empties.visible = true;
      const limp = (x: number, row: number, k: number): Hand => ({world: true, to: [x, 0.71, row * PITCH - 0.24], dir: [k * 0.25, -0.1, -1], palm: [0, -1, 0], curl: [0.3, 0.5, 0.6, 0.65, 0.7]});
      sleeper(s, 0, 'D', -2, {R: limp(0.6, -2, -1)});
      sleeper(s, 1, 'E', -2, {L: limp(0.88, -2, 1)});
      sleeper(s, 2, 'D', -1, {R: limp(0.62, -1, -1)});
      sleeper(s, 4, 'E', -1, {R: limp(1.1, -1, -1)});
      return {exposure: 1.3, vignette: 0.5};
    },
    enter: 'whipR',
  },
  {
    // Now they're all smiling.
    t0: CUT.faces,
    cam: (t) => {
      const k = 0.52 * ss(16.8, 17.75, t) + 0.48 * ss(17.7, 18.5, t);
      const z = lerp(-2.95, -1.6, k);
      return {pos: v(lerp(-0.1, 0.02, k), 1.2, z), look: v(lerp(0.5, 0.52, k), 1.1, z + lerp(0.95, 0.86, k)), fov: 36, focus: lerp(1.05, 0.82, k), blur: 12, shake: 0.7};
    },
    set: (t, s) => {
      night(s, t, {moon: 0.3});
      s.spot({from: v(-0.2, 1.9, -3.0), to: v(0.6, 1.1, -1.4), color: COLD_BLUE, power: 18, angle: 0.7, soft: 0.8});
      s.spot({from: v(-0.1, 1.55, -2.55), to: v(0.6, 1.1, -1.2), color: WARM, power: 7, angle: 0.8, soft: 0.9});
      const wake = eout(18.3, 18.42, t);
      sleeper(s, 0, 'D', -2, {roll: 0.22, to: v(0.4, 0.95, -3)});
      sleeper(s, 1, 'E', -2, {roll: -0.2, to: v(0.7, 0.95, -3)});
      sleeper(s, 2, 'D', -1, {to: v(0.35, 0.95, -2.2), roll: 0.16, eyes: {open: 1.12 * wake, size: 0.13, x: -0.35 * wake}});
      sleeper(s, 4, 'E', -1, {roll: -0.25, to: v(0.75, 0.9, -2.2)});
      sleeper(s, 3, 'F', -1, {roll: 0.2});
      return {exposure: 1.3, vignette: 0.5};
    },
    exit: 'whipL',
  },
  {
    // And now she's smiling at YOU.
    t0: CUT.you,
    cam: (t, s) => {
      crew(s).her.group.updateMatrixWorld(true);
      const h = crew(s).her.headWorld();
      return {pos: EYE, look: h.clone().add(v(0, -0.095, 0)), fov: lerp(58, 47, ss(19.1, 21.85, t)), focus: h.distanceTo(EYE) - 0.13, blur: 12, shake: 0.7};
    },
    set: (t, s) => {
      const c = night(s, t, {moon: 0, nose: true});
      onHer(s);
      const k = eout(19.1, 19.75, t);
      const m = ss(20.0, 21.8, t);
      her(s, bent(k + 0.12 * m, lerp(0, -0.36, ss(20.5, 21.5, t)), {eyes: {open: blink(t, 20.35), size: lerp(0.13, 0.1, m)}}));
      c.dust(t, v(-0.35, 1.2, -0.35), v(0.5, 0.5, 0.5));
      return {exposure: 1.3, vignette: 0.55};
    },
    enter: 'whipL',
  },
  {
    // So smile back. But you don't have a mouth.
    t0: CUT.blank,
    cam: (t) => onYou(lerp(0.36, 0.27, ss(21.85, 24.7, t)), 0.78, {yaw: lerp(0.16, 0.02, ss(21.85, 24.7, t)), y: 0.43}),
    set: (t, s) => {
      night(s, t, {hide: cleared, moon: 0.4});
      s.spot({from: v(-0.7, 1.55, -0.62), to: v(-0.48, 0.98, 0), color: WARM, power: 6, angle: 0.72, soft: 0.9, beam: 0.18, near: 0.3, radius: 5, bias: 0.09});
      s.spot({from: v(0.3, 1.7, 0.9), to: v(-0.5, 1.1, 0.1), color: COLD_BLUE, power: 9, angle: 0.5, soft: 0.8});
      const k = eout(22.75, 23.25, t);
      const feel = 0.03 * Math.sin((t - 23.3) * 5.2) * ss(23.3, 23.6, t);
      const touch = (side: number): Hand => ({
        world: true,
        to: [lerp(-0.5 + side * 0.24, -0.492 + side * 0.092 + feel, k), lerp(0.7, 0.888, k), lerp(-0.12, -0.122, k)],
        dir: [-side * lerp(0, 0.95, k), lerp(-0.1, 0.8, k), lerp(-1, 0.25, k)],
        palm: [0, lerp(-1, 0, k), lerp(0, 1, k)],
        curl: [0.4, 0.16, 0.14, 0.2, 0.3],
        spread: 0.04,
        pole: [-side, -0.6, -0.4],
      });
      you(s, {to: v(-0.3, 1.12, -0.9), L: touch(-1), R: touch(1), eyes: {x: 0.22, y: lerp(0.1, -0.2, ss(23.4, 23.7, t)), open: 1.2 * blink(t, 22.4, 24.1), size: lerp(0.15, 0.11, k)}});
      him(s, {x: -0.34, lit: 0.1, eyes: {glow: 0.5, open: blink(t, 23.0)}});
      return {exposure: 1.3, vignette: 0.5, ao: 0.4};
    },
  },
  {
    // And neither does she.
    t0: CUT.close,
    cam: (t, s) => {
      const {head} = crew(s).her;
      const k = ss(24.7, 26.2, t);
      return {pos: head.localToWorld(v(lerp(0.2, 0.1, k), lerp(-0.02, -0.08, k), lerp(0.78, 0.56, k))), look: head.localToWorld(v(0, lerp(-0.075, -0.135, k), 0.12)), fov: 38, focus: lerp(0.66, 0.43, k), blur: 14, shake: 0.6};
    },
    set: (t, s) => {
      night(s, t, {moon: 0, nose: true});
      onHer(s);
      her(s, bent(1.12, lerp(-0.36, -0.1, ss(24.7, 25.7, t)), {eyes: {size: 0.1, open: blink(t, 25.6)}}));
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // That's lipstick.
    t0: CUT.wax,
    cam: (t, s) => {
      const {head} = crew(s).her;
      const k = ss(26.2, 28.2, t);
      return {pos: head.localToWorld(v(lerp(0.0, 0.11, k), -0.11, lerp(0.52, 0.45, k))), look: head.localToWorld(v(lerp(0.0, 0.045, k), lerp(-0.128, -0.118, k), 0.11)), fov: 34, focus: head.localToWorld(v(0.01, -0.11, 0.13)), blur: 16, shake: 0.4};
    },
    set: (t, s) => {
      night(s, t, {moon: 0, nose: true});
      onHer(s, v(-0.36, 1.5, 0.12));
      const w = crew(s);
      const base = bent(1.12, -0.1, {eyes: {size: 0.1}});
      her(s, base);
      // one finger up, then across
      const rise = eout(26.22, 26.5, t);
      const drag = ss(26.95, 27.75, t);
      const off = ein(27.75, 28.15, t);
      const [hx, hy, hz] = w.her.b.head;
      const a = lerp(-0.02, 0.74, drag);
      const y = lerp(-0.5, -0.38, drag);
      const spot = v(Math.sin(a) * Math.sqrt(1 - y * y) * hx, y * hy, Math.cos(a) * Math.sqrt(1 - y * y) * hz);
      const out = spot.clone().normalize();
      const q = w.her.head.getWorldQuaternion(new THREE.Quaternion());
      const pad = w.her.head.localToWorld(spot.clone().addScaledVector(out, 0.011 + 0.02 * (1 - rise) + 0.1 * off).add(v(0.08 * off, 0.03 - 0.17 * (1 - rise), 0)));
      her(s, {...base, smear: drag, R: {...point(HER, -1, pad, v(lerp(0.02, 0.5, drag), 1, 0.1).applyQuaternion(q), out.multiplyScalar(-1).applyQuaternion(q)), pole: [-1, -1, 0]}});
      return {exposure: 1.3, vignette: 0.5};
    },
    exit: 'whipR',
  },
  {
    // She's leaving.
    t0: CUT.leave,
    cam: (t) => ({pos: v(-0.17, 1.13, 0.1), look: v(0.0, 1.38, -2), fov: lerp(48, 43, ss(28.25, 30.1, t)), focus: lerp(1.3, 2.0, ss(28.3, 29.9, t)), blur: 12, shake: 1}),
    set: (t, s) => {
      const c = night(s, t, {nose: true, moon: 0});
      const {pose, z} = pushing(c, t);
      s.spot({from: v(-0.35, 1.9, 0.6), to: v(0, 1.2, z), color: WARM, power: 11, angle: 0.5, soft: 0.9});
      s.spot({from: v(0.04, 2.13, NOSE + 0.95), to: v(0, 1.2, z), color: COLD_BLUE, power: 66, angle: 0.32, soft: 0.9, beam: 0.14});
      her(s, {...pose, head: [0, 0.05, 0.05 * Math.sin(t * 5)], smear: 1});
      return {exposure: 1.3, vignette: 0.5};
    },
    enter: 'whipR',
  },
  {
    // Then your call light turns on.
    t0: CUT.light,
    cam: (t) => {
      const c = buttonCam(1 - 0.8 * eout(30.1, 32.0, t, 2));
      return {...c, fov: 34, shake: 0.6};
    },
    set: (t, s) => {
      const c = night(s, t, {moon: 0, amb: 0.16});
      s.spot({from: v(-0.35, 1.25, 0.5), to: v(-0.88, 1.64, -0.1), color: COLD_BLUE, power: 1.1, angle: 0.6, soft: 0.8});
      s.point({at: v(BUTTON.x, 1.605, BUTTON.z), color: '#ff2414', power: 0.07});
      c.call(1 + 0.6 * hit(30.1, t, 0.1));
      c.key.position.y = 1.643;
      return {exposure: 1.3, vignette: 0.6};
    },
  },
  {
    // You didn't touch it.
    t0: CUT.touch,
    cam: (t) => ({pos: v(-0.52, 1.2, lerp(-1.42, -1.3, ss(32, 33.5, t))), look: v(-0.6, 1.12, 0.1), fov: 48, focus: 1.35, blur: 9, shake: 0.7}),
    set: (t, s) => {
      const c = night(s, t, {hide: cleared, moon: 0.3, amb: 0.24});
      s.spot({from: v(BUTTON.x + 0.05, 1.6, -0.5), to: v(-0.5, 0.95, 0.05), color: '#ff3020', power: 5, angle: 0.75, soft: 0.8, beam: 0.25, near: 0.05});
      s.spot({from: v(0.3, 1.5, 0.75), to: v(-0.5, 0.95, 0.1), color: COLD_BLUE, power: 4, angle: 0.4, soft: 0.8});
      s.point({at: v(BUTTON.x, 1.58, BUTTON.z), color: '#ff2414', power: 0.11});
      c.call(1);
      const k = eout(32.35, 32.65, t);
      you(s, {to: mix(v(-0.3, 1.0, -1.4), v(-0.78, 1.4, -0.6), k), eyes: {x: 0.35 * k, y: 0.3 * k, open: 1.2 * blink(t, 32.3)}});
      // whose finger that is, nobody says
      const gone = ein(32.75, 33.45, t, 2);
      const tipAt = mix(BUTTON.clone().add(v(0, -0.025, 0.01)), v(-0.74, 1.36, 0.75), gone);
      const dir = v(-0.1, lerp(0.5, 0.2, gone), -1).normalize();
      him(s, {lit: 0.05, hands: 1.1, lean: 0.4, eyes: {glow: 0}, L: {world: true, to: tipAt.addScaledVector(dir, -0.2).toArray(), dir: dir.toArray(), palm: [0, 1, 0.4], curl: [0.4, 0.05, 0.5, 0.6, 0.7], pole: [1, 0.5, 0]}});
      return {exposure: 1.3, vignette: 0.5};
    },
    exit: 'push',
  },
  {
    // She stops.
    t0: CUT.stop,
    cam: (t) => ({pos: v(0.12, 0.085 + 0.004 * jolt(t, steps, 0.05), HALT + lerp(1.05, 0.85, ss(33.5, 36, t))), look: v(0.0, 0.075, HALT - 0.3), fov: 32, focus: v(0, 0.1, HALT), blur: 14, shake: 0.4}),
    set: (t, s) => {
      const c = night(s, t, {nose: true, moon: 0, floor: 1.3});
      const {pose, z} = pushing(c, t);
      s.spot({from: v(0.3, 1.5, -1.2), to: v(0, 0.2, z), color: '#ff5a48', power: 13, angle: 0.5, soft: 0.9});
      s.spot({from: v(-0.1, 1.9, NOSE + 0.9), to: v(0, 0.3, z), color: COLD_BLUE, power: 60, angle: 0.3, soft: 0.8, beam: 0.14});
      her(s, {...pose, smear: 1});
      return {exposure: 1.3, vignette: 0.55};
    },
    enter: 'push',
  },
  {
    // Only her head turns.
    t0: CUT.turn,
    cam: (t) => ({pos: v(0, 1.62, HALT + lerp(1.55, 0.98, ss(36, 39.3, t))), look: v(0, lerp(1.62, 1.74, ss(36, 39.3, t)), HALT), fov: 36, focus: v(0, 1.8, HALT + 0.15), blur: 12, shake: 0.35}),
    set: (t, s) => {
      const c = night(s, t, {nose: true, moon: 0, amb: 0.34});
      const {pose, z} = pushing(c, t);
      s.spot({from: v(-0.45, 2.02, z + 1.4), to: v(0, 1.7, z), color: '#ff6450', power: 7, angle: 0.5, soft: 0.9});
      s.spot({from: v(0.15, 2.1, NOSE + 1.2), to: v(0, 1.5, z), color: COLD_BLUE, power: 60, angle: 0.3, soft: 0.8, beam: 0.16});
      const u = (t - TURN) / (TURNED - TURN);
      const k = 0.24 * eout(0, 0.12, u) + 0.36 * eout(0.36, 0.52, u) + 0.4 * eout(0.76, 1, u, 4);
      her(s, {...pose, head: [Math.PI * k, 0.04, -0.2 * eout(0.8, 1.1, u)], smear: 1, eyes: {size: lerp(0.13, 0.1, k), open: 1.1}});
      return {exposure: 1.3, vignette: 0.55};
    },
  },
  {
    // She's going to draw you a smile.
    t0: CUT.near,
    cam: (t) => {
      const k = ss(39.3, 42.2, t);
      return {pos: v(lerp(-0.3, -0.33, k), 1.16, lerp(-1.28, -1.1, k)), look: v(-0.35, 1.02, 0), fov: 47, focus: lerp(1.25, 1.08, k), blur: 10, shake: 0.7, roll: 0.04};
    },
    set: (t, s) => {
      const c = night(s, t, {hide: cleared, moon: 0.45, amb: 0.34});
      s.spot({from: v(-0.75, 1.55, -0.95), to: v(-0.35, 1.08, 0.05), color: '#ff6a50', power: 6, angle: 0.7, soft: 0.9, beam: 0.14, near: 0.08, radius: 7, bias: 0.02});
      s.spot({from: v(0.5, 1.9, 1.5), to: v(-0.2, 1.2, 0.1), color: COLD_BLUE, power: 22, angle: 0.5, soft: 0.8});
      s.point({at: v(-0.1, 1.2, -1.1), color: '#ffd0a0', power: 0.35});
      c.call(1);
      you(s, {side: 0.17, to: v(0.0, 1.2, -0.5), eyes: {x: -0.5, y: 0.1, open: 1.25 * blink(t, 40.6), size: 0.12}});
      him(s, {lit: 0.08, eyes: {glow: 0.5}});
      const up = eout(39.4, 39.8, t);
      const tipAt = mix(v(0.05, 0.75, -0.3), v(-0.29, 1.04, -0.2), up).add(v(-0.03 * ss(41, 42.2, t), 0, 0.002 * n1(t * 7, 2)));
      const dir = v(-0.5, 0.8, -0.1);
      c.hold(tipAt, dir, ss(40.3, 41.3, t), t < 40.75 ? t - 39.93 : null);
      her(s, {x: 0.236, y: -0.44, z: 0.372, yaw: -2.115, lean: 0.8, to: v(-0.5, 1.04, -0.12), roll: lerp(0.1, 0.26, ss(40, 42, t)), smear: 1, eyes: {open: blink(t, 41.3)}, R: {...pinch(tipAt, dir, v(-1, 0.1, 0.1)), pole: [0.6, -0.8, -0.6]}, L: {to: [0.22, 0.8, 0.1]}});
      return {exposure: 1.3, vignette: 0.5};
    },
    enter: 'whipL',
  },
  {
    // And you can't even scream.
    t0: CUT.lens,
    cam: (t) => ({pos: v(-0.5, 1.03, -0.05), look: v(-0.27, 1.13, -0.62), fov: 50, focus: lerp(0.5, 0.115, ss(43.2, 45, t)), blur: 12, shake: 0.9, roll: 0.02 * Math.sin(t * 3)}),
    set: (t, s) => {
      const c = night(s, t, {nose: true, moon: 0, amb: 0.34});
      s.spot({from: v(-0.86, 1.5, -0.05), to: v(-0.25, 1.15, -0.55), color: '#ff6a50', power: 5, angle: 0.8, soft: 0.9, shadow: false});
      s.spot({from: v(0.3, 2.05, -2.2), to: v(-0.2, 1.3, -0.6), color: COLD_BLUE, power: 26, angle: 0.4, soft: 0.8, beam: 0.1});
      s.point({at: v(-0.45, 0.9, -0.1), color: '#ffcfa0', power: 0.03});
      c.call(1);
      const k = 0.45 * ss(42.2, 43.6, t) + 0.55 * ss(43.4, 45.1, t);
      const away = ein(45.3, 45.9, t, 2);
      const eye = v(-0.5, 1.03, -0.05);
      const f = v(0.23, 0.14, -0.57).normalize();
      const tipAt = mix(v(-0.27, 0.97, -0.42), eye.clone().addScaledVector(f, 0.1).add(v(0, -0.026, 0)), k).add(v(0.001 * n1(t * 9, 1), 0.001 * n1(t * 9, 2) - 0.16 * away, 0));
      const dir = v(-0.38, 0.3, 0.72);
      c.hold(tipAt, dir, 1);
      her(s, {x: 0.06, y: -0.47, z: -0.88, yaw: -0.7, lean: 0.72 + 0.05 * k, to: eye, roll: lerp(0.16, -0.24, ss(42.4, 44.9, t)), smear: 1, eyes: {size: 0.1, open: blink(t, 45.2) * 1.05}, R: {...pinch(tipAt, dir, v(0.2, 1, 0.2)), curl: [1.2, 0.8, 1.45, 1.55, 1.6], pole: [0.8, -0.8, 0]}});
      return {exposure: 1.3, vignette: 0.6};
    },
  },
  {
    // But she writes something on your napkin.
    t0: CUT.napkin,
    cam: (t) => {
      const k = ss(45.9, 50.2, t);
      const d = lerp(0.44, 0.36, k);
      return {pos: v(NAPKIN.x + lerp(0.03, 0.0, k), NAPKIN.y + d, NAPKIN.z + 0.12), look: v(NAPKIN.x, NAPKIN.y, NAPKIN.z + lerp(0.035, 0.028, k)), fov: fit(0.19, 0.4), focus: d, blur: 12, shake: 0.5, roll: lerp(-0.07, -0.02, k)};
    },
    set: (t, s) => {
      const c = night(s, t, {moon: 0.3});
      lamp(s, 0.8, NAPKIN, v(-0.85, 1.25, -0.55));
      s.spot({from: v(-0.8, 1.5, 0.1), to: NAPKIN, color: '#ff4a36', power: 2.2, angle: 0.5, soft: 0.9});
      c.tray.visible = c.napkin.visible = true;
      const u = clamp((t - WRITE) / (WROTE - WRITE));
      c.write(u);
      c.drink(t, {fill: 0.92, ring: 0.3, tilt: dive(t) * 0.25});
      // the lipstick makes the strokes, the hand only follows the line: a hand that jumps with every stroke flickers
      const on = (q: number) => {
        const p = pen(clamp(q));
        return v((p.at[0] - 0.5) * 0.155, 0.004 + 0.007 * (1 - p.down), (p.at[1] - 0.5) * 0.155);
      };
      const tipAt = on(u);
      const hand = v();
      for (let i = -4; i <= 4; i++) hand.addScaledVector(on(u + i * 0.02), 1 / 9);
      const slack = tipAt.clone().sub(hand).clampLength(0, 0.014);
      const off = ein(WROTE + 0.02, WROTE + 0.3, t, 2);
      tipAt.add(NAPKIN).add(v(0.2 * off, 0.05 * (1 - ss(45.9, WRITE, t)) + 0.05 * off, 0.03 * off));
      const dir = v(-0.5, -0.82, -0.28).normalize();
      c.hold(tipAt, slack.clone().addScaledVector(dir, 0.07), 1);
      you(s, {to: NAPKIN});
      her(s, {x: 0.2, y: -0.3, z: 0.25, yaw: -2.1, lean: 0.7, to: NAPKIN, smear: 1, R: {...pinch(tipAt.clone().sub(slack), dir, v(-0.75, 0, -0.65)), pole: [0.8, 0.8, 0]}, L: {to: [0.22, 0.8, 0.1]}});
      return {exposure: 1.3, vignette: 0.5};
    },
    enter: 'push',
    exit: 'whipL',
  },
  {
    // Don't read that.
    t0: CUT.dont,
    cam: (t) => speakerCam(1.7 + 0.8 * ss(50.2, 51.6, t), lerp(-0.16, -0.24, ss(50.2, 51.6, t)) + 0.012 * n1(t * 14, 3) * captainTalks(t), -0.012),
    set: (t, s) => {
      const c = night(s, t, {amb: 0.2, moon: 0});
      s.spot({from: v(-0.35, 1.25, 0.6), to: v(-1.0, 1.64, -0.12), color: COLD_BLUE, power: 1.6, angle: 0.6, soft: 0.8});
      s.spot({from: v(-0.7, 1.3, -0.4), to: v(-1.0, 1.64, -0.12), color: '#ff5030', power: 2, angle: 0.6, soft: 0.8});
      s.point({at: v(-0.95, 1.6, -0.08), color: '#ff2a18', power: 0.02 * captainTalks(t)});
      c.call(1);
      c.speaker(1.3 * captainTalks(t));
      return {exposure: 1.3, vignette: 0.6, glitch: 0.5 * hit(50.4, t, 0.1) + 0.35 * hit(51.0, t, 0.08)};
    },
    enter: 'whipL',
  },
  {
    // How can he see you?
    t0: CUT.see,
    cam: (t) => ({...onYou(lerp(0.47, 0.4, ss(51.6, 53.3, t)), 0.78, {yaw: -0.1, y: 0.49, up: 0.13}), roll: 0.05}),
    set: (t, s) => {
      const c = night(s, t, {hide: cleared, moon: 0.4, amb: 0.34});
      s.spot({from: v(-0.8, 1.55, -0.5), to: v(-0.5, 1.02, 0), color: '#ff5a44', power: 3.4, angle: 0.8, soft: 0.9, near: 0.08});
      s.spot({from: v(0.3, 1.7, 0.9), to: v(-0.5, 1.1, 0.1), color: COLD_BLUE, power: 9, angle: 0.5, soft: 0.8});
      s.point({at: v(-0.45, 1.15, -0.8), color: '#ffd0a0', power: 0.12});
      c.call(1);
      const dart = (a: number, b: number, x: number) => lerp(a, b, eout(x, x + 0.09, t));
      const x = t < 52.1 ? dart(0, 0.7, 51.72) : t < 52.55 ? dart(0.7, -0.75, 52.1) : dart(-0.75, 0.05, 52.6);
      you(s, {to: mix(v(-0.52, 0.85, -0.6), v(-0.5, 1.03, -0.9), eout(51.7, 52, t)), eyes: {x, y: dart(-0.7, 0.15, 51.7), open: 1.25 * blink(t, 52.58), size: 0.11}});
      him(s, {lit: 0.22, lean: lerp(0.16, 0.34, ss(51.6, 53.3, t)), to: v(-0.5, 1.05, 0), eyes: {glow: 0.8, size: 0.1}});
      return {exposure: 1.3, vignette: 0.55};
    },
    exit: 'push',
  },
  {
    // That voice isn't coming from the cockpit. It's coming from the seat behind you.
    t0: CUT.cord,
    cam: (t) => {
      const k = ride(t);
      const on = cordAt(k);
      const ahead = cordAt(k + 0.045);
      const floor = ss(0.12, 0.24, k) * (1 - ss(0.9, 0.985, k));
      const start = v(-0.2, 1.42, NOSE + 0.85);
      const low = on.clone().add(v(0.1, 0.17, -0.42));
      low.z = Math.max(low.z, NOSE + 0.62); // never inside the galley wall
      low.x = lerp(0.02, low.x, ss(0.16, 0.3, k));
      const {pos: end, look: his} = LANDING;
      const land = ss(0.86, 0.995, k);
      const pos = mix(mix(start, low, ss(0.0, 0.24, k)), end, land);
      const look = mix(mix(HOOK.clone().add(v(0, 0.02, 0)), ahead, ss(0.02, 0.2, k)), his, land);
      return {pos, look, fov: lerp(34, 58, floor), focus: lerp(pos.distanceTo(look), 0.75, land), blur: 9, shake: 0.5, roll: 0.09 * floor * Math.sin(k * 14)};
    },
    set: (t, s) => {
      const k = ride(t);
      const c = night(s, t, {nose: k < 0.6, moon: 0.4, floor: 1.7, amb: 0.5});
      c.cord.visible = true;
      const early = 1 - ss(0.05, 0.13, k);
      const land = ss(0.84, 0.97, k);
      const on = cordAt(k + 0.05);
      const above = on.clone().add(v(0.4, 1.35, -0.55));
      above.z = Math.max(above.z, NOSE + 0.75);
      s.spot({from: mix(mix(above, v(0.5, 1.9, NOSE + 1.6), early), v(0.3, 1.0, 0.1), land), to: mix(mix(on, HOOK, early), LANDING.look, land), color: mixColor('#ffb48a', '#ff5a40', land), power: lerp(lerp(24, 16, early), 5.5, land), angle: 0.55, soft: 0.9, radius: 7, bias: 0.02, shadow: land < 0.4});
      s.spot({from: v(0.5, 1.9, 2.0), to: v(-0.4, 1.35, PITCH), color: COLD_BLUE, power: 22 * land, angle: 0.4, soft: 0.8});
      s.point({at: HOOK.clone().add(v(0.03, 0, 0.08)), color: '#ff2a18', power: 0.03});
      if (k > 0.55) {
        you(s, {to: v(-0.5, 1.0, -1)});
        // he hears you coming
        const turn = eout(57.62, 57.84, t);
        listening(s, c, {lit: 0.9, glow: turn, to: mix(v(-0.45, 1.1, -1), LANDING.pos, turn), eyes: {open: 1.1 * turn, size: 0.1}});
      }
      return {exposure: 1.3, vignette: 0.55};
    },
    enter: 'push',
  },
  {
    // Smile back.
    t0: CUT.him,
    cam: (t) => {
      const k = ss(58, 60.6, t);
      return {pos: v(lerp(-0.26, -0.3, k), 1.12, lerp(-1.02, -0.84, k)), look: v(-0.35, 1.09, 0.1), fov: 40, focus: lerp(1.02, 0.86, k), blur: 7, shake: 0.4, roll: -0.05};
    },
    set: (t, s) => {
      const c = night(s, t, {hide: cleared, moon: 0.4, amb: 0.32});
      s.spot({from: v(-0.1, 1.5, -0.95), to: v(-0.3, 1.08, 0.2), color: '#ff5a44', power: 6, angle: 0.7, soft: 0.9, beam: 0.12, near: 0.08, radius: 7, bias: 0.02});
      s.spot({from: v(0.45, 1.8, 1.2), to: v(-0.3, 1.1, 0.15), color: COLD_BLUE, power: 16, angle: 0.5, soft: 0.8});
      s.point({at: v(-0.55, 1.1, -0.8), color: '#ffd0a0', power: 0.12});
      c.call(1);
      const slide = eout(59.2, 59.7, t);
      you(s, {to: v(-0.55, 1.05, -1), eyes: {x: lerp(0.0, 0.8, slide), y: 0.05, open: 1.25, size: 0.1}, side: 0.05 * slide});
      listening(s, c, {lit: 1.2, glow: 1, out: eout(58.0, 58.95, t), to: v(-0.42, 1.06, -0.9), roll: 0.12, eyes: {x: lerp(-0.5, 0.35, eout(60.0, 60.12, t)), open: blink(t, 59.96)}});
      return {exposure: 1.3, vignette: 0.55};
    },
  },
  {
    // So who do you trust? Him, or her?
    t0: CUT.both,
    cam: (t) => {
      const d = dive(t);
      const k = eout(60.6, 62.2, t, 2) * 0.6 + 0.4 * ss(60.6, 67.7, t);
      return {pos: v(-0.47, 1.17, lerp(-1.62, -1.5, k)), look: v(-0.47, 1.1, 0.05), fov: 57, focus: 1.55, blur: 7, roll: 0.09 * d + 0.012 * d * n1(t * 9, 4), shake: 0.6 + d};
    },
    set: (t, s) => {
      const c = night(s, t, {hide: cleared, moon: 0.5});
      const d = dive(t);
      const his = t < at('him') ? 0 : t < at('her') ? 1 : 0.35;
      const hers = t < at('her') ? (t < at('him') ? 0 : 0.2) : t < 64.6 ? 1 : 0.35;
      s.spot({from: v(-0.45, 1.5, -1.3), to: v(-0.47, 1.25, 0.1), color: '#ff7458', power: 7.5, angle: 0.62, soft: 0.9, beam: 0.1, near: 0.08, radius: 7, bias: 0.03});
      s.spot({from: v(0.5, 2.1, 1.9), to: v(-0.4, 1.35, 0), color: COLD_BLUE, power: 30, angle: 0.5, soft: 0.8, radius: 6});
      s.point({at: v(lerp(-0.85, -0.1, hers), 1.2, -0.9), color: '#ffd0a0', power: 0.3 * Math.max(his, hers) + 0.1});
      c.call(1);
      c.tray.visible = c.napkin.visible = true;
      c.write(1);
      c.drink(t, {fill: 0.92, ring: 0.3 + d, tilt: 0.25 * d, at: CUP.clone().add(v(0, 0, -0.05 * d))});
      const side = t < at('him') ? 0 : t < at('her') ? -1 : t < 64.8 ? 1 : 0;
      const since = side < 0 ? at('him') : side > 0 ? at('her') : 64.8;
      const flick = eout(since, since + 0.1, t);
      const x = side ? 0.65 * side * flick : t < 64.8 ? 0 : 0.65 * (1 - flick);
      you(s, {to: v(-0.47, 1.08, -1.5), eyes: {x, y: 0.35 * Math.abs(x), open: 1.22 * blink(t, 62.45, 63.3, 64.9), size: 0.12}});
      const rise = eout(60.6, 61.5, t);
      const lean = ss(65.3, 66.8, t);
      him(s, {x: lerp(-0.6, -0.72, rise), hip: lerp(0.5, 0.64, rise), z: PITCH - 0.08, lean: lerp(0.3, 0.52, rise) + 0.1 * lean, to: v(-0.47, 1.17, -1.6), roll: -0.1 * rise - 0.16 * lean, R: {world: true, to: [-0.4, 0.985, 0.2], dir: [-0.35, -0.55, -0.7], palm: [0, -0.7, 0.6], curl: 0.45, pole: [-1, 0.3, 0]}, L: {world: true, to: [-0.7, 0.98, 0.2], dir: [0.3, -0.55, -0.7], palm: [0, -0.7, 0.6], curl: 0.45, pole: [1, 0.3, 0]}, eyes: {open: blink(t, 63.6)}});
      const tap = 0.014 * Math.max(0, Math.sin((t - 61.2) * 7)) * ss(61, 61.2, t) * (1 - ss(62.4, 62.6, t));
      her(s, {x: 0.1, y: -0.2, z: 0.2, yaw: -2.35, lean: 0.86, to: v(-0.47, 1.17, -1.6), roll: 0.12 + 0.1 * ss(62.8, 63.8, t), smear: 1, eyes: {open: blink(t, 62.2)}, R: {...point(HER, -1, NAPKIN.clone().add(v(0.07, 0.012 + tap, 0.0)), v(-0.55, -0.8, -0.1), v(-0.5, 0.3, 0.2)), pole: [-0.9, -0.5, -0.5]}, L: {to: [0.2, 0.8, 0.12]}});
      c.dust(t, v(-0.4, 1.2, -0.5), v(0.9, 0.9, 0.9));
      return {exposure: 1.3, vignette: 0.45};
    },
  },
];

/** Where the cord leads: his face, seen from the aisle. */
const LANDING = {pos: v(0.02, 1.27, 0.1), look: v(-0.4, 1.36, 0.72)};
const mixColor = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k);
/** How far along the cord the camera is, 0..1. Quick along the floor, slow where it ends. */
function ride(t: number) {
  const u = clamp((t - CUT.cord) / (CUT.him - CUT.cord));
  return 0.03 * u + 0.97 * (0.1 * ss(0.06, 0.24, u) + 0.62 * ss(0.12, 0.68, u) + 0.28 * ss(0.5, 0.96, u));
}
/** Him with the handset, `out` 0 behind your seat, 1 beside your head. */
function listening(s: Stage, c: Cabin, o: {lit: number; glow: number; out?: number; to?: V3; roll?: number; eyes?: Partial<Eyes>}) {
  const k = o.out ?? 0;
  const w = crew(s);
  const base: Him = {x: lerp(-0.45, -0.2, k), z: lerp(PITCH, 0.72, k), hip: lerp(0.5, 0.42, k), lean: lerp(0.12, 0.56, k), to: o.to ?? v(-0.56, 1.02, -0.5), roll: o.roll, lit: o.lit, eyes: {glow: o.glow, ...o.eyes}};
  him(s, base);
  const h = w.him.head;
  const q = h.getWorldQuaternion(new THREE.Quaternion());
  const ear = h.localToWorld(v(-0.152, -0.02, 0.035));
  const mouth = h.localToWorld(v(-0.09, -0.19, 0.12));
  const axis = ear.clone().sub(mouth).normalize();
  const face = v(1, 0, 0.35).applyQuaternion(q);
  const x = v().crossVectors(axis, face).normalize();
  c.handset.visible = true;
  c.handset.position.copy(ear).add(mouth).multiplyScalar(0.5);
  c.handset.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, axis, v().crossVectors(x, axis)));
  c.plug();
  const back = v(0, 0, -1).applyQuaternion(c.handset.quaternion);
  const wrap = x.clone().multiplyScalar(-1);
  const to = c.handset.position.clone().addScaledVector(back, 0.055).addScaledVector(wrap, -0.06);
  him(s, {...base, R: {world: true, to: to.toArray(), dir: wrap.toArray(), palm: back.clone().multiplyScalar(-1).toArray(), curl: [0.6, 0.95, 1.0, 1.0, 1.0], pole: [-1, -0.8, 0]}});
}

/** Thumbnail: her, bent over you. */
export const COVER: Shot = {
  t0: 0,
  cam: (_, s) => {
    const c = SHOTS[10].cam(21.3, s);
    return {...c, look: c.look.clone().add(v(0, -0.075, 0)), fov: 56, shake: 0};
  },
  set: (_, s) => SHOTS[10].set(21.3, s),
};
