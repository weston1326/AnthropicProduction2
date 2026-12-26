import * as THREE from 'three';
import type {Eyes, Hand, Pose} from '../three/figure';
import {blink, COLD, FEAR, inHand} from '../three/shots';
import type {Cam, Shot, Stage} from '../three/stage';
import {clamp, ein, eout, hit, lerp, n1, ss, v, V3} from '../three/util';
import {DOWN, LIFT, NOTE, props, X1} from './props';
import {draw, type Screen2} from './screens';
import {back, END, GASP, HOLD, leave, pillow, shut, steps, storyClock} from './timeline';

type P3 = [number, number, number];
const yawed = (a: number) => new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), a);

/** Head angles that make a figure turned by `q` look along `dir`, with its crown toward `up`. */
const gaze = (q: THREE.Quaternion, dir: V3, up: V3 = v(0, 1, 0)): P3 => {
  const inv = q.clone().invert();
  const z = dir.clone().normalize().applyQuaternion(inv);
  const x = v().crossVectors(up.clone().applyQuaternion(inv), z).normalize();
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, v().crossVectors(z, x), z), 'YXZ');
  return [e.y, e.x, e.z];
};

// ---------------------------------------------------------------- the bedroom at 3 AM

const WARM = '#ffc07c';
const COOL = '#a9cbff';
/** Moon through the window and, while his door is open, the hall light he left on. Leaves one spotlight, two when either is off. */
const night = (s: Stage, t: number, o: {moon?: number; amb?: number; hall?: number; door?: number; sag?: number; duvet?: 'made' | 'lie'} = {}) => {
  const {room} = s;
  const p = props(s);
  const c = storyClock(t);
  const door = o.door ?? 1;
  const moon = o.moon ?? 0.7;
  const hall = (o.hall ?? 1) * clamp(door * 1.4);
  room.raise(LIFT);
  for (const d of Object.values(room.duvets)) {
    d.position.set(0, 0, 0);
    d.scale.set(1, 1, 1);
  }
  room.wear(o.duvet ?? 'made');
  room.door.rotation.y = 1.8 * door;
  room.setClock(`${c.hh}:${c.mm}`, Math.floor(t * 2) % 2 === 0);
  room.glass.visible = false;
  p.sag(o.sag);
  s.ambient('#6f8fc4', '#141a26', o.amb ?? 0.26);
  if (hall > 0) {
    s.spot({from: v(1.5, 2.0, -5.4), to: v(0.32, 0, 0.8), color: WARM, power: 230 * hall, angle: 0.4, soft: 0.6, beam: 0.16, radius: 4, bias: 0.04});
    s.point({at: v(1.0, 1.5, -1.7), color: WARM, power: 0.7 * hall});
  }
  if (moon > 0) s.spot({from: v(-4.6, 2.9, -1.0), to: v(-0.2, 0.35, 0.5), color: '#9dbcff', power: 60 * moon, angle: 0.34, soft: 0.5, beam: 0.3 * moon, radius: 5});
  s.rim('#7fa4e8', 0.06);
  return p;
};
/** Phone light on someone's face. */
const glow = (s: Stage, from: V3, to: V3, k = 1, color = COOL) => s.spot({from, to, color, power: 0.2 * k, angle: 1.1, soft: 0.9, near: 0.02, radius: 6, bias: 0.025});

// ---------------------------------------------------------------- cameras

/** Vertical angle that makes the picture `w` metres wide at distance `d`. */
const fit = (w: number, d: number) => (Math.atan((w * 8) / 9 / d) * 360) / Math.PI;
/** Your face: a picture `w` metres wide from `d` away. The eyes sit at `y` (0 top, 1 bottom), between the clock and the captions. */
const onFace = (w: number, d: number, o: {yaw?: number; y?: number; side?: number} = {}): Cam => {
  const a = o.yaw ?? 0;
  return {
    pos: v(-0.155 + Math.cos(a) * d, 0.19, 0.95 + Math.sin(a) * d),
    look: v(-0.155, 0.24 - ((0.5 - (o.y ?? 0.37)) * w * 16) / 9, 0.95 + (o.side ?? 0)),
    fov: fit(w, d),
    focus: d,
    blur: 12,
    shake: 0.5,
  };
};
/** What you see from under the bed. */
const EYE = v(-0.98, 0.165, 0.95);
/** The note, from the floor below it: a picture `w` metres wide around a spot on the page (0..1 from the left, 0..1 from the top). */
const page = (w: number, x: number, y: number, slant = 0.28): Cam => {
  const spot = NOTE.clone().add(v((0.5 - y) * 0.25, 0, (0.5 - x) * 0.2));
  const d = w * 1.46;
  return {pos: spot.clone().add(v(Math.sin(slant) * d, -Math.cos(slant) * d, 0)), look: spot, fov: fit(w, d), focus: d, blur: 16};
};
/** The hook and the last picture share one camera, so the video closes on itself. */
const across = (k: number): Cam => ({pos: v(lerp(1.74, 1.62, k), 0.6, 1.16), look: v(-0.65, 0.83, 1.16), fov: 58, focus: 1.95, blur: 6, shake: 0.6});
/** The front door, always from the same spot: your height, looking up. */
const doorstep = (t: number, t0: number, t1: number): Cam => ({pos: v(X1 - 0.12, 1.02, lerp(2.5, 2.3, ss(t0, t1, t))), look: v(X1 + 0.02, 1.27, 0), fov: 42, focus: v(X1, 1.5, -0.1), blur: 12, shake: 0.5});
const jolt = (t: number, beats: number[]) => beats.reduce((a, b) => a + hit(b, t, 0.08) * Math.sin((t - b) * 95), 0);

// ---------------------------------------------------------------- you

const HEAD = v(-0.32, 0.235, 0.95);
/** You, flat on your stomach under the bed, looking at `to`. */
const hiding = (to: V3, eyes: Partial<Eyes>, extra: Partial<Pose> = {}, roll = 0): Pose => ({
  at: [-1.31, 0.055, 0.95],
  yaw: 0,
  quat: DOWN,
  lean: -0.05,
  curve: 0.6,
  head: gaze(DOWN, to.clone().sub(HEAD), v(0, Math.cos(roll), Math.sin(roll))),
  foot: [[0.1, 0.36, -0.25], [-0.1, 0.42, -0.22]],
  knee: [0, -1, 1],
  L: {world: true, to: [-0.13, 0.028, 0.79], dir: [1, 0, 0.2], palm: [0, -1, 0], curl: 0.35, pole: [1, 0, -0.4]},
  R: {world: true, to: [-0.13, 0.028, 1.11], dir: [1, 0, -0.2], palm: [0, -1, 0], curl: 0.35, pole: [-1, 0, -0.4]},
  eyes,
  ...extra,
});
/** Both hands pressed over the place a mouth would be. `k` 0 on the floor, 1 clamped. */
const clamped = (k: number, q = 0): Partial<Pose> => {
  const h = (side: number): Hand => ({
    world: true,
    to: [lerp(-0.13, -0.15 + q + 0.011 * (side + 1), k), lerp(0.028, 0.12 - 0.011 * side, k) + 0.05 * Math.sin(k * Math.PI), 0.95 + side * lerp(0.16, 0.082, k)], // one hand over the other
    dir: [lerp(1, 0.16, k), 0.3 * k, -side * lerp(0.2, 1, k)],
    palm: [-k, k - 1, 0],
    curl: [0.4, lerp(0.35, 0.32, k), lerp(0.35, 0.3, k), lerp(0.35, 0.3, k), lerp(0.35, 0.3, k)],
    spread: 0.16,
    pole: [side, 0, -0.5],
  });
  return {L: h(-1), R: h(1)};
};
/** The phone lying in front of you, its light on your face. */
const phoneDown = (s: Stage, t: number, screen: Screen2) => {
  const g = s.phone.group;
  g.visible = true;
  g.up.set(1, 0, 0);
  g.position.set(-0.035, 0.022, 0.95);
  g.lookAt(v(-0.16, 0.4, 0.95));
  draw(s.phone, screen, t);
  s.phone.screen.color.setScalar(1.4);
};
/** The phone up in your own hands. Its top edge sits `top` pixels below the top of the frame. */
const PHONE_EYE = v(-0.48, 0.185, 0.95);
const reading = (s: Stage, t: number, screen: Screen2, fov: number, top: number, rise = 1, red = false) => {
  const drop = 0.215 * Math.tan((fov * Math.PI) / 360) * (1 - top / 960) - 0.0808;
  inHand(s, t, null, PHONE_EYE, v(1, 0.06, 0.95), 0.215, lerp(-0.1, drop, rise), red ? '#ff8a78' : COOL);
  draw(s.phone, screen, t);
};
const listenFov = (t: number) => lerp(43, 40, ss(17, 20.4, t));
const loudFov = (t: number) => lerp(45, 43, ss(26.5, 28.2, t));
const leftFov = (t: number) => lerp(45, 43, ss(44.25, 46.4, t));

// ---------------------------------------------------------------- the one with Dad's voice

/** Feet that land on the beat while the body goes from `a` to `b`. */
const walk = (t: number, beats: number[], a: V3, b: V3, half = 0.085): Pick<Pose, 'at' | 'yaw' | 'foot'> => {
  const d = b.clone().sub(a);
  const step = d.length() / (beats.length - 1);
  const lift = [0, 0];
  const along = [0, 1].map((w) => {
    let p = step * (w - 1);
    beats.forEach((time, i) => {
      if (i % 2 !== w) return;
      const u = clamp((t - time + 0.36) / 0.36);
      p = lerp(p, step * i, ss(0, 1, u));
      lift[w] += 0.075 * Math.sin(u * Math.PI);
    });
    return p;
  });
  const mid = (along[0] + along[1]) / 2;
  const o = a.clone().addScaledVector(d.normalize(), mid);
  return {at: [o.x, 0, o.z], yaw: Math.atan2(d.x, d.z), foot: [[half, lift[0], along[0] - mid], [-half, lift[1], along[1] - mid]]};
};
/** On all fours on top of the bed, right above you. `k` brings him closer to the edge. */
const onBed = (k: number, to: V3, eyes: Partial<Eyes>, roll = 0): Pose => {
  const x = lerp(-1.02, -0.8, k);
  const h = (side: number): Hand => ({world: true, to: [lerp(-0.24, -0.13, k), 0.875, 1.2 - side * 0.3], dir: [1, -0.12, -side * 0.3], palm: [0, -1, 0], curl: [0.3, 0.22, 0.18, 0.2, 0.3], spread: 0.3, pole: [side, 0.75, -0.2]});
  return {
    at: [x, 0, 1.2],
    yaw: Math.PI / 2,
    hip: [0, 1.2, 0],
    lean: lerp(1.38, 1.52, k),
    curve: 0.12,
    head: gaze(yawed(Math.PI / 2), to.clone().sub(v(x + 0.7, 1.38, 1.2)), v(0, Math.cos(roll), Math.sin(roll))),
    foot: [[0.17, 0.86, -0.5], [-0.17, 0.86, -0.42]],
    knee: [0, -1, 1],
    L: h(1),
    R: h(-1),
    eyes: {...COLD, size: 0.18, tall: 1.6, glow: 1.4, ...eyes},
  };
};
/** Moonlight that comes in behind him and a little cold light from below, so that the face on the bed reads. */
const lightHim = (s: Stage, k = 1) => {
  s.spot({from: v(-4.0, 2.35, -1.9), to: v(-0.45, 1.25, 1.2), color: '#9dbcff', power: 150 * k, angle: 0.2, soft: 0.6, beam: 0.12, radius: 5});
  s.spot({from: v(1.35, 0.95, 1.95), to: v(-0.35, 1.36, 1.2), color: '#8fb4ff', power: 5 * k, angle: 0.3, soft: 1, radius: 8});
};
/** Flat on top of the mattress with his head hung over the edge, upside down, looking back underneath. `crown` is how high the top of his head is. */
const over = (crown: number, tilt: number, grip: number): Pose => {
  const h = (side: number): Hand => ({world: true, to: [-0.028, lerp(0.8, 0.505, grip), 0.95 - side * 0.19], dir: [-0.12, -1, -side * 0.08], palm: [-1, 0, 0], curl: [0.3, 0.55, 0.62, 0.66, 0.6], spread: 0.2, pole: [side, 0, -1]});
  return {
    at: [-1.424, crown + 0.334, 0.95],
    yaw: 0,
    quat: DOWN,
    lean: 0,
    head: gaze(DOWN, v(-1, 0.05, 0), v(0, -Math.cos(tilt), Math.sin(tilt))),
    L: h(1),
    R: h(-1),
    eyes: COLD,
  };
};

// ---------------------------------------------------------------- the one with Dad's glasses

/** He was beside you all along: on his side, an arm's length away. `flat` puts him on his stomach, like you. */
const beside = (s: Stage, o: {look: V3; up?: V3; eyes?: Partial<Eyes>; shade?: number; glint?: number; hush?: number; flat?: boolean}) => {
  const f = s.real;
  f.glasses.visible = f.crack.visible = true;
  f.shade(o.shade ?? 1);
  f.glint.color.set('#bcd6ff').multiplyScalar(o.glint ?? 0);
  const side = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(0, 1, 0), v(1, 0, 0), v(0, 0, -1)));
  const q = o.flat ? DOWN : side;
  const c = v(-0.5, o.flat ? 0.215 : 0.17, 1.6);
  const dir = o.look.clone().sub(c).normalize();
  const up = o.up ?? v(0.92, 0.38, 0);
  const hush = o.hush ?? 0;
  const lips = c.clone().addScaledVector(dir, 0.176).addScaledVector(up, -0.075);
  f.pose({
    at: [-2.19, o.flat ? 0.05 : 0.17, 1.6],
    yaw: 0,
    quat: q,
    lean: o.flat ? 0 : 0.1,
    head: gaze(q, dir, up),
    foot: o.flat ? [[0.1, 0.62, -0.3], [-0.1, 0.68, -0.28]] : [[0.08, 0.6, -0.26], [-0.08, 0.66, -0.2]],
    knee: [0, -1, o.flat ? 1 : -0.4],
    R: hush > 0 ? {world: true, to: lips.clone().addScaledVector(up, lerp(-0.34, -0.108, hush)).addScaledVector(dir, 0.012).toArray(), dir: up.toArray(), palm: v().crossVectors(up, dir).toArray(), curl: [1.7, 0.04, 1.5, 1.6, 1.6], spread: 0, pole: [0, -0.3, 1]} : {to: [-0.12, 1.35, 0.2], curl: 0.6},
    L: {to: [0.1, 1.2, 0.3], curl: 0.6},
    eyes: {...COLD, size: 0.2, tall: 1.25, ...o.eyes},
  });
  return c;
};

const waving = (t: number, move: number): Pose => ({
  at: [X1, 0.0, -0.16],
  yaw: 0,
  head: [0, 0.12, 0.08],
  R: {to: [-0.36, 1.56, 0.18], curl: 0.04, spread: 0.2, palm: [0, 0, 1], dir: [0.1 + 0.4 * Math.sin(t * 11) * move, 1, 0.05], pole: [-1, -0.7, 0]},
});

export const SHOTS: Shot[] = [
  {
    // The hook: he is on top of the bed. You are under it. And you are not alone there.
    t0: 0,
    cam: (t) => across(ss(0, 1.3, t)),
    set: (t, s) => {
      const p = night(s, t, {moon: 0, hall: 0, amb: 0.3});
      lightHim(s);
      s.point({at: v(1.0, 1.4, -1.5), color: WARM, power: 0.8});
      s.dad.pose(onBed(0.35 + 0.25 * ss(0, 1.3, t), v(0.7, 0.5, 1.1), {x: 0.3 * Math.sin(t * 2.4), y: -0.25}, 0.22 * ss(0, 1.2, t)));
      s.kid.pose(hiding(v(1.7, 0.45, 1.1), {...FEAR, size: 0.2, y: 0.5 * ss(0.3, 0.5, t)}));
      beside(s, {look: v(1.6, 0.5, 1.2), up: v(0, 1, 0.1), flat: true, shade: 0.03, eyes: {glow: 0.12}, glint: 0.1});
      phoneDown(s, t, 'loud');
      glow(s, v(-0.02, 0.05, 0.95), HEAD, 1.2);
      p.dust(t, v(-0.1, 0, 0.95));
      p.wave(0, v(-0.14, 0.021, 0.95), 0.25 + t * 0.9, '#4aa3ff', 0.8, {n: 6, gap: 0.42, fade: 0.5});
      return {exposure: 1.3, vignette: 0.4};
    },
  },
  {
    // You, holding on.
    t0: 1.25,
    enter: 'push',
    cam: (t) => ({...onFace(lerp(0.52, 0.46, ss(1.25, 2.1, t)), 0.9, {yaw: -0.15, y: 0.3}), shake: 0.8}),
    set: (t, s) => {
      const p = night(s, t, {moon: 0.8, amb: 0.24, hall: 0.4});
      s.kid.pose(hiding(v(1.0, 0.45, 0.7), {...FEAR, x: 0.3 * n1(t * 9, 2), y: 0.6}, {}, 0.06 * n1(t * 7, 4)));
      glow(s, v(-0.02, 0.05, 0.95), HEAD, 1.1);
      p.dust(t, v(-0.05, 0, 0.92));
      return {exposure: 1.25, vignette: 0.45};
    },
  },
  {
    // Once at nine. He wears his glasses.
    t0: 2.1,
    enter: 'whipR',
    cam: (t) => doorstep(t, 2.1, 3.3),
    set: (t, s) => {
      s.room.group.visible = false;
      props(s).outside(t, {open: 1.72, lights: 1, sky: 0.8, trail: 0});
      s.spot({from: v(X1 - 0.5, 2.35, 2.6), to: v(X1, 1.0, -0.2), color: '#ffd9a8', power: 34, angle: 0.62, soft: 0.8, radius: 7});
      s.spot({from: v(X1 + 0.1, 2.5, -1.5), to: v(X1, 0.8, 0.1), color: '#ffbe78', power: 16, angle: 0.8, soft: 0.8, beam: 0.25, radius: 6});
      s.ambient('#ffe6c8', '#7a5a3c', 0.55);
      s.rim('#ffcf98', 0.1);
      s.real.glasses.visible = true;
      s.real.pose({...waving(t, 1), eyes: {happy: 1}});
      return {exposure: 1.15, vignette: 0.35};
    },
  },
  {
    // Once at midnight. Same hand, same place. It does not move.
    t0: 3.3,
    cam: (t) => ({...doorstep(t, 3.3, 4.6), blur: 5}),
    set: (t, s) => {
      s.room.group.visible = false;
      props(s).outside(t, {open: 1.72, lights: 0, sky: 0.34, trail: 1, snow: 1.5});
      s.ambient('#6f8fc4', '#0e1420', 0.16);
      s.spot({from: v(X1 + 0.7, 2.6, -4.2), to: v(X1, 0.7, 0.4), color: '#9dbcff', power: 80, angle: 0.42, soft: 0.6, beam: 0.35, radius: 4});
      s.point({at: v(X1 - 0.5, 1.5, 1.5), color: '#8fb0e8', power: 0.3});
      s.rim('#9dbcff', 0.14);
      s.dad.pose({...waving(0.14, 1), eyes: {...COLD, size: 0.16, open: 1.1, glow: 1.4}, head: [0, 0.12, 0.08 + 0.2 * ss(3.7, 4.5, t)]});
      return {exposure: 1.2, vignette: 0.55, glitch: t < 3.37 ? 0.5 : 0};
    },
  },
  {
    // And you let both of them in.
    t0: 4.6,
    enter: 'push',
    exit: 'whipR',
    cam: (t) => {
      const k = ss(4.6, 6.4, t);
      return {pos: v(X1 + 0.2, lerp(0.62, 0.5, k), lerp(2.35, 2.15, k)), look: v(X1 + 0.02, lerp(0.1, 0.06, k), 0.5), fov: 50, focus: v(X1, 0.05, lerp(0.5, 1.0, k)), blur: 9, shake: 0.5, roll: 0.03};
    },
    set: (t, s) => {
      s.room.group.visible = false;
      const close = ein(5.15, 5.95, t, 2.2);
      props(s).outside(t, {open: 1.72 * (1 - close), lights: 0, sky: 0.34, trail: 1 + ss(4.6, 6.1, t), snow: 1.5});
      s.ambient('#6f8fc4', '#0e1420', 0.22);
      s.spot({from: v(X1 + 0.35, 2.2, -4.4), to: v(X1, 0.1, 1.0), color: '#9dbcff', power: 120, angle: 0.36, soft: 0.6, beam: 0.3, radius: 4});
      s.spot({from: v(X1 - 0.7, 2.3, 2.9), to: v(X1, 0, 0.9), color: '#8fb0e8', power: 14, angle: 0.7, soft: 1, radius: 8});
      s.rim('#9dbcff', 0.1);
      s.dad.pose({...walk(t, [4.62, 5.12, 5.62, 6.12, 6.6], v(X1 - 0.17, 0, 0.1), v(X1 - 0.27, 0, 1.9)), eyes: COLD});
      return {exposure: 1.25, vignette: 0.5};
    },
  },
  {
    // 3:14 AM. One of them is looking for you.
    t0: 6.4,
    enter: 'whipR',
    cam: (t) => {
      const j = jolt(t, steps);
      return {pos: EYE.clone().add(v(0, j * 0.0022, 0)), look: v(0.5, 0.21, lerp(0.02, 1.1, ss(6.35, 8.4, t))), fov: 48, focus: 1.5, blur: 9, roll: j * 0.006, shake: 0.7};
    },
    set: (t, s) => {
      const p = night(s, t, {moon: 0.6});
      p.dust(t, v(-0.4, 0, 0.6), 6.62, 1);
      s.dad.pose({...walk(t, steps, v(0.52, 0, -0.5), v(0.42, 0, 1.3)), eyes: COLD});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // Dad's three rules.
    t0: 8.35,
    enter: 'push',
    cam: (t) => ({...page(lerp(0.3, 0.27, eout(8.35, 10.8, t, 2)), 0.5, 0.72), roll: lerp(0.1, 0.02, eout(8.35, 10.8, t, 2)), shake: 0.5}),
    set: (t, s) => {
      const p = night(s, t, {amb: 0.3});
      p.dust(t, v(-0.35, 0, 0.95));
      glow(s, v(-0.26, 0.09, 0.9), NOTE, 2.2 * (0.88 + 0.12 * n1(t * 9, 3)));
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // Rule one, while his weight comes down on the mattress above it.
    t0: 10.8,
    enter: 'push',
    cam: (t) => ({...page(lerp(0.205, 0.19, ss(10.8, 12.2, t)), 0.45, 0.505), roll: -0.05, shake: 0.8}),
    set: (t, s) => {
      const w = eout(11.5, 11.75, t, 2);
      const p = night(s, t, {amb: 0.2, sag: 0.95 * w + 0.06 * Math.sin((t - 11.6) * 30) * hit(11.6, t, 0.16)});
      p.dust(t, v(-0.34, 0, 0.95), 11.52, 0.4);
      s.spot({from: v(-0.3, 0.1, 0.92), to: NOTE.clone().add(v(0.055, 0, 0)), color: COOL, power: 0.8, angle: 0.31, soft: 0.6, near: 0.02, radius: 6}); // lights rules one and two, and ends above the captions
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // Rule two: the man in the photo wears glasses. The man behind it does not.
    t0: 12.25,
    enter: 'whipL',
    cam: (t) => {
      const k = ss(12.25, 14.5, t);
      const z = eout(13.42, 13.95, t);
      return {pos: v(lerp(0.37, 0.35, k), 0.63, lerp(2.94, 2.84, k)), look: v(lerp(lerp(0.37, 0.39, k), 0.5, z), lerp(0.66, 1.06, z), 0), fov: lerp(56, 40, z), focus: lerp(0.86, 2.95, ss(13.35, 13.6, t)), blur: 24, shake: 0.4};
    },
    set: (t, s) => {
      night(s, t, {moon: 0, amb: 0.2, hall: 1.2});
      s.room.south.visible = false;
      s.room.headboard.visible = false;
      s.room.clock.visible = false;
      s.room.standPhoto.rotation.set(-0.1, 0.1, 0);
      s.room.farDoor.rotation.y = -1.95;
      s.room.farGlow.color.set('#ffbd76').multiplyScalar(0.5);
      glow(s, v(0.5, 0.95, 2.6), v(0.25, 0.6, 2.02), 2.2, '#cfe0ff');
      const turn = ss(13.3, 13.85, t);
      s.spot({from: v(-0.2, 0.9, 1.5), to: v(0.5, 1.5, -0.1), color: '#dbe6ff', power: 7 * turn, angle: 0.35, soft: 1, radius: 8});
      s.dad.pose({at: [0.62, 0, -0.32], yaw: -0.75, lean: 0.36, curve: 0.6, head: [lerp(-0.45, 0.72, turn), lerp(0.4, 0.1, turn), 0.2 * turn], eyes: {...COLD, size: 0.19, glow: 1.5}, R: {to: [-0.2, 0.86, 0.42], curl: 0.3}, L: {to: [0.2, 0.6, 0.2], curl: 0.4}});
      return {exposure: 1.25, vignette: 0.5};
    },
  },
  {
    // Rule three. Look at the handwriting.
    t0: 14.55,
    enter: 'push',
    cam: (t) => ({...page(lerp(0.225, 0.208, ss(14.55, 15.95, t)), 0.5, 0.92, 0.2), roll: 0.03, shake: 0.6}),
    set: (t, s) => {
      const f = [14.98, 15.3].some((x) => t > x && t < x + 0.07) ? 0.2 : 1;
      const p = night(s, t, {amb: 0.2});
      p.dust(t, v(-0.4, 0, 0.95));
      s.spot({from: v(-0.46, 0.1, 0.93), to: NOTE.clone().add(v(-0.09, 0, 0)), color: COOL, power: 0.75 * f, angle: 0.4, soft: 0.9, near: 0.02, radius: 6});
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // You are deaf.
    t0: 15.95,
    cam: (t) => ({...onFace(lerp(0.5, 0.43, eout(15.95, 17, t)), 0.9, {y: 0.36}), shake: 0.4}),
    set: (t, s) => {
      const p = night(s, t, {moon: 0.7, amb: 0.22, hall: 0.5});
      p.dust(t, v(-0.05, 0, 0.92));
      s.kid.pose(hiding(v(1.0, 0.18, 0.95), {size: 0.24, open: 1.08 * blink(t, 16.72), y: -0.1}));
      glow(s, v(-0.02, 0.05, 0.95), HEAD, 1.1);
      return {exposure: 1.25, vignette: 0.55};
    },
  },
  {
    // So the phone listens for you.
    t0: 17.0,
    enter: 'push',
    cam: (t) => ({pos: PHONE_EYE, look: v(1, 0.06, 0.95), fov: listenFov(t), focus: 0.215, blur: 26, shake: 0.25}),
    set: (t, s) => {
      const p = night(s, t, {moon: 0.6});
      reading(s, t, 'listen', listenFov(t), 262, eout(17, 17.35, t));
      s.dad.pose({at: [0.85, 0, 0.75], yaw: -1.5 + 0.2 * Math.sin(t), eyes: COLD});
      p.dust(t, v(-0.1, 0, 0.95));
      return {exposure: 1.2, vignette: 0.4};
    },
  },
  {
    // The phone says that's Dad.
    t0: 20.45,
    enter: 'push',
    cam: (t) => ({pos: PHONE_EYE, look: v(-0.27, 0.153, lerp(0.938, 0.94, ss(20.45, 22.1, t))), fov: lerp(28.5, 25.5, ss(20.45, 22.1, t)), focus: 0.21, blur: 14, shake: 0.12}),
    set: (t, s) => {
      night(s, t, {moon: 0.6});
      reading(s, t, 'listen', listenFov(t), 262);
      return {exposure: 1.2, vignette: 0.4};
    },
  },
  {
    // But he's not wearing glasses. He leans over the shape in your bed.
    t0: 22.1,
    enter: 'whipR',
    cam: (t) => {
      const k = ss(22.1, 24.1, t);
      return {pos: v(-1.72, lerp(1.2, 1.12, k), lerp(0.86, 0.9, k)), look: v(0, lerp(1.38, 1.33, k), 0.95), fov: lerp(49, 42, k), focus: v(lerp(0.1, -0.1, k), 1.5, 0.95), blur: 12, shake: 0.6, roll: -0.03};
    },
    set: (t, s) => {
      night(s, t, {moon: 0, amb: 0.24, hall: 1.2, duvet: 'lie'});
      s.spot({from: v(-1.85, 1.75, 0.1), to: v(-0.1, 1.4, 0.95), color: '#9dbcff', power: 7, angle: 0.42, soft: 1, radius: 8});
      const l = ss(22.25, 23.3, t);
      s.dad.pose({at: [0.32, 0, 0.95], yaw: -Math.PI / 2, lean: lerp(0.3, 0.78, l), curve: 0.6, head: gaze(yawed(-Math.PI / 2), v(-1, lerp(-0.12, -0.34, l), -0.04), v(0, 1, 0.42 * ss(22.9, 23.7, t))), L: {world: true, to: [-0.2, 0.93, 1.32], dir: [-1, -0.2, 0], palm: [0, -1, 0], curl: 0.3}, eyes: {...COLD, size: 0.17, glow: 1.4, y: -0.3, x: 0.2 * Math.sin(t * 3)}});
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // He just found the pillows.
    t0: 24.15,
    enter: 'whipL',
    cam: (t) => ({pos: v(-0.72, lerp(1.62, 1.56, ss(24.15, 25.3, t)), lerp(-1.95, -1.75, ss(24.15, 25.3, t))), look: v(lerp(-0.3, -0.12, ss(24.3, 25.0, t)), 0.98, 1.0), fov: 49, focus: v(-0.6, 0.85, 0.9), blur: 6, shake: 0.8, roll: 0.03}),
    set: (t, s) => {
      const p = night(s, t, {moon: 0.9, amb: 0.34, duvet: 'lie', hall: 0.9});
      const off = ein(24.4, 24.66, t, 1.8);
      const d = s.room.duvets.lie;
      d.position.set(2.3 * off, 0.25 * Math.sin(off * Math.PI), -1.1 * off);
      d.scale.setScalar(1 - 0.35 * off);
      d.visible = off < 1;
      p.pillow(0, v(-0.62, 0.875, 0.74), [0, 1.5, 0]);
      p.pillow(1, v(-0.66, 0.875, 1.3), [0, 1.62, 0.05]);
      const h = (z: number): Hand => ({world: true, to: [lerp(-0.3, 0.76, off), lerp(0.95, 1.15, off), lerp(z, z - 0.95, off)], dir: [-0.8, -0.4, 0.2], palm: [0, -1, 0], curl: 0.9});
      const see = ss(24.72, 25.0, t);
      s.dad.pose({at: [0.33, 0, lerp(0.95, 0.72, off)], yaw: lerp(-1.75, -2.1, off), lean: lerp(0.55, 0.2, off), curve: 0.5, head: [lerp(0.1, 0.35, see), lerp(0.55, 0.42, see), 0.28 * see], L: h(1.05), R: h(1.4), eyes: {...COLD, size: 0.18, glow: 1.4, y: -0.3}});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // One of them lands in front of your face.
    t0: 25.3,
    enter: 'push',
    cam: (t) => {
      const j = hit(pillow, t, 0.1) * Math.sin((t - pillow) * 80);
      return {pos: EYE.clone().add(v(0.05, 0.02 + j * 0.004, 0)), look: v(0.5, 0.2, 1.0), fov: 50, focus: lerp(1.2, 1.05, ss(25.3, 25.7, t)), blur: 9, roll: 0.012 * j, shake: 0.7};
    },
    set: (t, s) => {
      const p = night(s, t, {moon: 0.6});
      const fall = clamp((t - (pillow - 0.3)) / 0.3);
      const bounce = 0.05 * Math.sin(clamp((t - pillow) / 0.26) * Math.PI);
      p.pillow(0, v(0.2, t < pillow ? 0.075 + 1.05 * (1 - fall * fall) : 0.075 + bounce, 1.0), [0.5 * (1 - fall) + 0.04, 1.2 + 0.5 * (1 - fall), 0.7 * (1 - fall) - 0.05], t < pillow ? 1 : 1 - 0.34 * hit(pillow, t, 0.07));
      p.dust(t, v(0.1, 0, 0.95), pillow, 0.9);
      glow(s, v(-0.5, 0.12, 0.9), v(0.2, 0.05, 1.0), 2.4);
      s.dad.pose({at: [0.66, 0, 0.74], yaw: -1.3, lean: 0.3, foot: [[0.09, 0, 0.04], [-0.09, 0, -0.06]], eyes: COLD});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // That breathing is you.
    t0: 26.5,
    enter: 'push',
    cam: (t) => ({pos: PHONE_EYE, look: v(1, 0.06, 0.95), fov: loudFov(t), focus: 0.215, blur: 26, shake: 0.4}),
    set: (t, s) => {
      const p = night(s, t, {moon: 0.6});
      reading(s, t, 'loud', loudFov(t), 285, eout(26.5, 26.75, t), true);
      p.pillow(0, v(0.2, 0.075, 1.0), [0.04, 1.2, -0.05]);
      s.dad.pose({...walk(t, [26.7, 27.3, 27.9, 28.5], v(0.62, 0, 0.72), v(0.62, 0, -0.6)), eyes: COLD});
      p.dust(t, v(-0.1, 0, 0.95));
      return {exposure: 1.2, vignette: 0.4};
    },
  },
  {
    // The feet were leaving. Then they stop.
    t0: 28.25,
    enter: 'whipL',
    cam: (t) => ({pos: v(-0.72, 0.12, lerp(0.86, 0.82, ss(28.25, 29.9, t))), look: v(0.62, lerp(0.17, 0.15, ss(28.25, 29.9, t)), lerp(0.36, 0.4, ss(28.25, 29.9, t))), fov: lerp(46, 34, eout(28.95, 29.6, t)), focus: v(0.6, 0.05, 0.36), blur: 10, shake: 0.5}),
    set: (t, s) => {
      const p = night(s, t, {moon: 0.6});
      p.pillow(0, v(0.2, 0.075, 1.0), [0.04, 1.2, -0.05]);
      p.wave(0, v(-0.14, 0.021, 0.95), (t - 28.0) * 1.1, '#ff5a48', 0.8, {n: 3, gap: 0.45, fade: 0.8});
      const k = ss(29.12, 29.62, t);
      const w = walk(t, [27.9, 28.42], v(0.62, 0, 0.72), v(0.6, 0, 0.36));
      const tw = Math.sin(clamp((t - 29.12) / 0.5) * Math.PI) * 0.035;
      const [f0, f1] = w.foot!;
      s.dad.pose({...w, yaw: lerp(w.yaw, w.yaw + 1.62, k), foot: [[f0[0], f0[1] + tw, lerp(f0[2], 0.02, k)], [f1[0], f1[1] + 0.4 * tw, lerp(f1[2], -0.02, k)]], eyes: COLD});
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // Hold your breath.
    t0: 29.95,
    enter: 'push',
    cam: (t) => ({...onFace(lerp(0.5, 0.42, eout(29.95, 30.6, t)), 0.9, {y: 0.37}), shake: 0.7, roll: 0.03}),
    set: (t, s) => {
      const out = 1 - ss(HOLD - 0.06, HOLD + 0.08, t);
      const p = night(s, t, {moon: 0.9, amb: 0.24, hall: 0.8});
      p.dust(t, v(-0.05, 0, 0.92));
      s.kid.pose(hiding(v(1.0, 0.36, 0.8), {...FEAR, y: 0.35, x: 0.2, open: 1.25}, clamped(eout(HOLD - 0.22, HOLD, t)), 0.05));
      glow(s, v(-0.02, 0.05, 0.95), HEAD, 0.35 + 0.8 * out);
      return {exposure: 1.25, vignette: 0.55};
    },
  },
  {
    // He's listening. Toes at the edge of the bed.
    t0: 31.45,
    cam: (t) => ({pos: v(lerp(-0.86, -0.74, ss(31.45, 33.9, t)), 0.1, 0.97), look: v(0.3, lerp(0.1, 0.08, ss(31.45, 33.9, t)), 0.95), fov: lerp(50, 45, ss(31.45, 33.9, t)), focus: v(0.18, 0.04, 0.95), blur: 11, shake: 0.35}),
    set: (t, s) => {
      const p = night(s, t, {moon: 0.4, amb: 0.2, hall: 1.2});
      p.dust(t, v(-0.2, 0, 0.95));
      s.dad.pose({...walk(t, [31.0, 31.62, 32.1], v(0.62, 0, 0.93), v(0.2, 0, 0.95)), eyes: COLD});
      return {exposure: 1.3, vignette: 0.55};
    },
  },
  {
    // The feet leave the floor. The slats bend. Fingers come over the edge.
    t0: 33.9,
    cam: (t) => {
      const z = ss(35.0, 35.5, t);
      const j = hit(34.3, t, 0.08) * Math.sin((t - 34.3) * 90) + hit(34.72, t, 0.08) * Math.sin((t - 34.72) * 90);
      return {pos: v(-1.14, 0.07 + 0.0015 * j, 1.0), look: v(lerp(0.2, -0.04, z), lerp(0.22, 0.36, z), lerp(0.95, 1.12, z)), fov: lerp(58, 34, z), focus: v(0, 0.2, 0.95), blur: 9, shake: 0.4, roll: 0.005 * j};
    },
    set: (t, s) => {
      const a = ss(34.0, 34.36, t);
      const b = ss(34.42, 34.78, t);
      const p = night(s, t, {moon: 0.4, amb: 0.26, hall: 1.2, sag: 0.5 * eout(34.28, 34.42, t) + 0.5 * eout(34.7, 34.86, t) + 0.05 * Math.sin(t * 34) * (hit(34.3, t, 0.14) + hit(34.72, t, 0.2))});
      p.dust(t, v(-0.35, 0, 0.95), 34.3, 0.9);
      s.spot({from: v(-0.75, 0.03, 0.55), to: v(-0.45, 0.44, 1.05), color: COOL, power: 0.5, angle: 0.9, soft: 1, near: 0.02, radius: 6});
      const up = (k: number, x: number): P3 => [x, 0.95 * k, 0.34 * k * k];
      if (b < 1) s.dad.pose({at: [0.2, 0, 0.95], yaw: -Math.PI / 2, hip: [0, 0.98 + 0.4 * b, 0.2 * b], lean: 0.6, foot: [up(a, 0.085), up(b, -0.085)], eyes: COLD});
      else s.dad.pose(over(0.6, 0, eout(34.92, 35.1, t, 2)));
      return {exposure: 1.35, vignette: 0.5};
    },
  },
  {
    // Not yet.
    t0: 35.85,
    enter: 'push',
    cam: (t) => ({...onFace(lerp(0.4, 0.35, ss(35.85, 37.9, t)), 0.7, {y: 0.38, yaw: -0.1}), shake: 0.5, roll: -0.03}),
    set: (t, s) => {
      const q = n1(t * 26, 9);
      const p = night(s, t, {moon: 0.9, amb: 0.22, hall: 0.9, sag: 1});
      p.dust(t, v(-0.05, 0, 0.92), 35.7, 0.5);
      s.kid.pose(hiding(v(1.0, 0.34, 0.95), {...FEAR, size: 0.13, x: 0.05 + 0.05 * q, y: lerp(0.1, 0.6, ss(36.7, 36.95, t)) + 0.04 * q, open: 1.25}, clamped(1, 0.002 * q), 0.02 * q));
      glow(s, v(-0.02, 0.05, 0.95), HEAD, 0.38);
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // His head comes down from above, upside down, and stops just before his eyes do.
    t0: 37.9,
    cam: (t) => ({pos: EYE, look: v(0.1, lerp(0.24, 0.255, ss(38, 40.5, t)), 0.95), fov: lerp(48, 42, ss(38, 41, t)), focus: v(0.02, 0.36, 0.95), blur: 10, shake: 0.25}),
    set: (t, s) => {
      const p = night(s, t, {moon: 0.4, amb: 0.24, hall: 1.2, sag: 1});
      p.dust(t, v(-0.3, 0, 0.95), 38.1, 0.7);
      glow(s, v(-0.32, 0.04, 1.2), v(0.06, 0.42, 0.95), 1.5);
      const y = lerp(0.53, 0.32, eout(38.0, 39.5, t, 2.4)) + 0.2 * ein(40.75, 41.15, t, 2);
      s.dad.pose(over(y, 0.22 * ss(39.6, 40.3, t) - 0.1, 1));
      return {exposure: 1.35, vignette: 0.55};
    },
  },
  {
    // He's gone.
    t0: 41.2,
    enter: 'whipL',
    cam: (t) => ({pos: v(-0.16, 0.16, 0.95), look: v(0.86, lerp(0.5, 0.42, ss(41.2, 43.6, t)), -2.1), fov: lerp(52, 44, ss(41.2, 44, t)), focus: v(0.9, 0.5, -1.9), blur: 8, shake: 0.5}),
    set: (t, s) => {
      const open = 1 - ein(shut - 0.55, shut, t, 1.6);
      const p = night(s, t, {moon: 0.55, amb: 0.2, door: open, hall: 0.42});
      p.dust(t, v(-0.1, 0, 0.4));
      s.room.farDoor.rotation.y = -1.95;
      s.room.farGlow.color.set('#ffbd76').multiplyScalar(0.5);
      if (open > 0.25) s.dad.pose({...walk(t, [41.2, ...leave], v(0.55, 0, -0.2), v(1.0, 0, -2.75)), eyes: COLD});
      if (open < 0.02) s.room.leak(new THREE.Color(WARM).multiplyScalar(1.6 * (1 - ss(43.5, 43.9, t))));
      return {exposure: 1.25, vignette: 0.5};
    },
  },
  {
    // But the phone still hears breathing.
    t0: 44.25,
    enter: 'push',
    cam: (t) => ({pos: PHONE_EYE, look: v(1, 0.06, 0.95), fov: leftFov(t), focus: 0.215, blur: 26, shake: 0.3}),
    set: (t, s) => {
      const p = night(s, t, {moon: 0.5, amb: 0.14, door: 0});
      reading(s, t, 'left', leftFov(t), 345, eout(44.25, 44.6, t), t > 45.35);
      p.dust(t, v(-0.1, 0, 0.95));
      return {exposure: 1.2, vignette: 0.45};
    },
  },
  {
    // And you're still holding yours.
    t0: 46.45,
    enter: 'push',
    cam: (t) => ({pos: v(1.55, 0.22, 1.25), look: v(-0.2, 0.16, 1.25), fov: lerp(fit(1.06, 1.7), fit(0.96, 1.7), ss(46.45, 48.2, t)), focus: 1.72, blur: 8, shake: 0.4}),
    set: (t, s) => {
      const p = night(s, t, {moon: 0.6, amb: 0.55, door: 0});
      const side = ss(47.35, 47.6, t);
      p.dust(t, v(-0.05, 0, 1.1), 1e9, 0.8);
      s.kid.pose(hiding(v(1.0, 0.24, 0.95), {...FEAR, size: 0.16, open: 1.2, x: lerp(0.1, -0.85, side), y: 0.05}, clamped(1), 0.03));
      glow(s, v(0.0, 0.05, 0.9), HEAD, 1.3);
      beside(s, {look: v(0.6, 0.2, 1.3), shade: 0.05, eyes: {glow: 0.6 * ss(47.0, 47.9, t), size: 0.17}, glint: 0.5 * ss(46.8, 47.8, t)});
      return {exposure: 1.75, vignette: 0.4};
    },
  },
  {
    // Turn your head. Slowly.
    t0: 48.25,
    cam: (t) => {
      const k = ss(48.3, 49.95, t);
      const a = lerp(0.2, 1.83, k);
      const e = v(-0.3, 0.2, 0.86);
      return {pos: e, look: e.clone().add(v(Math.cos(a), lerp(-0.12, -0.12, k), Math.sin(a))), fov: lerp(fit(0.47, 0.64), fit(0.36, 0.64), ss(50.3, 52.3, t)), focus: lerp(1.0, 0.62, k), blur: 11, shake: 0.35};
    },
    set: (t, s) => {
      const p = night(s, t, {moon: 0.35, amb: 0.08, door: 0});
      const c = beside(s, {look: v(-0.3, 0.2, 0.86), eyes: {open: 1.05 * ss(50.12, 50.2, t), size: 0.17, tall: 1.3}, glint: 0.9 * ss(49.4, 49.75, t)});
      const a = lerp(0.2, 1.83, ss(48.5, 50.15, t));
      s.spot({from: v(-0.24, 0.07, 1.0), to: v(-0.24 + Math.cos(a), 0.22, 1.0 + Math.sin(a)), color: COOL, power: lerp(6, 0.5, ss(48.9, 49.7, t)), angle: 0.62, soft: 1, near: 0.02, radius: 6});
      p.dust(t, v(c.x + 0.1, 0, 1.2), 1e9, 0.6);
      return {exposure: lerp(1.9, 1.25, ss(48.9, 49.7, t)), vignette: 0.6};
    },
  },
  {
    // It's me, buddy.
    t0: 52.3,
    enter: 'push',
    cam: (t) => ({pos: v(-0.3, 0.22, 0.86), look: v(-0.44, lerp(0.09, 0.1, ss(52.3, 53.7, t)), 1.6), fov: lerp(62, 58, ss(52.3, 53.7, t)), focus: lerp(0.62, 0.215, ss(52.35, 52.5, t)), blur: 9, shake: 0.3}),
    set: (t, s) => {
      const p = night(s, t, {moon: 0.35, amb: 0.08, door: 0});
      const e = v(-0.3, 0.22, 0.86);
      beside(s, {look: e, eyes: {size: 0.17, tall: 1.3}, glint: 1});
      inHand(s, t, null, e, v(-0.44, 0.1, 1.6), 0.215, lerp(-0.12, -0.068, eout(52.3, 52.6, t)));
      s.phone.hands.visible = false;
      draw(s.phone, 'whisper', t);
      s.spot({from: v(-0.34, 0.1, 1.1), to: v(-0.5, 0.18, 1.6), color: COOL, power: 0.36, angle: 0.8, soft: 1, near: 0.02, radius: 6});
      p.dust(t, v(-0.45, 0, 1.3), 1e9, 0.4);
      return {exposure: 1.2, vignette: 0.5};
    },
  },
  {
    // You gasp.
    t0: GASP - 0.03,
    enter: 'push',
    cam: (t) => ({...onFace(lerp(0.4, 0.62, eout(GASP, GASP + 0.45, t)), 0.8, {y: 0.4, yaw: -0.12}), shake: 1.6, roll: 0.05}),
    set: (t, s) => {
      const k = eout(GASP, GASP + 0.12, t);
      const p = night(s, t, {moon: 0.6, amb: 0.22, door: 0});
      s.kid.pose(hiding(v(0.8, 0.22, 0.85), {size: lerp(0.13, 0.24, k), open: 1.3}, clamped(1 - k), 0.04));
      glow(s, v(-0.02, 0.06, 0.95), HEAD, 1.2);
      p.wave(0, v(-0.14, 0.021, 0.95), (t - GASP) * 2.6, '#4aa3ff', 2.4, {n: 4, gap: 0.13, fade: 0.4});
      p.wave(1, v(-0.14, 0.1, 0.95), (t - GASP) * 2.2, '#4aa3ff', 1, {n: 3, gap: 0.16, fade: 0.6});
      p.dust(t, v(0, 0, 0.92));
      return {exposure: 1.25, vignette: 0.45};
    },
  },
  {
    // The other one heard it.
    t0: 54.5,
    enter: 'whipL',
    cam: (t) => ({pos: v(1.26, 0.5, lerp(-2.7, -2.95, ss(54.5, 56.4, t))), look: v(0.96, lerp(0.92, 1.06, ss(54.8, 55.8, t)), -6), fov: lerp(52, 46, ss(55.1, 56.4, t)), focus: v(0.95, 1.2, -5.8), blur: 7, shake: 0.6}),
    set: (t, s) => {
      const {room} = s;
      const p = props(s);
      s.ambient('#5f79a8', '#0b0e14', 0.2);
      room.farDoor.rotation.y = -1.95;
      room.farGlow.color.set('#ffbd76').multiplyScalar(0.5);
      s.spot({from: v(0.95, 1.9, -10.5), to: v(0.85, 0.7, -4.6), color: '#ffb873', power: 80, angle: 0.36, soft: 0.6, beam: 0.22, radius: 5});
      s.point({at: v(1.3, 0.6, -3.4), color: '#9dbcff', power: 0.16});
      s.rim('#ffb873', 0.14);
      p.wave(0, v(0.9, 0.022, -2.3), (t - 54.45) * 5.2, '#4aa3ff', 2.4, {n: 4, gap: 0.3, fade: 0.12});
      const w = walk(t, [54.15, 54.62], v(0.95, 0, -5.4), v(0.95, 0, -5.8));
      const h = ss(55.25, 55.62, t);
      const b = ss(55.55, 56.2, t);
      s.dad.pose({...w, yaw: w.yaw - 1.6 * b, head: [-(1.4 * h) + 0.1 * b, 0.02, 0.16 * h], eyes: {...COLD, size: 0.22, glow: 1.6}});
      return {exposure: 1.2, vignette: 0.5};
    },
  },
  {
    // He comes back.
    t0: 56.45,
    enter: 'whipR',
    cam: (t) => {
      const j = jolt(t, back);
      return {pos: v(-0.46, 0.185 + 0.0025 * j, 0.95), look: v(0.72, 0.09, -0.9), fov: 47, focus: 0.215, blur: 16, shake: 0.9, roll: 0.01 * j};
    },
    set: (t, s) => {
      const p = night(s, t, {moon: 0.5, amb: 0.14, door: eout(56.48, 56.66, t), hall: 1.3});
      s.dad.pose({...walk(t, back, v(1.0, 0, -2.3), v(0.42, 0, 0.3)), lean: 0.3, eyes: COLD});
      inHand(s, t, null, v(-0.46, 0.185, 0.95), v(0.72, 0.09, -0.9), 0.215, -0.03);
      draw(s.phone, 'both', t);
      p.dust(t, v(-0.2, 0, 0.6), 56.6, 0.8);
      return {exposure: 1.2, vignette: 0.4};
    },
  },
  {
    // One has Dad's glasses.
    t0: 57.95,
    enter: 'whipR',
    cam: (t, s) => ({...s.inFront(s.real, 0.62, -0.08, 0.2), fov: lerp(fit(0.52, 0.62), fit(0.42, 0.62), ss(57.95, 59.7, t)), focus: 0.6, blur: 9, shake: 0.5, roll: 0.95}),
    set: (t, s) => {
      const p = night(s, t, {moon: 0.35, amb: 0.1, hall: 0.6});
      const c = beside(s, {look: v(-0.3, 0.24, 1.0), hush: 1, eyes: {size: 0.19, tall: 1.2, open: 1.05 * blink(t, 58.9), x: 0.1 * n1(t * 2, 4)}, glint: 0.9});
      s.spot({from: v(-0.34, 0.1, 1.12), to: c, color: COOL, power: 0.4, angle: 0.8, soft: 1, near: 0.02, radius: 6});
      p.dust(t, v(-0.45, 0, 1.3), 1e9, 0.4);
      return {exposure: 1.2, vignette: 0.5};
    },
  },
  {
    // One has Dad's voice.
    t0: 59.7,
    enter: 'whipL',
    cam: (t) => ({pos: v(lerp(0.95, 0.72, ss(59.7, 61.4, t)), lerp(0.86, 0.92, ss(59.7, 61.4, t)), 1.42), look: v(-0.35, lerp(1.16, 1.2, ss(59.7, 61.4, t)), 1.2), fov: 44, focus: v(-0.24, 1.36, 1.2), blur: 9, shake: 0.6, roll: -0.03}),
    set: (t, s) => {
      night(s, t, {moon: 0, amb: 0.26, hall: 1});
      lightHim(s, 1.1);
      s.dad.pose(onBed(lerp(0, 1, ss(59.7, 61.3, t)), v(0.72, 0.86, 1.36), {x: 0}, 0.1 + 0.3 * ss(60.2, 61.2, t)));
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // Which one is Dad?
    t0: 61.4,
    enter: 'push',
    cam: (t) => across(1 - ss(61.4, END, t)),
    set: (t, s) => {
      const p = night(s, t, {moon: 0, hall: 0, amb: 0.3});
      const stare = t > 65.3;
      const eye = v(1.7, 0.6, 1.16);
      lightHim(s);
      s.point({at: v(1.0, 1.4, -1.5), color: WARM, power: 0.8});
      s.dad.pose(onBed(0.5, stare ? eye : v(0.3, 0.2, 1.05), {size: stare ? 0.22 : 0.18}, stare ? 0 : 0.2));
      const look = Math.sign(Math.sin((t - 61.4) * 2.3));
      s.kid.pose(hiding(v(1.7, 0.45, 1.1), {...FEAR, size: 0.2, open: 1.16 * blink(t, 63.9), x: stare ? 0 : 0.8 * look, y: stare ? 0 : -0.35 * look}));
      // three blinks: the code for HIDE
      beside(s, {look: stare ? eye : v(0.5, 0.26, 0.85), up: v(0, 1, stare ? 0 : 0.25), flat: true, eyes: {size: stare ? 0.24 : 0.2, tall: 1.2, open: 1.05 * blink(t, 62.5, 62.95, 63.4), glow: 1.1}, glint: 0.9});
      phoneDown(s, t, 'both');
      glow(s, v(0.02, 0.05, 1.08), v(-0.4, 0.2, 1.22), 1.8);
      p.dust(t, v(-0.1, 0, 0.95));
      return {exposure: 1.3, vignette: 0.4};
    },
  },
];

/** The cover picture. */
export const COVER: Shot = {t0: 0, cam: () => across(0.5), set: (_, s) => ({...SHOTS[SHOTS.length - 1].set(64.5, s), exposure: 2.4})}; // brighter: it is seen small
