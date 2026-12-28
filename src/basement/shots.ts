import * as THREE from 'three';
import {facing, fit, jolt} from '../flight/shots';
import {walk} from '../night2/shots';
import type {Eyes, Figure, Hand, Pose} from '../three/figure';
import {blink, FEAR, inHand} from '../three/shots';
import type {Cam, Shot, Stage} from '../three/stage';
import {clamp, ein, eout, hit, lerp, mix, n1, ss, v, V3} from '../three/util';
import {DEEP, GAP, hall, HOOK, house, inside, LAMP, outside, SEAT, WINDOW, type House} from './house';
import {alert, cameras, viewer} from './screens';
import {at, back, blink as blinked, bolt, buzz, dark, END, fourth, freeze, lampoff, lower, notif, NOW, rule1, steps, storyClock, test, THEN, until} from './timeline';

const WARM = '#ffb063';
const COOL = '#9dbcff';
const PHONE = '#a9cbff';
/** Tired lids. */
const TIRED: Partial<Eyes> = {size: 0.3, cut: 0.32, tilt: -0.18};
/** Pinpricks that never let go of you. */
const PIN: Partial<Eyes> = {size: 0.15, tall: 1, glow: 1.3};

/** Shows some of the sets, with everything in them back in its place. */
const begin = (s: Stage, ...sets: ('room' | 'cellar' | 'yard' | 'corridor')[]): House => {
  develop(s);
  const h = house(s);
  s.room.group.visible = false;
  for (const k of sets) h[k].visible = true;
  h.front.visible = h.bed.visible = true;
  h.back.visible = true;
  h.far.visible = false;
  h.open(0);
  h.lamp(0);
  h.strike.visible = false;
  h.words.opacity = 1;
  h.chair.rotation.set(0, 0.16, 0);
  h.chair.visible = true;
  for (const f of [h.man, h.it]) for (const m of f.group.children) m.visible = true;
  h.tie.group.visible = false;
  for (const m of [...h.tiles, h.big]) m.visible = false;
  h.ripple(0, 0);
  h.drapes[0].set(0.3);
  h.drapes[1].set(0.3);
  h.ceilingLight.color.setScalar(0);
  return h;
};

// ---------------------------------------------------------------- outside, in the rain

const DOORWAY = outside(0.86, 0, 2.55);
const rainy = (s: Stage, t: number, o: {window?: number; street?: number} = {}) => {
  const h = begin(s, 'yard');
  const k = o.window ?? 1;
  h.lit.color.setScalar(0.9 * k);
  h.wet.color.setScalar(0.55 * k);
  h.lights.color.setScalar(0);
  s.spot({from: outside(WINDOW.x, 2.15, -2.3), to: outside(WINDOW.x + 0.12, 0.7, 2.6), color: WARM, power: 120 * k, angle: 0.42, soft: 0.5, beam: 0.1, radius: 4, bias: 0.03});
  s.spot({from: outside(-3.2, 4.4, 6.6), to: outside(0.3, 0.9, 1.4), color: COOL, power: 80 * (o.street ?? 1), angle: 0.5, soft: 0.8, beam: 0.05, radius: 5, bias: 0.04});
  s.point({at: outside(0.1, 2.0, -1.1), color: WARM, power: 2.2 * k});
  s.ambient('#6c88bd', '#0e131c', 0.22);
  s.rim('#8fb0f0', 0.12, [h.man]);
  h.rain(t, outside(0, 0, 2.4));
  return h;
};
/** You, just home: tie, briefcase, twelve hours of work in your shoulders. */
const homecoming = (h: House, to: V3, eyes: Partial<Eyes> = {}, extra: Partial<Pose> = {}) => {
  const p: Pose = {at: DOORWAY.toArray(), yaw: Math.PI + 0.1, lean: 0.1, curve: 0.7, L: {to: [0.2, 0.62, 0.05], dir: [0, -1, 0], palm: [-1, 0, 0], curl: 1.3}, eyes: {...TIRED, ...eyes}, ...extra};
  p.head = facing(h.man, p, to);
  h.man.pose(p);
  h.tie.on(h.man);
  h.bag.visible = true;
  h.bag.position.copy(h.man.group.localToWorld(h.man.bones.H[0].clone().add(v(0, -0.05, 0))));
  h.bag.rotation.y = p.yaw + Math.PI / 2;
};
/** Someone tall at your window, holding the curtain aside. */
const atWindow = (h: House, k: number, tilt: number, eyes: Partial<Eyes> = {}) => {
  const p: Pose = {
    at: outside(-0.36, 0.0, lerp(-0.9, -0.52, k)).toArray(),
    yaw: 0.04,
    lean: 0.1,
    curve: 0.9,
    R: {world: true, to: outside(-0.68, 1.7, -0.2).toArray(), dir: [0.2, 1, 0.3], palm: [0.2, -0.2, 1], curl: [0.5, 0.35, 0.3, 0.35, 0.45], spread: 0.22, pole: [-1, -0.8, 0]},
    eyes: {...PIN, size: 0.17, ...eyes},
  };
  p.head = facing(h.it, p, outside(0.6, 1.62, 4), tilt);
  h.it.shade(0.16);
  h.it.pose(p);
  h.drapes[0].set(0.24, 0, 0.05);
};
const curbside = (k: number): Cam => ({pos: outside(lerp(0.98, 0.82, k), 1.66, lerp(4.75, 4.4, k)), look: outside(lerp(0.06, 0.02, k), 1.16, 0), fov: 42, focus: outside(0, 1.7, -0.3), blur: 10, shake: 0.7});
const onWindow = (k: number): Cam => ({pos: outside(lerp(0.3, -0.08, k), 1.62, lerp(2.4, 1.6, k)), look: outside(lerp(-0.2, -0.34, k), lerp(1.58, 1.66, k), -0.4), fov: 40, focus: outside(-0.3, 1.8, -0.4), blur: 14, shake: 0.6});

// ---------------------------------------------------------------- the bedroom

const bedroom = (s: Stage, t: number, o: {lamp?: number; moon?: number; amb?: number} = {}) => {
  const h = begin(s, 'room');
  const c = storyClock(t);
  const lamp = o.lamp ?? 0;
  const moon = o.moon ?? 1;
  h.time(`${c.hh}:${c.mm}`, Math.floor(t * 2) % 2 === 0);
  h.lamp(lamp);
  if (lamp > 0.01) s.spot({from: LAMP.clone().add(v(0.02, 0.02, 0.06)), to: LAMP.clone().add(v(0.5, -0.75, 1.5)), color: WARM, power: 9 * lamp, angle: 1.4, soft: 0.7, near: 0.1, radius: 8});
  if (moon > 0) s.spot({from: inside(-5.2, 3.1, 1.75), to: inside(0.1, 0.1, -0.2), color: COOL, power: 95 * moon, angle: 0.3, soft: 0.4, beam: 0.22 * moon, radius: 4, bias: 0.03});
  s.ambient('#6f8fc4', '#141a26', o.amb ?? 0.2 + 0.4 * lamp);
  s.rim('#7fa4e8', 0.06, [h.man, h.it]);
  return h;
};
/** Phone light on a face. */
const glow = (s: Stage, from: V3, to: V3, k = 1) => s.spot({from, to, color: PHONE, power: 0.24 * k, angle: 1.1, soft: 0.9, near: 0.02, radius: 6, bias: 0.02});
/** Your hands and the phone in them. Its top edge sits `top` pixels below the top of the frame; `d` is how far away you hold it. */
const holding = (s: Stage, t: number, eye: V3, to: V3, fov: number, top: number, d = 0.215, rise = 1) => {
  const drop = d * Math.tan((fov * Math.PI) / 360) * (1 - top / 960) - 0.0808;
  inHand(s, t, null, eye, to, d, lerp(-0.12, drop, rise), PHONE);
};
/** The phone going off on the nightstand. */
const ring = (s: Stage, h: House, t: number, on: number) => {
  const lit = t >= buzz[0] ? 1 : 0;
  const shiver = on * 0.0016 * Math.sin(t * 190);
  const p = inside(-0.485 + shiver, 0.5135, -1.8);
  h.radio.rotation.y = 0.1;
  h.ripple(0.0016 * on + 0.0003 * lit, t * 60);
  const g = s.phone.group;
  g.visible = true;
  g.position.copy(p);
  g.up.set(0.12, 0, -1);
  g.lookAt(p.clone().add(v(0, 1, 0)));
  alert(s.phone, t, '', buzz[0], 99);
  s.phone.screen.color.setScalar(lit ? 2.6 : 0);
  if (lit) glow(s, p.clone().add(v(-0.1, 0.34, 0.05)), inside(-1.38, 0.9, -1.9), 3.4);
};
/** Flat on your back, blanket up to your chest. */
const asleep = (h: House, open: number, x = 0, turn = 0) => {
  h.man.pose({at: inside(-1.42, 0.79, -1.22).toArray(), yaw: 0, quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), hip: [0, 0, 0], head: [0.85 * turn, 0, 0], eyes: {size: 0.24, x: x * (1 - turn), open}});
  for (const m of h.man.group.children.slice(4, 6).concat(h.man.feet)) m.visible = false;
};
/** Sitting up in bed. */
const BEDEYE = inside(-1.36, 1.17, -1.52);
const BEDLOOK = inside(-0.55, 0.62, 1.1);
const sitUp = (h: House, to: V3, eyes: Partial<Eyes>, extra: Partial<Pose> = {}) => {
  const p: Pose = {at: inside(-1.4, 0, -1.72).toArray(), yaw: 0.2, hip: [0, 0.74, 0], lean: 0.16, curve: 0.9, eyes, ...extra};
  p.head = facing(h.man, p, to);
  h.man.pose(p);
  for (const m of h.man.group.children.slice(4, 6).concat(h.man.feet)) m.visible = false; // under the blanket
};

// ---------------------------------------------------------------- the room below

/** Where the fourth camera hangs. */
const CCTV = inside(1.72, DEEP + 2.02, 1.72);
/** The hidden room as that camera sees it. `ir` is its own invisible lamp. */
const below = (s: Stage, t: number, o: {ir?: number; from?: V3; k?: number; open?: number} = {}) => {
  const h = begin(s, 'room', 'cellar');
  h.bed.visible = false;
  h.open(o.open ?? 0);
  const from = o.from ?? inside(0.5, 1.15, 0.2);
  const k = o.k ?? 1;
  s.spot({from: CCTV.clone().add(v(-0.06, 0.05, 0)), to: inside(0.42, DEEP + 0.85, -0.5), color: '#e6fff2', power: 27 * (o.ir ?? 1), angle: 0.4, soft: 1, radius: 5, bias: 0.02});
  s.spot({from, to: v(from.x, DEEP, from.z - 0.2), color: PHONE, power: 9 * k, angle: 1.0, soft: 0.7, radius: 1.5, bias: 0.004});
  h.shine(from, '#cfe0ff', 0.05 * k);
  h.dust(t, inside(0.3, DEEP + 1.2, 0), v(3, 2.2, 3));
  s.ambient('#9fb4d8', '#20242c', 0.05);
  return h;
};
/** What it looks at when nobody moves: the boards over its head. */
const UP = inside(0.86, 0.6, 0.5);
/** It, on its chair, folded up like something that does not fit. */
const seated = (h: House, to: V3, o: {roll?: number; lean?: number; side?: number; eyes?: Partial<Eyes>; dx?: number} = {}) => {
  const p: Pose = {
    at: SEAT.clone().add(v(o.dx ?? 0, 0, 0)).toArray(),
    yaw: 0.16,
    hip: [0, 0.5, -0.03],
    lean: o.lean ?? 0.1,
    side: o.side,
    curve: 0.6,
    foot: [[0.15, 0, 0.44], [-0.15, 0, 0.38]],
    knee: [0, 0.7, 1],
    L: {to: [0.16, 0.66, 0.42], dir: [0.05, -0.75, 0.7], palm: [0, -0.7, -0.7], curl: 0.25, pole: [0.55, 0.1, -1]},
    R: {to: [-0.16, 0.66, 0.38], dir: [-0.05, -0.75, 0.7], palm: [0, -0.7, -0.7], curl: 0.25, pole: [-0.55, 0.1, -1]},
    eyes: {...PIN, ...o.eyes},
  };
  p.head = facing(h.it, p, to, o.roll);
  h.it.pose(p);
};
const FEED = {sat: 0, gain: [0.86, 1, 0.95] as [number, number, number], lift: [0.012, 0.024, 0.022] as [number, number, number], grain: 0.1, vignette: 0.95, bloom: 0.35, exposure: 1.05};
/** Both the chair and the way up. */
const HATCHVIEW = inside(-0.53, DEEP + 1.15, -0.96);
/** The security camera's own picture: `zoom` crops into it, around a point. */
const feedCam = (look: V3, w: number): Cam => ({pos: CCTV.clone(), look, fov: fit(w, CCTV.distanceTo(look)), blur: 0, shake: 0});

const eye = new THREE.PerspectiveCamera(40, 9 / 16, 0.05, 30);
/** Films a set through another camera first, so that a phone in the shot can show it. */
const film = (s: Stage, t: number, rt: THREE.WebGLRenderTarget, cam: Cam) => {
  eye.position.copy(cam.pos);
  eye.up.set(0, 1, 0);
  eye.lookAt(cam.look);
  eye.aspect = rt.width / rt.height;
  eye.fov = cam.fov;
  eye.updateProjectionMatrix();
  s.r.setRenderTarget(rt);
  s.r.render(s.scene, eye);
  s.r.setRenderTarget(null);
  s.reset(t);
};
const developed = new WeakSet<Stage>();
/** Still pictures: what your three cameras see, and what somebody pinned to a wall. */
const develop = (s: Stage) => {
  if (developed.has(s)) return;
  developed.add(s);
  const h = house(s);
  rainy(s, 5, {window: 0.25, street: 1.6});
  film(s, 0, h.owned[0], {pos: outside(1.2, 2.7, 3.1), look: outside(2.15, 0.9, 0.2), fov: 52});
  rainy(s, 7, {window: 0.25, street: 1.6});
  film(s, 0, h.owned[1], {pos: outside(-3.3, 2.8, 1.2), look: outside(-0.4, 0.1, 5.2), fov: 60});
  begin(s, 'corridor');
  s.spot({from: hall(0, 2.38, -3.1), to: hall(0, 0, -3.1), color: '#ffffff', power: 30, angle: 1.35, soft: 0.6, near: 0.12, radius: 6});
  s.ambient('#ffffff', '#808080', 0.2);
  film(s, 0, h.owned[2], {pos: hall(-0.4, 2.3, -0.5), look: hall(0.1, 0.5, -3.6), fov: 62});
  rainy(s, 9, {street: 2});
  homecoming(h, outside(-0.1, 1.7, 0));
  film(s, 0, h.prints[0], {pos: outside(0.05, 1.5, 0.2), look: outside(0.86, 1.35, 2.6), fov: 44});
  bedroom(s, 0, {moon: 1.5, amb: 0.5});
  asleep(h, 0.02);
  film(s, 0, h.prints[1], {pos: inside(-1.15, 2.1, -1.0), look: inside(-1.42, 0.7, -1.45), fov: 62});
  film(s, 0, h.prints[2], {pos: inside(-1.0, 1.25, -1.45), look: inside(-1.42, 0.9, -1.85), fov: 50});
};
/** Lays the feed over the phone's screen. */
const onScreen = (m: House['big'], t: number, gain: number, glitch = 0) => {
  m.visible = true;
  const u = m.material.uniforms;
  u.uGain.value = gain;
  u.uSeed.value = Math.floor(t * 30) % 977;
  u.uGlitch.value = glitch;
};

// ---------------------------------------------------------------- the two of you

/** You step out, and step back. */
const PACE: [number, V3][] = [
  [0, inside(-0.3, 0, 0.62)],
  [steps[0], inside(-0.02, 0, 0.18)],
  [steps[1], inside(-0.3, 0, 0.62)],
];
/** Where your feet are. Each step moves one foot, then the other catches up. */
const footing = (t: number) => {
  const beats = PACE;
  const at = [0, 1].map((side) => {
    let p = beats[0][1].clone();
    let y = 0;
    beats.slice(1).forEach(([t0, to]) => {
      const u = clamp((t - t0 - side * 0.42 + 0.34) / 0.34);
      p = mix(p, to, ss(0, 1, u));
      y += 0.09 * Math.sin(u * Math.PI);
    });
    return [p, y] as const;
  });
  const mid = mix(at[0][0], at[1][0], 0.5);
  const foot = at.map(([p, y], i): [number, number, number] => [(i ? -0.1 : 0.1) - (p.x - mid.x), y, -(p.z - mid.z)]) as [[number, number, number], [number, number, number]];
  return {mid, foot};
};
/** Leaves only the legs, for looking down at yourself. */
const legsOnly = (f: Figure) => {
  const keep = [...f.group.children.slice(4, 6), ...f.feet];
  for (const m of f.group.children) m.visible = keep.includes(m);
};
/** Upright, phone in front of you. */
const standing = (h: House, at: V3, yaw: number, to: V3, o: {eyes?: Partial<Eyes>; phone?: V3; foot?: Pose['foot']; extra?: Partial<Pose>} = {}) => {
  const q = o.phone;
  const grip = (side: number): Hand | undefined => q && {world: true, to: q.clone().add(v(Math.cos(yaw) * side * 0.05, -0.06, -Math.sin(yaw) * side * 0.05)).toArray(), curl: 0.8, dir: [0, 1, 0.2], pole: [side, -0.6, -0.2]};
  const p: Pose = {at: [at.x, 0, at.z], yaw, lean: 0.05, curve: 0.6, L: grip(1), R: grip(-1), foot: o.foot, eyes: {...FEAR, ...o.eyes}, ...o.extra};
  p.head = facing(h.man, p, to);
  h.man.pose(p);
};
/** Chalk close up, with one cold light skimming along the wall. */
const chalk = (s: Stage, t: number, x: number, y: number, k = 1, wide = 0.42, side = -0.85, z = -1.3) => {
  const h = begin(s, 'room', 'cellar');
  h.bed.visible = h.chair.visible = false;
  s.spot({from: inside(x + side, DEEP + y + 0.5, z), to: inside(x, DEEP + y, -2.04), color: '#bcd2ff', power: 7 * k, angle: wide, soft: 0.8, beam: 0.25 * k, radius: 4, bias: 0.01});
  s.ambient('#7f98c8', '#1a1d24', 0.05 + 0.05 * k);
  h.dust(t, inside(x, DEEP + y, -1.7), v(1.6, 1.4, 0.6));
  return h;
};
/** A spot on the wall, `w` metres wide, seen from a little to one side. */
const onWall = (x: number, y: number, w: number, slant = -0.32): Cam => {
  const look = inside(x, DEEP + y, -2.045);
  const d = w * 1.35;
  return {pos: look.clone().add(v(Math.sin(slant) * d, 0.05 * d, Math.cos(slant) * d)), look, fov: fit(w, d), focus: d, blur: 18, shake: 0.6};
};

export const SHOTS: Shot[] = [
  {
    // The hook: you are standing in the rain, and somebody is already inside.
    t0: 0,
    exit: 'push',
    cam: (t) => curbside(eout(0, 1.6, t, 2)),
    set: (t, s) => {
      const h = rainy(s, t);
      homecoming(h, outside(-0.1, 1.7, 0));
      atWindow(h, 1, 0.12 + 0.1 * ss(0.5, 1.2, t));
      return {exposure: 1.15, vignette: 0.4};
    },
  },
  {
    t0: 1.35,
    cam: (t) => onWindow(eout(1.3, 2.75, t, 2.4)),
    set: (t, s) => {
      const h = rainy(s, t);
      atWindow(h, 1, 0.22 + 0.16 * ss(1.9, 2.5, t), {open: blink(t, 1.75)});
      return {exposure: 1.2};
    },
  },
  {
    // The street behind you, warm window light on your face.
    t0: 2.7,
    enter: 'whipR',
    cam: (t, s) => ({...s.inFront(house(s).man, lerp(0.86, 0.72, ss(2.7, 3.6, t)), 0.2, -0.02), fov: 40, blur: 16, shake: 0.7}),
    set: (t, s) => {
      const h = rainy(s, t);
      h.far.visible = true;
      homecoming(h, outside(-0.1, 1.7, 0), {open: blink(t, blinked), cut: 0.45, size: 0.26});
      return {exposure: 1.2};
    },
  },
  {
    t0: 3.6,
    enter: 'whipL',
    cam: (t) => onWindow(0.85 + 0.25 * ss(3.6, 4.9, t)),
    set: (t, s) => {
      const h = rainy(s, t);
      const u = t - 3.45;
      h.drapes[0].set(0.27, 0.13 * Math.exp(-u * 1.1) * Math.cos(u * 5.2), 0.03);
      return {exposure: 1.2};
    },
  },
  {
    // You lock the door. In the doorway behind you, someone is watching you do it.
    t0: 4.9,
    enter: 'whipR',
    cam: (t) => ({pos: hall(lerp(-0.12, -0.2, ss(4.9, 6.2, t)), 1.56, lerp(2.0, 1.86, ss(4.9, 6.2, t))), look: hall(0.02, 1.34, -4), fov: 40, focus: hall(0, 1.4, -3.6), blur: 24}),
    set: (t, s) => {
      const h = begin(s, 'corridor');
      const turn = ss(5.75, 6.2, t);
      h.thumb.rotation.z = -1.57 * eout(bolt - 0.12, bolt, t);
      h.ceilingLight.color.set('#ffd9a0').multiplyScalar(5);
      s.spot({from: hall(0, 2.38, -3.1), to: hall(0, 0, -3.1), color: '#ffd3a0', power: 26, angle: 1.1, soft: 0.6, near: 0.12, beam: 0.05, radius: 6, bias: 0.045});
      s.ambient('#ffe0bd', '#3a2c20', 0.12);
      s.spot({from: hall(-1.0, 1.9, 1.6), to: hall(0.2, 1.5, 0), color: COOL, power: 2.4, angle: 0.8, soft: 1, radius: 8});
      const p: Pose = {at: hall(-0.02, 0, -3.72).toArray(), yaw: Math.PI - 1.2 * turn, lean: 0.12, curve: 0.8, head: [0, 0.2, 0], R: {world: true, to: mix(hall(-0.34, 1.23, -4.12), hall(-0.2, 0.8, -3.6), turn).toArray(), dir: [-0.2, 0, -1], palm: [1, 0, 0], curl: 0.7}, eyes: TIRED};
      h.man.pose(p);
      h.tie.on(h.man);
      const gone = ein(5.72, 6.05, t, 2);
      const watch: Pose = {
        at: hall(0.34 + 0.75 * gone, 0, 0.62).toArray(),
        yaw: Math.PI + 0.2,
        lean: 0.16,
        side: 0.12 - 0.2 * gone,
        curve: 0.8,
        L: {world: true, to: hall(-0.36 + 0.5 * gone, 1.5, 0.12).toArray(), dir: [0.25, 1, -0.1], palm: [0, 0, -1], curl: [0.4, 0.5, 0.55, 0.5, 0.45], spread: 0.2, pole: [1, -0.6, 0.6]},
      };
      watch.head = facing(h.it, watch, hall(0, 1.5, -3.7), 0.12);
      h.it.shade(0.7);
      h.it.pose(watch);
      return {exposure: 1.1};
    },
  },
  {
    // The tie goes on its hook. Remember where it is.
    t0: 6.2,
    cam: (t) => ({pos: HOOK.clone().add(v(lerp(-0.34, -0.26, ss(6.2, 7, t)), 0.02, lerp(0.86, 0.78, ss(6.2, 7, t)))), look: HOOK.clone().add(v(0, -0.16, 0)), fov: 40, focus: HOOK.clone(), blur: 14}),
    set: (t, s) => {
      const h = begin(s, 'room');
      h.lamp(1);
      const u = t - 6.35;
      h.tie.hang(HOOK.clone().add(v(0, -0.085, 0.03)), h.room, 0.22 * Math.exp(-Math.max(u, 0) * 2.4) * Math.cos(u * 8), 0.2);
      s.spot({from: LAMP.clone().add(v(0, 0.1, 0.4)), to: HOOK, color: '#ffc890', power: 30, angle: 0.9, soft: 0.8, radius: 6});
      s.ambient('#7a8fc0', '#1c1814', 0.25);
      const away = ein(6.33, 6.6, t, 2);
      h.man.pose({at: inside(1.95, 0, -1.55).toArray(), yaw: Math.PI + 0.6, R: {to: [-0.2, 0.6, 0.1]}, L: {world: true, to: mix(HOOK.clone().add(v(0.075, -0.13, 0.1)), HOOK.clone().add(v(0.45, -0.5, 0.35)), away).toArray(), dir: [-0.45, 0.85, -0.2], palm: [-0.5, -0.3, -1], curl: [0.5, 0.7, 0.75, 0.8, 0.8], pole: [1, -0.6, 0]}});
      return {};
    },
  },
  {
    // Lights out. Your feet leave the floor, and something under the bed opens its eyes.
    t0: 7.0,
    enter: 'whipL',
    cam: (t) => {
      const k = ss(8.2, 9.2, t);
      return {pos: inside(lerp(0.72, 0.5, k), lerp(0.2, 0.15, k), lerp(0.62, 0.42, k)), look: inside(lerp(-1.0, -1.15, k), lerp(0.62, 0.2, k), -1.0), fov: lerp(50, 33, k), focus: inside(-1.0, 0.3, -1.0), blur: 16};
    },
    set: (t, s) => {
      const on = t < lampoff ? 1 : 0;
      const h = bedroom(s, t, {lamp: on, moon: on ? 0.35 : 0.8});
      h.open(1.5);
      s.spot({from: inside(1.5, 2.3, 1.7), to: inside(-0.9, 0.3, -0.9), color: COOL, power: on ? 3 : 24, angle: 0.5, soft: 1, radius: 7, bias: 0.03});
      const reachK = ss(7.75, 8.25, t);
      const up = ss(8.45, 8.85, t);
      const p: Pose = {
        at: inside(-0.95, 0, -1.05).toArray(),
        yaw: Math.PI / 2 - 0.25,
        hip: [0, 0.71, 0],
        lean: lerp(0.42, 0.2, reachK),
        side: -0.25 * reachK,
        curve: 0.9,
        head: [0.5 * reachK, lerp(0.5, 0.1, reachK), 0],
        foot: [[0.1, 0.75 * up, 0.4], [-0.1, 0.75 * up, 0.34]],
        knee: [0, 0.2, 1],
        L: {to: [0.16, 0.74, 0.34], curl: 0.5, palm: [0, -1, 0]},
        R: {to: [-0.16, 0.74, 0.32], curl: 0.5, palm: [0, -1, 0]},
        eyes: {...TIRED, open: blink(t, 7.5)},
      };
      if (reachK > 0) p.L = {world: true, to: mix(h.man.group.localToWorld(v(0.16, 0.74, 0.34)), LAMP.clone().add(v(0.02, -0.2, 0.02)), reachK).toArray(), curl: 0.5};
      h.man.pose(p);
      if (t > lampoff + 0.25) {
        const peek: Pose = {at: inside(-1.32, -1.94, -1.1).toArray(), yaw: 0.9, eyes: {...PIN, size: 0.2, glow: 2.2, open: ss(8.72, 8.82, t) * blink(t, 9.0)}};
        peek.head = facing(h.it, peek, inside(0.5, 0.2, 0.45));
        h.it.shade(0.03);
        s.rim('#000', 0, [h.it]);
        h.it.pose(peek);
      }
      return {exposure: 1.15};
    },
  },
  {
    // 12:51. Nobody texts you at 12:51.
    t0: 9.2,
    enter: 'push',
    cam: (t) => ({pos: inside(-0.44, lerp(0.75, 0.71, ss(9.2, 10.15, t)), lerp(-1.32, -1.42, ss(9.2, 10.15, t))), look: inside(-0.51, 0.475, -1.92), fov: 42, focus: inside(-0.5, 0.52, -1.86), blur: 9, shake: 0.5}),
    set: (t, s) => {
      const h = bedroom(s, t, {moon: 0.5, amb: 0.14});
      const on = buzz.some((b) => t >= b && t < b + 0.42) ? 1 : 0;
      ring(s, h, t, on);
      s.point({at: inside(-0.5, 0.6, -1.86), color: '#ff2a1c', power: 0.008});
      return {exposure: 1.2, vignette: 0.6};
    },
  },
  {
    t0: 10.1,
    enter: 'whipL',
    cam: (t) => ({pos: inside(-0.95, lerp(1.5, 1.44, ss(10.1, 10.9, t)), -1.32), look: inside(-1.4, 0.84, -1.86), fov: 43, focus: inside(-1.38, 0.95, -1.88), blur: 14, shake: 0.5}),
    set: (t, s) => {
      const h = bedroom(s, t, {moon: 0.25, amb: 0.1});
      ring(s, h, t, t < buzz[1] + 0.42 ? 1 : 0);
      const wake = ss(10.22, 10.34, t);
      asleep(h, lerp(0.02, 1.05, wake), 0.8 * wake, ss(10.4, 10.62, t));
      return {exposure: 1.25};
    },
  },
  {
    t0: 10.9,
    enter: 'whipR',
    cam: (t) => ({pos: BEDEYE.clone(), look: BEDLOOK, fov: lerp(46, 39, ss(11, 13.6, t)) - 2.5 * eout(13.05, 13.2, t), focus: 0.215, blur: 26, shake: 0.4}),
    set: (t, s) => {
      bedroom(s, t, {moon: 0.6});
      const fov = lerp(46, 39, ss(11, 13.6, t)) - 2.5 * eout(13.05, 13.2, t);
      holding(s, t, BEDEYE, BEDLOOK, fov, 236, 0.215, eout(10.8, 11.05, t));
      alert(s.phone, t, 'Basement', notif, at('basement'), t > at('basement') + 0.35);
      s.phone.screen.color.setScalar(1.3);
      return {};
    },
  },
  {
    // You do not have a basement.
    t0: 14.1,
    enter: 'push',
    cam: (t) => ({pos: mix(inside(-0.92, 1.24, -0.58), inside(-1.0, 1.26, -0.74), ss(14.1, 15.9, t)), look: inside(-1.33, 1.36, -1.5), fov: 39, blur: 14}),
    set: (t, s) => {
      const h = bedroom(s, t, {moon: 0.5, amb: 0.1});
      const look = ss(15.12, 15.28, t);
      sitUp(h, mix(inside(-1.02, 1.12, -0.86), inside(-0.8, 0.86, -0.8), look), {...FEAR, y: -0.75 * look, size: lerp(0.3, 0.17, ss(14.3, 14.6, t)), open: lerp(0.8, 1.16, ss(14.3, 14.6, t)) * blink(t, 15.17)}, {L: {world: true, to: inside(-1.08, 0.74, -1.22).toArray(), curl: 0.6}, R: {world: true, to: inside(-1.26, 0.72, -1.2).toArray(), curl: 0.6}});
      glow(s, inside(-1.12, 0.98, -0.98), inside(-1.36, 1.36, -1.6), 2.8);
      return {exposure: 1.2};
    },
  },
  {
    t0: 15.9,
    enter: 'whipL',
    exit: 'push',
    cam: (t) => ({pos: BEDEYE.clone(), look: BEDLOOK, fov: lerp(42, 39.5, ss(16, 19, t)), focus: 0.215, blur: 26, shake: 0.4}),
    set: (t, s) => {
      const h = below(s, t);
      h.words.opacity = 0.04;
      h.it.shade(0.14);
      seated(h, UP, {eyes: {glow: 0.5}});
      film(s, t, h.live, feedCam(inside(0.42, DEEP + 0.85, -0.5), 1.7));
      bedroom(s, t, {moon: 0.6});
      holding(s, t, BEDEYE, BEDLOOK, lerp(42, 39.5, ss(16, 19, t)), 236);
      const n = clamp((t - 16.1) / 0.3, 0, 1) + clamp((t - 16.45) / 0.3, 0, 1) + clamp((t - 16.8) / 0.3, 0, 1);
      const four = at('four') + 0.6;
      cameras(s.phone, t, n, four);
      s.phone.screen.color.setScalar(1.3);
      h.tiles.forEach((m, i) => (i < 3 ? n - i > 0.5 : t >= four) && onScreen(m, t, i < 3 ? 1.3 : 1.5, i < 3 ? 0 : 0.8 * hit(four, t, 0.15)));
      return {};
    },
  },
  {
    // The fourth camera. There is a chair. The dark on it is not a shadow.
    t0: 19.15,
    enter: 'push',
    cam: (t) => {
      const z1 = eout(20.55, 20.7, t);
      const z2 = eout(22.35, 22.5, t);
      const w = lerp(lerp(2.5, 1.55, z1), 0.72, z2) * (1 - 0.05 * ss(19.2, 23.6, t));
      return feedCam(mix(mix(inside(0.36, DEEP + 0.72, -0.6), inside(0.44, DEEP + 0.85, -0.45), z1), inside(0.44, DEEP + 1.27, -0.5), z2), w);
    },
    set: (t, s) => {
      const seen = eout(20.52, 20.62, t);
      const h = below(s, t, {ir: lerp(0.55, 1, seen)});
      h.words.opacity = 0.05;
      h.it.shade(lerp(0.03, 1, seen));
      seated(h, UP.clone().add(v(0.05 * n1(t * 0.8, 3), 0, 0)), {roll: 0.1 * n1(t * 0.5, 4), eyes: {glow: 2.4 * seen}});
      return {...FEED, glitch: 0.8 * hit(19.15, t, 0.06) + 0.5 * hit(20.5, t, 0.05) + 0.25 * hit(22.35, t, 0.05)};
    },
  },
  {
    // Your phone, your feet, and what is under them, in one look.
    t0: 23.55,
    enter: 'push',
    cam: (t) => {
      const {mid} = footing(t);
      const e = v(mid.x + 0.02, 1.62 - 0.012 * hit(steps[0], t, 0.12) * Math.cos((t - steps[0]) * 30), mid.z - 0.3);
      return {pos: e, look: e.clone().add(v(0, -1.6, -0.2)), fov: 50, focus: 0.33, blur: 9, shake: 0.3};
    },
    set: (t, s) => {
      const turned = eout(steps[0] + 0.12, steps[0] + 0.24, t);
      const {mid, foot} = footing(t);
      const h = below(s, t, {from: v(mid.x, 1.2, mid.z - 0.3), k: 1.1});
      h.words.opacity = 0.05;
      seated(h, mix(UP, v(mid.x - 0.25, 0, mid.z + 0.2), turned), {roll: -0.12 * turned, eyes: {glow: 2.4}});
      film(s, t, h.live, feedCam(inside(0.44, DEEP + 1.12, -0.5), 1.12));
      bedroom(s, t, {moon: 0.55, amb: 0.16});
      standing(h, mid, Math.PI, v(mid.x, 1, -3), {foot});
      legsOnly(h.man);
      const e = v(mid.x + 0.02, 1.62, mid.z - 0.3);
      holding(s, t, e, e.clone().add(v(0, -1.6, -0.2)), 50, 240, 0.31);
      viewer(s.phone, t, 'Basement');
      s.phone.screen.color.setScalar(1.3);
      onScreen(h.big, t, 1.5);
      s.spot({from: v(e.x, 1.24, e.z + 0.1), to: v(mid.x, 0, mid.z - 0.1), color: PHONE, power: 1.6, angle: 0.7, soft: 1, radius: 5, near: 0.03});
      return {exposure: 1.1};
    },
  },
  {
    // You step back. It follows, with everything above the waist.
    t0: 26.6,
    enter: 'push',
    cam: (t) => feedCam(inside(0.4, DEEP + 0.98, -0.5), lerp(1.72, 1.5, ss(26.6, 29.5, t))),
    set: (t, s) => {
      const {mid} = footing(t);
      const go = ss(27.95, 28.75, t);
      const h = below(s, t, {from: v(mid.x + 0.5 * go, 1.2, mid.z - 0.2)});
      h.words.opacity = 0.05;
      seated(h, mix(v(mid.x - 0.25, 0, 0.6), inside(1.25, 0, 0.75), go), {roll: lerp(-0.12, 0.2, go), side: -0.3 * go, lean: 0.1 + 0.18 * go, eyes: {glow: 2.4}});
      h.dust(t, inside(0.3, DEEP + 1.2, 0), v(3, 2.2, 3), {t0: steps[1], at: inside(0.7, 0, 0.35)});
      return {...FEED};
    },
  },
  {
    // Through the crack in your own floor.
    t0: 29.5,
    enter: 'push',
    cam: (t) => {
      const y = lerp(lerp(1.62, 0.3, ss(29.5, 30.95, t)), -0.1, ein(30.75, 31.3, t, 1.6)) - 0.2 * ss(31.2, 33.6, t);
      const z = lerp(0.02, -0.5, ss(29.5, 31.3, t));
      const x = inside(GAP, 0, 0).x;
      return {pos: v(x, y, z), look: v(x, y - 1, z - 0.06), fov: 48, focus: y > 0.06 ? y : y + 0.93, blur: 16, shake: 0, roll: 0.05 * Math.sin(t * 0.9)};
    },
    set: (t, s) => {
      const h = begin(s, 'room', 'cellar');
      // one blade of light through the crack, across one eye
      const from = inside(0.5, 1.3, -0.15);
      s.spot({from, to: inside(0.45, 0, -0.4), color: PHONE, power: 26, angle: 0.95, soft: 0.8, beam: 0.1 * ss(30.9, 31.3, t), radius: 1.5, bias: 0.004});
      s.spot({from: inside(-0.3, DEEP + 1.5, 0.75), to: inside(0.47, DEEP + 1.35, -0.55), color: '#6f8fd0', power: 4, angle: 0.5, soft: 1, radius: 8});
      s.ambient('#6f8fc4', '#141a26', 0.12);
      s.rim('#7fa4e8', 0.12, [h.it]);
      standing(h, inside(0.5, 0, 0.42), Math.PI, inside(0.5, 0.4, -1), {foot: [[0.1, 0, 0.06], [-0.1, 0, 0]]});
      legsOnly(h.man);
      seated(h, inside(GAP + 0.06, 0.4, -0.1), {dx: 0.075, eyes: {size: lerp(0.24, 0.12, eout(31.55, 31.75, t)), glow: 1.6, open: 1.1 * blink(t, 32.55)}});
      h.dust(t, inside(0.45, DEEP + 1.75, -0.5), v(0.8, 0.9, 0.8));
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // It finds the camera. Then the picture stops.
    t0: 33.2,
    enter: 'whipL',
    cam: (t) => feedCam(inside(0.44, DEEP + 1.2, -0.5), lerp(1.2, 0.95, eout(33.5, 33.62, t))),
    set: (t, s) => {
      const f = Math.min(t, freeze);
      const h = below(s, f);
      h.words.opacity = 0.05;
      seated(h, mix(inside(GAP + 0.06, 0.4, -0.1), CCTV, eout(33.46, 33.58, f)), {roll: 0.22 * eout(33.46, 33.58, f), eyes: {glow: 2.8, size: 0.19}});
      const dying = ss(34.6, 35.2, t);
      return {...FEED, exposure: 1.1 * (1 - 0.93 * ss(35.1, 35.25, t)), grain: 0.1 + 0.25 * dying, glitch: t > freeze ? 0.1 + 0.5 * hit(freeze, t, 0.08) + 0.9 * dying : 0};
    },
  },
  {
    // The chair is empty, and still rocking. The hatch is open.
    t0: back,
    cam: (t) => {
      const k = eout(36.45, 36.62, t);
      return feedCam(mix(inside(-1.08, DEEP + 1.42, -1.0), HATCHVIEW, k), lerp(1.45, lerp(2.5, 2.34, ss(36.5, 38, t)), k));
    },
    set: (t, s) => {
      const u = t - back;
      const h = below(s, t, {from: inside(-1.25, 1.5, -0.8), k: 1.6, open: 1.5 - 0.16 * Math.exp(-u * 1.6) * Math.cos(u * 9)});
      h.words.opacity = 0.05;
      h.chair.rotation.set(-0.15 * Math.abs(Math.exp(-u * 0.8) * Math.cos(u * 7)), 0.16, 0);
      // the last of it, on its way up
      const up = ein(back + 0.2, back + 0.92, t, 1.8);
      if (up < 1) {
        h.it.pose({at: inside(-1.24, lerp(-1.62, 0.2, up), -0.98).toArray(), yaw: 0.9, foot: [[0.1, 0.1 * Math.sin(u * 5), 0.02], [-0.1, 0.42, 0.16]], eyes: PIN});
        s.spot({from: CCTV.clone().add(v(-0.3, 0.05, 0.1)), to: inside(-1.2, DEEP + 1.35, -1.0), color: '#e6fff2', power: 70, angle: 0.2, soft: 1, radius: 5, bias: 0.02});
      }
      return {...FEED, glitch: 0.9 * hit(back, t, 0.07)};
    },
  },
  {
    // What its body had been hiding.
    t0: 38.0,
    cam: (t) => {
      const [z1, z2] = [eout(38.75, 38.9, t), eout(40.0, 40.12, t)];
      return feedCam(mix(mix(HATCHVIEW, inside(0.2, DEEP + 1.1, -2.0), z1), inside(-0.02, DEEP + 1.08, -2.0), z2), lerp(lerp(2.34, 2.85, z1), 2.3, z2));
    },
    set: (t, s) => {
      const h = below(s, t, {from: inside(-1.25, 1.5, -0.8), k: 1.6, open: 1.5, ir: 1.2});
      h.words.opacity = lerp(0.05, 1, ss(38.3, 38.9, t));
      h.words.emissiveIntensity = 0.25 * ss(38.3, 38.9, t);
      return {...FEED, exposure: 1.3, glitch: 0.35 * hit(38.75, t, 0.05) + 0.35 * hit(40, t, 0.05)};
    },
  },
  {
    // A drawing of the house: a man with a red tie, and somebody under the floor.
    t0: 41.1,
    enter: 'push',
    cam: (t) => onWall(1.04, lerp(1.62, 1.2, ss(41.2, 42.4, t)), lerp(0.9, 0.74, ss(41.1, 42.4, t)), -0.3),
    set: (t, s) => {
      chalk(s, t, 1.04, lerp(1.62, 1.3, ss(41.2, 42.3, t)), 1.3);
      return {exposure: 1.3};
    },
  },
  {
    // Rule 1. The house cut in half: you above, it below, foot under foot.
    t0: 42.4,
    enter: 'whipR',
    exit: 'whipR',
    cam: (t) => ({pos: inside(lerp(0.1, 0.4, ss(42.4, 45.3, t)), 0.38, 6.9), look: inside(lerp(0.1, 0.4, ss(42.4, 45.3, t)), 0.18, 0.45), fov: 45, focus: inside(0.3, 0, 0.45), blur: 5, shake: 0.5}),
    set: (t, s) => {
      const h = begin(s, 'room', 'cellar');
      h.front.visible = false;
      h.words.opacity = 0.3;
      h.time('12:53', Math.floor(t * 2) % 2 === 0);
      const w = walk(t, rule1, inside(-0.35, 0, 0.45), inside(0.95, 0, 0.45));
      const lag = walk(t - 0.03, rule1, inside(-0.35, DEEP, 0.45), inside(0.95, DEEP, 0.45));
      const phone = v(w.at[0] + 0.34, 1.28, 0.47);
      s.phone.group.visible = true;
      s.phone.group.position.copy(phone);
      s.phone.group.lookAt(v(w.at[0], 1.6, 0.45));
      viewer(s.phone, t, 'Basement');
      const p: Pose = {...w, lean: 0.06, curve: 0.6, head: [0, 0.3, 0], L: {world: true, to: phone.clone().add(v(0, -0.06, -0.05)).toArray(), curl: 0.8}, R: {world: true, to: phone.clone().add(v(0, -0.06, 0.05)).toArray(), curl: 0.8}, eyes: FEAR};
      h.man.pose(p);
      // its palms stay flat against the boards, right under your feet
      const palm = (i: number): Hand => ({world: true, to: [w.at[0] + w.foot![i][2] + 0.04, -0.165, 0.45 + (i ? 0.1 : -0.1)], dir: [1, 0.1, 0], palm: [0, 1, 0], curl: 0.08, spread: 0.3, pole: [-0.4, -1, i ? -0.5 : 0.5]});
      const q: Pose = {at: [lag.at[0] - 0.12, DEEP, lag.at[2]], yaw: lag.yaw, foot: lag.foot, hip: [0, 0.98, -0.06], lean: 0.16, curve: 0.8, knee: [0, 0, 1], L: palm(0), R: palm(1), eyes: {...PIN, glow: 1.6}};
      q.head = facing(h.it, q, v(w.at[0] + 0.1, 0.2, 0.45));
      h.it.pose(q);
      s.spot({from: inside(0.2, 2.42, 1.9), to: inside(0.35, 0, 0.1), color: COOL, power: 30, angle: 0.95, soft: 0.9, beam: 0.04, radius: 5, bias: 0.02});
      s.spot({from: inside(1.75, DEEP + 1.5, 2.0), to: inside(0.2, DEEP + 1.2, 0.3), color: '#a9c2f4', power: 62, angle: 0.75, soft: 1, radius: 6, bias: 0.02});
      h.shine(phone, '#bcd2ff', 0.045, 0.8);
      s.point({at: phone.clone().add(v(-0.1, 0.05, 0)), color: PHONE, power: 0.09});
      s.ambient('#6f8fc4', '#141a26', 0.2);
      s.rim('#8fb0f0', 0.12, [h.man]);
      s.rim('#a9c4ff', 0.3, [h.it]);
      return {exposure: 1.25, vignette: 0.45};
    },
  },
  {
    // Rule 2.
    t0: 45.3,
    enter: 'whipR',
    cam: (t) => onWall(lerp(-0.5, 0.45, ss(45.3, 47.3, t)), 0.88, lerp(1.0, 0.92, ss(45.4, 48, t)), lerp(-0.42, -0.2, ss(45.4, 48, t))),
    set: (t, s) => {
      chalk(s, t, lerp(-0.4, 0.48, ss(45.3, 47.15, t)), 1.02, 1.3);
      return {exposure: 1.3};
    },
  },
  {
    // 12:38 again, from the other side of the glass.
    t0: THEN,
    enter: 'push',
    cam: (t) => ({pos: outside(lerp(-0.2, -0.14, ss(THEN, NOW, t)), 1.66, lerp(-2.05, -1.9, ss(THEN, NOW, t))), look: outside(-0.12, 1.46, 3), fov: 54, focus: 5.4, blur: 14, shake: 0.6}),
    set: (t, s) => {
      const h = rainy(s, t, {window: 0.08, street: 2.4});
      h.far.visible = true;
      h.back.visible = false;
      h.lights.color.set('#fff3d8').multiplyScalar(9);
      s.spot({from: outside(1.5, 0.9, 9), to: outside(0.3, 1.3, 0), color: '#fff0d4', power: 420, angle: 0.24, soft: 0.8, radius: 5, bias: 0.05});
      const w = walk(t, [THEN - 0.5, THEN + 0.1, THEN + 0.7, THEN + 1.3], outside(0.5, 0, 5.0), outside(0.28, 0, 3.2));
      homecoming(h, outside(-0.1, lerp(0.8, 1.75, ss(49.3, 49.5, t)), 0), {cut: 0.45}, {...w, yaw: Math.PI + 0.05});
      // two minutes too early: it lets go of the curtain and slides out of your sight
      const shy = ein(49.55, 49.95, t, 1.8);
      const p: Pose = {at: outside(-0.42 - 0.7 * shy, 0.02, -0.74).toArray(), yaw: -0.1, lean: 0.12 - 0.1 * shy, side: 0.05 + 0.16 * shy, curve: 0.9, R: {world: true, to: outside(-0.6 - 0.3 * shy, 1.72, -0.24).toArray(), dir: [0.2, 1, 0.3], palm: [0.2, -0.2, 1], curl: [0.5, 0.35, 0.3, 0.35, 0.45], spread: 0.22, pole: [-1, -0.8, 0]}, eyes: PIN};
      p.head = facing(h.it, p, outside(0.4, 1.4, 4), 0.1);
      h.it.shade(0.12);
      h.it.pose(p);
      s.rim('#8fb0f0', 0.1, [h.it]);
      s.point({at: outside(0.1, 1.9, 2.2), color: '#ffcf9a', power: 1.6});
      h.drapes[0].set(0.24, 0.1 * Math.max(0, t - 49.7) * Math.sin(t * 9), 0.05);
      return {exposure: 1.15};
    },
  },
  {
    // Rule 3, and what somebody did to it.
    t0: NOW,
    enter: 'push',
    cam: (t) => onWall(lerp(lerp(-0.66, 0.24, ss(50.5, 52.2, t)), -0.13, ss(52.8, 53.7, t)), 0.8, lerp(1.0, 2.06, ss(52.8, 53.7, t)) - 0.14 * eout(dark[1], dark[1] + 0.15, t), lerp(0.42, 0.2, ss(50.5, 54, t))),
    set: (t, s) => {
      // the light above goes out for a moment, and comes back
      const out = t > dark[0] && t < dark[1] ? 0.03 : 1;
      const h = chalk(s, t, lerp(lerp(-0.55, 0.16, ss(50.5, 52.3, t)), -0.15, ss(52.8, 53.3, t)), 0.8, lerp(1.1, 2.3, ss(52.8, 53.3, t)) * out * (1 + 0.5 * hit(dark[1], t, 0.12)), lerp(0.45, 0.6, ss(52.8, 53.3, t)), 0.9, -0.5);
      h.strike.visible = t > dark[0] + 0.3;
      return {exposure: 1.3, glitch: 0};
    },
  },
  {
    t0: 55.1,
    enter: 'whipL',
    cam: (t) => ({pos: inside(lerp(0.36, 0.28, ss(55.1, 56.3, t)), 1.4, lerp(1.2, 1.1, ss(55.1, 56.3, t))), look: inside(-0.1, 1.52, 0.2), fov: 38, blur: 15}),
    set: (t, s) => {
      const h = bedroom(s, t, {moon: 0.6, amb: 0.12});
      const down = ss(55.55, 55.8, t);
      standing(h, inside(-0.12, 0, 0.12), 0.35, mix(inside(0.15, 1.35, 0.9), inside(0.2, 0.5, 0.9), down), {phone: inside(0.04, 1.16, 0.52), eyes: {size: 0.17, y: -0.6 * down, open: 1.1 * blink(t, 55.6)}});
      glow(s, inside(0.03, 1.28, 0.6), inside(-0.1, 1.55, 0.15), 2.6);
      return {exposure: 1.2};
    },
  },
  {
    // One. Two. Three. And one that is not yours.
    t0: 56.3,
    enter: 'whipL',
    cam: (t) => ({
      pos: inside(lerp(0.98, 0.86, ss(56.3, 62.5, t)), lerp(0.13, 0.17, ss(59.4, 60.6, t)) + 0.004 * jolt(t, [...test, fourth]), lerp(1.55, 1.42, ss(56.3, 62.5, t))),
      look: inside(lerp(0.0, -0.18, ss(59.6, 60.4, t)), lerp(0.42, 0.48, ss(59.6, 60.4, t)), 0),
      fov: lerp(44, 34, ss(59.3, 62.4, t)),
      focus: mix(inside(0.42, 0.1, 0.62), inside(-0.45, 0.1, -0.05), ss(59.35, 59.85, t)),
      blur: 20,
      shake: 0.5,
    }),
    set: (t, s) => {
      const h = bedroom(s, t, {moon: 0.9, amb: 0.16});
      h.open(1.5);
      s.spot({from: inside(-1.75, 2.2, 1.95), to: inside(-0.45, 0.2, -0.1), color: COOL, power: 30, angle: 0.5, soft: 1, radius: 6, bias: 0.03});
      const w = walk(t, [56.3, ...test], inside(-0.42, 0, -0.32), inside(0.5, 0, 0.62), 0.08);
      h.man.pose({...w, lean: 0.05, L: {to: [0.1, 1.2, 0.3]}, R: {to: [-0.1, 1.2, 0.3]}, eyes: FEAR});
      // it comes out behind you: one foot, slowly, toes first
      const k = ss(fourth - 0.55, fourth, t);
      if (t > fourth - 0.6) {
        const lift = 0.3 * (1 - k) + 0.02 * Math.sin(k * Math.PI);
        h.it.pose({at: inside(-0.82, 0, -0.36).toArray(), yaw: 0.85, hip: [0, 1.0, 0.04], lean: 0.2, foot: [[0.1, lift, lerp(-0.1, 0.36, k)], [-0.1, 0, -0.2]], L: {to: [0.25, 1.7, 0.4]}, R: {to: [-0.25, 1.7, 0.4]}, eyes: {...PIN, glow: 1.4}});
      }
      return {exposure: 1.3};
    },
  },
  {
    t0: 62.5,
    enter: 'push',
    cam: (t) => ({pos: inside(0.62, 1.52, lerp(1.32, 1.26, ss(62.5, 63.1, t))), look: inside(0.42, 1.66, 0.6), fov: 25, blur: 10}),
    set: (t, s) => {
      const h = bedroom(s, t, {moon: 0.6, amb: 0.1});
      standing(h, inside(0.42, 0, 0.52), 0.3, inside(0.62, 1.5, 1.6), {eyes: {size: lerp(0.26, 0.11, eout(62.6, 62.75, t)), open: 1.2, x: -0.7 * ss(62.85, 63.0, t)}});
      glow(s, inside(0.56, 1.3, 1.1), inside(0.42, 1.6, 0.55), 2.4);
      return {exposure: 1.2};
    },
  },
  {
    // Motion detected. Room: Bedroom.
    t0: 63.05,
    enter: 'whipR',
    exit: 'push',
    cam: (t) => ({pos: inside(0.45, 1.6, 0.7), look: inside(0.7, 0.95, 2.2), fov: lerp(46, 39, ss(63.1, 66, t)) - 2.5 * eout(65.3, 65.45, t), focus: 0.215, blur: 26, shake: 0.7}),
    set: (t, s) => {
      bedroom(s, t, {moon: 0.6});
      holding(s, t, inside(0.45, 1.6, 0.7), inside(0.7, 0.95, 2.2), lerp(46, 39, ss(63.1, 66, t)) - 2.5 * eout(65.3, 65.45, t), 236);
      alert(s.phone, t, 'Bedroom', 63.15, at('bedroom'), true);
      s.phone.screen.color.setScalar(1.3);
      return {};
    },
  },
  {
    // A camera you do not have, in the room you are standing in.
    t0: 66.55,
    cam: (t) => ({pos: inside(1.78, 2.34, 1.95), look: inside(0.26, 1.34, 0.2), fov: fit(lerp(1.85, 1.5, eout(66.7, 66.9, t) * 0.5 + 0.5 * ss(67, 69, t)), 2.6), blur: 0, shake: 0}),
    set: (t, s) => {
      const h = bedroom(s, t, {moon: 0.45, amb: 0.14});
      s.spot({from: inside(1.7, 2.4, 1.9), to: inside(0.2, 1.1, 0), color: '#dfeaff', power: 9, angle: 0.5, soft: 1, radius: 5, bias: 0.02});
      const low = ss(lower, lower + 0.55, t);
      const lowIt = ss(lower + 0.05, lower + 0.6, t);
      const tilt = 0.16 * ss(68.35, 68.6, t);
      const stand = inside(0.42, 0, 0.55);
      const ph = mix(v(stand.x + 0.13, 1.26, stand.z + 0.36), v(stand.x + 0.12, 0.92, stand.z + 0.3), low);
      standing(h, stand, 0.35, mix(ph, inside(0.9, 1.35, 2), low), {phone: ph, eyes: {size: 0.15}});
      s.phone.group.visible = true;
      s.phone.group.position.copy(ph);
      s.phone.group.lookAt(v(stand.x, 1.62, stand.z));
      viewer(s.phone, t, 'Bedroom');
      const mine = inside(0.2, 0, -0.06);
      const its = mix(v(mine.x + 0.17, 1.62, mine.z + 0.46), v(mine.x + 0.16, 1.14, mine.z + 0.38), lowIt);
      const grip = (side: number): Hand => ({world: true, to: its.clone().add(v(0.94 * side * 0.06, -0.06, -0.34 * side * 0.06)).toArray(), curl: 0.8, dir: [0, 1, 0.2], pole: [side, -0.6, -0.2]});
      const q: Pose = {at: mine.toArray(), yaw: 0.35, lean: 0.1, curve: 0.9, L: grip(1), R: grip(-1), eyes: {...PIN, glow: 2}};
      q.head = facing(h.it, q, mix(v(stand.x, 1.6, stand.z), inside(1.78, 2.3, 1.95), ss(68.35, 68.6, t)), tilt);
      h.it.pose(q);
      h.tie.on(h.it, 0, false);
      return {sat: 0.7, gain: [0.9, 1, 0.98], lift: [0.012, 0.02, 0.022], grain: 0.1, vignette: 0.7, bloom: 0.35, exposure: 1.15, glitch: 0.8 * hit(66.55, t, 0.06)};
    },
  },
  {
    // Never touch him.
    t0: 68.95,
    cam: (t) => ({pos: inside(0.86, 1.6, lerp(1.72, 1.6, ss(68.95, 69.7, t))), look: inside(0.42, 1.56, 0.5), fov: 38, focus: inside(0.46, 1.5, 0.6), blur: 14, shake: 0.4}),
    set: (t, s) => {
      const h = bedroom(s, t, {moon: 0.7, amb: 0.12});
      standing(h, inside(0.42, 0, 0.55), 0.35, inside(0.9, 1.45, 2), {eyes: {size: 0.12, x: 0.7}});
      glow(s, inside(0.72, 1.05, 1.15), inside(0.42, 1.5, 0.5), 3);
      const near = eout(69.0, 69.45, t, 2);
      s.spot({from: inside(1.5, 2.2, 1.3), to: inside(0.5, 1.5, 0.4), color: COOL, power: 5, angle: 0.3, soft: 1, radius: 6});
      const q: Pose = {at: inside(0.12, 0, -0.1).toArray(), yaw: 0.5, lean: 0.24, curve: 0.9, L: {world: true, to: inside(0.57, lerp(1.72, 1.515, near), 0.42).toArray(), dir: [0.02, -0.22, 1], palm: [0, -1, -0.3], curl: [0.2, 0.25, 0.2, 0.25, 0.3], spread: 0.26, pole: [1, 0.6, -0.3]}, eyes: {...PIN, glow: 1.6}};
      q.head = facing(h.it, q, inside(0.45, 1.5, 0.6), 0.2);
      h.it.shade(0.7);
      h.it.pose(q);
      return {exposure: 1.2};
    },
  },
  {
    // From the street: two people in your window, and one of them is you.
    t0: 69.65,
    enter: 'push',
    cam: (t) => {
      const c = curbside(0);
      const k = ss(69.7, 74.6, t);
      const home = ss(END - 0.9, END, t);
      return {...c, pos: mix(outside(lerp(0.5, 0.42, k), 1.62, lerp(2.9, 3.5, k)), c.pos, home), look: mix(outside(-0.04, 1.3, 0), c.look, home), blur: 10};
    },
    set: (t, s) => {
      const h = rainy(s, t, {window: 0.16, street: 1.1});
      const breathe = 0.01 * Math.sin(t * 2.2);
      h.man.shade(0.35);
      const phone = outside(0.2, 1.4, -0.12);
      s.phone.group.visible = true;
      s.phone.group.position.copy(phone);
      s.phone.group.lookAt(outside(0.2, 1.75, -0.42));
      viewer(s.phone, t, 'Bedroom');
      const man = outside(0.2, 0.28, -0.42);
      standing(h, man, -0.05, outside(0.4, 1.7, 4), {phone, eyes: {size: 0.2, open: 1.1 * blink(t, 71.2, 73.4), x: 0.5 * n1(t * 0.9, 5)}, extra: {at: man.toArray(), lean: 0.03}});
      const q: Pose = {at: outside(-0.16, 0.12, -0.82).toArray(), yaw: 0.02, lean: 0.12 + breathe, curve: 0.9, L: {world: true, to: outside(0.1, 1.785, -0.55).toArray(), dir: [0.02, -0.22, 1], palm: [0, -1, -0.3], curl: [0.2, 0.25, 0.2, 0.25, 0.3], spread: 0.26, pole: [1, 0.6, -0.3]}, eyes: {...PIN, glow: 1.8}};
      q.head = facing(h.it, q, mix(outside(0.25, 1.7, 0.3), outside(0.5, 1.6, 4), ss(74.6, 74.9, t)), 0.16);
      h.it.shade(0.35);
      h.it.pose(q);
      h.tie.on(h.it, 0, false);
      s.point({at: outside(0.2, 1.42, -0.12), color: PHONE, power: 0.35});
      // a car goes by: for a moment its lights show you both faces, and then the night starts again
      const car = lerp(-9, 9, ss(END - 1.3, END + 0.1, t));
      if (t > END - 1.3) s.spot({from: outside(car, 0.9, 10), to: outside(car * 0.12, 1.4, 0), color: '#fff0d4', power: 330 * Math.exp(-car * car * 0.06), angle: 0.2, soft: 0.8, beam: 0.02, radius: 5, bias: 0.05});
      return {exposure: 1.2, vignette: 0.45};
    },
  },
];

/** His feet, his floor, and what is right under it, looking at you. */
export const COVER: Shot = {
  t0: 0,
  cam: () => ({pos: inside(0.3, -0.42, 6.9), look: inside(0.3, -0.5, 1.5), fov: fit(1.0, 5.4), focus: 5.4, blur: 8, shake: 0}),
  set: (_, s) => {
    const h = begin(s, 'room', 'cellar');
    h.front.visible = h.chair.visible = h.radio.visible = false;
    h.words.opacity = 0.12;
    const palm = (side: number): Hand => ({world: true, to: inside(0.3 + side * 0.33, -0.165, 1.7).toArray(), dir: [side * 0.25, 0.1, 1], palm: [0, 1, 0], curl: 0.12, spread: 0.34, pole: [side, -1, 0]});
    const p: Pose = {at: inside(0.3, DEEP, 1.4).toArray(), yaw: 0, hip: [0, 0.98, -0.06], lean: 0.12, curve: 0.8, L: palm(1), R: palm(-1), eyes: {...PIN, glow: 3, size: 0.17}};
    p.head = facing(h.it, p, inside(0.3, -0.5, 6), 0.16);
    h.it.pose(p);
    standing(h, inside(0.3, 0, 1.82), 0.1, inside(0.34, 1.2, 3));
    s.spot({from: inside(-0.9, 2.42, 3.6), to: inside(0.35, 0, 1.4), color: COOL, power: 40, angle: 0.6, soft: 0.9, radius: 5, bias: 0.02});
    s.spot({from: inside(1.9, DEEP + 1.95, 3.2), to: inside(0.3, -0.66, 1.4), color: '#c4d6ff', power: 46, angle: 0.3, soft: 1, radius: 5, bias: 0.02});
    h.shine(inside(0.3, 1.2, 1.5), '#bcd2ff', 0.05, 0.8);
    s.ambient('#6f8fc4', '#0a0d14', 0.12);
    s.rim('#a9c4ff', 0.3, [h.it, h.man]);
    return {exposure: 1.3, vignette: 0.6};
  },
};
