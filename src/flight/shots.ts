import * as THREE from 'three';
import {KID, type Build, type Eyes, type Figure, type Hand, type Pose} from '../three/figure';
import {blink, COLD, FEAR} from '../three/shots';
import type {Cam, Shot, Stage} from '../three/stage';
import {clamp, ein, eout, hit, lerp, mix, n1, ss, v, V3} from '../three/util';
import {BUTTON, Cabin, cabin, CARD, cordAt, CUP, GRILLE, HOOK, type Letter, NAPKIN, NOSE, pen, PITCH, SEAT} from './cabin';
import {crew, HER} from './crew';
import {skinAt} from './face';
import {at, captainTalks, dark, ding, dive, END, flash, light, reveal, stop, steps, TURN, TURNED, until, WRITE, WROTE} from './timeline';

type P3 = [number, number, number];
export const yawed = (a: number) => new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), a);

/** Head angles that make a figure turned by `q` look along `dir`, tipped over by `roll`. */
export const gaze = (q: THREE.Quaternion, dir: V3, roll = 0): P3 => {
  const inv = q.clone().invert();
  const d = dir.clone().normalize();
  const z = d.clone().applyQuaternion(inv);
  const x = v().crossVectors(v(0, 1, 0).applyAxisAngle(d, roll).applyQuaternion(inv), z).normalize();
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, v().crossVectors(z, x), z), 'YXZ');
  return [e.y, e.x, e.z];
};
/** The same, for a point in the plane: poses the figure once to find out where its head ends up. */
export const facing = (f: Figure, p: Pose, to: V3, roll = 0): P3 => {
  f.pose(p);
  return gaze(yawed(p.yaw), to.clone().sub(f.headWorld()), roll);
};
/** Vertical angle that makes the picture `w` metres wide at distance `d`. */
export const fit = (w: number, d: number) => (Math.atan((w * 8) / 9 / d) * 360) / Math.PI;
/** Holds still, then is suddenly somewhere else. That is how she moves. */
export const snap = (t: number, first: number, ...to: [number, number][]) => to.reduce((a, [x, b]) => lerp(a, b, eout(x, x + 0.1, t)), first);
const snapTo = (t: number, first: V3, ...to: [number, V3][]) => to.reduce((a, [x, b]) => mix(a, b, eout(x, x + 0.1, t)), first);
export const jolt = (t: number, beats: number[], k = 0.08) => beats.reduce((a, b) => a + hit(b, t, k) * Math.sin((t - b) * 95), 0);

// ---------------------------------------------------------------- who sits where

interface You {
  to?: V3;
  eyes?: Partial<Eyes>;
  L?: Hand;
  R?: Hand;
  lean?: number;
  side?: number;
  up?: number;
  x?: number;
  z?: number;
  roll?: number;
  /** seen through your own eyes: only your arms */
  pov?: boolean;
}
/** You, in 14C. Your left hand is on the window side. */
const you = (s: Stage, o: You = {}) => {
  const rest = (k: number): Hand => ({to: [k * 0.236, 0.688, 0.13], dir: [0, -0.1, 1], palm: [0, -1, 0], curl: 0.6, pole: [k, -0.2, -0.4]});
  const p: Pose = {
    at: [SEAT.C + (o.x ?? 0), o.up ?? 0, o.z ?? 0],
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
  const [, , left, right] = s.kid.group.children; // torso, neck, arms, legs
  for (const m of s.kid.group.children) m.visible = !o.pov || [left, right, ...s.kid.grips].includes(m as THREE.Mesh);
};
interface Her {
  yaw: number;
  x?: number;
  y?: number;
  z?: number;
  /** Where the middle of her head should be. She is moved until it is there. */
  face?: V3;
  hip?: number;
  lean?: number;
  side?: number;
  curve?: number;
  to?: V3;
  head?: P3;
  roll?: number;
  L?: Hand;
  R?: Hand;
  eyes?: Partial<Eyes>;
  foot?: [P3, P3];
  /** how far her smile has grown, and how far it has been wiped */
  wide?: number;
  smear?: number;
}
const her = (s: Stage, o: Her) => {
  const w = crew(s);
  const p: Pose = {
    at: [o.x ?? 0, o.y ?? 0, o.z ?? 0],
    yaw: o.yaw,
    hip: [0, o.hip ?? 1.12, 0],
    lean: o.lean ?? 0.05,
    side: o.side,
    curve: o.curve ?? 0.35,
    foot: o.foot ?? [[0.055, 0.055, 0.02], [-0.055, 0.055, 0]],
    L: o.L,
    R: o.R,
    eyes: {...COLD, ...o.eyes},
  };
  const turn = () => (p.head = o.head ?? (o.to ? facing(w.her, p, o.to, o.roll) : [0, 0, o.roll ?? 0]));
  turn();
  if (o.face)
    for (let i = 0; i < 2; i++) {
      w.her.pose(p);
      const d = o.face.clone().sub(w.her.headWorld());
      p.at = [p.at[0] + d.x, p.at[1] + d.y, p.at[2] + d.z];
      turn();
    }
  w.hostess(p, o.smear ?? 0, o.wide ?? 0);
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
/** The same people, leaning into the aisle. Their bodies face forward and their heads do not. */
const starer = (s: Stage, i: number, seat: Letter, row: number, to: V3, o: {roll: number; glow: number; eyes: number; out?: number}) => {
  const w = crew(s);
  const p: Pose = {
    at: [SEAT[seat], 0, row * PITCH],
    yaw: Math.PI,
    hip: [0, 0.5, -0.05],
    lean: -0.02,
    side: Math.sign(SEAT[seat]) * (o.out ?? 0.5),
    curve: 0.5,
    foot: [[0.09, 0, 0.36], [-0.09, 0, 0.34]],
    knee: [0, 0.5, 1],
    L: {to: [0.17, 0.53, 0.2], dir: [-0.2, -0.3, 1], palm: [0, -1, 0]},
    R: {to: [-0.17, 0.53, 0.2], dir: [0.2, -0.3, 1], palm: [0, -1, 0]},
    eyes: {open: 1.25, size: 0.11, glow: o.eyes},
  };
  p.head = facing(w.pax[i], p, to, o.roll);
  w.passenger(i, p, true, o.glow);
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
  sky?: number;
  down?: boolean;
  lit?: number;
  galley?: number;
  nose?: boolean;
  hide?: (row: number, seat: Letter) => boolean;
}
/** The cabin at 3:41 AM: blue from the windows and the bins. Leaves two spotlights, three without the moon. */
const night = (s: Stage, t: number, o: Night = {}): Cabin => {
  s.room.group.visible = false;
  const c = cabin(s);
  const w = crew(s); // both hide everything the first time, so they come before show()
  c.show(t, {cove: o.cove ?? 0.8, floor: o.floor, maps: o.maps, sky: o.sky, lit: o.lit, down: o.down, galley: o.galley, nose: o.nose, hide: o.hide, tilt: dive(t) * 0.25});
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
const clearer = (row: number, seat: Letter) => row < 0 && row > -4 && 'ABCD'.includes(seat);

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
/** You hold the card by its lower corners, turned toward `to`: thumbs in front, fingers behind. */
const holding = (c: Cabin, at: V3, to: V3, roll = 0): {L: Hand; R: Hand} => {
  c.card.visible = true;
  c.card.position.copy(at);
  c.card.lookAt(to);
  c.card.rotateZ(roll);
  const on = (x: number, y: number, z: number) => v(x, y, z).applyQuaternion(c.card.quaternion);
  const hand = (k: number): Hand => ({world: true, to: on(k * 0.118, -CARD.h / 2 + 0.004, 0.012).add(at).toArray(), dir: on(-k * 0.2, 0.6, -0.75).toArray(), palm: on(-k, 0, 0).toArray(), curl: [0.95, 0.9, 0.95, 1, 1.05], pole: [k, -0.8, -0.2]});
  return {L: hand(-1), R: hand(1)};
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
  return {z, pose: {x: 0, z, yaw: Math.PI, hip: 1.08 + g.bob, foot: g.foot, L: hold(1), R: hold(-1), lean: 0.14, curve: 1.2} as Her};
};

// ---------------------------------------------------------------- cameras

const onYou = (w: number, d: number, o: {yaw?: number; y?: number; x?: number; up?: number} = {}): Cam => {
  const a = o.yaw ?? 0;
  return {pos: v(SEAT.C + Math.sin(a) * d, 1.05 + (o.up ?? 0), 0.05 - Math.cos(a) * d), look: v(SEAT.C + (o.x ?? 0), 1.05 - ((0.5 - (o.y ?? 0.4)) * w * 16) / 9, 0.05), fov: fit(w, d), focus: d - 0.13, blur: 16, shake: 0.5};
};
const speakerCam = (k: number, roll = 0, up = 0.035): Cam => ({pos: v(GRILLE.x + 0.03, 1.36, 0.18), look: v(GRILLE.x + 0.012, 1.64, GRILLE.z + up), fov: lerp(37, 31, k), focus: v(GRILLE.x, GRILLE.y, GRILLE.z), blur: 10, roll, shake: 0.5});
const buttonCam = (k: number): Cam => ({pos: v(BUTTON.x + lerp(0.1, 0.05, k), lerp(1.37, 1.43, k), 0.12), look: v(BUTTON.x + 0.005, 1.63, BUTTON.z), fov: 30, focus: v(BUTTON.x, 1.63, BUTTON.z), blur: 14, shake: 0.5});

/** When each picture starts. */
export const CUT = {sleep: 0, smiles: 7.6, pocket: 11.3, card: 15.6, speaker: 21.2, far: 24.15, closer: 27.5, pot: 31.3, button: 35.0, tall: 37.9, never: 39.15, pour: 42.4, cups: 45.5, you: 47.65, held: 51.0, no: 53.6, blank: 56.0, close: 59.6, wax: 61.2, leave: 63.35, light: 65.15, touch: 67.3, stop: 69.2, turn: 71.4, near: 76.2, lens: 79.1, napkin: 81.75, dont: 87.2, see: 88.85, cord: 90.7, him: reveal, both: 101.05};

/** When each word on the card is read out, and when the woman in the picture looks up. */
const SAID = [17.24, 17.38, 17.56, 17.82, 18.16, 18.6, 18.9, 19.67, 20.04];
const LOOKS = 20.55;
const reading = (t: number) => SAID.filter((x) => t >= x - 0.03).length;

/** Her face in front of yours, seen from your seat. */
const EYE = v(-0.5, 1.02, 0.02);
/** Warm on her smile, cold behind her. */
const onHer = (s: Stage, from = v(-0.64, 1.3, 0.14), to = v(-0.2, 1.22, -0.6), power = 4.6) => {
  s.spot({from, to, color: WARM, power, angle: 0.5, soft: 0.9, near: 0.1, radius: 7, bias: 0.045});
  s.spot({from: v(0.25, 2.05, -2.4), to: v(-0.15, 1.35, -0.6), color: COLD_BLUE, power: 26, angle: 0.4, soft: 0.8, beam: 0.1});
};

// the first picture is also the last one, so both shots share it
const BED: Cam = {pos: v(-0.42, 1.12, -1.0), look: v(-0.5, 0.935, 0.02), fov: 44, focus: 0.9, blur: 9, shake: 0.4};
const bedLight = {
  key: {from: v(-0.66, 1.62, -0.6), to: v(-0.45, 0.9, -0.1), power: 5.4, angle: 0.72, color: new THREE.Color(WARM)},
  back: {from: v(-0.2, 1.9, 1.9), to: v(-0.9, 1.2, 0.35), power: 15, angle: 0.62, color: new THREE.Color(COLD_BLUE)},
  sky: new THREE.Color('#b8b2c0'),
  ground: new THREE.Color('#40363a'),
  amb: 1.15,
  moon: 0.55,
};
const dozing: You = {to: v(-0.42, 0.78, -1), roll: 0.13, eyes: {open: 0}};
const lurking: Him = {lit: 0.17, eyes: {glow: 0.3}};

export const SHOTS: Shot[] = [
  {
    // Imagine you fall asleep on an overnight flight. When you wake up, the cabin is pitch black.
    t0: CUT.sleep,
    cam: (t) => {
      const k = ss(0, 4.4, t);
      const near = ss(4.3, 8.2, t);
      return {
        pos: mix(mix(BED.pos, v(0.34, 1.2, -1.42), k), v(-0.12, 1.15, -0.98), near),
        look: mix(mix(BED.look, v(-0.8, 0.99, -0.08), k), v(-0.5, 0.99, 0), near),
        fov: lerp(lerp(BED.fov, 60, k), 46, near),
        focus: lerp(lerp(BED.focus as number, 1.75, k), 0.95, near),
        blur: 10,
        shake: 0.4,
      };
    },
    set: (t, s) => {
      // the rows go dark one after the other, from the tail to you
      const on = (i: number) => 1 - eout(dark + 0.27 * i, dark + 0.27 * i + 0.06, t);
      const lit = [5.9, 2.9, 1.25, -0.4][[0, 1, 2].filter((i) => t >= dark + 0.27 * i).length];
      const c = night(s, t, {hide: clearer, cove: 0.8 * on(3), lit, floor: on(3), maps: on(3), sky: lerp(0.12, 1, on(2)), moon: lerp(0.13, bedLight.moon, on(2))});
      s.ambient(bedLight.sky, bedLight.ground, lerp(0.085, bedLight.amb, 0.35 * on(1) + 0.65 * on(3)));
      c.lamp(on(3));
      const {key, back} = bedLight;
      s.spot({from: key.from, to: key.to, color: WARM, power: key.power * on(3) + 0.03, angle: key.angle, soft: 0.9, beam: 0.16 * on(3), near: 0.08, radius: 7, bias: 0.04});
      s.spot({from: back.from, to: back.to, color: COLD_BLUE, power: back.power * on(1), angle: back.angle, soft: 0.8});
      s.point({at: v(-0.85, 1.12, -0.95), color: WARM, power: 0.7 * on(2)});
      const up = eout(4.52, 4.66, t);
      const look = snap(t, 0, [5.45, 0.55], [6.05, -0.5], [6.62, 0.12]);
      const breath = 0.004 * Math.sin(t * 1.9) * (1 - up);
      you(s, {
        to: mix(dozing.to!, v(-0.36, 1.03, -1), up).add(v(0, breath * 3, 0)),
        roll: dozing.roll! * (1 - up),
        up: breath,
        eyes: {open: 1.25 * up * blink(t, 5.05), x: look, y: 0.05, size: lerp(0.16, 0.11, eout(6.4, 6.55, t))},
      });
      him(s, {...lurking, lit: lurking.lit! * on(1), eyes: {glow: 0.3 * on(2)}});
      sleeper(s, 2, 'B', 0, {to: v(-0.66, 1.13, -1), roll: 0.26});
      sleeper(s, 0, 'A', 0, {to: v(-1.05, 1.12, -1), roll: -0.22});
      return {exposure: 1.3, vignette: lerp(0.62, 0.45, on(3))};
    },
  },
  {
    // And everyone around you is smiling.
    t0: CUT.smiles,
    cam: (t) => {
      const k = ss(7.6, 11.5, t);
      return {pos: v(lerp(-0.05, -0.02, k), 1.15, lerp(0.08, -0.16, k)), look: v(0, 1.07, -2), fov: 62, focus: 1.5, blur: 8, shake: 0.7 + 1.2 * hit(flash, t, 0.25)};
    },
    set: (t, s) => {
      const storm = t < flash ? 0 : Math.max(hit(flash, t, 0.1), 0.85 * hit(flash + 0.2, t, 0.16)) + 0.075;
      const back = ss(10.05, 10.5, t);
      const c = night(s, t, {nose: true, galley: 0.02 + 0.6 * back + storm, cove: 0.3 * back, floor: 0.12 + 0.9 * back, maps: 0, sky: 0.12 + 3 * storm, moon: 0, amb: 0.055 + 0.2 * back + 0.35 * storm});
      c.lamp(0);
      s.spot({from: v(-0.55, 1.62, 0.55), to: v(0.02, 1.08, -1.8), color: '#dbe6ff', power: 26 * storm, angle: 0.5, soft: 0.7, bias: 0.03});
      s.spot({from: v(0.04, 2.13, NOSE + 0.95), to: v(0, 1.1, -2.6), color: COLD_BLUE, power: 60 * storm + 22 * back, angle: 0.34, soft: 0.9, beam: 0.1});
      const seats: [number, Letter, number, number, number, number][] = [[4, 'D', -4, 7.72, 0.12, 1.02], [3, 'C', -3, 8.12, 0.14, 0.86], [1, 'D', -2, 8.5, 0.1, 0.68], [2, 'C', -2, 8.85, -0.1, 0.44], [0, 'D', -1, 9.15, -0.16, 0.36]];
      const to = v(-0.03, 1.15, -0.1);
      // and then, all at once, their heads tip over
      const tilt = eout(10.72, 10.84, t);
      seats.forEach(([i, seat, row, t0, roll, out]) => {
        const k = eout(t0, t0 + 0.35, t);
        starer(s, i, seat, row, to, {roll: roll + 0.42 * tilt * (seat === 'C' ? 1 : -1), out, glow: 3 * k * (1 - 0.9 * eout(flash, flash + 0.1, t)), eyes: 0.9 * eout(flash, flash + 0.05, t)});
      });
      return {exposure: 1.3, vignette: 0.55};
    },
    exit: 'push',
  },
  {
    // Then you notice something in the seat pocket. A safety card.
    t0: CUT.pocket,
    cam: (t, s) => {
      const down = ss(12.05, 13.0, t);
      const rise = ss(14.2, 15.3, t);
      const pos = mix(mix(v(-0.5, 1.05, -0.02), v(-0.49, 0.95, -0.3), down), v(-0.49, 1.0, -0.1), rise);
      const card = cabin(s).card.position;
      return {pos, look: mix(mix(v(-0.5, 0.96, -0.55), v(-0.471, 0.575, -0.56), down), card.clone().add(v(0, 0.022, 0)), rise), fov: lerp(lerp(50, 52, down), 64, rise), focus: down < 1 ? lerp(0.52, 0.45, down) : card, blur: 10, shake: 0.7};
    },
    set: (t, s) => {
      const c = night(s, t, {moon: 0.16, amb: 0.2, maps: 1, cove: 0.45, down: true});
      // your reading light comes on by itself
      const lampOn = t < 11.62 ? 0 : t < 11.7 ? 0.7 : t < 11.78 ? 0.05 : 1;
      c.lamp(lampOn);
      s.spot({from: v(-0.62, 1.62, -0.12), to: v(-0.49, 0.56, -0.56), color: WARM, power: 5.4 * lampOn, angle: 0.24, soft: 0.95, beam: 0.3 * lampOn, near: 0.1, radius: 6, bias: 0.02});
      s.spot({from: v(0.2, 1.3, 0.1), to: v(-0.5, 0.6, -0.55), color: COLD_BLUE, power: 2.2, angle: 0.4, soft: 0.8});
      c.pocket.visible = true;
      const down = ss(12.05, 13, t);
      const rise = ss(14.2, 15.3, t);
      const out = ss(14.2, 14.85, t);
      const turn = ss(14.55, 15.35, t);
      const eye = v(-0.49, 1.0, -0.1);
      const lean = lerp(0.08, 0.26, out); // the seat leans back toward you, so the card has to as well
      const d = -0.032 + 0.235 * out;
      const a = v(-0.468 + 0.003 * n1(t * 12, 3) * ss(13.98, 14.1, t), 0.51 + d * Math.cos(lean), -0.5555 + d * Math.sin(lean));
      c.card.visible = true;
      c.card.position.copy(mix(a, v(-0.5, 0.874, -0.42), turn));
      const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, 0, -0.07));
      c.card.lookAt(eye);
      c.card.quaternion.copy(q0.slerp(c.card.quaternion.clone(), turn));
      c.print(0, false, 0.5 * Math.sin((t - 14.7) * 15) * Math.exp(-Math.max(0, t - 14.7) * 5) * ss(14.6, 14.7, t));
      const on = (x: number, y: number, z: number) => v(x, y, z).applyQuaternion(c.card.quaternion);
      const near = eout(13.4, 13.95, t, 2);
      const behind = ss(14.35, 14.7, t);
      const grip = on(CARD.w / 2 + 0.032, CARD.h / 2 - 0.05 - 0.15 * behind, -0.024).add(c.card.position).add(v(0.13, -0.05, 0.1).multiplyScalar(1 - near));
      you(s, {pov: true, x: 0.1 * down, z: lerp(-0.2 * down, -0.07, rise), lean: lerp(lerp(0.05, 0.74, down), 0.16, rise), to: v(-0.5, 0.6, -1), R: {world: true, to: grip.toArray(), dir: on(-1, 0.1, -0.12).toArray(), palm: on(0, 0, 1).toArray(), curl: [lerp(0.2, 1, eout(13.85, 14.0, t)), 0, 0, 0, 0.04], pole: [-1, -0.2, 0.2]}});
      return {exposure: 1.3, vignette: 0.55};
    },
    enter: 'push',
  },
  {
    // It says: if the flight attendant smiles at you, smile back.
    t0: CUT.card,
    cam: (t) => ({pos: v(-0.49, 1.0, -0.1), look: v(-0.4985, 0.902, -0.42), fov: fit(lerp(0.248, 0.226, ss(15.6, 21.2, t)), 0.345), focus: 0.343, blur: 5, shake: 0.55}),
    set: (t, s) => {
      const c = night(s, t, {moon: 0.1, amb: 0.2, cove: 0.4});
      const eye = v(-0.49, 1.0, -0.1);
      const at = v(-0.5, 0.874, -0.42).add(v(0.0012 * n1(t * 2.3, 1), 0.0014 * n1(t * 2.1, 2), 0));
      // one blink of the light, and she has turned round
      const blinked = t > LOOKS - 0.07 && t < LOOKS + 0.03 ? 0.05 : 1;
      s.spot({from: v(-0.72, 1.5, -0.02), to: at, color: '#ffe0b8', power: 2.7 * blinked, angle: 0.34, soft: 0.95, near: 0.1, radius: 6, bias: 0.01});
      s.spot({from: v(0.1, 1.25, 0.1), to: at, color: COLD_BLUE, power: 1.1 * blinked, angle: 0.4, soft: 0.8});
      const flex = 0.7 * Math.sin((t - 15.6) * 14) * Math.exp(-(t - 15.55) * 6) + 0.12 * n1(t * 1.4, 7);
      c.print(reading(t), t > LOOKS, flex);
      you(s, {pov: true, lean: 0.1, to: at, ...holding(c, at, eye, 0.02 + 0.012 * n1(t * 1.3, 5))});
      return {exposure: 1.25, vignette: 0.4, glitch: 0.3 * hit(LOOKS, t, 0.08)};
    },
    exit: 'whipL',
  },
  {
    // This is your captain.
    t0: CUT.speaker,
    cam: (t) => speakerCam(ss(21.2, 24.2, t)),
    set: (t, s) => {
      const c = night(s, t, {amb: 0.5, moon: 0});
      s.spot({from: v(-0.35, 1.25, 0.6), to: v(-1.0, 1.64, -0.12), color: COLD_BLUE, power: 5, angle: 0.6, soft: 0.8});
      s.spot({from: v(-1.25, 1.2, -0.7), to: v(-1.0, 1.64, -0.12), color: WARM, power: 2.2, angle: 0.6, soft: 0.8});
      s.point({at: v(-0.95, 1.6, -0.08), color: '#ff2a18', power: 0.01 * captainTalks(t)});
      c.speaker(captainTalks(t), hit(ding, t, 1.6));
      return {exposure: 1.3, vignette: 0.55, glitch: 0.25 * hit(at('captain') - 0.05, t, 0.12)};
    },
    enter: 'whipL',
  },
  {
    // There is no flight attendant on this flight.
    t0: CUT.far,
    cam: (t) => ({pos: v(-0.2, 1.16, lerp(-1.34, -1.22, ss(24.15, 27.6, t))), look: v(lerp(-0.275, -0.17, ss(25.1, 27.6, t)), lerp(1.13, 1.2, ss(25.1, 27.6, t)), 0.6), fov: lerp(54, 41, ss(25.1, 27.6, t)), focus: lerp(1.25, 4.6, ss(24.9, 25.9, t)), blur: 11, shake: 0.5}),
    set: (t, s) => {
      const c = night(s, t, {hide: cleared, moon: 0.4, amb: 0.3});
      lamp(s, 0.75, v(-0.5, 0.9, -0.1), v(-0.7, 1.6, -0.6));
      const seen = t < at('none') + 0.04 ? 0 : t < at('none') + 0.13 ? 0.8 : t < at('none') + 0.2 ? 0.1 : 1;
      s.spot({from: v(0.12, 2.12, 5.6), to: v(0, 1.35, 3.9), color: '#dbe6ff', power: 46 * seen, angle: 0.55, soft: 0.9, beam: 0.22 * seen});
      s.point({at: v(0.1, 1.75, 3.75), color: '#ffdcc0', power: 0.55 * seen});
      const k = eout(24.45, 24.7, t);
      you(s, {to: mix(v(-0.5, 0.9, -0.7), v(-0.95, 1.5, -0.7), k), eyes: {x: -0.35 * k, y: lerp(-0.6, 0.45, k), open: 1.2 * blink(t, 24.42, 26.2), size: 0.13}, ...holding(c, v(-0.5, 0.82, -0.33), v(-0.5, 1.1, 0), 0.05)});
      c.print(9, true);
      him(s, {...lurking, x: -0.62, lit: 0.12});
      if (seen) her(s, {x: 0.0, z: 4.35, yaw: Math.PI, hip: 1.08, lean: 0.1, curve: 1.6, to: v(-0.2, 1.2, 0), roll: 0.34, wide: 0.1, eyes: {glow: 6}});
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // If you see one, follow these rules.
    t0: CUT.closer,
    cam: (t) => ({pos: v(-0.19, 1.17, lerp(-1.16, -1.0, ss(27.5, 31.3, t))), look: v(-0.3, t < NEARER[2] ? 1.27 : 1.17, 0.6), fov: 53, focus: snap(t, 4.2, [NEARER[0], 3.2], [NEARER[1], 2.3], [NEARER[2], 1.35]), blur: 9, shake: 0.6 + 1.4 * hit(NEARER[2], t, 0.2)}),
    set: (t, s) => {
      const c = night(s, t, {hide: cleared, moon: 0.35, amb: NEARER.some((x) => Math.abs(t - x) < 0.075) ? 0.05 : 0.3, cove: NEARER.some((x) => Math.abs(t - x) < 0.075) ? 0 : 0.8});
      const n = NEARER.filter((x) => t >= x).length;
      const out = NEARER.some((x) => Math.abs(t - x) < 0.075) ? 0 : 1;
      const z = [4.0, 2.55, 1.5, 0.55][n];
      s.spot({from: v(0.06, 2.1, z + 1.15), to: v(0, 1.4, z - 0.4), color: '#dbe6ff', power: [30, 22, 18, 13][n] * out, angle: 0.75, soft: 0.9, beam: 0.16 * out, radius: 6, bias: 0.03});
      s.spot({from: v(-0.62, 1.55, -0.75), to: v(-0.35, 1.15, 0.3), color: WARM, power: (n < 3 ? 3.4 : 5.5) * out, angle: 0.62, soft: 0.9, near: 0.08, radius: 7, bias: 0.03});
      s.point({at: v(0.12, n < 3 ? 1.7 : 1.35, z - 0.62), color: '#ffdcc0', power: [0.42, 0.3, 0.24, 0.12][n] * out});
      const slow = ss(30.35, 31.1, t);
      you(s, {to: v(-0.7, 1.3, -1), eyes: {x: lerp(-0.2, 0.75, slow), y: lerp(0.3, 0.12, slow), open: 1.25 * blink(t, 28.2), size: lerp(0.13, 0.1, slow)}, ...holding(c, v(-0.5, 0.8, -0.33), v(-0.5, 1.1, 0), 0.05)});
      c.print(9, true);
      him(s, {...lurking, x: -0.66, lit: 0.1 * out, eyes: {glow: 0.3 * out}});
      if (n < 3) her(s, {x: 0, z, yaw: Math.PI, hip: 1.08, lean: 0.1, curve: 1.6, to: v(-0.35, 1.1, 0), roll: [0.34, -0.36, 0.42][n], wide: 0.1, eyes: {glow: [6, 4, 2][n]}});
      else her(s, {face: v(-0.2, 1.34, 0.36), yaw: 2.75, lean: 0.75, curve: 0.5, to: mix(v(-0.5, 1.1, 0), v(-0.42, 1.1, -0.3), 0.4), roll: -0.3, wide: 0.16, L: {world: true, to: [-0.24, 1.17, 0.3], dir: [-0.5, -0.1, -0.9], palm: [0, -1, 0], curl: [0.3, 0.55, 0.6, 0.65, 0.7]}});
      return {exposure: 1.3, vignette: 0.5};
    },
    exit: 'whipR',
  },
  {
    // One. Don't drink what she pours.
    t0: CUT.pot,
    cam: (t) => {
      const k = ss(31.3, 35, t);
      return {pos: v(lerp(-0.42, -0.36, k), lerp(1.24, 1.21, k), lerp(0.06, 0.0, k)), look: v(-0.02, lerp(1.095, 1.12, k) + 0.045 * ss(33.95, 34.8, t), -0.4), fov: lerp(42, 38, k), focus: 0.56, blur: 13, shake: 0.6};
    },
    set: (t, s) => {
      const c = night(s, t, {nose: true, moon: 0, amb: 0.3});
      s.spot({from: v(-0.5, 1.75, -0.05), to: v(-0.02, 1.08, -0.4), color: WARM, power: 7, angle: 0.5, soft: 0.9, near: 0.1, radius: 7, bias: 0.02});
      s.spot({from: v(0.3, 2.05, -2.3), to: v(0, 1.25, -0.6), color: COLD_BLUE, power: 34, angle: 0.4, soft: 0.8, beam: 0.12});
      c.cart.visible = true;
      c.cart.position.set(0.03, 0, -0.5);
      const lift = ss(33.95, 34.8, t);
      const lip = v(0.075, 1.178 + 0.06 * lift, -0.36);
      const hand = tip(c, lip, 1.75, 0.22 * lift, -1);
      // the fingers close round it, one after the other
      const reachIn = eout(31.55, 32.15, t, 2);
      const shut = [33.55, 32.5, 32.75, 33.0, 33.25].map((x) => eout(x, x + 0.16, t));
      const grip = (hand.curl as number[]).map((x, i) => lerp(0.12, x, shut[i]));
      const from = v(...hand.to).add(v(-0.03, 0.16, -0.14).multiplyScalar(1 - reachIn));
      her(s, {x: 0.03, z: -1.22, yaw: 0, hip: 1.08, lean: 0.35, to: v(-0.45, 1.1, 0), wide: 0.2, R: {...hand, to: from.toArray(), curl: grip, pole: [-0.8, 0.5, -0.4]}, L: {world: true, to: [0.15, 1.05, -0.86], dir: [0, -0.1, 1], palm: [0, -1, 0], curl: 0.9}});
      c.pour(t, lip, 0, 0);
      return {exposure: 1.3, vignette: 0.55};
    },
    enter: 'whipR',
    exit: 'whipL',
  },
  {
    // Two. Don't call for her.
    t0: CUT.button,
    cam: (t) => buttonCam(ss(35, 37.9, t)),
    set: (t, s) => {
      const c = night(s, t, {moon: 0, amb: 0.45});
      s.spot({from: v(-0.35, 1.25, 0.5), to: v(-0.88, 1.64, -0.1), color: COLD_BLUE, power: 4, angle: 0.6, soft: 0.8, shadow: false});
      s.spot({from: v(-1.25, 1.15, 0.2), to: v(-0.86, 1.6, -0.1), color: WARM, power: 2.6, angle: 0.6, soft: 0.8, shadow: false});
      c.speaker(captainTalks(t));
      // you reach, and think again
      const near = eout(35.1, 35.75, t);
      const away = eout(36.6, 36.95, t);
      const shy = near * (1 - away);
      const finger = BUTTON.clone().add(v(lerp(0.13, 0.016, near) + 0.075 * away + 0.0012 * n1(t * 9, 5) * shy, lerp(-0.07, -0.0125, near) - 0.045 * away + 0.0012 * n1(t * 9, 6) * shy, lerp(-0.03, 0.002, near) - 0.02 * away));
      you(s, {up: 0.5, L: {...point(KID, 1, finger, v(-0.75, 0.5, 0.28), v(-0.35, 0.72, -0.6), [0.9, 0.06 + 0.5 * away, lerp(1.45, 1, away), 1.55, 1.6]), pole: [-1, -0.5, 0]}});
      return {exposure: 1.12, vignette: 0.55, ao: 0.3};
    },
    enter: 'whipL',
    exit: 'whipL',
  },
  {
    // Three.
    t0: CUT.tall,
    cam: (t) => ({pos: v(0.03, 0.82, lerp(-0.32, -0.42, ss(37.9, 39.2, t))), look: v(0, 1.72, -2.2), fov: 58, focus: 1.95, blur: 9, shake: 0.6}),
    set: (t, s) => {
      const c = night(s, t, {nose: true, moon: 0});
      s.spot({from: v(-0.5, 1.7, -0.5), to: v(0, 1.6, -2.2), color: WARM, power: 17, angle: 0.5, soft: 0.9});
      s.spot({from: v(0.04, 2.13, NOSE + 0.95), to: v(0, 1.3, -2.4), color: COLD_BLUE, power: 70, angle: 0.32, soft: 0.9, beam: 0.16});
      standing(s, t);
      c.dust(t, v(0.1, 1.4, -1.8), v(0.9, 0.9, 1.2));
      return {exposure: 1.3, vignette: 0.55};
    },
    enter: 'whipL',
    exit: 'push',
  },
  {
    // Never smile back.
    t0: CUT.never,
    cam: (t, s) => {
      const k = ss(39.15, 42.4, t);
      const c = s.inFront(crew(s).her, lerp(0.74, 0.56, k), lerp(-0.12, 0.06, k), -0.05);
      return {...c, look: c.look.add(v(0, lerp(-0.075, -0.06, k), 0)), fov: 42, blur: 12, shake: 0.45};
    },
    set: (t, s) => {
      night(s, t, {nose: true, moon: 0});
      s.spot({from: v(-0.33, 1.76, -1.12), to: v(0.0, 1.72, -2.2), color: WARM, power: 6.6, angle: 0.65, soft: 0.9, beam: 0.12});
      s.spot({from: v(0.45, 2.08, -3.4), to: v(0, 1.7, -2.2), color: COLD_BLUE, power: 14, angle: 0.45, soft: 0.8});
      standing(s, t);
      return {exposure: 1.3, vignette: 0.55};
    },
    enter: 'push',
    exit: 'whipR',
  },
  {
    // Then someone pours you a drink.
    t0: CUT.pour,
    cam: (t) => {
      const k = ss(42.4, 45.6, t);
      return {pos: v(lerp(-0.13, -0.2, k), 1.17, lerp(-1.62, -1.44, k)), look: v(-0.3, 1.13, 0.05), fov: 54, focus: 1.5, blur: 9, shake: 0.6};
    },
    set: (t, s) => {
      const c = night(s, t, {hide: cleared});
      s.spot({from: v(-0.62, 1.5, -1.25), to: v(-0.3, 1.2, 0), color: WARM, power: 7, angle: 0.62, soft: 0.9, beam: 0.1, near: 0.08, radius: 7, bias: 0.02});
      s.spot({from: v(0.5, 2.1, 1.9), to: v(-0.15, 1.35, 0), color: COLD_BLUE, power: 26, angle: 0.5, soft: 0.8, radius: 6});
      const up = eout(44.35, 44.7, t);
      you(s, {to: mix(v(-0.4, 0.75, -0.5), v(-0.14, 1.4, -0.3), up), eyes: {x: lerp(0.1, 0.45, up), y: lerp(-0.5, 0.2, up), open: blink(t, 43.3) * 1.2, size: lerp(0.15, 0.11, up)}});
      him(s, {lit: 0.16, eyes: {glow: 0.35}});
      // she does not look at the cup
      const start = 43.0;
      const lip = v(-0.392, 0.92, -0.42);
      pouring(s, c, {lip, tilt: lerp(0.35, 0.95, eout(start - 0.35, start, t)), to: v(-0.5, 1.02, 0), roll: snap(t, 0.08, [43.75, 0.2], [44.3, 0.36]), wide: 0.4});
      c.tray.visible = c.napkin.visible = true;
      c.write(0);
      const fill = clamp((t - start) / 2.6) * 0.92;
      c.drink(t, {fill, ring: t > start ? 1 : 0});
      c.pour(t, lip, fill, eout(start, start + 0.12, t));
      c.dust(t, v(-0.4, 1.2, -0.5), v(0.9, 0.9, 0.9));
      return {exposure: 1.3, vignette: 0.45};
    },
    enter: 'whipR',
    exit: 'whipR',
  },
  {
    // Everyone else drank theirs.
    t0: CUT.cups,
    cam: (t) => {
      // one tray, then the next: a cut hidden in the move, because sliding past the seat between them flickers
      const z = -1.99 + (t < 46.6 ? 0.16 * ein(46.36, 46.6, t, 3) : PITCH - 0.16 * (1 - eout(46.6, 46.96, t, 3))) + 0.04 * (t - 46.5);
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
    exit: 'whipL',
  },
  {
    // And now she's smiling at YOU.
    t0: CUT.you,
    cam: (t) => ({pos: EYE, look: v(-0.24, 1.2, -0.7).lerp(v(-0.33, 1.065, -0.6), eout(49.9, 50.1, t)), fov: lerp(60, 52, ss(47.65, 51, t)), focus: snap(t, 0.8, [48.05, 0.66], [48.72, 0.56], [49.9, 0.42]), blur: 11, shake: 0.7 + 1.6 * hit(49.9, t, 0.2)}),
    set: (t, s) => {
      const c = night(s, t, {moon: 0, nose: true});
      onHer(s);
      // she comes down to you in three jerks
      const face = snapTo(t, v(-0.06, 1.86, -0.86), [48.05, v(-0.14, 1.44, -0.78)], [48.72, v(-0.22, 1.25, -0.68)], [49.9, v(-0.32, 1.15, -0.5)]);
      her(s, {face, yaw: -0.62, lean: snap(t, 0.25, [48.05, 0.5], [48.72, 0.68], [49.9, 0.8]), to: EYE, roll: snap(t, 0, [48.72, -0.22], [49.9, -0.46]), wide: 0.42 + 0.22 * eout(49.95, 50.5, t), eyes: {size: 0.11}});
      c.dust(t, v(-0.35, 1.2, -0.35), v(0.5, 0.5, 0.5));
      return {exposure: 1.3, vignette: 0.55};
    },
    enter: 'whipL',
  },
  {
    // The card says: smile back.
    t0: CUT.held,
    cam: (t) => ({pos: EYE, look: v(-0.352, lerp(1.128, 1.062, eout(52.65, 53.0, t)), -0.5), fov: lerp(72, 60, eout(52.75, 53.5, t)), focus: lerp(0.36, 0.5, eout(52.72, 53.0, t)), blur: 9, shake: 0.7}),
    set: (t, s) => {
      const c = night(s, t, {moon: 0, nose: true});
      s.spot({from: v(-0.64, 1.3, 0.14), to: v(-0.4, 1.1, -0.5), color: WARM, power: lerp(2, 4.4, eout(52.6, 53, t)), angle: 0.5, soft: 0.9, near: 0.1, radius: 7, bias: 0.045});
      s.spot({from: v(0.25, 2.05, -2.4), to: v(-0.35, 1.2, -0.65), color: COLD_BLUE, power: 26, angle: 0.4, soft: 0.8, beam: 0.1});
      const low = eout(52.62, 52.98, t);
      const hands = holding(c, mix(v(-0.391, 1.1, -0.313), v(-0.43, 0.8, -0.27), low), EYE, lerp(0.03, -0.12, low));
      c.print(9, true, 0.15);
      you(s, {pov: true, to: v(-0.5, 1.05, -1), ...hands});
      her(s, {...LEANING, face: v(-0.33, 1.15, -0.48), roll: -0.46, wide: 0.68, eyes: {size: 0.1}});
      return {exposure: 1.3, vignette: 0.5};
    },
    enter: 'push',
    exit: 'whipL',
  },
  {
    // The captain says: never.
    t0: CUT.no,
    cam: (t) => speakerCam(0.5 + 1.0 * ss(53.6, 56, t), 0.1 - 0.05 * ss(53.6, 56, t), 0.02),
    set: (t, s) => {
      const c = night(s, t, {amb: 0.3, moon: 0});
      const never = until('capsays') - 0.75;
      s.spot({from: v(-0.35, 1.25, 0.6), to: v(-1.0, 1.64, -0.12), color: COLD_BLUE, power: 3, angle: 0.6, soft: 0.8});
      s.spot({from: v(-1.25, 1.2, -0.7), to: v(-1.0, 1.64, -0.12), color: '#ff7a50', power: 1.6 + 2.4 * hit(never, t, 0.5), angle: 0.6, soft: 0.8});
      const crackle = 0.35 + 0.65 * Math.abs(n1(t * 13, 9)) * ss(54, 54.4, t);
      s.point({at: v(-0.95, 1.6, -0.08), color: '#ff2a18', power: 0.014 * crackle});
      c.speaker(crackle, 0);
      c.sign.visible = false;
      return {exposure: 1.3, vignette: 0.6, glitch: 0.4 * hit(never, t, 0.12)};
    },
    enter: 'whipL',
  },
  {
    // But you can't smile. You don't have a mouth.
    t0: CUT.blank,
    cam: (t) => onYou(lerp(0.36, 0.27, ss(56, 59.6, t)), 0.78, {yaw: lerp(0.16, 0.02, ss(56, 59.6, t)), y: 0.43}),
    set: (t, s) => {
      night(s, t, {hide: cleared, moon: 0.4});
      s.spot({from: v(-0.7, 1.55, -0.62), to: v(-0.48, 0.98, 0), color: WARM, power: 6, angle: 0.72, soft: 0.9, beam: 0.18, near: 0.3, radius: 5, bias: 0.09});
      s.spot({from: v(0.3, 1.7, 0.9), to: v(-0.5, 1.1, 0.1), color: COLD_BLUE, power: 9, angle: 0.5, soft: 0.8});
      s.point({at: v(-0.42, 0.72, -0.6), color: WARM, power: 0.16});
      const k = eout(57.55, 58.1, t);
      const feel = 0.03 * Math.sin((t - 58.15) * 5.2) * ss(58.15, 58.45, t);
      const touch = (side: number): Hand => ({
        world: true,
        to: [lerp(-0.5 + side * 0.24, -0.492 + side * 0.092 + feel, k), lerp(0.7, 0.888, k), lerp(-0.12, -0.122, k)],
        dir: [-side * lerp(0, 0.95, k), lerp(-0.1, 0.8, k), lerp(-1, 0.25, k)],
        palm: [0, lerp(-1, 0, k), lerp(0, 1, k)],
        curl: [0.4, 0.16, 0.14, 0.2, 0.3],
        spread: 0.04,
        pole: [-side, -0.6, -0.4],
      });
      you(s, {to: v(-0.3, 1.12, -0.9), L: touch(-1), R: touch(1), eyes: {x: 0.22, y: lerp(0.1, -0.2, ss(58.2, 58.5, t)), open: 1.2 * blink(t, 56.7, 58.9), size: lerp(0.15, 0.11, k)}});
      him(s, {x: -0.34, lit: 0.1, eyes: {glow: 0.5, open: blink(t, 57.6)}});
      return {exposure: 1.3, vignette: 0.5, ao: 0.4};
    },
  },
  {
    // And neither does she.
    t0: CUT.close,
    cam: (t, s) => {
      const {head} = crew(s).her;
      const k = ss(59.6, 61.2, t);
      return {pos: head.localToWorld(v(lerp(0.22, 0.12, k), lerp(-0.02, -0.06, k), lerp(0.74, 0.52, k))), look: head.localToWorld(v(0, lerp(-0.07, -0.118, k), 0.12)), fov: 38, focus: lerp(0.62, 0.4, k), blur: 14, shake: 0.6};
    },
    set: (t, s) => {
      night(s, t, {moon: 0, nose: true});
      onHer(s, v(-0.7, 1.02, 0.1), v(-0.32, 1.1, -0.5), 3.5);
      her(s, {...LEANING, roll: snap(t, -0.46, [60.35, -0.12]), wide: 0.68, eyes: {size: 0.1}});
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // That's lipstick.
    t0: CUT.wax,
    cam: (t, s) => {
      const {head} = crew(s).her;
      const k = ss(61.2, 63.35, t);
      return {pos: head.localToWorld(v(lerp(0.02, 0.13, k), -0.1, lerp(0.52, 0.45, k))), look: head.localToWorld(v(lerp(0.0, 0.05, k), lerp(-0.118, -0.105, k), 0.11)), fov: 35, focus: head.localToWorld(v(0.01, -0.1, 0.13)), blur: 16, shake: 0.4};
    },
    set: (t, s) => {
      night(s, t, {moon: 0, nose: true});
      onHer(s, v(-0.66, 1.0, 0.12), v(-0.32, 1.08, -0.5), 3);
      const w = crew(s);
      const base: Her = {...LEANING, roll: -0.12, wide: 0.68, eyes: {size: 0.1}};
      her(s, base);
      // one finger up, then across
      const rise = eout(61.24, 61.55, t);
      const drag = ss(61.95, 62.85, t);
      const off = ein(62.9, 63.3, t);
      const spot = (lift: number) => skinAt(w.her.b.head, lerp(-0.02, 0.84, drag), lerp(-0.66, -0.5, drag), lift);
      const out = spot(0.2).sub(spot(0)).normalize();
      const q = w.her.head.getWorldQuaternion(new THREE.Quaternion());
      const pad = w.her.head.localToWorld(spot(0).addScaledVector(out, 0.011 + 0.02 * (1 - rise) + 0.1 * off).add(v(0.08 * off, 0.03 - 0.17 * (1 - rise), 0)));
      her(s, {...base, smear: drag, R: {...point(HER, -1, pad, v(lerp(0.02, 0.5, drag), 1, 0.1).applyQuaternion(q), out.multiplyScalar(-1).applyQuaternion(q)), pole: [-1, -1, 0]}});
      return {exposure: 1.3, vignette: 0.5};
    },
    exit: 'whipR',
  },
  {
    // She's leaving.
    t0: CUT.leave,
    cam: (t) => ({pos: v(-0.17, 1.13, 0.1), look: v(0.0, 1.6, -2), fov: lerp(50, 45, ss(63.35, 65.2, t)), focus: lerp(1.3, 2.0, ss(63.4, 65, t)), blur: 12, shake: 1}),
    set: (t, s) => {
      const c = night(s, t, {nose: true, moon: 0});
      const {pose, z} = pushing(c, t);
      s.spot({from: v(-0.35, 1.9, 0.6), to: v(0, 1.2, z), color: WARM, power: 11, angle: 0.5, soft: 0.9});
      s.spot({from: v(0.04, 2.13, NOSE + 0.95), to: v(0, 1.2, z), color: COLD_BLUE, power: 66, angle: 0.32, soft: 0.9, beam: 0.14});
      her(s, {...pose, head: [0, 0.32, 0.22 + 0.06 * Math.sin(t * 4.4)], smear: 1, wide: 0.7});
      return {exposure: 1.3, vignette: 0.5};
    },
    enter: 'whipR',
  },
  {
    // Then your call light turns on.
    t0: CUT.light,
    cam: (t) => {
      const c = buttonCam(1 - 0.8 * eout(light + 0.1, 67.3, t, 2));
      return {...c, fov: 34, shake: 0.6};
    },
    set: (t, s) => {
      const c = night(s, t, {moon: 0, amb: 0.16});
      const k = t < light ? 0 : 1;
      s.spot({from: v(-0.35, 1.25, 0.5), to: v(-0.88, 1.64, -0.1), color: COLD_BLUE, power: 1.1, angle: 0.6, soft: 0.8});
      s.point({at: v(BUTTON.x, 1.605, BUTTON.z), color: '#ff2414', power: 0.07 * k});
      c.call(k * (1 + 0.6 * hit(light, t, 0.1)));
      c.key.position.y = lerp(1.6395, 1.643, k);
      return {exposure: 1.3, vignette: 0.6};
    },
  },
  {
    // You didn't touch it.
    t0: CUT.touch,
    cam: (t) => ({pos: v(-0.52, 1.2, lerp(-1.42, -1.28, ss(67.3, 69.2, t))), look: v(-0.6, 1.12, 0.1), fov: 48, focus: 1.35, blur: 9, shake: 0.7}),
    set: (t, s) => {
      const c = night(s, t, {hide: cleared, moon: 0.3, amb: 0.24});
      s.spot({from: v(BUTTON.x + 0.05, 1.6, -0.5), to: v(-0.5, 0.95, 0.05), color: '#ff3020', power: 5, angle: 0.75, soft: 0.8, beam: 0.25, near: 0.05});
      s.spot({from: v(0.3, 1.5, 0.75), to: v(-0.5, 0.95, 0.1), color: COLD_BLUE, power: 4, angle: 0.4, soft: 0.8});
      s.point({at: v(BUTTON.x, 1.58, BUTTON.z), color: '#ff2414', power: 0.11});
      c.call(1);
      const k = eout(67.7, 68.0, t);
      you(s, {to: mix(v(-0.3, 1.0, -1.4), v(-0.78, 1.4, -0.6), k), eyes: {x: 0.35 * k, y: 0.3 * k, open: 1.2 * blink(t, 67.65)}});
      // whose finger that is, nobody says
      const gone = ein(68.2, 69.05, t, 2);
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
    cam: (t) => ({pos: v(0.12, 0.085 + 0.004 * jolt(t, steps, 0.05), HALT + lerp(1.05, 0.85, ss(69.2, 71.6, t))), look: v(0.0, 0.075, HALT - 0.3), fov: 32, focus: v(0, 0.1, HALT), blur: 14, shake: 0.4}),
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
    cam: (t) => ({pos: v(0, 1.6, HALT + lerp(1.75, 0.98, ss(71.4, 76.3, t))), look: v(0, lerp(1.67, 1.83, ss(71.4, 76.3, t)), HALT), fov: 38, focus: v(0, 1.8, HALT + 0.15), blur: 12, shake: 0.35}),
    set: (t, s) => {
      const c = night(s, t, {nose: true, moon: 0, amb: 0.34});
      const {pose, z} = pushing(c, t);
      s.spot({from: v(-0.45, 2.02, z + 1.4), to: v(0, 1.7, z), color: '#ff6450', power: 7, angle: 0.5, soft: 0.9});
      s.spot({from: v(0.15, 2.1, NOSE + 1.2), to: v(0, 1.5, z), color: COLD_BLUE, power: 60, angle: 0.3, soft: 0.8, beam: 0.16});
      const u = (t - TURN) / (TURNED - TURN);
      const k = 0.24 * eout(0, 0.1, u) + 0.36 * eout(0.38, 0.5, u) + 0.4 * eout(0.8, 0.95, u, 4);
      her(s, {...pose, head: [Math.PI * k, lerp(0.16, 0.05, k), lerp(0.12, -0.42, eout(0.85, 1.0, u))], smear: 1, wide: 0.8, eyes: {size: lerp(0.13, 0.09, k)}});
      return {exposure: 1.3, vignette: 0.55};
    },
  },
  {
    // She's going to draw you a smile.
    t0: CUT.near,
    cam: (t) => {
      const k = ss(76.2, 79.1, t);
      return {pos: v(lerp(-0.26, -0.3, k), 1.17, lerp(-1.32, -1.14, k)), look: v(-0.33, 1.06, 0), fov: 50, focus: lerp(1.25, 1.08, k), blur: 10, shake: 0.7, roll: 0.04};
    },
    set: (t, s) => {
      const c = night(s, t, {hide: cleared, moon: 0.45, amb: 0.34});
      s.spot({from: v(-0.75, 1.55, -0.95), to: v(-0.35, 1.08, 0.05), color: '#ff6a50', power: 6, angle: 0.7, soft: 0.9, beam: 0.14, near: 0.08, radius: 7, bias: 0.02});
      s.spot({from: v(0.5, 1.9, 1.5), to: v(-0.2, 1.2, 0.1), color: COLD_BLUE, power: 22, angle: 0.5, soft: 0.8});
      s.point({at: v(-0.1, 1.2, -1.1), color: '#ffd0a0', power: 0.35});
      c.call(1);
      you(s, {side: 0.17, to: v(0.0, 1.2, -0.5), eyes: {x: -0.5, y: 0.1, open: 1.25 * blink(t, 77.6), size: 0.12}});
      him(s, {lit: 0.08, eyes: {glow: 0.5}});
      const up = eout(76.35, 76.75, t);
      const tipAt = mix(v(0.05, 0.75, -0.3), v(-0.29, 1.04, -0.2), up).add(v(-0.03 * ss(77.9, 79.1, t), 0, 0.002 * n1(t * 7, 2)));
      const dir = v(-0.5, 0.8, -0.1);
      c.hold(tipAt, dir, ss(77.25, 78.25, t), t < 77.75 ? t - 76.93 : null);
      her(s, {face: v(-0.12, 1.32, -0.02), yaw: -2.115, lean: 0.85, to: v(-0.36, 1.02, -0.32), roll: snap(t, 0.1, [77.1, 0.3], [78.4, 0.5]), smear: 1, wide: 0.85, eyes: {size: 0.1}, R: {...pinch(tipAt, dir, v(-1, 0.1, 0.1)), pole: [0.6, -0.8, -0.6]}, L: {to: [0.22, 0.8, 0.1]}});
      return {exposure: 1.3, vignette: 0.5};
    },
    enter: 'whipL',
  },
  {
    // And you can't even scream.
    t0: CUT.lens,
    cam: (t) => ({pos: v(-0.5, 1.03, -0.05), look: v(-0.3, 1.09, -0.6), fov: 58, focus: lerp(0.5, 0.115, ss(80.2, 81.0, t)), blur: 12, shake: 0.9, roll: 0.02 * Math.sin(t * 3)}),
    set: (t, s) => {
      const c = night(s, t, {nose: true, moon: 0, amb: 0.34});
      s.spot({from: v(-0.86, 1.5, -0.05), to: v(-0.25, 1.15, -0.55), color: '#ff6a50', power: 5, angle: 0.8, soft: 0.9, shadow: false});
      s.spot({from: v(0.3, 2.05, -2.2), to: v(-0.2, 1.3, -0.6), color: COLD_BLUE, power: 26, angle: 0.4, soft: 0.8, beam: 0.1});
      s.point({at: v(-0.45, 0.9, -0.1), color: '#ffcfa0', power: 0.03});
      c.call(1);
      const k = 0.45 * ss(79.1, 80.0, t) + 0.55 * ss(79.9, 81.0, t);
      const away = ein(81.25, 81.75, t, 2);
      const eye = v(-0.5, 1.03, -0.05);
      const f = v(0.21, 0.13, -0.57).normalize();
      const tipAt = mix(v(-0.27, 0.97, -0.42), eye.clone().addScaledVector(f, 0.1).add(v(0, -0.026, 0)), k).add(v(0.001 * n1(t * 9, 1), 0.001 * n1(t * 9, 2) - 0.16 * away, 0));
      const dir = v(-0.38, 0.3, 0.72);
      c.hold(tipAt, dir, 1);
      her(s, {face: v(-0.29, 1.18, lerp(-0.55, -0.49, k)), yaw: -0.7, lean: 0.8, to: eye, roll: snap(t, 0.16, [79.75, -0.12], [80.55, -0.42]), smear: 1, wide: lerp(0.88, 1, eout(80.55, 81.0, t)), eyes: {size: 0.09}, R: {...pinch(tipAt, dir, v(0.2, 1, 0.2)), pole: [0.8, -0.8, 0]}});
      return {exposure: 1.3, vignette: 0.6};
    },
  },
  {
    // But she writes something on your napkin.
    t0: CUT.napkin,
    cam: (t) => {
      const k = ss(81.75, 87.2, t);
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
      for (let i = -5; i <= 5; i++) hand.addScaledVector(on(u + i / 96), 1 / 11);
      const slack = tipAt.clone().sub(hand);
      const off = ein(WROTE + 0.02, WROTE + 0.3, t, 2);
      tipAt.add(NAPKIN).add(v(0.2 * off, 0.05 * (1 - ss(82, WRITE, t)) + 0.05 * off, 0.03 * off));
      const dir = v(-0.5, -0.82, -0.28).normalize();
      c.hold(tipAt, slack.clone().addScaledVector(dir, 0.07), 1);
      you(s, {to: NAPKIN});
      her(s, {face: v(-0.02, 1.3, 0.0), yaw: -2.1, lean: 0.8, to: NAPKIN, smear: 1, wide: 1, R: {...pinch(tipAt.clone().sub(slack), dir, v(-0.75, 0, -0.65)), pole: [0.8, 0.8, 0]}, L: {to: [0.22, 0.8, 0.1]}});
      return {exposure: 1.3, vignette: 0.5};
    },
    enter: 'push',
    exit: 'whipL',
  },
  {
    // Don't read that.
    t0: CUT.dont,
    cam: (t) => speakerCam(1.7 + 0.8 * ss(87.2, 88.8, t), lerp(-0.16, -0.24, ss(87.2, 88.8, t)) + 0.012 * n1(t * 14, 3) * captainTalks(t), -0.012),
    set: (t, s) => {
      const c = night(s, t, {amb: 0.2, moon: 0});
      s.spot({from: v(-0.35, 1.25, 0.6), to: v(-1.0, 1.64, -0.12), color: COLD_BLUE, power: 1.6, angle: 0.6, soft: 0.8});
      s.spot({from: v(-0.7, 1.3, -0.4), to: v(-1.0, 1.64, -0.12), color: '#ff5030', power: 2, angle: 0.6, soft: 0.8});
      s.point({at: v(-0.95, 1.6, -0.08), color: '#ff2a18', power: 0.02 * captainTalks(t)});
      c.call(1);
      c.speaker(1.3 * captainTalks(t));
      return {exposure: 1.3, vignette: 0.6, glitch: 0.5 * hit(87.4, t, 0.1) + 0.35 * hit(88.0, t, 0.08)};
    },
    enter: 'whipL',
  },
  {
    // How can he see you?
    t0: CUT.see,
    cam: (t) => ({...onYou(lerp(0.47, 0.4, ss(88.85, 90.7, t)), 0.78, {yaw: -0.1, y: 0.49, up: 0.13}), roll: 0.05}),
    set: (t, s) => {
      const c = night(s, t, {hide: cleared, moon: 0.4, amb: 0.34});
      s.spot({from: v(-0.8, 1.55, -0.5), to: v(-0.5, 1.02, 0), color: '#ff5a44', power: 3.4, angle: 0.8, soft: 0.9, near: 0.08});
      s.spot({from: v(0.3, 1.7, 0.9), to: v(-0.5, 1.1, 0.1), color: COLD_BLUE, power: 9, angle: 0.5, soft: 0.8});
      s.point({at: v(-0.45, 1.15, -0.8), color: '#ffd0a0', power: 0.12});
      c.call(1);
      const dart = (a: number, b: number, x: number) => lerp(a, b, eout(x, x + 0.09, t));
      const x = t < 89.42 ? dart(0, 0.7, 89.0) : t < 89.9 ? dart(0.7, -0.75, 89.42) : dart(-0.75, 0.05, 90.0);
      you(s, {to: mix(v(-0.52, 0.85, -0.6), v(-0.5, 1.03, -0.9), eout(88.97, 89.3, t)), eyes: {x, y: dart(-0.7, 0.15, 88.97), open: 1.25 * blink(t, 89.96), size: 0.11}});
      him(s, {lit: 0.22, lean: lerp(0.16, 0.34, ss(88.85, 90.7, t)), to: v(-0.5, 1.05, 0), eyes: {glow: 0.8, size: 0.1}});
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
        const turn = eout(CUT.him - 0.38, CUT.him - 0.16, t);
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
      const k = ss(97.45, 101.05, t);
      return {pos: v(lerp(-0.26, -0.3, k), 1.12, lerp(-1.02, -0.84, k)), look: v(-0.35, 1.09, 0.1), fov: 40, focus: lerp(1.02, 0.86, k), blur: 7, shake: 0.4, roll: -0.05};
    },
    set: (t, s) => {
      const c = night(s, t, {hide: cleared, moon: 0.4, amb: 0.32});
      s.spot({from: v(-0.1, 1.5, -0.95), to: v(-0.3, 1.08, 0.2), color: '#ff5a44', power: 6, angle: 0.7, soft: 0.9, beam: 0.12, near: 0.08, radius: 7, bias: 0.02});
      s.spot({from: v(0.45, 1.8, 1.2), to: v(-0.3, 1.1, 0.15), color: COLD_BLUE, power: 16, angle: 0.5, soft: 0.8});
      s.point({at: v(-0.55, 1.1, -0.8), color: '#ffd0a0', power: 0.12});
      c.call(1);
      const slide = eout(98.9, 99.5, t);
      you(s, {to: v(-0.55, 1.05, -1), eyes: {x: lerp(0.0, 0.8, slide), y: 0.05, open: 1.25, size: 0.1}, side: 0.05 * slide});
      listening(s, c, {lit: 1.2, glow: 1, out: eout(97.45, 98.45, t), to: v(-0.42, 1.06, -0.9), roll: 0.12, eyes: {x: lerp(-0.5, 0.35, eout(100.35, 100.47, t)), open: blink(t, 100.31)}});
      return {exposure: 1.3, vignette: 0.55};
    },
  },
  {
    // So who do you trust? Him, or her? Then you go back to sleep, and the film starts again.
    t0: CUT.both,
    cam: (t) => {
      const d = dive(t);
      const k = eout(101.05, 103, t, 2) * 0.6 + 0.4 * ss(101.05, 106.5, t);
      const q = ss(106.35, END - 0.04, t);
      return {pos: mix(v(-0.47, 1.17, lerp(-1.64, -1.52, k)), BED.pos, q), look: mix(v(-0.47, 1.12, 0.05), BED.look, q), fov: lerp(58, BED.fov, q), focus: lerp(1.55, BED.focus as number, q), blur: lerp(7, BED.blur!, q), roll: 0.09 * d + 0.012 * d * n1(t * 9, 4), shake: 0.4 + (0.2 + d) * (1 - q)};
    },
    set: (t, s) => {
      const q = ss(106.35, END - 0.12, t);
      const c = night(s, t, {hide: cleared, moon: lerp(0.5, bedLight.moon, q)});
      s.ambient(new THREE.Color('#7f9fdc').lerp(bedLight.sky, q), new THREE.Color('#141c2e').lerp(bedLight.ground, q), lerp(0.42, bedLight.amb, q));
      const d = dive(t);
      const his = t < at('him') ? 0 : t < at('her') ? 1 : 0.35;
      const hers = t < at('her') ? (t < at('him') ? 0 : 0.2) : t < 105.1 ? 1 : 0.35;
      const {key, back} = bedLight;
      s.spot({from: mix(v(-0.45, 1.5, -1.3), key.from, q), to: mix(v(-0.47, 1.25, 0.1), key.to, q), color: new THREE.Color('#ff7458').lerp(key.color, q), power: lerp(7.5, key.power, q), angle: lerp(0.62, key.angle, q), soft: 0.9, beam: lerp(0.1, 0.16, q), near: 0.08, radius: 7, bias: lerp(0.03, 0.04, q)});
      s.spot({from: mix(v(0.5, 2.1, 1.9), back.from, q), to: mix(v(-0.4, 1.35, 0), back.to, q), color: COLD_BLUE, power: lerp(30, back.power, q), angle: lerp(0.5, back.angle, q), soft: 0.8, radius: 6});
      s.point({at: v(lerp(-0.85, -0.1, hers), 1.2, -0.9), color: '#ffd0a0', power: (0.3 * Math.max(his, hers) + 0.1) * (1 - q)});
      s.point({at: v(-0.85, 1.12, -0.95), color: WARM, power: 0.7 * q});
      c.call(1);
      c.tray.visible = c.napkin.visible = true;
      c.write(1);
      // the tray folds away, because there is none in the first picture
      const sink = v(0, -0.22 * ss(107.4, 108.35, t), 0);
      c.tray.position.copy(sink);
      c.napkin.position.copy(NAPKIN).add(sink);
      c.drink(t, {fill: 0.92, ring: 0.3 + d, tilt: 0.25 * d, at: CUP.clone().add(v(0, 0, -0.05 * d)).add(sink)});
      const side = t < at('him') ? 0 : t < at('her') ? -1 : t < 105.3 ? 1 : 0;
      const since = side < 0 ? at('him') : side > 0 ? at('her') : 105.3;
      const flick = eout(since, since + 0.1, t);
      const x = side ? 0.65 * side * flick : t < 105.3 ? 0 : 0.65 * (1 - flick);
      // the eyes give up
      const heavy = 1 - 0.55 * ss(106.3, 106.9, t) - 0.45 * ss(107.3, 107.85, t);
      const nod = ss(106.9, END - 0.1, t);
      you(s, {to: mix(v(-0.47, 1.08, -1.5), dozing.to!, nod), roll: dozing.roll! * nod, eyes: {x, y: 0.35 * Math.abs(x), open: 1.22 * blink(t, 102.6, 103.75, 105.4) * heavy, size: 0.12}});
      const rise = eout(101.05, 102, t) * (1 - ss(107.2, END - 0.1, t));
      const lean = ss(105.7, 106.4, t) * (1 - ss(107.2, END - 0.1, t));
      him(s, {x: lerp(-0.5, -0.72, rise), hip: lerp(0.5, 0.64, rise), z: PITCH - 0.08 * rise, lean: lerp(0.05, 0.52, rise) + 0.12 * lean, to: mix(v(SEAT.C, 1.1, -2), v(-0.47, 1.17, -1.6), rise), roll: -0.1 * rise - 0.2 * lean, lit: lerp(lurking.lit!, 1, rise), R: {world: true, to: mix(v(-0.3, 0.8, 0.45), v(-0.4, 0.985, 0.2), rise).toArray(), dir: [-0.35, -0.55, -0.7], palm: [0, -0.7, 0.6], curl: 0.45, pole: [-1, 0.3, 0]}, L: {world: true, to: mix(v(-0.7, 0.8, 0.45), v(-0.7, 0.98, 0.2), rise).toArray(), dir: [0.3, -0.55, -0.7], palm: [0, -0.7, 0.6], curl: 0.45, pole: [1, 0.3, 0]}, eyes: {open: blink(t, 104.4), glow: lerp(0.3, 1, rise)}});
      const tap = 0.014 * Math.max(0, Math.sin((t - 101.7) * 7)) * ss(101.5, 101.7, t) * (1 - ss(102.9, 103.1, t));
      const leave = ss(106.5, 107.5, t);
      her(s, {face: v(-0.13, 1.36, -0.06).lerp(v(0.42, 1.75, -0.1), leave), yaw: -2.35, lean: 0.86, to: v(-0.47, 1.17, -1.6), roll: snap(t, 0.12, [103.95, 0.34], [105.0, 0.5]), smear: 1, wide: 1, eyes: {size: 0.1}, R: {...point(HER, -1, NAPKIN.clone().add(v(0.07 + 0.3 * leave, 0.012 + tap, 0.0)), v(-0.55, -0.8, -0.1), v(-0.5, 0.3, 0.2)), pole: [-0.9, -0.5, -0.5]}, L: {to: [0.2, 0.8, 0.12]}});
      if (q < 0.4) c.dust(t, v(-0.4, 1.2, -0.5), v(0.9, 0.9, 0.9));
      return {exposure: 1.3, vignette: 0.45};
    },
  },
];

/** The moments she is suddenly closer. */
const NEARER = [27.78, 28.8, 29.95];
/** Her in the aisle, too tall for the plane. Her smile grows on "never". */
function standing(s: Stage, t: number) {
  const click = [39.4, 39.62, 39.85, 40.1, 40.32];
  const wide = 0.12 + click.reduce((a, x) => a + 0.085 * eout(x, x + 0.09, t), 0) + 0.02 * ss(41.8, 42.3, t);
  const k = eout(38.5, 38.6, t);
  her(s, {x: 0, z: -2.2, yaw: 0, hip: 1.07, lean: 0.12, curve: 1.5, to: mix(v(0.9, 0.9, -1.7), v(0, 1.35, 0), k), roll: snap(t, 0.3, [38.5, 0.4], [40.75, 0.2], [41.15, -0.12], [41.55, -0.52]), wide, eyes: {size: 0.1, glow: 1.4}});
}
/** Her face, close to yours. */
const LEANING: Her = {face: v(-0.32, 1.15, -0.5), yaw: -0.62, lean: 0.8, to: EYE};
/** Her, bent over you from the aisle with the pot. */
function pouring(s: Stage, c: Cabin, o: {lip: V3; tilt: number; to: V3; roll?: number; wide?: number}) {
  her(s, {face: v(-0.13, 1.4, -0.1), yaw: -2.35, lean: 0.8, to: o.to, roll: o.roll, wide: o.wide, eyes: {size: 0.11}, R: {...tip(c, o.lip, -1.9, o.tilt, -1), pole: [0.4, 0.8, -0.6]}, L: {to: [0.2, 0.8, 0.12]}});
}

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

/** Thumbnail: her, in front of your face. */
export const COVER: Shot = {
  t0: 0,
  cam: (_, s) => {
    const c = frame(50.6).cam(50.6, s);
    return {...c, look: c.look.clone().add(v(0.03, 0, 0)), shake: 0};
  },
  set: (_, s) => frame(50.6).set(50.6, s),
};
function frame(t: number) {
  return SHOTS.filter((x) => x.t0 <= t).at(-1)!;
}
