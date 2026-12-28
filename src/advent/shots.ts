import * as THREE from 'three';
import {gaze, glow, jolt, walk} from '../night2/shots';
import type {Eyes, Hand, Pose} from '../three/figure';
import {blink, COLD, dark, FEAR, inBed, inHand, povDoor, povEye} from '../three/shots';
import type {Cam, Shot, Stage} from '../three/stage';
import {clamp, ein, eout, hit, lerp, mix, n1, ss, v, V3} from '../three/util';
import {COAT, picture, props, shoot, spot, XS, XW} from './props';
import {alone, calendar, chat, last, ripple, wait, wake} from './screens';
import {bump, buzz, click, crack, END, eyes as EYES, facedown, fingers, knock, opens, reveal, rewind, run, storyClock, tap} from './timeline';

type P3 = [number, number, number];
const COOL = '#a9cbff';

// ---------------------------------------------------------------- the road in the pictures

const FOG = new THREE.FogExp2('#1c2d4f', 0.017);
/** Every picture is taken with this lens, from this spot. */
const FOV = 40;
const EYE = v(XS, 1.5, 4);
/** How far away he looks, in metres. The label counts in real miles. */
const away = (n: number) => (n < 21 ? 34 * Math.pow(0.883, n - 1) : [2.2, 1.35, 0.66][n - 21]);
/** From close by the camera looks up at his face; from far away it looks straight ahead. */
const roadCam = (s: Stage, n: number, t = 0, t0 = 0): Cam => {
  const near = clamp((n - 14) / 6);
  const d = away(n);
  const head = s.unk.headWorld();
  const go = Math.min(0.9, d * 0.12) * eout(t0, t0 + 0.6, t);
  const pos = EYE.clone().add(v(0, 0, -go));
  const drop = n < 21 ? d * 0.12 : n < 23 ? 0.12 : 0.02;
  return {pos, look: v(XS, lerp(EYE.y, head.y - drop, near), lerp(EYE.z - d, head.z, near)), fov: FOV, focus: d - go, blur: 12, shake: 0.5};
};
/** He stands on the road and holds up a phone. In picture `n` nothing else changes. */
const road = (s: Stage, t: number, n: number, o: {eyes?: Partial<Eyes>; head?: P3; screen?: number} = {}) => {
  const p = props(s);
  const d = away(n);
  p.road.visible = p.wild.visible = p.his.visible = true;
  p.street.visible = p.pane.visible = false;
  s.room.group.visible = false;
  s.scene.fog = FOG;
  p.moonOver(EYE.z - d, 1.15);
  s.ambient('#6480ad', '#3a4a68', 0.42);
  s.rim('#8fb4ff', 0.12);
  p.snow(t, v(XS, 1.7, EYE.z - 4), v(5, 4.6, 5), {r: 0.011, wind: 0.5});
  p.trail(0, 0);
  const lean = n < 20 ? 0.02 : [0.12, 0.3, 0.55, 0.8][n - 20];
  const sink = n < 21 ? 0 : [0, 0.05, 0.42, 0.68][n - 20];
  const out = 0.86 * Math.sin(lean); // how far the bend brings his face forward
  s.unk.pose({
    at: [XS, p.ground(0, EYE.z - d) - sink, EYE.z - d - out],
    yaw: 0,
    lean,
    head: o.head ?? [0, n < 20 ? 0.04 : [0.12, 0.16, 0.22, 0][n - 20], 0],
    // by door 14 he has seen you
    L: n === 14 ? {to: [0.52, 2.1, 0.2], dir: [0.12, 1, 0.05], palm: [0, 0, 1], curl: 0.06 + 0.05 * n1(t * 2.4, 7), spread: 0.2, pole: [0.9, -0.7, -0.1]} : {to: [0.24, 1.05, 0.06], curl: 0.3},
    R: {to: [-0.27, 1.72 - 0.2 * lean, 0.5 + 0.6 * out], dir: [0.12, 1, 0.05], palm: [0.1, 0, 1], curl: [0.35, 0.04, 0.02, 0.03, 0.06], spread: 0.16, pole: [-1, -0.6, -0.2]},
    eyes: {...COLD, size: 0.17, glow: 1.4, ...o.eyes},
  });
  const grip = s.unk.grips[1];
  grip.updateWorldMatrix(true, false);
  p.his.position.copy(grip.localToWorld(v(0, 0.1, 0.04)));
  p.his.rotation.set(0, 0.06, 0.05);
  // from far away his screen is only a cold dot; from close by it shows you
  const you = n > 17 ? photos(s).you : null;
  if (!p.hisScreen.map !== !you) p.hisScreen.needsUpdate = true;
  p.hisScreen.map = you;
  p.hisScreen.color.set(you ? '#ffffff' : COOL).multiplyScalar((you ? 1.6 : 5) * (o.screen ?? 1));
  if (n > 18) {
    // the light of your own screen reaches him
    const h = s.unk.headWorld();
    s.spot({from: EYE.clone().add(v(0.05, -0.32, 0.1)), to: h, color: COOL, power: 1.9 * d * d + 0.25, angle: 0.6, soft: 1, radius: 7, bias: 0.03});
  }
  return p;
};

interface Photos {
  /** What is behind doors 1 to 23, and the same road when he is no longer on it. */
  doors: THREE.Texture[];
  /** Door 23 once his eyes are open. */
  awake: THREE.Texture;
  empty: THREE.Texture;
  you: THREE.Texture;
}
const album = new WeakMap<Stage, Photos>();
/** Takes all the pictures behind the doors once, before the first frame that needs them. */
const photos = (s: Stage): Photos => {
  let a = album.get(s);
  if (a) return a;
  const film = (w: number, h: number) => new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});
  const you = film(240, 512);
  a = {doors: [], awake: you.texture, empty: you.texture, you: you.texture};
  album.set(s, a);
  shoot(s, you, () => ({pos: v(-0.1, 1.02, -1.2), look: v(-0.02, 1.05, -2), fov: 46}), () => {
    cornered(s, 0, {...FEAR, y: -0.4}, {light: 0.45});
    s.phone.group.visible = false;
    s.ambient('#6f8fc4', '#141a26', 0.3);
  });
  for (let n = 1; n < 26; n++) {
    const big = [1, 5, 10, 14, 20, 22, 23].includes(n);
    const rt = big ? film(640, 896) : film(320, 448);
    shoot(s, rt, () => roadCam(s, Math.min(n, 23)), () => {
      road(s, 3 + n, Math.min(n, 23), {eyes: n === 23 ? {open: 0} : {}});
      if (n === 24) s.unk.group.visible = props(s).his.visible = false;
    });
    if (n < 24) a.doors.push(rt.texture);
    else a[n === 24 ? 'empty' : 'awake'] = rt.texture;
  }
  s.scene.fog = null;
  return a;
};

// ---------------------------------------------------------------- the calendar

/** How far door `d` is open at `t`. The two on the night you skipped open slowly, with nobody there. */
const ajar = (d: number, t: number) => {
  const o = opens(d);
  if (d === 15 || d === 16) return ss(o, o + 1.5, t);
  if (d === 23) return ss(o, o + 0.95, t);
  return eout(o, o + 0.34, t) + 0.05 * hit(o + 0.2, t, 0.18) * Math.sin((t - o) * 26);
};
const wall = (s: Stage, t: number, o: {moon?: number; amb?: number; bulbs?: number; glow?: number; lit?: number} = {}) => {
  const p = props(s);
  const a = photos(s);
  s.room.group.visible = false;
  p.calendar(0, o.bulbs ?? 1);
  for (let d = 1; d < 24; d++) {
    p.swing(d, ajar(d, t));
    p.hang(d, d === 23 && t > EYES ? a.awake : a.doors[d - 1], o.glow ?? 2.2);
  }
  s.spot({from: v(XW - 2.6, 4.6, 4.2), to: v(XW + 0.1, 1.5, 0), color: '#a8c4ff', power: 105 * (o.moon ?? 1), angle: 0.52, soft: 0.8, beam: 0.05, radius: 5});
  s.ambient('#7f9cd0', '#26324a', o.amb ?? 0.42);
  if (o.lit) {
    const d = spot(o.lit);
    s.point({at: v(XW + d.x + 0.03, d.y, 0.17), color: '#9fc4ff', power: 0.16 * clamp(ajar(o.lit, t))});
  }
  p.snow(t, v(XW, 1.6, 1.3), v(4.2, 4.4, 2.4), {r: 0.0075, wind: 0.12, fall: 0.5});
  return p;
};
/** Straight in front of door `n`, where its picture fills the frame from top to bottom. */
const flush = (n: number, d = 0): V3 => v(XW + spot(n).x, spot(n).y, -0.094 + 0.175 / Math.tan((FOV * Math.PI) / 360) + d);
/** Flies from `from` into picture `n`. The next shot starts on the same picture, so nobody sees the cut. */
const into = (n: number, t0: number, t1: number, from: V3, look?: V3) => (t: number): Cam => {
  const c = v(XW + spot(n).x, spot(n).y, -0.094);
  const k = ss(t0, t1, t) * 0.25 + ein(t0, t1, t, 3.2) * 0.75;
  const pos = mix(from, flush(n), k);
  return {pos, look: mix(look ?? c, c, clamp(k * 2.2)), fov: FOV, focus: Math.max(0.3, pos.z + 0.05), blur: 12, shake: 0.4 * (1 - k)};
};
const near = (n: number, x: number, y: number, z: number) => v(XW + spot(n).x + x, spot(n).y + y, z);

// ---------------------------------------------------------------- your room

/** 12:24 AM. Uses one spotlight and one point light. The door stands open to the dark hall. */
const bedroom = (s: Stage, t: number, o: {moon?: number; amb?: number; door?: number; hall?: number} = {}) => {
  const c = storyClock(t);
  const p = props(s);
  dark(s, {moon: o.moon ?? 0.8, leak: 0, amb: o.amb ?? 0.24});
  s.room.raise(0.2);
  s.room.door.rotation.y = 1.75 * (o.door ?? 1);
  s.room.setClock(`${c.hh}:${c.mm}`, Math.floor(t * 2) % 2 === 0);
  s.room.glass.visible = false;
  p.coat.visible = true;
  s.point({at: v(0.72, 1.85, -7.25), color: '#8fb0ff', power: 0.55 * (o.hall ?? 1)});
  return p;
};

export const STAND = v(-0.02, 0, -2.04);
/** Where the phone is when he holds it in front of his chest with his back to the wall. */
export const PHONE = v(-0.02, 0.92, -1.72);
/** The phone in the kid's hands at `P`, its screen toward `eye`. */
const grips = (s: Stage, P: V3, eye: V3): {L: Hand; R: Hand} => {
  const g = s.phone.group;
  const up = v(0, 1, 0);
  g.visible = true;
  g.position.copy(P);
  g.lookAt(eye);
  const n = eye.clone().sub(P).normalize();
  const x = v().crossVectors(up, n).normalize();
  const u = v().crossVectors(n, x);
  const from = (a: number, b: number, c: number) => v().addScaledVector(x, a).addScaledVector(u, b).addScaledVector(n, c);
  const hand = (k: number): Hand => ({
    world: true,
    to: P.clone().add(from(k * 0.052, -0.085, -0.028)).toArray(),
    dir: from(-k * 0.25, 0.95, 0.12).toArray(),
    palm: from(-k * 0.35, 0.1, 1).toArray(),
    curl: [0.5, 0.35, 0.35, 0.35, 0.4],
    pole: [-k * 0.8, -0.5, 0.1],
  });
  return {L: hand(-1), R: hand(1)};
};
/** You, with your back against the wall and the phone as the only light. */
const cornered = (s: Stage, t: number, eyes: Partial<Eyes>, o: {head?: P3; phone?: V3; at?: V3; lean?: number; foot?: [P3, P3]; light?: number} = {}) => {
  const P = o.phone ?? PHONE;
  const at = o.at ?? STAND;
  const face = at.clone().add(v(0, 1.13, 0.1));
  s.kid.pose({at: at.toArray(), yaw: 0, lean: o.lean ?? -0.02, head: o.head ?? [0, 0.34, 0], foot: o.foot, eyes, ...grips(s, P.clone().add(v(n1(t * 0.9, 21) * 0.004, n1(t * 0.8, 22) * 0.004, 0)), face)});
  s.phone.screen.color.setScalar(1.5);
  if (o.light !== 0) glow(s, P.clone().lerp(face, 0.12), face, 1.5 * (o.light ?? 1), COOL);
};

/** What you see: the phone in your hands. The top edge of the phone sits `top` pixels below the top of the frame. */
const POV = v(-0.02, 1.13, -1.86);
const AHEAD = v(-0.1, 0.72, 1.4);
const mine = (s: Stage, t: number, fov: number, top: number, dist = 0.215, eye = POV, to = AHEAD) =>
  inHand(s, t, null, eye, to, dist, dist * Math.tan((fov * Math.PI) / 360) * (1 - top / 960) - 0.0808);

const APP = 1.72;
const appCam = (): Cam => ({pos: v(XW, APP, 5.6), look: v(XW, APP, 0), fov: 37});
/** The calendar as the app shows it, drawn before the shot puts its own things in place. `gone` empties that many windows. */
const appWall = (s: Stage, t: number, o: {gone?: number; crack?: number; bulbs?: number; moon?: number} = {}) => {
  const pic = picture(s, 'wall', 512, 1030, appCam, () => {
    const p = wall(s, t, {bulbs: o.bulbs, moon: 1.6 * (o.moon ?? 1), amb: 1.0 * (o.moon ?? 1), glow: 3.2});
    for (let d = 1; d <= (o.gone ?? 0); d++) p.hang(d, photos(s).empty, 1.6);
    if (o.crack) p.swing(24, o.crack);
  });
  s.reset(t);
  return pic;
};
/** Fixed cameras of the house: one in the hall, one in the corner of your room. */
export const HALLCAM: Cam = {pos: v(0.42, 2.46, -7.65), look: v(1.12, 0.55, -4.3), fov: 58, blur: 0, shake: 0};
export const ROOMCAM: Cam = {pos: v(-1.82, 2.45, 1.75), look: v(0.12, 0.55, -1.55), fov: 56, blur: 0, shake: 0};
const STEPS = [44.0, 44.5, 45.0, 45.5, 46.0, 46.5, 47.0, 47.5];
export const patrol = (t: number) => walk(t, STEPS, v(1.0, 0, -3.0), v(1.05, 0, -5.4));
const tape = {sat: 0.12, vignette: 0.55, grain: 0.13, bloom: 0.3, gain: [0.94, 1, 0.97] as P3, exposure: 1.5};

/** Runs toward the camera; feet land on the beats. `z` is where he is on the road. */
const PACE = 3.1;
const dash = (t: number) => -13.5 + PACE * (t - run[0]);
const running = (t: number): Pose => {
  const T = run[1] - run[0];
  const ph = ((t - run[0]) / T) * Math.PI;
  const swing = Math.sin(ph);
  const leg = (k: number): P3 => [k * 0.07, 0.03 + 0.2 * Math.max(0, Math.cos(ph) * k), 0.3 * swing * k];
  return {
    at: [XS + 0.05 * n1(t * 2, 3), 0.03 + 0.05 * Math.abs(Math.cos(ph)), dash(t)],
    yaw: 0,
    lean: 0.3,
    head: [0.75 * ss(50.35, 50.6, t) * (1 - ss(50.95, 51.15, t)), -0.12, 0.06 * swing],
    foot: [leg(1), leg(-1)],
    knee: [0, 0.4, 1],
    L: {to: [0.17, 0.75 + 0.1 * swing, 0.12 - 0.26 * swing], curl: 1, pole: [0.5, -0.2, -1]},
    R: {to: [-0.17, 0.78 - 0.1 * swing, 0.16 + 0.2 * swing], curl: 1, pole: [-0.5, -0.2, -1]},
    eyes: {...FEAR, y: 0.1},
  };
};
/** The street at night. Nobody is ever on it but you. */
const street = (s: Stage, t: number, z: number, o: {lamp?: number; aim?: V3; angle?: number; moon?: number; beam?: number} = {}) => {
  const p = props(s);
  p.road.visible = p.street.visible = true;
  p.wild.visible = p.pane.visible = false;
  s.room.group.visible = false;
  s.scene.fog = FOG;
  p.moonOver(z, 0.75 * (o.moon ?? 1));
  s.ambient('#6f8fc4', '#46587a', 0.5);
  p.lamp.color.set('#ffd7a0').multiplyScalar(6);
  s.spot({from: v(XS - 2.2, 4.34, -9), to: o.aim ?? v(XS - 1.7, 0, -9), color: '#ffcf9a', power: 120 * (o.lamp ?? 1), angle: o.angle ?? 1.1, soft: 0.9, beam: o.beam ?? 0.12, near: 0.2, radius: 6});
  return p;
};

/** Four of his fingers come out of the glass and close around the edge of the phone. `k` 0..1. */
const reachOut = (s: Stage, t: number, k: number) => {
  const g = s.phone.group;
  g.updateMatrixWorld(true);
  const f = s.unk;
  const size = 0.3;
  f.group.scale.setScalar(size);
  const turn = new THREE.Matrix3().setFromMatrix4(g.matrixWorld);
  const d = (x: number, y: number, z: number) => v(x, y, z).applyMatrix3(turn).toArray();
  // they rise steeply out of the glass, then bend over the edge
  const a = 1.12;
  const dir = v(-Math.cos(a), 0.06, Math.sin(a));
  const root = v(lerp(0.006, -0.012, k), 0.016, lerp(-0.02, 0.0036, k)).addScaledVector(dir, -0.78 * 0.12 * size);
  const c = (i: number) => lerp(0.35, 1.08, k) + 0.07 * n1(t * 1.6, i) + 0.1 * hit(76.3 + i * 0.09, t, 0.12);
  f.pose({
    at: g.localToWorld(v(0.02, -0.62, -0.12)).toArray(),
    yaw: 0,
    quat: g.quaternion,
    R: {world: true, to: g.localToWorld(root).toArray(), dir: d(dir.x, dir.y, dir.z), palm: d(-Math.sin(a), 0, -Math.cos(a)), curl: [0.5, c(1), c(2), c(3), c(4)], spread: 0.1, pole: [0, 0, -1]},
  });
  // nothing but those four fingers
  f.group.children.forEach((o, i) => (o.visible = i === 10));
  f.grips[1].children.forEach((o, i) => (o.visible = i > 1));
};
/** Door 24, opened a crack from the inside. `k` how far, `g` 0..1 his fingers on its edge, `out` how far his face is out of the dark. He looks at `eye` and may `reach` for a point. */
const peek = (s: Stage, t: number, eye: V3, k: number, g: number, out: number, tilt: number, reach?: V3) => {
  props(s).swing(24, k);
  const a = 1.85 * k;
  const n = v(Math.sin(a), 0, Math.cos(a)); // out of the front of the door
  const x = v(-Math.cos(a), 0, Math.sin(a)); // toward its free edge
  const e = v(XW + 0.415, 2.06, -0.01).addScaledVector(x, 0.83 + lerp(-0.12, -0.012, g)).addScaledVector(n, -0.062);
  const f = s.unk;
  f.group.scale.setScalar(0.64);
  const at0 = v(XW - 0.2, 0.62, lerp(-0.6, -0.36, out));
  const [yaw, pitch] = gaze(new THREE.Quaternion(), eye.clone().sub(at0).sub(v(0, 1.3, 0.12)));
  const c = (i: number) => 0.76 * g + 0.03 * n1(t * 2.2, i);
  const hold: Hand = {world: true, to: e.toArray(), dir: x.clone().addScaledVector(n, 0.25).toArray(), palm: n.toArray(), curl: [0.4, c(1), c(2), c(3), c(4)], spread: 0.18, pole: [reach ? 0.6 : -0.3, -1, -0.4]};
  const pose: Pose = {at: at0.toArray(), yaw: 0, lean: 0.14, head: [yaw * 0.85, pitch * 0.6, tilt], eyes: {...COLD, size: reach ? 0.21 : 0.16, glow: reach ? 4 : 1.6}};
  f.pose(reach ? {...pose, L: hold, R: {world: true, to: reach.toArray(), pole: [-0.5, -1, 0]}} : {...pose, R: hold});
  // that hand is outside the phone
  if (reach) f.grips[1].visible = false;
};

// ---------------------------------------------------------------- the film

const raw: Shot[] = [
  {
    // The hook: he is two feet away. Everybody looks at the door, the bed, the hall.
    t0: 0,
    cam: (t) => ({pos: v(0.22, 1.2, lerp(0.5, 0.12, ss(-0.5, 1.7, t))), look: v(0.3, 0.78, -2.2), fov: 54, focus: v(0, 1, -2), blur: 8, shake: 0.5}),
    set: (t, s) => {
      bedroom(s, t, {moon: 1.3, amb: 0.6, hall: 1.5});
      s.room.south.visible = s.room.headboard.visible = false;
      cornered(s, t, {...FEAR, x: 0.8 * n1(t * 1.4, 2), y: 0.2}, {head: [0.35 * n1(t * 1.1, 4), 0.1, 0.03]});
      return {exposure: 1.5, vignette: 0.36};
    },
  },
  {
    // Someone thin at the end of the hall? It is a coat.
    t0: 1.62,
    enter: 'whipR',
    cam: (t) => ({pos: v(0.95, 1.32, lerp(-3.0, -3.5, ss(1.6, 2.2, t))), look: v(1.2, 1.18, -7.2), fov: 36, focus: 4, blur: 8}),
    set: (t, s) => {
      bedroom(s, t, {hall: 1.4});
      return {exposure: 1.3, vignette: 0.55};
    },
  },
  {
    // Under the bed?
    t0: 2.1,
    enter: 'whipL',
    cam: (t) => ({pos: v(lerp(1.25, 1.0, ss(2.1, 2.7, t)), 0.3, 0.5), look: v(-0.5, 0.24, 1.15), fov: 44, focus: 1.3, blur: 10}),
    set: (t, s) => {
      bedroom(s, t, {moon: 0.5});
      s.spot({from: v(1.5, 2.1, 0.2), to: v(0.1, 0.1, 1.1), color: COOL, power: 22, angle: 0.5, soft: 1, radius: 6});
      return {exposure: 1.3, vignette: 0.6};
    },
  },
  {
    // You look everywhere but at the thing in your hands. Then you look down.
    t0: 2.58,
    enter: 'push',
    cam: (t) => ({pos: v(-0.04, 1.2, -0.98), look: v(-0.02, 1.05, -1.95), fov: lerp(43, 37, ss(2.5, 3.6, t)), focus: 0.86, blur: 14, shake: 0.7}),
    set: (t, s) => {
      bedroom(s, t, {moon: 0.4});
      const down = ss(3.12, 3.24, t);
      const side = t < 2.86 ? -1 : 1;
      cornered(s, t, {...FEAR, x: lerp(0.9 * side, 0, down), y: lerp(0.15, -0.95, down), size: lerp(0.17, 0.12, down)}, {head: [lerp(-0.35 * side, 0, down), lerp(-0.04, 0.24, down), 0]});
      return {exposure: 1.25, vignette: 0.5, glitch: 0.9 * ss(3.42, 3.55, t)};
    },
  },
  {
    // Twenty-three nights earlier.
    t0: rewind,
    cam: (t) => {
      const k = ss(rewind, 5, t);
      return {pos: v(lerp(1.0, 0.86, k), lerp(1.66, 1.54, k), 1.62), look: v(-0.36, 0.66, 1.76), fov: 50, focus: lerp(1.45, 1.7, ss(4.4, 4.75, t)), blur: 14, shake: 0.3};
    },
    set: (t, s) => {
      bedroom(s, t, {moon: 1.2, amb: 0.9, door: 0});
      s.room.standPhoto.visible = false;
      s.room.clock.rotation.y = Math.PI / 2 - 0.12;
      s.room.clock.position.set(-0.08, 0.52, 0.05);
      const on = eout(buzz[0], buzz[0] + 0.12, t);
      const shake = hit(buzz[0], t, 0.32) * Math.sin(t * 190) * 0.0022;
      const g = s.phone.group;
      g.visible = true;
      g.up.set(-1, 0, 0);
      g.position.set(0.1 + shake, 0.526, 1.74);
      g.lookAt(v(0.1 + shake, 2, 1.76));
      s.phone.page(storyClock(t), true, null);
      s.phone.screen.color.setScalar(0);
      if (on) {
        wake(s.phone, t, ['I made you', 'something.'], buzz[0]);
        s.phone.screen.color.setScalar(1.6 * on);
        s.spot({from: v(0.1, 0.86, 1.74), to: v(-0.66, 0.93, 1.74), color: COOL, power: 0.42 * on, angle: 0.36, soft: 1, shadow: false});
      }
      s.room.wear('lie');
      const wakeUp = eout(4.5, 4.66, t);
      const bed = inBed();
      const [yaw, pitch, roll] = gaze(bed.quat!, v(0.85, 0.35, -0.05), v(0, 0.25, 1));
      s.kid.pose({...bed, head: [lerp(-0.5, yaw, wakeUp), lerp(0.4, pitch, wakeUp), roll * wakeUp], L: {to: [0.12, 0.2, 0.2], curl: 0.5}, R: {to: [-0.12, 0.2, 0.2], curl: 0.5}, eyes: {open: wakeUp * blink(t, 4.72), size: 0.24}});
      return {exposure: 1.25, vignette: 0.5, glitch: 1.1 * (1 - ss(rewind + 0.12, rewind + 0.42, t))};
    },
  },
  {
    // "I made you something."
    t0: 4.95,
    enter: 'push',
    exit: 'push',
    cam: (t) => ({pos: povEye, look: povDoor, fov: lerp(44, 41, ss(4.95, 6.9, t)) - 9 * ein(6.98, 7.45, t, 2), focus: 0.2, blur: 40, shake: 0.12}),
    set: (t, s) => {
      const small = picture(s, 'wall', 512, 1030, appCam, () => wall(s, 0, {moon: 1.6, amb: 1}));
      s.reset(t);
      bedroom(s, t, {door: 0});
      mine(s, t, 44, 250, 0.196, povEye, povDoor);
      chat(s.phone, t, small);
      return {exposure: 1.2, vignette: 0.4};
    },
  },
  {
    // Twenty-four doors.
    t0: 7.42,
    enter: 'push',
    cam: (t) => {
      const k = eout(7.42, 8.7, t, 2.6);
      return {pos: v(XW + lerp(0.0, -0.18, k), lerp(1.85, 1.5, k), lerp(0.9, 5.0, k)), look: v(XW, lerp(1.85, 1.55, k), 0), fov: 44, focus: lerp(0.9, 5.0, k), blur: 10, roll: lerp(0.05, 0, k)};
    },
    set: (t, s) => {
      wall(s, t, {bulbs: ss(7.5, 8.3, t) * 1.2, moon: lerp(0.35, 1.15, ss(7.45, 8.4, t))});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // Door one.
    t0: 8.88,
    enter: 'whipL',
    cam: into(1, 9.1, 10.2, near(1, 0.42, 0.3, 1.25)),
    set: (t, s) => {
      wall(s, t, {lit: 1, glow: lerp(2.6, 1, ss(9.6, 10.15, t))});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // A man in the snow. You have to look for him.
    t0: 10.2,
    cam: (t, s) => {
      const c = roadCam(s, 1, t, 10.2);
      const k = eout(11.5, 11.85, t, 3);
      const p = props(s).his.position;
      return {...c, look: mix(c.look, p.clone().add(v(0, -0.35, 0)), k), fov: lerp(lerp(FOV, 37, ss(10.2, 11.5, t)), lerp(10.5, 8.6, ss(11.8, 13.6, t)), k), focus: 34, blur: 4, shake: lerp(0.5, 0.22, k)};
    },
    set: (t, s) => {
      road(s, t, 1);
      // close to such a long lens a flake would be as big as his head
      props(s).snow(t, v(XS, 1.7, EYE.z - 13), v(6, 4.6, 15), {r: 0.016, wind: 0.5});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // Rule one: the second door stays shut.
    t0: 13.68,
    enter: 'whipR',
    cam: (t) => ({pos: povEye, look: povDoor, fov: lerp(45, 41, ss(13.7, 15.9, t)), focus: 0.2, blur: 40, shake: 0.14, roll: 0.012 * jolt(t, [tap[1] + 0.08])}),
    set: (t, s) => {
      // pinched open on the first doors, so that door 2 is in the middle of the frame
      const pic = picture(s, 'near', 512, 1030, () => ({pos: v(XW - 0.32, 0.05, 2.2), look: v(XW - 0.32, 0.05, 0), fov: 37}), () => {
        const p = wall(s, t, {moon: 1.6, amb: 1, glow: 3.2});
        p.swing(2, 0.07 * Math.abs(jolt(t, [tap[1] + 0.08, tap[1] + 0.24, tap[1] + 0.4])));
      });
      s.reset(t);
      bedroom(s, t, {door: 0});
      mine(s, t, 45, 330, 0.2, povEye, povDoor);
      calendar(s.phone, t, pic, `Door 2 opens in ${wait(t)}`);
      ripple(s.phone, 450, 806, t, tap[1]);
      return {exposure: 1.2, vignette: 0.4};
    },
  },
  {
    // Rule two: something in there knocks when it is time.
    t0: 15.95,
    enter: 'whipR',
    cam: (t) => {
      const k = ss(15.95, 18.2, t);
      return {pos: near(2, lerp(-0.62, -0.38, k), lerp(0.1, 0.04, k), lerp(0.95, 0.66, k)), look: near(2, 0.0, 0.03, 0), fov: 42, focus: lerp(1.0, 0.7, k), blur: 12, roll: 0.03 + 0.012 * jolt(t, knock)};
    },
    set: (t, s) => {
      const p = wall(s, t, {moon: 0.55, bulbs: 0.5});
      const j = jolt(t, knock);
      p.swing(2, 0.05 * Math.abs(j));
      const red = Math.max(...knock.map((k) => hit(k, t, 0.22)));
      s.point({at: near(2, -0.1, 0.02, 0.09), color: '#ff2a1c', power: 0.08 * red});
      return {exposure: 1.3, vignette: 0.55};
    },
  },
  {
    // Rule three. He wrote that one himself.
    t0: 18.18,
    enter: 'whipL',
    cam: (t) => {
      const k = ss(18.2, 20.6, t);
      return {pos: v(lerp(0.16, 0.06, k), lerp(1.24, 1.18, k), lerp(1.3, 1.36, k)), look: v(-0.4, 0.8, 1.7), fov: 42, focus: lerp(0.72, 0.6, k), blur: 20, roll: 0.06};
    },
    set: (t, s) => {
      bedroom(s, t, {moon: 0.5, door: 0.3});
      const on = eout(buzz[1], buzz[1] + 0.14, t);
      const g = s.phone.group;
      g.visible = true;
      g.up.set(-0.25, 0.6, 1);
      g.position.set(-0.36 + hit(buzz[1], t, 0.3) * Math.sin(t * 190) * 0.0018, 0.87, 1.64);
      g.lookAt(v(0.02, 1.4, 1.28));
      s.phone.screen.color.setScalar(0);
      s.phone.page(storyClock(t), true, null);
      if (on) {
        wake(s.phone, t, ['Keep me', 'close.'], buzz[1]);
        s.phone.screen.color.setScalar(1.5 * on);
        s.spot({from: v(-0.38, 0.95, 1.74), to: v(-0.68, 0.92, 1.74), color: COOL, power: 0.2 * on, angle: 1.2, soft: 1, near: 0.02, radius: 7, bias: 0.03});
      }
      s.room.wear('lie');
      s.kid.pose(inBed({at: [-0.7, 0.8, 1.3], head: [-0.7, 0.4, 0.1], L: {to: [0.12, 0.2, 0.2], curl: 0.5}, R: {to: [-0.12, 0.2, 0.2], curl: 0.5}, eyes: {open: 0}}, 0.36));
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // Every door cuts it in half.
    t0: 20.6,
    enter: 'whipR',
    exit: 'whipR',
    cam: (t) => {
      const x = lerp(-0.3, 0.42, 0.5 * ss(20.6, 23.7, t) + 0.5 * (ss(20.8, 21.3, t) * 0.1 + ss(21.45, 21.95, t) * 0.4 + ss(22.25, 22.75, t) * 0.5));
      return {pos: v(XW + x + 0.12, 0.42, 1.12), look: v(XW + x, 0.3, 0), fov: 43, focus: 1.12, blur: 12, roll: -0.02};
    },
    set: (t, s) => {
      const n = t < 21.7 ? 2 : t < 22.5 ? 3 : 4;
      wall(s, t, {lit: n, glow: 2});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    t0: 23.68,
    enter: 'whipR',
    cam: into(5, 23.75, 24.62, near(5, -0.25, 0.2, 1.05)),
    set: (t, s) => {
      wall(s, t, {lit: 5, glow: lerp(2.4, 1, ss(24.2, 24.6, t))});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // The same road. The same man.
    t0: 24.62,
    exit: 'whipR',
    cam: (t, s) => ({...roadCam(s, 5, t, 24.62), fov: lerp(FOV, 25, eout(24.7, 25.5, t, 2)), blur: 8}),
    set: (t, s) => {
      road(s, t, 5);
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // Six, seven, eight, nine, ten.
    t0: 25.48,
    enter: 'whipR',
    cam: (t) => {
      const k = ss(25.45, 26.1, t);
      const from = v(XW + lerp(0.62, -0.42, k), 0.86, 1.0);
      const c = into(10, 26.05, 26.95, from, v(XW + lerp(0.5, -0.64, k), 0.66, 0))(t);
      return {...c, roll: 0.03 * (1 - k)};
    },
    set: (t, s) => {
      wall(s, t, {lit: 10, glow: lerp(2.4, 1, ss(26.5, 26.92, t))});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // He has tilted his head.
    t0: 26.95,
    exit: 'whipL',
    cam: (t, s) => ({...roadCam(s, 10, t, 26.95), fov: lerp(FOV, 29, eout(27.05, 27.6, t, 2)), blur: 8}),
    set: (t, s) => {
      road(s, t, 10, {head: [0, 0.05, 0.36 * ss(27.0, 27.4, t)]});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // Up the side: eleven to fourteen.
    t0: 27.6,
    enter: 'whipL',
    cam: (t) => {
      const k = ss(27.55, 28.12, t);
      const y = lerp(0.95, 2.5, k);
      return into(14, 28.1, 29.12, v(XW - 0.36, y, 1.0), v(XW - 0.64, lerp(1.0, spot(14).y, k), 0))(t);
    },
    set: (t, s) => {
      wall(s, t, {lit: 14, glow: lerp(2.4, 1, ss(28.7, 29.08, t))});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // A thousand feet.
    t0: 29.12,
    exit: 'push',
    cam: (t, s) => ({...roadCam(s, 14, t, 29.12), fov: lerp(FOV, 33, ss(29.2, 30.5, t)), blur: 9}),
    set: (t, s) => {
      road(s, t, 14, {eyes: {open: blink(t, 29.86)}, head: [0, 0.06, -0.1 + 0.3 * ss(29.5, 30.2, t)]});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // That is your street.
    t0: 30.48,
    enter: 'push',
    cam: (t) => ({pos: v(lerp(-3.15, -2.95, ss(30.5, 31.8, t)), 1.34, -0.62), look: v(-1.6, 1.22, -0.6), fov: 50, focus: 1.3, blur: 12, shake: 0.5}),
    set: (t, s) => {
      const p = bedroom(s, t, {moon: 0.2, amb: 0.3});
      p.snow(t, v(-2.75, 1.5, -0.35), v(0.9, 2.2, 1.8), {r: 0.006, wind: 0.05, k: 0.9});
      const look = ss(30.75, 31.1, t);
      const f = v(-1.62, 1.13, -0.65);
      const P = v(-1.83, 0.97, -0.62);
      s.kid.pose({at: [-1.6, 0, -0.65], yaw: -Math.PI / 2, lean: 0.05, head: [0.06 * n1(t, 3), lerp(0.4, 0.06, look), 0], eyes: {...FEAR, size: 0.2, y: lerp(-0.6, 0.0, look), x: 0.7 * Math.sin((t - 31.0) * 5) * ss(31.0, 31.2, t)}, ...grips(s, P, f)});
      s.phone.page(storyClock(t), true, null);
      s.phone.screen.color.setScalar(1.4);
      glow(s, P.clone().lerp(f, 0.1), f, 1.3);
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // Nobody.
    t0: 31.72,
    enter: 'push',
    cam: (t) => {
      const k = ss(31.7, 33.1, t);
      return {pos: v(XS - 0.25, 3.35, 5.6), look: v(XS + lerp(-0.9, 0.5, k), 0.9, -9), fov: lerp(44, 40, k), focus: 12, blur: 9, shake: 0.5};
    },
    set: (t, s) => {
      const p = street(s, t, -9);
      p.pane.visible = true;
      p.pane.position.set(-0.3, 3.3, 4.75);
      p.trail(0, 0);
      p.snow(t, v(XS, 3.2, 1.2), v(4.5, 5, 5), {r: 0.011, wind: 0.3});
      return {exposure: 1.35, vignette: 0.45};
    },
  },
  {
    // So you put it down and leave it there.
    t0: 33.05,
    enter: 'whipL',
    cam: (t) => {
      const k = ss(33.0, 34.95, t);
      return {pos: v(lerp(0.98, 0.86, k), lerp(0.86, 0.78, k), lerp(1.72, 1.78, k)), look: v(0.06, 0.58, 1.86), fov: 38, focus: 0.84, blur: 18, shake: 0.35};
    },
    set: (t, s) => {
      bedroom(s, t, {moon: 0.9, amb: 0.6, door: 0});
      s.room.standPhoto.visible = false;
      s.room.clock.rotation.y = Math.PI / 2 - 0.2;
      s.room.clock.position.set(-0.13, 0.52, 0.03);
      const c = storyClock(t);
      s.room.setClock(`${c.hh}:${c.mm}`, Math.floor(t * 2) % 2 === 0);
      const put = ein(33.0, facedown, t, 1.6);
      const off = ss(facedown + 0.12, facedown + 0.62, t);
      const shake = hit(buzz[2], t, 0.5) * Math.sin(t * 190) * 0.0026;
      const g = s.phone.group;
      const y = lerp(0.66, 0.5262, put);
      g.visible = true;
      g.up.set(-1, 0, 0);
      g.position.set(0.16 + shake, y, 1.77);
      g.lookAt(v(0.16 + shake, -2, 1.77));
      s.phone.screen.color.setScalar(1.5);
      const on = eout(buzz[2], buzz[2] + 0.2, t);
      s.point({at: v(0.16, 0.522, 1.77), color: '#ff3a2a', power: 0});
      s.kid.pose(inBed({at: [-0.3, 0.8, 1.32], head: [-0.5, 0.45, 0], eyes: FEAR, L: {to: [0.12, 0.2, 0.2]}, R: {world: true, to: [lerp(0.11, -0.12, off), lerp(y + 0.035, 0.62, off), 1.73], dir: [1, -0.12, 0.1], palm: [0, -1, 0], curl: 0.22, spread: 0.2, pole: [-0.4, 0.4, 0.8]}}));
      // it lights up underneath
      s.spot({from: v(0.16, 0.548, 1.6), to: v(0.16, 0.5, 1.77), color: COOL, power: 0.25 * on, angle: 1.2, soft: 1, near: 0.01, radius: 6, shadow: false});
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // Two doors, and nobody there.
    t0: 34.92,
    cam: (t) => {
      const k = ss(34.9, 37.1, t);
      return {pos: v(XW + lerp(-0.02, -0.34, k), lerp(2.55, 2.72, k), lerp(1.35, 1.0, k)), look: v(XW - 0.46, 2.82, 0), fov: 43, focus: lerp(1.35, 1.0, k), blur: 10, roll: -0.03, shake: 0.7};
    },
    set: (t, s) => {
      wall(s, t, {lit: 15, moon: 0.7, bulbs: 0.45 + 0.1 * n1(t * 9, 2), glow: 2});
      const d = spot(16);
      s.point({at: v(XW + d.x, d.y, 0.17), color: '#9fc4ff', power: 0.16 * ajar(16, t)});
      return {exposure: 1.3, vignette: 0.55};
    },
  },
  {
    // Across the top and down: seventeen to twenty.
    t0: 37.0,
    enter: 'whipR',
    cam: (t) => {
      const k = ss(36.95, 37.6, t);
      const y = 2.86 - 0.44 * ss(0.65, 1, k);
      return into(20, 37.62, 38.5, v(XW + lerp(0.0, 0.42, k), y, 1.0), v(XW + lerp(0, 0.64, k), lerp(2.86, spot(20).y, ss(0.6, 1, k)), 0))(t);
    },
    set: (t, s) => {
      wall(s, t, {lit: 20, glow: lerp(2.4, 1, ss(38.05, 38.45, t))});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // Sixteen feet. Now you can see what is on his phone.
    t0: 38.5,
    cam: (t, s) => {
      const c = roadCam(s, 20, t, 38.5);
      const k = ss(39.1, 39.7, t);
      return {...c, look: mix(c.look, props(s).his.position.clone().add(v(0.05, 0, 0)), 0.2 * k), fov: lerp(FOV, 33, k), focus: lerp(3, 2.6, k)};
    },
    set: (t, s) => {
      road(s, t, 20, {head: [0, 0.12, 0.32 * ss(38.6, 39.4, t)]});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // Inside your house: somebody in the hall is looking at you.
    t0: 39.9,
    enter: 'push',
    cam: (t) => ({pos: v(1.0, 1.55, lerp(-4.9, -4.0, ss(39.9, 41.9, t))), look: v(0.72, 1.02, -0.6), fov: 38, focus: v(0.45, 1, -0.35), blur: 12, shake: 0.9}),
    set: (t, s) => {
      bedroom(s, t, {moon: 1.2, amb: 0.2});
      const turn = eout(40.5, 40.85, t);
      const at0 = v(0.5, 0, -0.35);
      const f = at0.clone().add(v(lerp(-0.1, 0.02, turn), 1.13, -0.08));
      const P = v(lerp(0.18, 0.56, turn), 0.95, lerp(-0.3, -0.7, turn));
      s.kid.pose({at: at0.toArray(), yaw: lerp(-1.5, -3.0, turn), head: [0, lerp(0.35, 0.02, turn), 0], eyes: {...FEAR, y: 0.1}, ...grips(s, P, f)});
      s.phone.page(storyClock(t), true, null);
      glow(s, P.clone().lerp(f, 0.1), f, 1.6);
      return {exposure: 1.35, vignette: 0.55};
    },
  },
  {
    // You check every room.
    t0: 41.7,
    enter: 'whipL',
    cam: (t) => {
      const z = lerp(-2.7, -4.7, ss(41.7, 44.7, t));
      const sway = 0.018 * Math.sin((t - 41.7) * 9);
      const found = eout(43.26, 43.5, t);
      return {pos: v(1.0 + sway, 1.2 + 0.014 * Math.abs(Math.sin((t - 41.7) * 9)), z), look: v(lerp(1.0 + 0.5 * Math.sin((t - 41.9) * 3.1), 1.3, found), lerp(1.08, 1.12, found), z - 2.8), fov: lerp(52, 38, found), focus: lerp(2.4, 2.5, found), blur: 8, shake: 1.2};
    },
    set: (t, s) => {
      const p = props(s);
      dark(s, {moon: 0, leak: 0, amb: 0.1});
      s.room.door.rotation.y = 1.75;
      p.coat.visible = true;
      s.point({at: v(0.75, 1.5, -7.55), color: '#8fb0ff', power: 0.42});
      const found = eout(43.3, 43.5, t, 2);
      const z = lerp(-2.7, -4.7, ss(41.7, 44.7, t));
      const a = (t - 41.8) * 3.1;
      s.spot({from: v(lerp(1.1, 0.8, found), 1.05, z), to: v(lerp(1.0 + 0.62 * Math.sin(a), COAT.x, found), lerp(0.85 + 0.35 * Math.sin(a * 1.7), 1.25, found), lerp(z - 2.2, COAT.z, found)), color: '#e4ecff', power: lerp(24, 13, found), angle: 0.24, soft: 0.6, beam: 0.3, radius: 4});
      return {exposure: 1.3, vignette: 0.6, grain: 0.06};
    },
  },
  {
    // Dad checks the cameras.
    t0: 44.6,
    cam: () => HALLCAM,
    set: (t, s) => {
      const p = props(s);
      dark(s, {moon: 0, leak: 0, amb: 0.5});
      s.room.door.rotation.y = 1.75;
      p.coat.visible = true;
      s.spot({from: v(0.5, 2.4, -7.6), to: v(1.05, 0.4, -4.6), color: '#ffffff', power: 9, angle: 0.75, soft: 1, radius: 8});
      const w = patrol(t);
      const f = v(w.at[0], 1.12, w.at[2] - 0.08);
      const P = v(w.at[0] + 0.02, 0.92, w.at[2] - 0.34);
      s.kid.pose({...w, head: [0.7 * Math.sin((t - 44.6) * 2.1), 0.1, 0], eyes: FEAR, ...grips(s, P, f)});
      s.phone.page(storyClock(t), true, null);
      s.phone.screen.color.setScalar(1.6);
      glow(s, P.clone().lerp(f, 0.1), f, 1.6);
      return {...tape, glitch: t < 44.72 ? 0.8 : t > 46.88 && t < 46.98 ? 0.6 : 0};
    },
  },
  {
    // Four feet.
    t0: 47.42,
    enter: 'push',
    cam: into(22, 47.75, 48.62, near(22, -0.3, 0.2, 1.1), near(22, -0.02, 0.12, 0)),
    set: (t, s) => {
      wall(s, t, {lit: 22, moon: 0.7, bulbs: 0.5, glow: lerp(2, 1, ss(48.1, 48.58, t))});
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    t0: 48.62,
    exit: 'push',
    cam: (t, s) => ({...roadCam(s, 22, t, 48.62), shake: 0.9}),
    set: (t, s) => {
      road(s, t, 22, {head: [0, 0.22, 0.4 * ss(48.75, 49.4, t)], eyes: {open: blink(t, 49.2)}});
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // You run.
    t0: 49.6,
    enter: 'push',
    cam: (t) => ({pos: v(XS + 0.32, 0.82, dash(t) + 1.75 + 0.2 * Math.sin(t * 3)), look: v(XS, 0.98, dash(t)), fov: 50, focus: 1.6, blur: 14, shake: 3.2, roll: 0.05 * Math.sin(t * 5)}),
    set: (t, s) => {
      const p = street(s, t, dash(t), {beam: 0.02});
      p.trail(-30, dash(t) - 0.3, 0, 0.62, 0.5);
      s.kid.pose(running(t));
      const g = s.kid.grips[1];
      g.updateWorldMatrix(true, false);
      s.phone.group.visible = true;
      s.phone.group.position.copy(g.localToWorld(v(0, 0.05, 0.03)));
      s.phone.group.lookAt(s.kid.headWorld());
      s.phone.page(storyClock(t), true, null);
      s.phone.screen.color.setScalar(1.5);
      s.spot({from: v(XS + 0.5, 1.1, dash(t) + 1.9), to: v(XS, 1.0, dash(t)), color: '#9dbcff', power: 5, angle: 0.5, soft: 1, radius: 8});
      p.snow(t, v(XS, 1.5, dash(t) + 0.2), v(4, 3.6, 4), {r: 0.012, wind: 1.6, fall: 1.2});
      return {exposure: 1.35, vignette: 0.45};
    },
  },
  {
    // Still four feet. The only footprints are yours.
    t0: 51.15,
    enter: 'whipR',
    cam: (t) => {
      const k = ss(51.15, 52.6, t);
      const z = eout(52.0, 52.3, t, 3);
      const wide = v(XS + lerp(1.0, 0.8, k), lerp(1.35, 1.9, k), lerp(-3.2, -2.6, k));
      return {pos: mix(wide, v(XS + 0.36, 1.3, -4.72), z), look: mix(v(XS - 0.1, lerp(0.85, 0.5, k), -6.6), v(XS + 0.18, 0.985, -5.86), z), fov: lerp(47, 30, z) - 4 * ss(52.3, 53.4, t), focus: lerp(3.0, 1.19, z), blur: lerp(7, 12, z), shake: 0.9};
    },
    set: (t, s) => {
      const f = picture(s, 'face', 512, 1030, () => ({...roadCam(s, 22), fov: 36}), () => road(s, t, 22, {eyes: {size: 0.15}}));
      s.reset(t);
      const p = street(s, t, -5.6, {lamp: 0.42, aim: v(XS - 0.9, 0, -7), angle: 0.85, moon: 1.5, beam: 0.02});
      s.spot({from: v(XS + 2.6, 2.4, -1.6), to: v(XS, 0.8, -5.6), color: '#a9c4ff', power: 26, angle: 0.4, soft: 1, radius: 6});
      p.trail(-46, -5.75, 0, 0.75, 0.55);
      const turn = ss(51.5, 51.9, t);
      const at0 = v(XS, p.ground(0, -5.6) + 0.02, -5.6);
      const pant = Math.sin(t * 9) * 0.02;
      const P = at0.clone().add(v(0.22, 1.01 + pant, -0.26));
      s.kid.pose({at: at0.toArray(), yaw: Math.PI, lean: 0.06 + pant, head: [-0.45 * turn, 0.04, 0], foot: [[0.09, 0, 0.06], [-0.09, 0, -0.05]], eyes: FEAR, L: {to: [0.2, 0.5, 0.12]}, R: {...grips(s, P, at0.clone().add(v(0.2, 1.24, 0.6))).R, to: P.clone().add(v(0.012, -0.1, -0.05)).toArray(), curl: [0.9, 0.12, 0.1, 0.12, 0.16]}});
      calendar(s.phone, t, f, null);
      s.phone.screen.color.setScalar(1.6);
      p.snow(t, v(XS + 0.4, 1.5, -4.6), v(4.4, 4, 4.4), {r: 0.012, wind: 0.3});
      return {exposure: 1.35, vignette: 0.45};
    },
  },
  {
    // Door twenty-three.
    t0: 53.3,
    enter: 'push',
    cam: into(23, 53.55, 54.62, near(23, -0.24, 0.1, 0.85), near(23, 0, 0.04, 0)),
    set: (t, s) => {
      wall(s, t, {lit: 23, moon: 0.45, bulbs: 0.3, glow: lerp(1.6, 1, ss(54.2, 54.58, t))});
      return {exposure: 1.3, vignette: 0.55};
    },
  },
  {
    // His eyes were closed.
    t0: 54.62,
    exit: 'whipR',
    cam: (t, s) => ({...roadCam(s, 23), fov: lerp(FOV, 34, eout(EYES, EYES + 0.18, t, 2)), focus: 0.52, shake: 0.5 + 1.6 * hit(EYES, t, 0.2)}),
    set: (t, s) => {
      road(s, t, 23, {eyes: {open: 1.2 * eout(EYES, EYES + 0.07, t), size: 0.13}});
      return {exposure: 1.3, vignette: 0.4};
    },
  },
  {
    // Your back is against the wall.
    t0: 55.75,
    enter: 'whipR',
    cam: (t) => {
      const k = ss(55.75, 57.7, t);
      return {pos: v(lerp(-1.25, -1.0, k), 0.95, lerp(-0.95, -1.15, k)), look: v(0.05, 0.92, -1.98), fov: 47, focus: v(0, 1, -1.9), blur: 12, shake: 0.7, roll: 0.02 * jolt(t, [bump])};
    },
    set: (t, s) => {
      bedroom(s, t, {moon: 0.9});
      const k = clamp((t - 55.7) / (bump - 55.7));
      const z = lerp(-1.1, STAND.z, 1 - Math.pow(1 - k, 1.7));
      const ph = k * Math.PI * 3;
      const at0 = v(STAND.x, 0, z);
      cornered(s, t, {...FEAR, x: 0.7 * n1(t * 3, 5)}, {
        at: at0,
        phone: at0.clone().add(v(0, 0.92, 0.32)),
        lean: 0.05 - 0.07 * k,
        head: [0.25 * n1(t * 2.2, 6), 0.06 - 0.16 * hit(bump, t, 0.18), 0],
        foot: [[0.08, 0.05 * Math.max(0, Math.sin(ph)) * (1 - k), 0.12 * Math.cos(ph) * (1 - k)], [-0.08, 0.05 * Math.max(0, -Math.sin(ph)) * (1 - k), -0.12 * Math.cos(ph) * (1 - k)]],
      });
      s.phone.page(storyClock(t), true, null);
      return {exposure: 1.35, vignette: 0.5};
    },
  },
  {
    // The camera sees one person.
    t0: 57.68,
    cam: () => ROOMCAM,
    set: (t, s) => {
      bedroom(s, t, {moon: 0.8, amb: 0.7});
      cornered(s, t, {...FEAR, x: 0.7 * n1(t * 2, 5)}, {head: [0.5 * Math.sin((t - 57.7) * 2.4), 0.15, 0]});
      s.phone.page(storyClock(t), true, null);
      return {...tape, glitch: t < 57.8 ? 0.8 : 0};
    },
  },
  {
    // The calendar does not agree.
    t0: 59.4,
    enter: 'push',
    cam: (t) => ({pos: POV, look: AHEAD, fov: lerp(45, 41, ss(59.4, 61.2, t)), focus: 0.21, blur: 40, shake: 0.35}),
    set: (t, s) => {
      const f = picture(s, 'face', 512, 1030, () => ({...roadCam(s, 23), fov: 36}), () => road(s, t, 23, {eyes: {size: 0.13, open: blink(t, 60.3)}}));
      s.scene.fog = null;
      s.reset(t);
      bedroom(s, t);
      mine(s, t, 44, 340, 0.2);
      alone(s.phone, t, f, 60.05);
      return {exposure: 1.2, vignette: 0.4};
    },
  },
  {
    // What if they are both right? Look at what is between you and him.
    t0: 61.2,
    enter: 'whipL',
    cam: (t) => {
      const k = ss(61.2, 63.4, t);
      const a = lerp(-1.05, 0.12, k);
      const c = v(-0.02, 1.05, -1.9);
      return {pos: v(c.x + Math.sin(a) * 0.95, lerp(1.12, 1.0, k), c.z + Math.cos(a) * 0.95), look: v(-0.02, lerp(1.06, 1.02, k), -1.88), fov: 38, focus: lerp(0.98, 0.72, ss(61.9, 62.7, t)), blur: 30, shake: 0.5};
    },
    set: (t, s) => {
      bedroom(s, t, {moon: 0.5});
      cornered(s, t, {...FEAR, y: -0.7}, {phone: v(-0.02, 1.0, -1.66), head: [0, 0.22, 0]});
      s.phone.page(storyClock(t), true, null);
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // 12:24, on the twenty-fourth.
    t0: 63.25,
    enter: 'push',
    cam: (t) => {
      const k = eout(63.25, 64.9, t, 2);
      return {pos: v(0.08, 0.6, 1.9 - lerp(0.6, 0.47, k)), look: v(0.06, 0.575, 1.9), fov: 36, focus: lerp(0.57, 0.44, k), blur: 22, roll: 0.04 + 0.02 * jolt(t, [click]), shake: 0.4};
    },
    set: (t, s) => {
      bedroom(s, t, {moon: 0.25});
      s.room.clock.rotation.y = Math.PI;
      s.point({at: v(0.06, 0.6, 1.75), color: '#ff2a18', power: 0.02 + 0.04 * hit(click, t, 0.2)});
      return {exposure: 0.95, vignette: 0.55, glitch: t > click && t < click + 0.09 ? 0.7 : 0};
    },
  },
  {
    // One foot.
    t0: 64.82,
    enter: 'push',
    cam: (t) => ({pos: v(lerp(-1.5, -1.35, ss(64.8, 66.3, t)), 1.1, lerp(-1.42, -1.3, ss(64.8, 66.3, t))), look: v(0, 1.05, -1.84), fov: 40, focus: 1.5, blur: 14, shake: 0.4}),
    set: (t, s) => {
      bedroom(s, t, {moon: 0.9, amb: 0.5});
      const k = ss(64.75, 65.35, t);
      const P = v(-0.02, lerp(0.95, 1.07, k), lerp(-1.52, -1.63, k));
      cornered(s, t, {...FEAR, y: -0.35}, {phone: P, head: [0, lerp(0.26, 0.1, k), 0], light: 0});
      s.spot({from: P.clone().add(v(0, 0.05, -0.04)), to: v(-0.02, 1.13, -1.94), color: COOL, power: 0.5, angle: 0.85, soft: 0.9, beam: 7, near: 0.02, radius: 6, bias: 0.025});
      s.phone.page(storyClock(t), true, null);
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // What is one foot from your face?
    t0: 66.18,
    enter: 'push',
    cam: (t) => ({pos: POV, look: AHEAD, fov: lerp(47, 42, ss(66.2, 68.9, t)), focus: 0.21, blur: 40, shake: 0.3}),
    set: (t, s) => {
      const gone = clamp((t - 67.0) / 1.7);
      const pic = appWall(s, t, {gone: Math.floor(gone * 14), bulbs: 1 - 0.4 * gone});
      bedroom(s, t);
      mine(s, t, 46, 340, 0.205);
      calendar(s.phone, t, pic, last(t));
      return {exposure: 1.2, vignette: 0.4};
    },
  },
  {
    // You.
    t0: 68.75,
    enter: 'push',
    cam: (t) => ({pos: v(-0.03, 1.16, -1.1), look: v(-0.02, 1.09, -2.02), fov: lerp(36, 27, ss(68.7, 70.2, t)), focus: 0.78, blur: 14, shake: 0.5}),
    set: (t, s) => {
      bedroom(s, t, {moon: 0.3});
      const see = ss(69.35, 69.6, t);
      cornered(s, t, {...FEAR, y: lerp(-0.75, -0.95, see), open: lerp(1.0, 1.3, see), size: lerp(0.17, 0.09, see)}, {phone: v(-0.02, 0.9, -1.72), head: [0, 0.2, 0.04 * n1(t * 6, 3)]});
      s.phone.page(storyClock(t), true, null);
      return {exposure: 1.25, vignette: 0.5};
    },
  },
  {
    // You are holding it.
    t0: 70.1,
    enter: 'push',
    cam: (t) => ({pos: POV, look: AHEAD, fov: lerp(43, 27, ss(70.1, 71.95, t)), focus: 0.21, blur: 40, shake: 0.25}),
    set: (t, s) => {
      const gone = clamp((t - 70.0) / 1.2);
      const off = ss(71.2, 71.7, t);
      const pic = appWall(s, t, {gone: 14 + Math.floor(gone * 9), bulbs: 0.6 * (1 - off), moon: 1 - 0.45 * off});
      bedroom(s, t);
      mine(s, t, 43, lerp(340, 200, ss(70.1, 71.9, t)), 0.205);
      calendar(s.phone, t, pic, t < 71 ? last(t) : null);
      return {exposure: 1.2, vignette: 0.45};
    },
  },
  {
    // Quiet. Something opens the last door from the inside.
    t0: 71.86,
    cam: (t) => {
      const k = ss(71.8, 73.5, t);
      return {pos: v(XW + lerp(-1.25, -1.05, k), lerp(2.08, 2.04, k), lerp(1.5, 1.22, k)), look: v(XW - 0.32, 2.0, 0.05), fov: 38, focus: lerp(1.75, 1.42, k), blur: 14, shake: 0.4};
    },
    set: (t, s) => {
      const p = wall(s, t, {moon: 0.5, bulbs: 0.05, amb: 0.3});
      for (let d = 1; d < 24; d++) p.hang(d, photos(s).empty, 1);
      peek(s, t, v(XW - 1.1, 1.95, 1.3), 0.165 * ss(crack, crack + 0.7, t) + 0.05 * ss(fingers + 0.35, reveal, t), ss(fingers - 0.12, fingers + 0.3, t), ss(crack + 0.4, reveal, t), 0.3);
      return {exposure: 1.3, vignette: 0.6};
    },
  },
  {
    // Open or drop.
    t0: reveal,
    exit: 'push',
    cam: (t) => ({pos: POV, look: AHEAD, fov: lerp(52, 47, eout(reveal, reveal + 0.5, t, 2)) - 1.5 * ss(74, 78.4, t), focus: 0.24, blur: 34, shake: 0.35 + 2.5 * hit(reveal, t, 0.22)}),
    set: (t, s) => {
      const lean = ss(76.75, 78.3, t); // "Keep me close"
      const eye = mix(v(XW - 0.98, 1.86, 1.35), v(XW - 0.55, 1.93, 0.5), lean);
      const pic = picture(s, 'door', 512, 1030, () => ({pos: eye, look: mix(v(XW - 0.27, 1.76, 0.05), s.unk.headWorld().add(v(0.03, -0.13, 0)), lean), fov: 42}), () => {
        const p = wall(s, t, {moon: 1.0, bulbs: 0.2, amb: 0.75});
        for (let d = 1; d < 24; d++) p.hang(d, photos(s).empty, 1);
        peek(s, t, eye, lerp(0.21, 0.245, ss(reveal, 78, t)), 1, lerp(1, 1.35, ss(74, 78, t)), 0.3 + 0.14 * ss(76, 77.6, t), v(XW - 0.9, 1.76, 0.55));
      });
      s.reset(t);
      bedroom(s, t, {amb: 0.3});
      mine(s, t, 47, 330, lerp(0.24, 0.222, lean));
      calendar(s.phone, t, pic, null);
      reachOut(s, t, eout(reveal - 0.06, reveal + 0.3, t));
      s.spot({from: POV.clone().add(v(-0.18, 0.22, 0.02)), to: s.phone.group.position.clone(), color: '#cfe0ff', power: 0.35, angle: 0.5, soft: 1, radius: 6, near: 0.03});
      return {exposure: 1.2, vignette: 0.45, glitch: t < reveal + 0.1 ? 1.2 : t > END - 0.2 ? 1 : 0};
    },
  },
];

/** Puts back what this film's shots bend out of shape, and makes sure the pictures exist. */
const ready = (sh: Shot): Shot => ({
  ...sh,
  set: (t, s) => {
    if (!album.has(s)) photos(s);
    s.reset(t);
    s.scene.fog = null;
    s.unk.group.scale.setScalar(1);
    for (const c of [...s.unk.group.children, ...s.unk.grips[1].children]) c.visible = true;
    return sh.set(t, s);
  },
});
export const SHOTS = raw.map(ready);

/** The cover picture: the hook, closer and brighter, because it is seen small. */
export const COVER: Shot = ready({
  t0: 0,
  cam: () => ({pos: v(0.22, 1.16, -0.2), look: v(0.19, 0.82, -2.2), fov: 50, focus: v(0, 1, -2), blur: 5, shake: 0}),
  set: (t, s) => {
    bedroom(s, t, {moon: 1.3, amb: 0.7, hall: 3.2});
    s.room.south.visible = s.room.headboard.visible = false;
    cornered(s, t, {...FEAR, y: 0.1}, {head: [0.1, 0.1, 0.04]});
    return {exposure: 2.1, vignette: 0.3};
  },
});
