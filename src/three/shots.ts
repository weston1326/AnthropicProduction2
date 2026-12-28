import * as THREE from 'three';
import {at, black, buzz, flicks, night, steps, until} from '../timeline';
import type {Eyes, Hand, Pose} from './figure';
import type {Screen} from './phone';
import {BED, DOOR, HALL_END, LAMP, SWITCH} from './room';
import type {Cam, Shot, Stage} from './stage';
import {clamp, ein, eout, hit, lerp, mix, n1, ss, v, V3} from './util';
import {X0} from './xmas';

export const lit = (t: number, windows: number[][]) => windows.some(([a, b]) => t >= a && t < b);
export const blink = (t: number, ...times: number[]) => 1 - Math.max(0, ...times.map((b) => Math.max(0, 1 - Math.abs(t - b) / 0.085)));
export const face = (from: V3, to: V3) => Math.atan2(to.x - from.x, to.z - from.z);
/** Camera jolts, one per footstep, harder as they come closer. */
const thump = (t: number) => steps.reduce((a, s, i) => a + hit(s, t, 0.09) * Math.sin((t - s) * 95) * (0.35 + i * 0.16), 0);
export const FEAR: Partial<Eyes> = {size: 0.15, open: 1.16};
export const COLD: Partial<Eyes> = {size: 0.13, tall: 1.9};

// ---------------------------------------------------------------- lighting

/** Cosy evening: ceiling lamp, a warm bedside bounce, hall light through the open door. */
const evening = (s: Stage, on = 1, beam = 0.35, fill: [V3, V3] = [v(0.5, 2.0, 2.1), v(-0.45, 1.0, 0.5)]) => {
  const {room} = s;
  room.door.rotation.y = 1.98;
  room.lampBulb.color.set('#ffe2b0').multiplyScalar(0.05 + 9 * on);
  room.lights.level(0.9);
  s.spot({from: v(LAMP.x, LAMP.y - 0.02, LAMP.z), to: v(LAMP.x, 0, LAMP.z), color: '#ffe2b8', power: 36 * on, angle: 1.34, soft: 0.5, near: 0.12, radius: 7});
  s.spot({from: fill[0], to: fill[1], color: '#ffe3c4', power: 20 * (0.03 + 0.97 * on), angle: 0.8, soft: 1, radius: 10});
  s.spot({from: v(1.02, 2.35, -4.4), to: v(0.95, 0.75, -1.6), color: '#ffdcae', power: 46, angle: 0.5, soft: 0.8, beam, radius: 6});
  s.ambient('#fff0df', '#94704c', 0.12 + 1.15 * on);
  s.point({at: v(-1.5, 1.7, -1.3), color: '#ffc58e', power: 2.6 * on});
  s.rim('#ffcf98', 0.1);
};

const morning = (s: Stage, drained = 0) => {
  s.room.group.visible = false;
  s.xmas.group.visible = true;
  s.xmas.lights.level(1);
  s.spot({from: v(X0 - 1.9, 2.5, 3.2), to: v(X0 + 0.1, 0.5, 0.2), color: '#fff1dc', power: 34, angle: 0.62, soft: 0.8, beam: 0.3, radius: 7});
  s.spot({from: v(X0 - 2.2, 0.5, -0.5), to: v(X0 + 0.3, 0.7, 0.2), color: '#ff9a4c', power: 6, angle: 0.9, soft: 1, radius: 8});
  s.point({at: v(X0 + 1.0, 1.4, -0.6), color: '#ffc47c', power: 3});
  s.ambient('#fff0dc', '#a07850', 0.85 * (1 - 0.6 * drained));
  s.rim('#ffdcae', 0.12);
};

/** 3 AM: moon through the window, a warm line under the door. */
export const dark = (s: Stage, o: {moon?: number; leak?: number; amb?: number} = {}) => {
  const {room} = s;
  s.ambient('#6f8fc4', '#141a26', o.amb ?? 0.34);
  s.spot({from: v(-4.6, 2.9, -1.0), to: v(-0.2, 0.35, 0.5), color: '#9dbcff', power: 60 * (o.moon ?? 1), angle: 0.34, soft: 0.5, beam: 0.35 * (o.moon ?? 1), radius: 5});
  room.leak(new THREE.Color('#ffb56b').multiplyScalar(0.55 * (o.leak ?? 1)));
  room.setClock('3:14', true);
  s.rim('#7fa4e8', 0.07);
};

// ---------------------------------------------------------------- the kid in bed, and the phone

const PILLOW = v(BED.x + 0.02, 0.6, 1.3);
const bedQuat = (prop: number) => {
  const up = v(0, Math.sin(prop), Math.cos(prop));
  const front = v(0, Math.cos(prop), -Math.sin(prop));
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(-1, 0, 0), up, front));
};
export const inBed = (extra: Partial<Pose> = {}, prop = 0.44): Pose => ({
  at: [PILLOW.x, PILLOW.y, PILLOW.z],
  yaw: 0,
  quat: bedQuat(prop),
  hip: [0, 0, 0],
  curve: 0,
  foot: [[0.08, -0.5, 0.0], [-0.08, -0.5, 0.0]],
  knee: [0, 0, 1],
  head: [0, 0.62, 0],
  ...extra,
});
const PHONE = v(BED.x + 0.03, 1.0, 1.37);
/** The kid holding the phone up in bed, lit by it. */
const reading = (s: Stage, t: number, eyes: Partial<Eyes>, glow = 1, head: [number, number, number] = [0, 0.66, 0], screen: 'chat' | 'live' | 'steps' | null = 'live') => {
  const p = PHONE.clone().add(v(n1(t * 0.7, 21) * 0.006, n1(t * 0.6, 22) * 0.006, 0));
  const eye = v(BED.x + 0.02, 0.86, 1.72);
  s.phone.group.position.copy(p);
  s.phone.group.lookAt(eye);
  if (screen) {
    s.phone.group.visible = true;
    s.phone.draw(screen, t);
  }
  s.phone.screen.color.setScalar(1.5 * glow);
  s.room.wear('lie');
  // without a screen this is a close-up: the camera sits where the phone would be, so the hands stay low
  const grip = (side: number): Hand => screen === null ? {world: true, to: [-0.62 + side * 0.2, 0.74, 1.5], curl: 0.6, dir: [0, 0.2, -0.9], palm: [0, -1, 0]} : ({world: true, to: [p.x + side * 0.052, p.y - 0.085, p.z - 0.028], dir: [-side * 0.25, 0.95, 0.12], palm: [-side * 0.35, 0.1, 1], curl: [0.5, 0.35, 0.35, 0.35, 0.4], pole: [side * -0.8, -0.2, 0.1]});
  s.kid.pose(inBed({head, L: grip(-1), R: grip(1), eyes}));
  const n = eye.clone().sub(p).normalize();
  s.spot({from: p.clone().addScaledVector(n, 0.03), to: eye, color: '#a9cbff', power: 0.2 * glow, angle: 1.15, soft: 0.9, near: 0.02, radius: 6, size: 1024});
};

/** Looking down at the phone in your own hands. No screen name: the caller draws it. */
export const inHand = (s: Stage, t: number, screen: Screen | null, eye: V3, to: V3, dist: number, drop = 0, tint = '#a9cbff') => {
  const f = to.clone().sub(eye).normalize();
  const right = v().crossVectors(f, v(0, 1, 0)).normalize();
  const up = v().crossVectors(right, f);
  const p = eye.clone().addScaledVector(f, dist).addScaledVector(up, drop + n1(t * 0.8, 31) * 0.0016).addScaledVector(right, n1(t * 0.7, 32) * 0.0016);
  const g = s.phone.group;
  g.visible = true;
  g.position.copy(p);
  g.up.copy(up);
  g.lookAt(eye.clone().addScaledVector(up, 0.012));
  g.rotateZ(n1(t * 0.5, 33) * 0.012);
  s.phone.hands.visible = true;
  if (screen) s.phone.draw(screen, t);
  s.phone.screen.color.setScalar(1.25);
  s.point({at: p.clone().addScaledVector(f, -0.09), color: tint, power: 0.012});
};
export const povEye = v(BED.x + 0.02, 1.0, 1.72);
export const povDoor = v(0.72, 0.62, -2.25);
const pov = (t: number, near: number, focusDoor = 0): Cam => {
  const f = povDoor.clone().sub(povEye).normalize();
  return {pos: povEye.clone().add(v(0, thump(t) * 0.0016, 0)), look: povDoor, fov: near, focus: lerp(0.2, 3.9, focusDoor), blur: 40, shake: 0.12, roll: thump(t) * 0.006};
};

const sit = (extra: Partial<Pose> = {}): Pose => ({
  at: [-0.62, 0.56, 0.9],
  yaw: 0,
  hip: [0, 0.08, 0],
  lean: 0.12,
  curve: 0.5,
  foot: [[-0.1, 0, 0.24], [0.1, 0, 0.3]],
  knee: [0, 0.35, 0.6],
  L: {to: [0.17, 0.1, 0.22], curl: 0.5},
  R: {to: [-0.17, 0.1, 0.22], curl: 0.5},
  ...extra,
});

/** Standing over someone: arms hanging, head tipped. */
export const loom = (from: V3, to: V3, lean: number, head: [number, number, number], eyes: Partial<Eyes>, extra: Partial<Pose> = {}): Pose => ({at: [from.x, 0, from.z], yaw: face(from, to), lean, curve: 0.7, head, eyes, ...extra});

/** One walking cycle whose feet land on the step times. */
const stride = (t: number, z0: number, z1: number, lead: number, x: number, half: number) => {
  const k = (n: number) => lerp(z0, z1, n / (steps.length - 1));
  const foot = (which: number): [number, number, number] => {
    let z = k(which - 1);
    let y = 0;
    steps.forEach((s, i) => {
      if (i % 2 !== which) return;
      const u = clamp((t + lead - (s - 0.42)) / 0.42);
      z = lerp(z, k(i), ss(0, 1, u));
      y += Math.sin(u * Math.PI) * 0.09;
    });
    return [which ? half : -half, y, z];
  };
  const f = [foot(0), foot(1)];
  return {f, z: (f[0][2] + f[1][2]) / 2, x};
};

export const SHOTS: Shot[] = [
  {
    // The hook: he cannot hear that someone tall is already standing in the doorway.
    t0: 0,
    cam: (t) => {
      const k = eout(0, 1.6, t, 2.2);
      return {pos: v(lerp(-0.99, -0.9, k), 1.17, lerp(2.46, 2.12, k)), look: v(-0.33, 1.13, 0.2), fov: 44, focus: mix(v(-0.62, 1.16, 1.05), v(1, 1.4, -2.35), ss(0.98, 1.22, t)), blur: 24, roll: -0.015};
    },
    set: (t, s) => {
      evening(s, 1, 0.08);
      s.room.south.visible = false;
      s.room.headboard.visible = false;
      s.kid.pose(sit({yaw: -0.18, head: [0.02 + n1(t * 1.2, 8) * 0.03, 0.02, 0.05], eyes: {open: blink(t, 0.95), x: 0.1 * n1(t * 1.5, 9), size: 0.33}}));
      s.dad.glasses.visible = true;
      s.dad.shade(0.05);
      s.dad.pose({at: [1.0, 0, lerp(-2.6, -2.38, ss(0.3, 1.5, t))], yaw: -0.3, head: [-0.1, 0.12, 0.12 * ss(0.9, 1.5, t)], eyes: {size: 0.27, glow: 1.3}});
      return {exposure: 1.2, vignette: 0.32};
    },
  },
  {
    // Dad steps in and waves. He wears glasses here.
    t0: 1.6,
    enter: 'push',
    cam: (t) => {
      const k = ss(1.6, 5.4, t);
      return {pos: v(lerp(-0.72, -0.2, k), lerp(1.3, 1.42, k), lerp(1.75, 0.25, k)), look: v(lerp(0.5, 0.84, k), lerp(1.24, 1.32, k), -1.9), fov: lerp(46, 38, k), focus: v(0.95, 1.4, lerp(-2.4, -1.7, ss(1.6, 3.2, t))), blur: 20};
    },
    set: (t, s) => {
      evening(s, 1, 0.2, [v(-0.5, 2.1, 1.5), v(0.9, 1.1, -1.7)]);
      const up = eout(4, 4.4, t);
      s.kid.pose(sit({yaw: 2.7, head: [0.1, -0.05, 0], R: {to: [-0.24, lerp(0.2, 0.52, up), 0.12], curl: 0.05, palm: [0, 0, 1], dir: [0.1 + 0.25 * Math.sin(t * 13) * up, 1, 0]}}));
      const w = clamp((t - 1.6) / 1.5);
      const z = lerp(-3.1, -1.72, 1 - Math.pow(1 - w, 1.6));
      const ph = w * Math.PI * 2.4;
      const wave = eout(2.9, 3.3, t);
      s.dad.glasses.visible = true;
      s.dad.pose({
        at: [0.98, 0, z],
        yaw: -0.42,
        lean: 0.05,
        head: [-0.02, 0.1, 0.1 * wave],
        foot: [[0.08, 0.06 * Math.max(0, Math.sin(ph)), 0.2 * Math.cos(ph) * (1 - w)], [-0.08, 0.06 * Math.max(0, -Math.sin(ph)), -0.2 * Math.cos(ph) * (1 - w)]],
        R: {to: [lerp(-0.22, -0.38, wave), lerp(0.85, 1.6, wave), lerp(0.05, 0.16, wave)], curl: 0.04, spread: 0.2, palm: [0, 0, 1], dir: [wave * 0.42 * Math.sin(t * 11), lerp(-1, 1, wave), 0.05], pole: [-1, -0.7, 0]},
        eyes: {happy: ss(2.2, 2.5, t), size: 0.32},
      });
      return {exposure: 1.2, vignette: 0.32};
    },
  },
  {
    // Two flicks of the switch.
    t0: 5.55,
    enter: 'whipR',
    cam: (t) => {
      const k = ss(5.55, 7.6, t);
      return {pos: v(lerp(0.5, 0.4, k), lerp(1.3, 1.24, k), lerp(-1.5, -1.7, k)), look: v(0.33, 1.16, -2.25), fov: lerp(50, 46, k), focus: SWITCH, blur: 12};
    },
    set: (t, s) => {
      const off = lit(t, flicks);
      evening(s, off ? 0 : 1);
      s.room.toggle.rotation.x = off ? 0.4 : -0.35;
      s.dad.pose({at: [0.9, 0, -1.75], yaw: 3.0, lean: 0.06, R: {world: true, to: [0.392, 1.098 - (off ? 0.02 : 0), -2.135], dir: [-0.72, 0.6, -0.5], palm: [-0.45, -0.25, -1], curl: [0.35, 0.12, 0.95, 1.0, 1.05], pole: [0, -1, 0.3]}});
      return {exposure: 1.2, vignette: 0.32};
    },
  },
  {
    // Our code.
    t0: 7.6,
    enter: 'push',
    cam: (t) => {
      const k = ss(7.6, 10.2, t);
      return {pos: v(lerp(0.26, 0.09, k), lerp(1.3, 1.27, k), lerp(-1.62, -1.76, k)), look: v(0.045, 1.235, -2.25), fov: 45, focus: v(0.06, 1.26, -2.24), blur: 14, roll: 0.03};
    },
    exit: 'whipL',
    set: (t, s) => {
      evening(s);
      s.room.stamp(eout(8.0, 8.14, t, 2), eout(8.75, 8.89, t, 2));
      return {exposure: 1.15, vignette: 0.4};
    },
  },
  {
    // Christmas morning. The man in the hat has no glasses.
    t0: 10.2,
    enter: 'whipL',
    cam: (t) => {
      const k = ss(10.2, 11.7, t);
      return {pos: v(X0 + lerp(-0.62, -0.4, k), lerp(1.2, 1.05, k), lerp(2.75, 2.35, k)), look: v(X0 + 0.16, 0.74, 0), fov: 44, focus: v(X0 + 0.1, 1.0, 0.3), blur: 18, roll: 0.012};
    },
    set: (t, s) => {
      morning(s);
      const b = Math.abs(Math.sin(t * 7)) * 0.03;
      s.kid.pose({at: [X0 - 0.12, 0, 1.42], yaw: 3.0, hip: [0, 0.3 + b, 0], lean: 0.18, foot: [[0.1, 0, -0.3], [-0.1, 0, -0.3]], knee: [0, -0.4, 1], head: [0.05, 0.12, -0.08 + 0.05 * Math.sin(t * 7)], L: {to: [0.12, 0.22, 0.34], curl: 0.4}, R: {to: [-0.12, 0.22, 0.34], curl: 0.4}});
      s.dad.hat.visible = true;
      s.dad.pose({at: [X0 + 0.14, 0, 0.02], yaw: -0.08, hip: [0, 0.56, 0], lean: 0.24, foot: [[0.16, 0, 0.3], [-0.12, 0, -0.42]], knee: [0, 0.5, 1], head: [-0.08, 0.12, 0.1], L: {to: [0.2, 0.42, 0.52], curl: 0.15, palm: [0, 1, 0.2], dir: [0, 0.1, 1]}, R: {to: [-0.2, 0.42, 0.52], curl: 0.15, palm: [0, 1, 0.2], dir: [0, 0.1, 1]}, eyes: {happy: 1}});
      s.xmas.box.position.set(-0.02, 0, 0.92);
      s.xmas.lid.position.set(0, 0.079, 0);
      s.xmas.lid.rotation.set(0, 0, 0);
      return {exposure: 1.12, vignette: 0.3};
    },
  },
  {
    // The lid comes off, the phone rises to your eyes and starts to write down what it hears.
    t0: 11.7,
    enter: 'push',
    cam: (t) => {
      const k = ss(11.9, 12.9, t);
      const pull = ss(15.55, 15.95, t);
      const e = v(X0, 0.98, 1.5);
      return {pos: e, look: mix(v(X0 - 0.01, 0.02, 0.9), v(X0 + 0.1, lerp(0.92, 1.0, pull), 0.1), k), fov: lerp(lerp(40, 45, k), 38, pull), focus: lerp(lerp(1.05, 0.215, ss(12.0, 12.6, t)), 1.35, pull), blur: lerp(14, 40, k), shake: 0.2};
    },
    set: (t, s) => {
      morning(s);
      const lift = eout(11.75, 12.1, t);
      s.xmas.box.position.set(-0.01, 0, 0.9);
      s.xmas.lid.position.set(0.3 * lift, 0.079 + 0.26 * lift, -0.1 * lift);
      s.xmas.lid.rotation.set(-0.5 * lift, 0, -1.1 * lift);
      s.dad.hat.visible = true;
      const wrong = t > 16.42;
      s.dad.pose({at: [X0 + 0.16, 0, 0.02], yaw: -0.08, hip: [0, 0.56, 0], lean: 0.26 + 0.05 * ss(14.6, 15.4, t), foot: [[0.16, 0, 0.3], [-0.12, 0, -0.42]], knee: [0, 0.5, 1], head: [-0.06, 0.06, 0.1 + 0.05 * n1(t, 40)], L: {to: [0.2, 0.42, 0.5], curl: 0.15, palm: [0, 1, 0.2], dir: [0, 0.1, 1]}, R: {to: [-0.2, 0.42, 0.5], curl: 0.15, palm: [0, 1, 0.2], dir: [0, 0.1, 1]}, eyes: wrong ? COLD : {happy: 1}});
      const up = ss(12.0, 12.75, t);
      const e = v(X0, 0.98, 1.5);
      const cam = v(X0 + 0.1, 0.92, 0.1);
      if (up < 0.02) {
        const g = s.phone.group;
        g.visible = true;
        g.up.set(0, 0, -1);
        g.position.set(X0 - 0.01, 0.045, 0.9);
        g.lookAt(v(X0 - 0.01, 2, 0.9));
        s.phone.draw('xmas', t);
        s.phone.screen.color.setScalar(1.25);
      } else {
        const away = ss(15.55, 16.0, t);
        inHand(s, t, 'xmas', e, cam, lerp(0.62, 0.215, up), lerp(-0.42, -0.012, up) - 0.075 * away, '#dfeaff');
        s.phone.group.rotateX(lerp(-0.9, 0, up));
      }
      return {exposure: 1.12, vignette: 0.3, glitch: wrong && t < 16.52 ? 0.7 : 0};
    },
  },
  {
    // 3:14 AM.
    t0: 16.72,
    cam: (t) => {
      const k = ss(16.72, 18.85, t);
      return {pos: v(lerp(0.82, 0.7, k), lerp(0.66, 0.65, k), 1.9), look: v(-0.4, lerp(0.7, 0.76, k), 1.885), fov: 38, focus: lerp(0.62, 1.2, ss(18.0, 18.4, t)), blur: 30, shake: 0.2};
    },
    set: (t, s) => {
      dark(s, {moon: 0.5, leak: 0});
      s.room.glass.visible = false;
      s.room.standPhoto.visible = false;
      s.room.clock.rotation.y = Math.PI / 2 - 0.12;
      s.room.setClock('3:14', Math.floor(t * 2) % 2 === 0);
      const on = t > 16.86;
      if (!on) s.room.setClock('  :  ', false);
      s.point({at: v(0.2, 0.58, 1.92), color: '#ff2818', power: on ? 0.05 : 0});
      reading(s, t, {x: 0.1, y: 0.15}, ss(17.0, 17.5, t), [0, 0.66, 0], 'chat');
      return {exposure: 1.15, vignette: 0.55};
    },
  },
  {
    // Up late, everything else asleep.
    t0: 18.85,
    enter: 'push',
    cam: (t) => {
      const k = ss(18.85, 20.6, t);
      return {pos: v(lerp(0.85, 0.34, k), lerp(1.6, 1.22, k), lerp(0.1, 0.9, k)), look: v(lerp(-0.45, -0.6, k), lerp(0.8, 0.88, k), 1.6), fov: lerp(50, 40, k), focus: v(-0.62, 0.85, 1.65), blur: 18};
    },
    set: (t, s) => {
      dark(s);
      reading(s, t, {open: blink(t, 19.6), y: 0.1 + 0.12 * Math.sin(t * 2.2), x: 0.16 * Math.sin(t * 9)}, 1, [0, 0.66, 0], 'chat');
      return {exposure: 1.2, vignette: 0.55};
    },
  },
  {
    // One new notification.
    t0: 20.38,
    cam: (t) => ({...pov(t, lerp(47, 44, ss(20.4, 24, t))), roll: hit(buzz, t, 0.35) * Math.sin(t * 210) * 0.012}),
    set: (t, s) => {
      dark(s, {amb: 0.22});
      const live = t > 22.3;
      inHand(s, t, live ? 'live' : 'chat', povEye, povDoor, lerp(0.215, 0.186, ss(22.3, 23.6, t)), lerp(-0.012, -0.03, ss(22.3, 23.2, t)));
      return {exposure: 1.2, vignette: 0.45};
    },
  },
  {
    // The eyes leave the screen.
    t0: 23.95,
    cam: (t, s) => {
      const k = eout(23.95, 24.25, t, 4);
      return {...s.inFront(s.kid, 0.62, -0.3, 0.1), fov: lerp(44, 29, k) - 2 * ss(24.25, 25.3, t), focus: 0.6, blur: 20, shake: 0.4, roll: 0.03};
    },
    set: (t, s) => {
      dark(s);
      const look = ss(24.55, 24.72, t);
      reading(s, t, {...FEAR, size: lerp(0.32, 0.17, eout(23.95, 24.2, t)), x: 0.75 * look, y: 0.2 * look}, 1, [0.12 * look, 0.62 - 0.1 * look, 0], null);
      return {exposure: 1.25, vignette: 0.55};
    },
  },
  {
    // Down the hall: his door is open, and there are two of them.
    t0: 25.35,
    enter: 'whipR',
    cam: (t) => {
      const k = ss(25.35, 27.95, t);
      return {pos: v(lerp(1.12, 0.95, k), lerp(1.2, 1.32, k), lerp(-3.3, -5.7, k)), look: v(lerp(0.94, 0.84, k), lerp(1.12, 1.34, k), HALL_END), fov: lerp(46, 40, k), focus: v(0.8, 1.2, -8.2), blur: 14, shake: 0.6};
    },
    set: (t, s) => hallway(s, t, ss(26.4, 27.5, t), 0),
  },
  {
    // Does he know?
    t0: 27.95,
    cam: (t) => pov(t, lerp(45, 43, ss(28, 29.6, t))),
    set: (t, s) => {
      dark(s, {amb: 0.2});
      inHand(s, t, 'live', povEye, povDoor, 0.196, lerp(-0.007, -0.01, ss(28, 29.6, t)));
      return {exposure: 1.2, vignette: 0.45};
    },
  },
  {
    // No.
    t0: 29.5,
    cam: (t) => ({pos: v(0.98, 1.4, lerp(-6.1, -6.5, ss(29.5, 30.7, t))), look: v(0.92, 1.56, HALL_END - 0.6), fov: 38, focus: v(0.8, 1.3, -8.4), blur: 12, shake: 0.6}),
    set: (t, s) => hallway(s, t, 1, ss(29.75, 29.9, t)),
  },
  {
    // He still thinks I'm his dad.
    t0: 30.62,
    cam: (t) => pov(t, lerp(46, 40, ss(30.7, 32.7, t))),
    exit: 'push',
    set: (t, s) => {
      dark(s, {amb: 0.2});
      inHand(s, t, 'live', povEye, povDoor, 0.196, lerp(-0.005, -0.015, ss(30.7, 32.7, t)));
      return {exposure: 1.2, vignette: 0.5};
    },
  },
  {
    // Christmas again, with the colour gone.
    t0: 32.75,
    enter: 'push',
    cam: (t) => {
      const k = ss(32.75, 35, t);
      return {pos: v(X0 + lerp(0.02, 0.12, k), lerp(1.12, 1.2, k), lerp(1.3, 0.92, k)), look: v(X0 + lerp(0.16, 0.14, k), lerp(1.2, 1.25, k), 0.1), fov: lerp(40, 37, k), focus: v(X0 + 0.16, 1.2, 0.3), blur: 22, roll: -0.04 * k};
    },
    set: (t, s) => {
      morning(s, 1);
      s.dad.hat.visible = true;
      const cold = t > 33.95;
      const g = (t > 33.82 && t < 34.06) || (t > 34.5 && t < 34.6);
      s.dad.pose({at: [X0 + 0.16, 0, 0.02], yaw: -0.08, hip: [0, 0.56, 0], lean: 0.26, foot: [[0.16, 0, 0.3], [-0.12, 0, -0.42]], knee: [0, 0.5, 1], head: [-0.06, cold ? 0.14 : 0.04, cold ? 0.28 : 0.1], eyes: cold ? {...COLD, open: 1.15} : {happy: 1}});
      return {exposure: cold ? 0.62 : 0.8, sat: 0.12, vignette: 0.75, gain: [0.94, 1, 1.08], grain: 0.09, glitch: g ? 1 : 0};
    },
  },
  {
    // The photo on the nightstand: look at his face.
    t0: 34.95,
    cam: (t) => {
      const k = ss(34.95, 36.6, t);
      return {pos: v(lerp(0.44, 0.35, k), lerp(0.74, 0.69, k), lerp(1.42, 1.72, k)), look: v(0.25, lerp(0.605, 0.622, k), 2.02), fov: 30, focus: v(0.255, 0.61, 2.0), blur: 16, roll: 0.03};
    },
    set: (t, s) => {
      dark(s, {moon: 0.5});
      s.room.glass.visible = false;
      s.room.standPhoto.rotation.set(-0.16, Math.PI + 0.25, 0);
      s.spot({from: v(-0.35, 1.0, 1.4), to: v(0.25, 0.6, 2.02), color: '#b4d2ff', power: 0.9 * (0.75 + 0.25 * ss(35, 35.6, t)), angle: 0.6, soft: 1, radius: 8});
      s.point({at: v(0.02, 0.6, 1.84), color: '#ff2818', power: 0.02});
      return {exposure: 1.3, vignette: 0.6};
    },
  },
  {
    // He cannot hear footsteps. The water can.
    t0: 36.55,
    cam: (t) => {
      const k = ss(36.55, 38.6, t);
      const j = thump(t) * 0.002;
      return {pos: v(lerp(0.58, 0.5, k), lerp(0.83, 0.78, k) + j, lerp(1.56, 1.61, k)), look: v(0.24, 0.588 + j, 1.85), fov: 24, focus: v(0.26, 0.6, 1.83), blur: 26, shake: 0.2};
    },
    set: (t, s) => {
      dark(s, {moon: 0.6});
      s.room.standPhoto.visible = false;
      s.room.clock.rotation.y = 2.35;
      s.room.clock.position.set(-0.09, 0.52, 0.115);
      s.room.setClock('3:15', Math.floor(t * 2) % 2 === 0);
      const a = [36.95, 37.7, ...steps].reduce((m, x, i) => m + hit(x, t, 0.42) * (0.45 + i * 0.25), 0.12);
      s.room.ripple(0.0024 * Math.min(1.3, a), t * 34);
      s.spot({from: v(-0.3, 1.2, 1.2), to: v(0.26, 0.58, 1.84), color: '#a9cbff', power: 1.1, angle: 0.5, soft: 1, radius: 6});
      s.point({at: v(0.08, 0.6, 1.95), color: '#ff2818', power: 0.03});
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // Two pairs of feet.
    t0: 38.55,
    enter: 'whipR',
    cam: (t) => {
      const k = ss(38.55, 39.95, t);
      return {pos: v(1.12, 0.13 + Math.abs(thump(t)) * 0.006, lerp(-2.9, -2.75, k)), look: v(0.98, lerp(0.42, 0.36, k), -5), fov: 52, focus: v(1, 0.2, lerp(-4.6, -3.7, k)), blur: 16, roll: thump(t) * 0.012, shake: 0.5};
    },
    set: (t, s) => {
      s.ambient('#5f79a8', '#0b0e14', 0.1);
      s.room.lights.level(0);
      s.room.farDoor.rotation.y = -1.95;
      s.room.farGlow.color.set('#ffb66a').multiplyScalar(0.5);
      s.spot({from: v(1.0, 1.9, -10.4), to: v(1.0, 0.25, -4), color: '#ffb873', power: 70, angle: 0.4, soft: 0.6, beam: 0.5, radius: 4});
      s.rim('#ffb873', 0.2);
      s.dad.shade(0.16);
      s.unk.shade(0.2);
      const d = stride(t, -7.2, -3.0, 0, 0.8, 0.09);
      s.dad.pose({at: [0.82, 0, 0], yaw: 0, hip: [0, 0.96, d.z], foot: [d.f[0], d.f[1]], eyes: COLD, L: {to: [0.24, 0.86, d.z], curl: 0.4}, R: {to: [-0.24, 0.86, d.z], curl: 0.4}});
      const u = stride(t, -8.1, -3.7, -0.12, 1.2, 0.08);
      s.unk.pose({at: [1.24, 0, 0], yaw: 0, hip: [0, 1.36, u.z], lean: 0.3, foot: [u.f[1], u.f[0]].map(([x, y, z]) => [-x, y, z]) as [[number, number, number], [number, number, number]], eyes: COLD, L: {to: [0.2, 0.62, u.z + 0.2], curl: 0.3}, R: {to: [-0.2, 0.62, u.z + 0.25], curl: 0.3}});
      return {exposure: 1.1, vignette: 0.55};
    },
  },
  {
    // The phone counts them closer.
    t0: 39.95,
    cam: (t) => {
      const door = ss(40.95, 41.2, t);
      return {...pov(t, lerp(46, 40, door), door)};
    },
    set: (t, s) => {
      dark(s, {amb: lerp(0.2, 0.7, ss(40.95, 41.15, t)), leak: 1.3});
      inHand(s, t, 'steps', povEye, povDoor, 0.2, lerp(-0.014, -0.1, ss(40.9, 41.3, t)));
      return {exposure: 1.2, vignette: 0.5};
    },
  },
  {
    t0: 41.35,
    cam: (t, s) => {
      const j = thump(t);
      const c = s.inFront(s.kid, lerp(0.86, 0.74, ss(41.35, 42.6, t)), 0.34, 0.16);
      return {pos: c.pos.add(v(0, j * 0.004, 0)), look: c.look, fov: 34, focus: 0.76, blur: 20, roll: 0.05 + j * 0.012, shake: 0.8};
    },
    set: (t, s) => {
      dark(s, {leak: 1});
      const q = 0.02 * n1(t * 22, 50);
      reading(s, t, {...FEAR, x: 0.7 + q * 2, y: 0.25}, 1, [0.14 + q, 0.5 + q, 0], null);
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // They stopped. Right outside my door.
    t0: 42.6,
    enter: 'whipR',
    cam: (t) => {
      const k = ss(42.6, 45.25, t);
      return {pos: v(lerp(0.55, 0.72, k), lerp(0.085, 0.1, k), lerp(-0.72, -1.12, k)), look: v(lerp(0.96, 0.99, k), lerp(-0.05, 0.0, k), -2.25), fov: 50, focus: v(1.0, 0.03, -2.2), blur: 14, roll: -0.03, shake: 0.4};
    },
    set: (t, s) => {
      dark(s, {moon: 0.35, leak: 0, amb: 0.1});
      s.room.leak(new THREE.Color('#ffb56b').multiplyScalar(3.2));
      const a = eout(42.55, 42.95, t);
      const b = eout(43.7, 44.3, t, 2);
      s.room.feet([lerp(-0.7, -0.19, a), lerp(-0.6, -0.06, a), lerp(0.75, 0.11, b), lerp(0.85, 0.2, b)], 0.036);
      s.point({at: v(1.0, 0.04, -2.2), color: '#ffb56b', power: 0.006});
      return {exposure: 1.25, vignette: 0.55};
    },
  },
  {
    // Hide the phone. Shut your eyes.
    t0: 45.25,
    cam: (t) => {
      const k = ss(45.25, 47.8, t);
      return {pos: v(lerp(-0.02, -0.24, k), lerp(1.36, 1.22, k), lerp(0.72, 0.94, k)), look: v(-0.62, lerp(0.76, 0.86, k), lerp(1.55, 1.68, k)), fov: lerp(42, 38, k), focus: v(-0.62, 0.84, 1.62), blur: 18, roll: 0.04};
    },
    set: (t, s) => {
      dark(s, {leak: 1, amb: 0.34});
      const down = ss(45.5, 46.15, t);
      const pull = ss(46.1, 46.7, t);
      const p = mix(PHONE, v(-0.62, 0.72, 1.18), down);
      s.room.wear('lie', pull);
      const shut = ss(46.9, 47.12, t);
      const h = (side: number): Hand => ({world: true, to: [lerp(p.x + side * 0.05, -0.62 + side * 0.13, pull), lerp(p.y - 0.06 + 0.1 * down, 0.83, pull), lerp(p.z - 0.02 + 0.06 * down, 1.52, pull)], curl: 0.7, dir: [0, lerp(0.9, 0.2, down), lerp(0.1, 0.9, pull) - 0.5 * down * (1 - pull)], palm: [0, -1, 0.3], pole: [side * -0.8, -0.2, 0.1]});
      s.kid.pose(inBed({head: [0, lerp(0.6, 0.34, pull), 0], L: h(-1), R: h(1), eyes: {...FEAR, x: 0.5 * (1 - shut), open: 1.1 * (1 - shut)}}));
      const g = s.phone.group;
      if (down < 0.72) {
        g.visible = true;
        g.position.copy(p);
        g.lookAt(mix(v(-0.63, 0.86, 1.72), v(-0.62, 2, 1.2), down));
        s.phone.draw('steps', t);
        s.phone.screen.color.setScalar(1.5);
      }
      const gone = 1 - ss(46.55, 46.75, t);
      s.room.duvetGlow.pos.value.set(-0.62, 0.74, 1.18);
      s.room.duvetGlow.r.value = 0.2;
      s.room.duvetGlow.color.value.set('#5f9dff').multiplyScalar(2.4 * ss(0.55, 0.9, down) * gone);
      s.spot({from: p.clone().add(v(0.06, 0.03 + 0.16 * down, 0.03)), to: v(-0.63, 0.86, 1.72), color: '#a9cbff', power: 0.22 * (1 - 0.35 * down) * (0.12 + 0.88 * gone), angle: 1.2, soft: 0.9, near: 0.02, radius: 6, shadow: down < 0.3});
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // The door.
    t0: 47.75,
    enter: 'whipR',
    cam: (t) => {
      const k = ss(47.75, 49.2, t);
      const e = doorEdge(t);
      return {pos: v(lerp(0.1, 0.2, k), 1.22, lerp(-1.2, -1.24, k)), look: v(e.x + 0.02, 1.2, e.z), fov: 38, focus: v(e.x, 1.2, e.z + 0.03), blur: 14, roll: 0.02, shake: 0.5};
    },
    set: (t, s) => {
      doorOpens(s, t, 1, true);
      dark(s, {moon: 0.6, leak: 0.2, amb: 0.3});
      // long fingers come round the edge of the door and close on it
      s.point({at: v(0.1, 1.45, -1.45), color: '#a9c4ff', power: 0.16});
      const tip = doorEdge(t);
      const g = eout(48.05, 48.7, t, 2);
      s.unk.pose({at: [0.96, 0, -2.75], yaw: 0.1, hip: [0, 1.3, 0], lean: 0.42, curve: 0.8, head: [0.1, 0.3, 0.3], eyes: COLD, R: {world: true, to: [tip.x - 0.035, 1.27, tip.z - 0.44 + 0.33 * g], dir: [-0.1, 0.12, 1], palm: [1, 0, 0.1], curl: [0.3, 0.2 + 0.66 * g, 0.16 + 0.7 * g, 0.12 + 0.74 * g, 0.08 + 0.78 * g], spread: 0.3, pole: [-0.4, -1, -0.4]}});
      return {exposure: 1.2, vignette: 0.55};
    },
  },
  {
    // The light finds him first. Then their shadows do.
    t0: 49.15,
    cam: (t) => {
      const k = ss(49.15, 51, t);
      return {pos: v(lerp(-0.18, -0.34, k), lerp(1.3, 1.16, k), lerp(0.72, 1.0, k)), look: v(-0.63, 0.86, 1.74), fov: lerp(40, 34, k), focus: v(-0.62, 0.84, 1.62), blur: 18, shake: 0.5};
    },
    set: (t, s) => {
      const off = t > 50.85;
      doorOpens(s, t, off ? 0 : 1);
      dark(s, {moon: 0.35, leak: 0, amb: off ? 0.05 : 0.12});
      s.room.wear('up');
      s.kid.pose(inBed({head: [0, 0.34, 0], eyes: {open: 0.0}, L: {world: true, to: [-0.75, 0.8, 1.5], curl: 0.8, dir: [0, 0.2, 0.9], palm: [0, -1, 0.3]}, R: {world: true, to: [-0.49, 0.8, 1.5], curl: 0.8, dir: [0, 0.2, 0.9], palm: [0, -1, 0.3]}}));
      const k = ss(49.4, 50.8, t);
      s.dad.pose({at: [lerp(0.7, 0.98, k), 0, lerp(-2.7, -2.1, k)], yaw: -0.4, eyes: COLD});
      s.unk.pose({at: [lerp(0.6, 1.3, k), 0, lerp(-3.2, -2.75, k)], yaw: -0.4, hip: [0, 1.3, 0], lean: 0.35, curve: 0.8, eyes: COLD, L: {to: [0.32, lerp(0.8, 1.75, ss(50, 50.8, t)), 0.6], curl: 0.35, spread: 0.3}});
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // Once. Twice. Then nothing. Then three.
    t0: 50.95,
    cam: (t) => {
      const k = ss(50.95, 55.9, t);
      return {pos: v(-1.0, lerp(1.5, 1.44, k), lerp(3.75, 3.4, k)), look: v(lerp(-0.26, -0.34, k), lerp(1.08, 1.16, k), 0), fov: lerp(46, 53, ss(52.9, 55.2, t)), focus: v(-0.4, 1.2, lerp(-1.2, -0.2, k)), blur: 10, shake: 0.7};
    },
    set: (t, s) => intruders(s, t),
  },
  {
    // Three times. His eyes open.
    t0: 55.95,
    cam: (t, s) => {
      const k = eout(55.95, 56.3, t, 4);
      return {...s.inFront(s.kid, 0.6, -0.12, 0.05), fov: lerp(46, 31, k) - 3.5 * ss(56.3, 57.8, t), focus: 0.58, blur: 22, roll: 0.03, shake: 0.5};
    },
    set: (t, s) => {
      dark(s, {moon: 0.35, leak: 0, amb: 0.2});
      s.room.wear('up');
      const o = eout(56.02, 56.12, t);
      const q = n1(t * 24, 60) * 0.03;
      s.kid.pose(inBed({head: [0.02 + q * 0.3, 0.36, 0], eyes: {size: 0.13, open: 1.2 * o, x: 0.12 + q + 0.4 * Math.sign(Math.sin(t * 5.2)) * ss(56.6, 56.7, t), y: 0.25}, L: {world: true, to: [-0.75, 0.8, 1.5], curl: 0.9, dir: [0, 0.2, 0.9], palm: [0, -1, 0.3]}, R: {world: true, to: [-0.49, 0.8, 1.5], curl: 0.9, dir: [0, 0.2, 0.9], palm: [0, -1, 0.3]}}));
      s.spot({from: v(-1.5, 1.9, 0.9), to: v(-0.63, 0.86, 1.7), color: '#a8c2ff', power: 4.2, angle: 0.5, soft: 1, radius: 10});
      return {exposure: 1.2, vignette: 0.65};
    },
  },
  {
    // Rule two.
    t0: 57.78,
    enter: 'push',
    cam: (t) => {
      const k = eout(57.78, 58.0, t, 4);
      return {pos: v(0.085, 1.2, lerp(-1.5, -1.8, k) - 0.03 * ss(58, 59, t)), look: v(0.045, lerp(1.25, 1.21, k), -2.25), fov: 49, focus: v(0.06, 1.22, -2.24), blur: 12, roll: 0.05 - 0.02 * k, shake: 1};
    },
    set: (t, s) => {
      dark(s, {moon: 0.2, leak: 0, amb: 0.14});
      s.room.door.rotation.y = 1.9;
      s.room.stamp(1, 1);
      s.spot({from: v(-0.5, 1.8, -1.2), to: v(0.06, 1.2, -2.25), color: '#a9c6ff', power: 3.4, angle: 0.36, soft: 1, radius: 6});
      return {exposure: 1.2, vignette: 0.7};
    },
  },
  {
    // The man at the switch wears glasses.
    t0: 58.88,
    cam: (t) => {
      const k = ss(58.88, 61.5, t);
      return {pos: v(lerp(-0.6, 0.16, k), lerp(0.98, 1.2, k), lerp(1.75, 0.55, k)), look: v(lerp(0.4, 0.8, k), lerp(1.16, 1.42, k), -2.1), fov: lerp(40, 30, k), focus: mix(v(-0.42, 1, -0.25), v(0.72, 1.5, -2.06), ss(59.0, 59.8, t)), blur: 18, shake: 0.6};
    },
    set: (t, s) => {
      dark(s, {moon: 0.45, leak: 0, amb: 0.1});
      s.room.wear('up');
      s.room.door.rotation.y = 1.95;
      s.spot({from: v(1.35, 2.2, -4.6), to: v(0.5, 1.1, -1.6), color: '#ffc48a', power: 40, angle: 0.42, soft: 0.8, beam: 0.2, radius: 5});
      s.spot({from: v(-0.25, 1.75, -0.5), to: v(0.76, 1.4, -2.06), color: '#ffe0c0', power: 5.5 * ss(59.4, 60.2, t), angle: 0.4, soft: 1, radius: 8});
      const u = v(-0.42, 0, -0.25);
      s.unk.pose(loom(u, v(-0.62, 0, 1.6), 0.42, [0, 0.3, 0.25 + 0.06 * Math.sin(t * 1.4)], {...COLD, y: -0.3}, {hip: [0, 1.36, 0], L: {to: [0.2, 0.98, 0.72], curl: 0.4, spread: 0.3}, R: {to: [-0.24, 0.98, 0.7], curl: 0.4, spread: 0.3}}));
      const three = ss(60.0, 60.5, t);
      s.real.glasses.visible = true;
      s.real.pose({at: [0.72, 0, -2.06], yaw: -0.3, lean: 0.06, head: [0.1, 0.02, -0.05 + 0.1 * Math.sin(t * 6) * ss(60.4, 60.5, t)], eyes: {size: 0.24, open: 1.1}, R: {world: true, to: [0.39, 1.1, -2.16], dir: [-0.8, 0.5, -0.3], palm: [-0.3, -0.2, -1], curl: 0.4, pole: [-0.6, -1, 0.2]}, L: {to: [lerp(0.2, 0.25, three), lerp(0.85, 1.5, three), lerp(0.05, 0.22, three)], dir: [0, lerp(-1, 1, three), 0.05], palm: [0, 0, 1], curl: [1.6, 0, 0, 0, 1.6], spread: 0.24, pole: [1, -0.6, 0]}});
      return {exposure: 1.2, vignette: 0.6};
    },
  },
  {
    // He's awake.
    t0: 61.55,
    cam: (t) => {
      const up = ein(62.2, 62.38, t, 2);
      return {pos: v(-0.6, 1.1, 1.66), look: mix(v(-0.603, 0.925, 1.44), v(-0.54, 1.45, 1.1), up), fov: lerp(30, 44, up) - 9 * eout(62.38, 62.62, t, 2), focus: lerp(0.3, 0.62, up), blur: 24, shake: 1.2, roll: 0.06};
    },
    set: (t, s) => {
      dark(s, {moon: 0.2, leak: 0, amb: 0.08});
      s.room.wear('up');
      const g = s.phone.group;
      g.visible = true;
      g.up.set(0, 0.6, -0.8);
      g.position.set(-0.6, 0.9, 1.44);
      g.lookAt(v(-0.6, 1.1, 1.66));
      g.rotateZ(0.12);
      s.phone.draw('awake', t);
      s.phone.screen.color.setScalar(1.4 * ss(61.55, 61.66, t));
      const lunge = eout(62.3, 62.6, t, 2);
      s.unk.pose({at: [-0.52, 0, 0.42 + 0.1 * lunge], yaw: 0, hip: [0, 1.1, -0.2], lean: 1.2, curve: 0.3, head: [0, 0.5 + 0.1 * lunge, 0.4 - 0.35 * lunge], eyes: {size: 0.16 + 0.12 * lunge, open: 1.2, tall: 1.3}, L: {to: [0.28, 0.9, 0.6], curl: 0.5, spread: 0.3}, R: {to: [-0.3, 0.9, 0.6], curl: 0.5, spread: 0.3}});
      s.spot({from: v(-0.6, 0.8, 1.45), to: v(-0.55, 1.4, 1.1), color: '#9cc2ff', power: 1.5, angle: 1.2, soft: 1, near: 0.03, radius: 6});
      return {exposure: 1.2, vignette: 0.6};
    },
  },
  {
    // The question.
    t0: black,
    cam: (t) => {
      const k = ss(63.1, 68.4, t);
      return {pos: v(60.0, 1.28, lerp(3.5, 3.0, k)), look: v(60, 1.22, 0), fov: 44, focus: 3.1, blur: 10, shake: 0.6};
    },
    set: (t, s) => {
      s.room.group.visible = false;
      const on = t > 63.1;
      if (!on) return {exposure: 0, grain: 0.02};
      const hide = ss(63.3, 63.5, t) * (1 - ss(64.3, 64.6, t));
      const run = ss(64.5, 64.8, t) * (1 - ss(65.6, 66, t));
      // three flickers mean hide, and after the third he is not alone
      const f = t > 66.2 ? [66.4, 66.75, 67.1].some((x) => t >= x && t < x + 0.14) : t < 63.22;
      if (t > 67.12) {
        s.unk.shade(0.6);
        s.unk.pose({at: [60.36, 0, -0.78], yaw: -0.15, hip: [0, 0.98, 0], lean: 0.92, curve: 0.9, head: [-0.1, 0.12, 0.35], eyes: {...COLD, x: -0.2, glow: 1.4, size: 0.17}, L: {to: [0.3, 0.75, 0.5], curl: 0.4, spread: 0.3}, R: {to: [-0.2, 0.85, 0.62], curl: 0.5, spread: 0.3}});
      }
      s.spot({from: v(60, 2.75, 0.1), to: v(60, 0, 0.1), color: '#ffcf92', power: f ? 0 : 30, angle: 0.42, soft: 0.8, beam: 1.3, radius: 6});
      s.spot({from: v(60, 0.7, 0.62), to: v(60, 1.2, 0), color: '#8fbaff', power: 1.1, angle: 1.1, soft: 1, near: 0.03, shadow: false});
      s.ambient('#8fb0e8', '#2a2620', 0.3);
      s.rim('#8fb2ff', 0.1);
      s.kid.pose({at: [60, 0, 0], yaw: 0, head: [0.04 * n1(t, 70), -0.42 * hide + 0.42 * run, 0.03], L: {to: [0.055, 0.68, 0.24], curl: 0.6, dir: [-0.2, 0.7, 0.4], palm: [-0.4, 0.3, -1]}, R: {to: [-0.055, 0.68, 0.24], curl: 0.6, dir: [0.2, 0.7, 0.4], palm: [0.4, 0.3, -1]}, eyes: {open: 1.05 * blink(t, 66.1, 67.6), size: 0.22, y: 0.5 * hide - 0.5 * run}});
      const g = s.phone.group;
      g.visible = true;
      g.position.set(60, 0.74, 0.3);
      g.lookAt(v(60, 1.6, -0.25));
      s.phone.draw('awake', 63);
      return {exposure: 1.1, vignette: 0.6};
    },
  },
];

/** The cover picture: he is awake, and they are already in the doorway. */
export const COVER: Shot = {
  t0: 0,
  cam: () => ({pos: v(-0.9, 1.2, 2.42), look: v(-0.29, 1.17, 0.2), fov: 45, focus: v(-0.62, 1.16, 1.05), blur: 7, roll: -0.02}),
  set: (_, s) => {
    s.room.south.visible = false;
    s.room.headboard.visible = false;
    s.room.door.rotation.y = 1.98;
    s.ambient('#6f8fc4', '#141a26', 0.3);
    s.spot({from: v(1.0, 1.7, -4.6), to: v(0.75, 0.9, -1.4), color: '#ffb873', power: 130, angle: 0.5, soft: 0.7, beam: 0.16, radius: 5});
    s.spot({from: v(-0.62, 0.72, 1.42), to: v(-0.62, 1.2, 1.0), color: '#a9cbff', power: 1.5, angle: 1.25, soft: 1, near: 0.03, shadow: false});
    s.rim('#ffb873', 0.12);
    s.dad.shade(0.05);
    s.unk.shade(0.06);
    s.dad.pose({at: [0.76, 0, -2.3], yaw: -0.25, head: [0, 0, 0.05], eyes: {...COLD, size: 0.2, glow: 1.6}});
    s.unk.pose({at: [1.41, 0, -2.62], yaw: -0.5, hip: [0, 1.02, 0], lean: 0.66, curve: 0.9, head: [0.12, 0.05, 0.42], eyes: {...COLD, size: 0.2, glow: 1.6}, L: {to: [0.22, 0.62, 0.4], curl: 0.35, spread: 0.3}, R: {world: true, to: [0.95, 1.5, -2.27], dir: [-1, -0.25, 0.25], palm: [-0.2, -1, 0.1], curl: 0.5, spread: 0.3}});
    s.kid.pose(sit({yaw: -0.2, head: [0.06, 0.06, 0.04], eyes: {...FEAR, x: 0.55, y: 0.05, size: 0.2, open: 1.15}, L: {to: [0.06, 0.2, 0.3], curl: 0.6}, R: {to: [-0.06, 0.2, 0.3], curl: 0.6}}));
    return {exposure: 1.3, vignette: 0.5};
  },
};

/** The far end of the hall: a lit gap, Dad's outline, and one that has to stoop. */
function hallway(s: Stage, t: number, turn: number, shake: number) {
  const {room} = s;
  s.ambient('#5f79a8', '#0b0e14', 0.13);
  room.farDoor.rotation.y = -1.95;
  room.farGlow.color.set('#ffbd76').multiplyScalar(0.42);
  s.spot({from: v(0.95, 1.75, -10.5), to: v(0.85, 0.9, -5), color: '#ffb873', power: 52, angle: 0.36, soft: 0.6, beam: 0.28, radius: 5});
  s.point({at: v(1, 2.2, -9.4), color: '#ffb873', power: 0.7});
  s.rim('#ffb873', 0.1);
  s.dad.shade(0.1);
  s.unk.shade(0.12);
  s.dad.pose({at: [0.72, 0, -8.35], yaw: lerp(1.2, 1.35, shake) + 0.1, head: [0.28 * Math.sin((t - 29.8) * 13) * shake * (1 - ss(30.35, 30.6, t)), 0, 0.05], eyes: COLD});
  s.unk.pose({at: [1.52, 0, -8.5], yaw: lerp(-1.0, -0.5, turn), hip: [0, 1.3, 0], lean: lerp(0.56, 0.6, turn), curve: 1, head: [lerp(-0.3, 0.2, turn), lerp(0.35, 0.1, turn), lerp(0.2, 0.5, turn)], eyes: {...COLD, glow: ss(0.55, 0.8, turn)}, L: {to: [0.22, 0.75, 0.35], curl: 0.35, spread: 0.3}, R: {to: [-0.2, 0.75, 0.4], curl: 0.35, spread: 0.3}});
  return {exposure: 1.15, vignette: 0.55};
}

const doorAngle = (t: number) => 0.05 + 0.39 * ss(47.8, 48.95, t) + 1.45 * ss(49.1, 50.6, t);
const doorEdge = (t: number) => v(DOOR.x1 - 0.01 - Math.cos(doorAngle(t)) * 0.87, 0, DOOR.z - 0.03 + Math.sin(doorAngle(t)) * 0.87);
function doorOpens(s: Stage, t: number, light = 1, behind = false) {
  s.room.door.rotation.y = doorAngle(t);
  // straight down the hall for the gap itself, from the side to reach the bed
  if (behind) s.spot({from: v(1.15, 1.95, -5.6), to: v(-0.35, 0.85, 1.2), color: '#ffc07c', power: 170 * light, angle: 0.36, soft: 0.6, beam: 0.55, radius: 4, size: 2048});
  else s.spot({from: v(1.62, 1.9, -3.15), to: v(-0.5, 0.7, 1.35), color: '#ffc07c', power: 72 * light, angle: 0.5, soft: 0.6, beam: 0.5, radius: 4});
}

/** Seen from behind the bed: every flash of light shows them nearer. */
function intruders(s: Stage, t: number) {
  const {room} = s;
  const [f1, f2, f3] = night;
  const on = lit(t, night) ? 1 : 0;
  room.headboard.visible = false;
  room.south.visible = false;
  room.wear('up');
  room.door.rotation.y = 1.95;
  room.clock.visible = false;
  room.toggle.rotation.x = on ? -0.35 : 0.4;
  s.ambient(on ? '#ffe2bd' : '#6f8fc4', on ? '#5a4028' : '#10151f', on ? 0.5 : 0.14);
  if (on) {
    room.lampBulb.color.set('#ffe2b0').multiplyScalar(9);
    s.spot({from: v(LAMP.x, LAMP.y - 0.02, LAMP.z), to: v(LAMP.x, 0, LAMP.z), color: '#ffd9a4', power: 24, angle: 1.34, soft: 0.5, near: 0.12, radius: 5});
  }
  s.spot({from: v(-4.6, 2.9, -1.0), to: v(-0.2, 0.35, 0.5), color: '#9dbcff', power: 46, angle: 0.34, soft: 0.5, beam: 0.3, radius: 5});
  s.rim(on ? '#ffd9a4' : '#7fa4e8', on ? 0.08 : 0.035);
  s.kid.pose(inBed({head: [0, 0.3, 0], eyes: {open: 0}, L: {world: true, to: [-0.75, 0.8, 1.5], curl: 0.9, dir: [0, 0.2, 0.9], palm: [0, -1, 0.3]}, R: {world: true, to: [-0.49, 0.8, 1.5], curl: 0.9, dir: [0, 0.2, 0.9], palm: [0, -1, 0.3]}}));
  const bed = v(-0.62, 0, 1.7);
  // they only move while it is dark
  const a = ss(f1[1] + 0.1, f2[0] - 0.1, t);
  const b = ss(f2[1] + 0.25, f3[0] - 0.35, t);
  const dp = mix(mix(v(0.76, 0, -1.6), v(0.3, 0, -0.02), a), v(0.12, 0, 0.92), b);
  s.dad.pose(loom(dp, bed, lerp(0.05, 0.3, b), [0, lerp(0, 0.3, b), 0.14 * a + 0.16 * b], {...COLD, size: 0.17, y: -0.2 * b, glow: 1.5}));
  const up = mix(v(1.02, 0, -2.0), v(-0.3, 0, -0.18), b);
  if (t > f1[1] + 0.3) s.unk.pose(loom(up, bed, lerp(0.3, 0.44, b), [0, lerp(0.1, 0.3, b), 0.4], {...COLD, size: 0.17, tall: 1.7, glow: 1.5}, {hip: [0, 1.32, 0], L: {to: [0.24, lerp(0.7, 1.0, b), 0.55], curl: 0.35, spread: 0.3}, R: {to: [-0.26, lerp(0.7, 1.0, b), 0.55], curl: 0.35, spread: 0.3}}));
  if (t > 54.1) {
    s.real.glasses.visible = true;
    s.real.pose({at: [0.74, 0, -2.04], yaw: -0.3, lean: 0.06, eyes: {size: 0.26, open: 1.1 * ss(54.2, 54.35, t)}, R: {world: true, to: [0.39, 1.1, -2.16], dir: [-0.8, 0.5, -0.3], palm: [-0.3, -0.2, -1], curl: 0.4, pole: [-0.6, -1, 0.2]}});
  }
  return {exposure: on ? 1.15 : 1.25, vignette: 0.55};
}
