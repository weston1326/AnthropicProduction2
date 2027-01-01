import {facing, fit, jolt, snap} from '../flight/shots';
import type {Eyes, Hand, Pose} from '../three/figure';
import {blink, inHand} from '../three/shots';
import type {Cam, Shot, Stage} from '../three/stage';
import {clamp, eout, hit, lerp, mix, n1, ss, v, V3} from '../three/util';
import {land, lane, llanos, SILL, w, X, type Llanos} from './llanos';
import {CARRY} from './people';
import {chat, notice} from './screens';
import {answer, at, barely, blast, buzz, closer, END, face, gone, hush, legs, loud, louder, rattle, run, sent, shake, son, steps, stopped, turned} from './timeline';

type P3 = [number, number, number];
const WARM = '#ffd0a0';
const MOON = '#a9c4ff';
const SCREEN = '#a9cbff';
const FEAR: Partial<Eyes> = {size: 0.15, open: 1.14};
/** What he looks like from far away and from close by: small, steady lights. */
const HIS: Partial<Eyes> = {size: 0.15, glow: 1.5, open: 1.05};

/** A spot on the plain, on top of the ground. */
const on = (x: number, z: number) => w(x, land(x, z), z);
/** Out there on the road, in front of the moon. */
const FAR = on(lane(-30), -30);

// ---------------------------------------------------------------- bodies

/** Long steps: each foot lands on its beat, and the body glides along between them. */
const stalk = (t: number, beats: number[], from: V3, dir: number, step: number, o: {half?: number; swing?: number; lift?: number} = {}): Pick<Pose, 'at' | 'yaw' | 'foot'> => {
  const {half = 0.1, swing = 0.5, lift = 0.3} = o;
  const up = [0, 0];
  const along = [0, 1].map((side) => {
    let p = step * (side - 1);
    beats.forEach((b, i) => {
      if (i % 2 !== side) return;
      const u = clamp((t - b + swing) / swing);
      p = lerp(p, step * i, ss(0, 1, u));
      up[side] += lift * Math.sin(u * Math.PI) * (u < 1 ? 1 : 0);
    });
    return p;
  });
  const mid = (along[0] + along[1]) / 2;
  const [dx, dz] = [Math.sin(dir), Math.cos(dir)];
  const [x, z] = [from.x - X + dx * mid, from.z + dz * mid];
  return {at: [X + x, land(x, z), z], yaw: dir, foot: [[half, up[0], along[0] - mid], [-half, up[1], along[1] - mid]]};
};
const beatsFrom = (t0: number, gap: number, n: number) => Array.from({length: n}, (_, i) => t0 + i * gap);

/** You sit with your back to the window. `to` is what you look at. */
const sit = (p: Llanos, o: {to?: V3; roll?: number; eyes?: Partial<Eyes>; yaw?: number; lean?: number; side?: number; at?: V3; L?: Hand; R?: Hand} = {}) => {
  const q: Pose = {at: (o.at ?? w(-0.165, -0.33, 1.0)).toArray() as P3, yaw: o.yaw ?? 0, lean: o.lean ?? 0.05, side: o.side, curve: 0.5, L: o.L, R: o.R, eyes: {size: 0.27, ...o.eyes}};
  q.head = o.to ? facing(p.you, q, o.to, o.roll) : [0, 0, o.roll ?? 0];
  p.you.pose(q);
};
/** Poses him so that the middle of his face is exactly at `to`. His feet stay on the ground, his knees take up the rest. */
const putFace = (p: Llanos, q: Pose, to: V3, o: Parameters<Llanos['him']['pose']>[1]) => {
  p.him.pose(q, o);
  const d = to.clone().sub(p.him.f.headWorld());
  const [hx, hy, hz] = q.hip ?? [0, p.him.f.b.hip, 0];
  p.him.pose({...q, at: [q.at[0] + d.x, q.at[1], q.at[2] + d.z], hip: [hx, hy + d.y, hz]}, o);
};
/** He stands far out, and a smaller one holds his hand. Nobody says so. */
const faraway = (s: Stage, p: Llanos, t: number, o: {child?: boolean; at?: V3; blow?: number; yaw?: number} = {}) => {
  const a = o.at ?? FAR;
  const yaw = o.yaw ?? 0.28;
  p.him.pose({at: a.toArray() as P3, yaw, lean: 0.03, side: 0.01 * Math.sin(t * 1.3), head: [-yaw, 0.02, 0.05], L: {to: o.child ? [0.34, 1.16, 0.06] : [0.27, 1.05, 0.08], curl: 0.5}, R: CARRY(p.him.f), foot: [[0.13, 0, 0.06], [-0.13, 0, -0.05]], eyes: HIS}, {t, blow: o.blow ?? 1});
  if (!o.child) return;
  const hand = p.him.f.grips[0].getWorldPosition(v());
  s.kid.pose({at: on(a.x - X + 0.62, a.z + 0.06).toArray() as P3, yaw: 0.1, R: {world: true, to: hand.toArray() as P3, curl: 0.6}, L: {to: [0.14, 0.5, 0.03]}, eyes: {size: 0.2}});
  p.dress.tie();
};
/** A phone in both hands, its screen toward the eyes that read it. */
const holding = (s: Stage, at: V3, eyes: V3): {L: Hand; R: Hand} => {
  const g = s.phone.group;
  g.visible = true;
  g.position.copy(at);
  g.lookAt(eyes);
  const [x, y, z] = [v(1, 0, 0), v(0, 1, 0), v(0, 0, 1)].map((a) => a.applyQuaternion(g.quaternion));
  const mixed = (a: number, b: number, c: number) => x.clone().multiplyScalar(a).addScaledVector(y, b).addScaledVector(z, c);
  const hand = (k: number): Hand => ({world: true, to: at.clone().add(mixed(k * 0.052, -0.085, -0.028)).toArray() as P3, dir: mixed(-k * 0.25, 0.95, 0.12).toArray() as P3, palm: mixed(-k * 0.35, 0.1, 1).toArray() as P3, curl: [0.5, 0.35, 0.35, 0.35, 0.4], pole: [-k * 0.8, -0.2, 0.1]});
  return {R: hand(1), L: hand(-1)};
};

// ---------------------------------------------------------------- your room

/** The picture the film starts and ends on: you, the window, and far behind it him. */
const FRONT = (t: number, near = 0, k = 1): Cam => ({pos: w(-0.01 * near, 1.3 + 0.02 * near, 2.75 - 0.5 * near), look: w(-0.01 * near, 1.3 + 0.006 * k * jolt(t, [blast, louder[1], at('foryou') - 0.1]), 0), fov: 40, focus: 2.6, blur: 3.5, shake: 0.3});
/** Lantern light inside, moonlight outside. */
const inside = (s: Stage, t: number, c: Cam, o: {k?: number; lit?: number; wave?: number; amb?: number} = {}) => {
  const p = llanos(s);
  p.night(s, t, c, {at: w(0, 0.8, 0), k: 2.1, light: v(0.32, 0.55, -1), wave: [FAR, o.wave ?? o.k ?? 0]});
  p.window(s, t, o.k ?? 0, o.lit);
  s.spot({from: w(0.95, 1.95, 2.5), to: w(-0.15, 1.3, 1.1), color: WARM, power: 13 * (o.lit ?? 1), angle: 0.42, soft: 0.9, radius: 3.2, bias: 0.02});
  s.ambient('#6c86bd', '#4a3626', o.amb ?? 0.42);
  return p;
};

// ---------------------------------------------------------------- shots

const walkE = (t: number) => stalk(t, steps, on(-7.2, -21), Math.PI / 2, 1.42);
/** Nico on the road, far from the house, and what stands behind him. */
const ROAD = on(lane(-24), -24);
const nico = (s: Stage, p: Llanos, t: number, o: {to?: V3; eyes?: Partial<Eyes>; yaw?: number; at?: V3; roll?: number; L?: Hand} = {}) => {
  const a = o.at ?? ROAD;
  const yaw = o.yaw ?? Math.PI;
  const f = v(Math.sin(yaw), 0, Math.cos(yaw));
  const phone = a.clone().add(v(0, 0.83, 0)).addScaledVector(f, 0.2);
  p.nicoPhone.visible = true;
  p.nicoPhone.position.copy(phone);
  p.nicoPhone.lookAt(a.clone().add(v(0, 1.2, 0)));
  p.nicoScreen.color.set('#bcd6ff').multiplyScalar(1.5);
  const side = v(f.z, 0, -f.x);
  const q: Pose = {
    at: a.toArray() as P3,
    yaw,
    lean: 0.06,
    curve: 0.5,
    R: {world: true, to: phone.clone().addScaledVector(side, -0.03).add(v(0, -0.075, 0)).addScaledVector(f, -0.02).toArray() as P3, dir: [0, 0.9, 0.3], palm: [0, 0.3, 1], curl: 0.45, pole: [-0.6, -0.6, -0.2]},
    L: o.L ?? {to: [0.13, 0.52, 0.03], curl: 0.9},
    eyes: {size: 0.27, ...o.eyes},
  };
  q.head = facing(s.kid, q, o.to ?? phone, o.roll);
  s.kid.pose(q);
  p.dress.tie();
  if (!o.L) p.hang(s.kid.grips[0].getWorldPosition(v()).add(v(0, -0.04, 0)), t);
  s.spot({from: mix(phone, s.kid.headWorld(), 0.12), to: s.kid.headWorld(), color: SCREEN, power: 0.17, angle: 1.05, near: 0.02, radius: 3.2, bias: 0.02});
};

export const SHOTS: Shot[] = [
  // ---- Imagine a whistle so loud
  {
    t0: 0,
    cam: (t) => FRONT(t, 0.35 * ss(0, 2.4, t)),
    set: (t, s) => {
      const p = inside(s, t, FRONT(t, 0), {k: shake(t) * 1.6, wave: 0.8});
      faraway(s, p, t, {child: true});
      const look = snap(t, 0, [0.62, 1], [1.5, 0.35]);
      sit(p, {to: w(lerp(0.1, 1.4, look), 1.28, 2.9), roll: 0.03 * look, eyes: {size: lerp(0.26, 0.2, ss(0.3, 2, t)), open: 1.06 * blink(t, 0.66), x: 0.5 * look}});
      return {vignette: 0.55};
    },
  },
  // ---- it shakes your window
  {
    t0: blast - 0.03,
    enter: 'push',
    cam: (t) => ({pos: w(0.27, 0.958, 0.56), look: w(0.335, 0.962 + 0.006 * jolt(t, [blast], 0.3), -0.07), fov: lerp(33, 29, ss(2.4, 4.7, t)), focus: 0.63, blur: 6, shake: 0.5 + 2.4 * shake(t)}),
    set: (t, s) => {
      const c = SHOTS[1].cam(t, s);
      const p = inside(s, t, c, {k: 1.15 * shake(t), wave: 1});
      faraway(s, p, t, {child: true});
      s.spot({from: w(0.75, 1.35, 0.35), to: SILL.clone().add(v(X + 0.33, 0.06, 0)), color: '#d5e3ff', power: 2.4, angle: 0.4, radius: 1.8});
    },
  },
  // ---- Good
  {
    t0: 4.7,
    cam: (t) => ({pos: w(0.1, 1.36, 2.1), look: w(-0.16, 1.335, 1.15), fov: fit(lerp(0.52, 0.46, ss(4.7, 5.6, t)), 1), focus: 0.9, blur: 9}),
    set: (t, s) => {
      const p = inside(s, t, SHOTS[2].cam(t, s), {k: 0.1, wave: 0.8});
      faraway(s, p, t);
      const calm = ss(4.84, 5.05, t);
      sit(p, {to: w(0.1, 1.33 - 0.05 * hit(4.9, t, 0.3), 2.1), roll: 0.05 * calm, eyes: {size: lerp(0.18, 0.3, calm), open: lerp(1.14, 0.86, calm), happy: calm, x: 0.1}});
    },
  },
  // ---- LOUD means he's far away
  {
    t0: 5.55,
    enter: 'push',
    exit: 'whipL',
    cam: (t) => {
      const k = ss(5.45, 7.5, t);
      const z = lerp(-1.1, FAR.z + 11, k);
      return {pos: w(lerp(0.2, lane(z) - 0.35, ss(0, 0.5, k)), lerp(1.5, 1.15, ss(0, 0.5, k)) + 0.5 * ss(0.5, 1, k), z), look: w(FAR.x - X, 1.95, FAR.z), fov: 40, blur: 5, shake: 0.9};
    },
    set: (t, s) => {
      const p = llanos(s);
      p.night(s, t, SHOTS[3].cam(t, s), {at: FAR, wave: [FAR, 1], house: false, k: 2.2, size: 5.2});
      faraway(s, p, t, {yaw: 0.1});
      s.ambient('#6c86bd', '#2a3040', 0.5);
      s.rim(MOON, 0.3, [p.him.f]);
      return {bloom: 0.7};
    },
  },
  // ---- It's when it goes quiet... that he's right behind you
  {
    t0: hush,
    enter: 'whipL',
    cam: (t) => {
      const a = FRONT(t, 0.1 + 0.25 * ss(hush, face, t), 0);
      const k = ss(10.0, 11.7, t); // past you, to him
      return {...a, pos: mix(a.pos, w(0.06, 1.36, 2.02), k), look: mix(a.look, w(0.1, 1.4, -0.5), k), fov: lerp(40, 37, k), focus: lerp(1.6, 2.5, k), blur: lerp(3.5, 7, k)};
    },
    set: (t, s) => {
      const p = inside(s, t, SHOTS[4].cam(t, s), {k: 0, lit: 1 - 0.35 * hit(face + 0.5, t, 0.5)});
      const look = snap(t, 0.1, [8.95, -1], [9.5, 0.9], [10.5, 0.2]);
      const fear = ss(8.6, 9.2, t);
      sit(p, {to: w(0.1 + 0.5 * look, 1.3, 2.6), eyes: {size: lerp(0.26, 0.13, fear), open: lerp(1, 1.16, fear) * blink(t, 8.98), x: 0.75 * look}, side: 0.006 * n1(t * 9, 2) * fear});
      const k = eout(face - 0.1, face + 1.1, t, 2.2);
      if (k > 0) {
        // he stands next to the window and bends down sideways, so that only his head comes into it
        const q: Pose = {at: w(1, 0, -0.68).toArray() as P3, yaw: -Math.PI / 2, hip: [0, 1.6, 0], lean: 1.9, curve: 0.3, foot: [[0.14, 0, 0.1], [-0.14, 0, -0.1]], eyes: {...HIS, size: 0.15, open: 1.1 * blink(t, 11.0)}};
        q.head = facing(p.him.f, q, mix(w(-0.17, 1.2, 1.0), w(0.06, 1.36, 2.1), ss(11.03, 11.12, t)), -0.3 + 0.04 * n1(t * 1.3, 4));
        putFace(p, q, w(lerp(1.3, 0.23, k), lerp(1.6, 1.49, k), -0.6), {sack: false, blow: 1});
        p.breath.opacity = 0.35 * ss(11.3, 11.7, t) * (0.75 + 0.25 * Math.sin(t * 6));
        // the lantern reaches his face through the glass
        s.spot({from: w(0.16, 1.2, 0.45), to: w(0.23, 1.49, -0.6), color: '#ffe6cc', power: 4.2, angle: 0.42, radius: 2, bias: 0.02});
        s.rim(MOON, 0.5, [p.him.f]);
      }
      return {vignette: 0.55 + 0.25 * ss(hush, face, t), sat: 1 - 0.1 * ss(hush, face, t)};
    },
  },
  // ---- On the plains of Venezuela
  {
    t0: 12.05,
    enter: 'whipR',
    cam: (t) => {
      const a = walkE(t).at;
      return {pos: v(a[0] + 0.5, 0.62, a[2] + 6.6), look: v(a[0] + 0.25, 1.95, a[2]), fov: 40, blur: 5, shake: 0.7};
    },
    set: (t, s) => {
      const p = llanos(s);
      const a = walkE(t);
      p.night(s, t, SHOTS[5].cam(t, s), {at: v(...a.at), moon: v(0.02, 0.2, -1), size: 8.4, k: 2.3, light: v(0.1, 0.6, -1), house: false, mist: 1.5, wave: [v(...a.at), 0.5]});
      const sway = Math.sin(((t - steps[0]) * Math.PI) / 0.7);
      p.him.pose({...a, hip: [0, 1.66 + 0.05 * Math.abs(sway), 0], lean: 0.2, curve: 0.5, head: [0, 0.06, 0.03 * sway], L: {to: [0.3, 1.1, 0.34 * sway + 0.1], curl: 0.4}, R: CARRY(p.him.f, 0.2), eyes: HIS}, {t, sway: sway * 0.8, kick: 0.6});
      s.ambient('#5f79b0', '#1c2536', 0.34);
      s.rim(MOON, 0.55, [p.him.f]);
    },
  },
  // ---- they call him El Silbon
  {
    t0: 13.74,
    cam: (t) => {
      const z = -17 + 1.15 * (t - 13.7);
      return {pos: w(-3.35, 1.55, z + 2.75), look: w(-3.02, 2.62, z), fov: fit(lerp(1.5, 1.28, ss(13.7, 15.7, t)), 3), blur: 7, focus: 2.95, shake: 0.6};
    },
    set: (t, s) => {
      const p = llanos(s);
      const c = SHOTS[6].cam(t, s);
      const z = -17 + 1.15 * (t - 13.7);
      const up = ss(13.85, 14.75, t); // the brim comes up, and there are eyes
      const sway = Math.sin(((t - 13.7) * Math.PI) / 0.7);
      const head = w(-3, 2.9, z);
      p.night(s, t, c, {at: w(-3, 2, z), moon: head.clone().sub(c.pos), size: 5.4, k: 2.2, light: v(0.35, 0.5, -1), house: false});
      p.him.pose({at: [X - 3, land(-3, z), z], yaw: 0, hip: [0.03 * sway, 1.68 + 0.04 * Math.abs(sway), 0], lean: 0.16, side: 0.04 * sway, curve: 0.6, head: [0.05 * sway, lerp(0.85, 0.16, up), 0.06 * sway], L: {to: [0.3, 1.1, 0.25 * sway], curl: 0.4}, R: CARRY(p.him.f, 0.16), foot: [[0.1, 0, 0.35 * sway], [-0.1, 0, -0.35 * sway]], eyes: {...HIS, size: 0.17, open: 1.1 * blink(t, 14.4)}}, {t, sway, kick: 0.5});
      s.spot({from: w(-2.3, 1.5, z + 2.2), to: head, color: '#8fb0f0', power: 7.5, angle: 0.4, soft: 1, radius: 3.2, bias: 0.02});
      s.ambient('#5f79b0', '#1c2536', 0.3);
      s.rim(MOON, 0.6, [p.him.f]);
    },
  },
  // ---- The Whistler
  {
    t0: 15.68,
    enter: 'push',
    cam: (t) => ({pos: w(-2.74, 2.58, -14.3), look: w(-3.0, 2.685, -14.83), fov: fit(lerp(0.36, 0.3, ss(15.6, 16.8, t)), 0.62), focus: 0.6, blur: 9, shake: 0.5}),
    set: (t, s) => {
      const p = llanos(s);
      const c = SHOTS[7].cam(t, s);
      const at0 = w(-3, 2.9, -15);
      p.night(s, t, c, {at: w(-3, 2, -15), moon: v(0.35, 0.34, -1), size: 5.4, k: 2.4, light: v(0.6, 0.5, -1), house: false});
      const blow = 0.72 + 0.28 * Math.sin(t * 13);
      p.him.pose({at: [X - 3, 0, -15], yaw: 0, lean: 0.14, curve: 0.5, head: [0.3, 0.1, 0], R: CARRY(p.him.f, 0.14), L: {to: [0.3, 1.1, 0]}, eyes: HIS}, {t, blow});
      s.spot({from: w(-2.2, 2.45, -14.0), to: at0, color: '#9fbdf5', power: 1.9, angle: 0.5, soft: 1, radius: 3.2, bias: 0.012});
      s.ambient('#5f79b0', '#1c2536', 0.24);
      s.rim(MOON, 0.5, [p.him.f]);
      const mouth = p.him.f.head.localToWorld(v(0, -0.12, 0.155));
      p.blow(t, mouth, v(1, -0.1, 0.3), c.pos, 1); // past the camera, not across his eyes
    },
  },
  // ---- He killed his own father
  {
    t0: 16.74,
    enter: 'whipR',
    cam: (t) => ({pos: w(0.05, 1.3, 3.4 - 0.3 * ss(16.7, 18.4, t)), look: w(0.02, 1.33, 0.5), fov: 37, focus: 2.4, blur: 5, shake: 0.4}),
    set: (t, s) => {
      const out = ss(18.08, 18.3, t); // the lantern goes out, and the cut does the rest
      const p = inside(s, t, SHOTS[8].cam(t, s), {lit: 0.95 + 0.08 * n1(t * 14, 3) - 0.8 * out, amb: 0.3});
      p.dress.as('father');
      const knows = ss(17.72, 17.84, t);
      s.dad.pose({at: w(-0.03, -0.42, 1.0).toArray() as P3, yaw: 0, lean: 0.08, curve: 0.5, head: [0, lerp(0.16, -0.06, knows), 0], eyes: {size: lerp(0.3, 0.15, knows), open: lerp(0.72, 1.14, knows), y: lerp(-0.15, 0.5, ss(17.76, 17.95, t))}});
      p.dress.tie();
      // no hat yet, and no sack
      const k = eout(son - 0.1, son + 0.7, t, 2);
      const grab = ss(17.6, 18.25, t);
      const claw = (q: number): Hand => ({world: true, to: w(-0.03 + q * lerp(0.42, 0.17, grab), lerp(lerp(0.6, 1.36, k), 1.1, grab), lerp(0.7, 1.0, grab)).toArray() as P3, dir: [-q * lerp(0.2, 0.75, grab), lerp(0.6, -0.35, grab), 0.6], palm: [-q * 0.5, -0.8, 0.1], curl: lerp(0.1, 0.45, grab), spread: 0.24, pole: [q, 0.3, -0.2]});
      p.him.pose({at: w(0.05, lerp(-1.1, -0.27, k), 0.3).toArray() as P3, yaw: 0, hip: [0, 1.02, 0], lean: 0.5, curve: 0.8, head: [0, 0.2, -0.16], L: claw(1), R: claw(-1), eyes: {...HIS, size: 0.14}}, {sack: false, hat: false, blow: 0});
      s.spot({from: w(0.5, 1.5, 1.9), to: w(0.05, 1.62, 0.5), color: WARM, power: 3.4 * (1 - out) * ss(son - 0.1, son + 0.5, t), angle: 0.45, radius: 2, bias: 0.02});
      return {sat: 0.3, gain: [1.08, 1.0, 0.86], vignette: 0.8, grain: 0.085};
    },
  },
  // ---- Now he carries the bones
  {
    t0: 18.36,
    enter: 'whipL',
    cam: (t) => {
      const z = -15 + 0.95 * (t - 18.3);
      return {pos: w(-4.35, 2.68 + 0.012 * jolt(t, rattle), z - 1.35), look: w(-4.95, 2.34, z - 0.2), fov: fit(lerp(0.92, 0.78, ss(18.3, 20.2, t)), 1.32), focus: 1.22, blur: 10, shake: 0.6};
    },
    set: (t, s) => {
      const p = llanos(s);
      const c = SHOTS[9].cam(t, s);
      const z = -15 + 0.95 * (t - 18.3);
      p.night(s, t, c, {at: w(-5, 2, z), light: v(0.75, 0.6, -0.7), k: 2.6, mist: 0.6});
      const sway = Math.sin(((t - rattle[0]) * Math.PI) / 0.55);
      p.him.pose({at: [X - 5, land(-5, z), z], yaw: 0.1, hip: [0.03 * sway, 1.7 + 0.03 * Math.abs(sway), 0], lean: 0.16, side: 0.03 * sway, curve: 0.5, head: [0.1, 0.1, 0], R: CARRY(p.him.f, 0.16), L: {to: [0.3, 1.1, 0.2 * sway]}, foot: [[0.1, 0, 0.35 * sway], [-0.1, 0, -0.35 * sway]], eyes: HIS}, {t, sway, kick: rattle.reduce((a, r) => a + hit(r, t, 0.16), 0.1)});
      s.ambient('#5f79b0', '#1c2536', 0.34);
      s.rim(MOON, 0.3, [p.him.f, s.real]);
      s.point({at: w(0.05, 1.4, 1.2), color: WARM, power: 4}); // somebody is at home
    },
  },
  // ---- And you never... ever...
  {
    t0: 20.16,
    enter: 'whipR',
    cam: (t) => {
      const near = ss(22.04, 22.3, t);
      const look = mix(w(-2.9, 1.42, -9), w(-3.03, 1.66, -8.9), near);
      const pos = mix(w(-3.15, 1.5, -6.85), w(-3.1, 1.62, -7.9), near);
      return {pos, look, fov: fit(lerp(1.16 - 0.05 * (t - 20), 0.56 - 0.03 * (t - 22), near), pos.distanceTo(look)), focus: pos.distanceTo(look) - 0.1, blur: 5, shake: 0.6};
    },
    set: (t, s) => {
      const p = llanos(s);
      const c = SHOTS[10].cam(t, s);
      const his = on(-0.2, -38);
      p.night(s, t, c, {at: w(-3, 1, -9), moon: v(0.085, 0.07, -1), size: 3.6, k: 2, clear: [[-3, -8.7, 1.1], [-3.1, -7.2, 1.0]], house: false, wave: [his, 0.8]});
      faraway(s, p, t, {at: his});
      p.dress.as('cowboy');
      const turn = snap(t, 0.5, [20.95, 0]);
      const lift = ss(21.2, 22.2, t);
      const blow = ss(answer - 0.05, answer + 0.05, t) * (1 - ss(gone - 0.2, gone - 0.1, t));
      const a = on(-3, -9);
      const q: Pose = {
        at: a.toArray() as P3,
        yaw: 0.1,
        lean: 0.05 - 0.05 * blow,
        L: {to: [0.3, 1.24, 0.24], curl: 1.1, pole: [0.9, -0.6, -0.3]},
        R: {to: [lerp(-0.24, -0.07, lift), lerp(1.0, 1.5, lift), lerp(0.12, 0.27, lift)], dir: [0.45, 0.85, -0.25], palm: [0.3, 0.1, -1], curl: [0.9, 0.08, 0.1, 1.3, 1.35], spread: 0.05, pole: [-0.8, -0.8, 0.1]},
        eyes: {size: lerp(0.3, 0.24, lift), open: lerp(1.05, 0.9, blow) * blink(t, 20.9, 21.7), x: -0.5 * turn},
      };
      q.head = facing(s.dad, q, w(lerp(-2.9, -5.5, turn), lerp(1.7, 2.1, blow), -5.5), 0.06);
      s.dad.pose(q);
      p.dress.tie();
      const g = p.his.group;
      g.visible = true;
      g.position.copy(s.dad.grips[0].getWorldPosition(v())).add(v(0.02, -0.34, 0.03));
      p.his.flame.color.set('#ffb14d').multiplyScalar(6);
      s.spot({from: w(-2.35, 0.95, -8.1), to: w(-3.0, 1.55, -8.95), color: WARM, power: 5.5, angle: 0.62, soft: 0.8, shadow: false}); // shadows from down here look like stains on his arms
      s.point({at: g.position.clone().add(v(0, 0.1, 0.06)), color: '#ffab55', power: 1.5});
      s.ambient('#5f79b0', '#1c2536', 0.34);
      s.rim(MOON, 0.35, [s.dad, p.him.f]);
      if (blow) p.blow(t, s.dad.head.localToWorld(v(0, -0.08, 0.2)), v(0.1, 0.1, 1), c.pos, blow);
    },
  },
  // ---- He comes to whoever answers
  {
    t0: gone,
    cam: (t) => {
      const up = ss(24.72, 25.2, t);
      const down = ss(gone + 0.1, gone + 0.5, t);
      const look = mix(mix(w(-3.0, 1.45, -9), w(-2.9, 0.24, -8.8), down), w(-3.0, 2.75, -9.2), up);
      return {pos: mix(w(-3.15, 1.5, -6.85), w(-3.12, 0.85, -6.95), down), look, fov: lerp(34, 41, up) - 3 * ss(25.2, 25.9, t), focus: lerp(2.1, 2.9, up), blur: 6, shake: 0.5};
    },
    set: (t, s) => {
      const p = llanos(s);
      const c = SHOTS[11].cam(t, s);
      p.night(s, t, c, {at: w(-3, 1.4, -9), moon: v(0.08, 0.6, -1), size: 5, k: 2, clear: [[-3, -8.7, 1.5], [-3.1, -7.2, 1.0]], house: false});
      // the hat comes down after the man who wore it is gone
      const u = clamp((t - gone) / 0.62);
      const a = on(-3.02, -8.6);
      p.hat.visible = true;
      const rock = 0.16 * hit(gone + 0.62, t, 0.3) * Math.cos((t - gone) * 21);
      p.hat.position.set(a.x + 0.1 * Math.sin(u * 5) * (1 - u), lerp(1.75, a.y + 0.03, u * u), a.z);
      p.hat.rotation.set(0.05 + 0.5 * Math.sin(u * 4) * (1 - u) + rock, 0.5 + u * 1.6, 0.35 * Math.cos(u * 5) * (1 - u) + rock * 0.6);
      const g = p.his.group;
      g.visible = true;
      const l = on(-2.66, -8.66);
      g.position.copy(l).add(v(0, 0.055, 0));
      g.rotation.set(0.2, 0.4, 1.42);
      p.his.flame.color.set('#ffb14d').multiplyScalar(6 * (1 - 0.5 * hit(gone + 0.3, t, 0.15)));
      const look = ss(25.0, 25.12, t); // first the hat, then you
      const feet: Pose = {at: on(-3.0, -9.15).toArray() as P3, yaw: 0, lean: 0.42, curve: 1.1, L: {to: [0.36, 1.15, 0.34], curl: 0.2, spread: 0.2}, R: {to: [-0.36, 1.1, 0.3], curl: 0.2, spread: 0.2}, foot: [[0.27, 0, 0.2], [-0.27, 0, 0.12]], knee: [0.2, 0, 1], eyes: {...HIS, size: lerp(0.17, 0.13, look), open: 1.1 * blink(t, 24.98)}};
      feet.head = facing(p.him.f, feet, mix(a, c.pos.clone().add(v(0, 0.1, 0)), look), 0.12);
      p.him.pose(feet, {t, blow: 1, sack: false});
      s.spot({from: w(-2.55, 0.3, -8.2), to: w(-3.0, 1.9, -9.1), color: WARM, power: 11, angle: 0.95, soft: 0.8, radius: 3.2, bias: 0.03});
      s.point({at: g.position.clone().add(v(0, 0.12, 0.1)), color: '#ffab55', power: 1.1});
      s.ambient('#5f79b0', '#1c2536', 0.3);
      s.rim(MOON, 0.5, [p.him.f]);
    },
  },
  // ---- Tonight, it's LOUDER than ever
  {
    t0: 25.88,
    enter: 'whipL',
    cam: (t) => FRONT(t, 0.3 * ss(25.9, 28.2, t), 1.4 * shake(t) + 0.5),
    set: (t, s) => {
      const p = inside(s, t, SHOTS[12].cam(t, s), {k: 1.25 * shake(t), wave: 1});
      faraway(s, p, t);
      const look = snap(t, 0.9, [26.72, 0.1]);
      sit(p, {to: w(0.1 + 1.1 * look, 1.32, 2.7), eyes: {size: 0.19, open: 1.12 * blink(t, 26.72), x: 0.6 * look}});
    },
  },
  // ---- So you relax
  {
    t0: 28.08,
    cam: (t) => ({pos: w(0.62, 1.42, 2.75), look: w(-0.16, 1.2, 1.05), fov: fit(lerp(1.05, 0.98, ss(28, 29.6, t)), 1.87), focus: 1.85, blur: 7}),
    set: (t, s) => {
      const p = inside(s, t, SHOTS[13].cam(t, s), {k: 0.5 * shake(t), wave: 1});
      faraway(s, p, t);
      const k = eout(28.05, 28.6, t);
      const back = (q: number): Hand => ({to: [q * 0.1, 1.52, -0.17], pole: [q, 0.35, 0.25], dir: [-q * 0.9, 0.2, 0.1], palm: [0, 0.2, 1], curl: 0.3});
      sit(p, {at: w(-0.13, -0.45, 1.05), yaw: 0.28, lean: lerp(0.05, -0.3, k), to: w(0.7, lerp(1.3, 1.62, k), 2.9), roll: 0.1, L: back(1), R: back(-1), eyes: {happy: ss(28.3, 28.45, t), size: 0.3}});
    },
  },
  // ---- (the phone)
  {
    t0: 29.56,
    enter: 'push',
    cam: (t) => ({pos: w(0.12, 1.02, 0.72), look: w(0.19, 0.975 + 0.004 * jolt(t, [buzz, buzz + 0.22, buzz + 0.44], 0.1), -0.07), fov: lerp(24.5, 23, ss(29.5, 30.7, t)), focus: 0.79, blur: 7, shake: 0.5}),
    set: (t, s) => {
      const p = inside(s, t, SHOTS[14].cam(t, s), {k: 0.12, wave: 0.8, lit: 0.8});
      faraway(s, p, t);
      const hum = [0, 0.22, 0.44].reduce((a, d) => a + hit(buzz + d, t, 0.09), 0);
      const g = s.phone.group;
      g.visible = true;
      g.position.set(X + 0.17 + 0.002 * hum * Math.sin(t * 97), SILL.y + 0.079, SILL.z + 0.02);
      g.rotation.set(-0.28, -0.05 + 0.02 * hum * Math.sin(t * 83), 0.02 * hum * Math.sin(t * 91));
      notice(s, t, buzz);
      s.phone.screen.color.setScalar(t < buzz ? 0 : 1.5);
      s.room.ripple(0.0012 * hum + 0.0003, t * 40);
      s.point({at: w(0.17, 0.97, 0.12), color: SCREEN, power: t < buzz ? 0 : 0.03});
    },
  },
  // ---- But your little brother is still out there, looking for the dog
  {
    t0: 30.66,
    enter: 'whipR',
    cam: (t) => ({pos: w(-1.5 + 0.25 * (t - 30.6), 2.9 - 0.3 * ss(30.6, 33.3, t), -31.2), look: w(0.34, 1.3, -21.6), fov: lerp(43, 38, ss(30.6, 33.3, t)), focus: 9.5, blur: 4, shake: 0.6}),
    set: (t, s) => {
      const p = llanos(s);
      const c = SHOTS[15].cam(t, s);
      const q = stalk(t, beatsFrom(30.2, 0.52, 8), on(lane(-21.4), -21.4), Math.PI - 0.1, 0.36, {half: 0.05, swing: 0.36, lift: 0.1});
      p.night(s, t, c, {at: v(...q.at), light: v(-0.9, 0.8, -0.35), k: 1.5, mist: 1.4, clear: [[-0.4, -29, 2.2]]});
      s.point({at: w(0.05, 1.4, 1.2), color: '#ffab55', power: 26}); // the window of the house
      p.lamp.flame.color.set('#ffb14d').multiplyScalar(8);
      // Nobody says it: he already stands there, behind him.
      p.him.pose({at: on(4.1, -14.2).toArray() as P3, yaw: Math.PI + 0.35, lean: 0.06, head: [-0.1, 0.1, 0.16 * ss(32.2, 32.8, t)], R: CARRY(p.him.f, 0.06), eyes: {...HIS, glow: 0}}, {t, blow: 1});
      const sweep = 0.55 * Math.sin(t * 2.1);
      const head: P3 = [sweep * 0.9, 0.06, 0];
      s.kid.pose({...q, hip: [0, 0.58 + 0.012 * Math.sin(t * 12), 0], lean: 0.1, head, R: {to: [-0.12 + 0.1 * sweep, 0.84, 0.25], curl: 0.7, pole: [-0.7, -0.7, 0]}, L: {to: [0.13, 0.55, 0.05], curl: 0.9}, eyes: {size: 0.27}});
      p.dress.tie();
      const hand = s.kid.grips[1].getWorldPosition(v());
      p.nicoPhone.visible = true;
      p.nicoPhone.position.copy(hand).add(v(0, 0.05, 0));
      p.nicoPhone.rotation.set(0.2, 0, 0);
      p.nicoScreen.color.set('#dfeaff').multiplyScalar(6);
      const aim = q.yaw + sweep;
      const ray = v(Math.sin(aim), 0, Math.cos(aim));
      s.spot({from: hand.clone().addScaledVector(ray, 0.06).add(v(0, 0.05, 0)), to: hand.clone().addScaledVector(ray, 3).add(v(0, -0.75, 0)), color: '#dbe7ff', power: 26, angle: 0.3, soft: 0.8, beam: 0.5, radius: 2});
      s.point({at: hand.clone().addScaledVector(ray, 0.16).add(v(0, 0.16, 0)), color: SCREEN, power: 0.05});
      p.hang(s.kid.grips[0].getWorldPosition(v()), t);
      s.ambient('#5f79b0', '#1c2536', 0.34);
      s.rim(MOON, 0.5, [s.kid]);
      return {vignette: 0.6, exposure: 1.3};
    },
  },
  // ---- You text him: it's loud. You're safe
  {
    t0: 33.24,
    enter: 'whipL',
    cam: (t) => ({pos: EYE, look: HELD, fov: lerp(50, 49, ss(33.2, 36.2, t)) - 0.8 * (hit(sent[0], t, 0.25) + hit(sent[1], t, 0.25)), focus: 0.19, blur: 10, shake: 0.5}),
    set: (t, s) => reading(s, t, SHOTS[16].cam(t, s), 0.35),
  },
  // ---- (seen)
  {
    t0: 36.3,
    cam: (t) => ({pos: w(0.16, 1.33, 2.02), look: w(-0.14, 1.31, 1.18), fov: fit(lerp(0.6, 0.55, ss(36.3, 37.5, t)), 0.9), focus: 0.78, blur: 9}),
    set: (t, s) => texting(s, t, SHOTS[17].cam(t, s), {happy: 1 - ss(36.9, 37.05, t), size: 0.27, open: 1, y: -0.25}, 0),
  },
  // ---- "Loud? I can barely hear it."
  {
    t0: loud - 0.06,
    enter: 'push',
    cam: (t) => {
      const k = 0.5 * eout(barely, barely + 0.3, t) + 0.5 * ss(barely + 0.4, 41.1, t);
      // closer, but the phone's top bar stays below the meter
      return {pos: EYE, look: HELD.clone().add(v(0, 0.0056, 0.0042).multiplyScalar(0.9 + 0.5 * k)), fov: 50 - 2.4 * k, focus: 0.19, blur: 10, shake: 0.6};
    },
    set: (t, s) => {
      reading(s, t, SHOTS[18].cam(t, s), 0);
      return {vignette: 0.5 + 0.3 * ss(barely, barely + 1, t)};
    },
  },
  // ---- He IS far away. From YOU
  {
    t0: 41.06,
    cam: (t) => {
      const near = eout(43.0, 43.35, t);
      const pos = mix(w(0.02, 1.335, 2.42), w(-0.06, 1.345, 2.0), near);
      const look = mix(w(0.0, 1.32, 1.1), w(-0.15, 1.345, 1.28), near);
      return {pos, look, fov: fit(lerp(0.72 - 0.03 * (t - 41), 0.31 - 0.02 * (t - 43), near), pos.distanceTo(look)), focus: lerp(1.15, 0.72, near), blur: lerp(4.5, 9, near), shake: 0.5};
    },
    set: (t, s) => {
      const turn = ss(41.3, 41.6, t) * (1 - ss(42.5, 42.7, t));
      const get = ss(43.1, 43.3, t); // and then you get it
      texting(s, t, SHOTS[19].cam(t, s), {size: lerp(0.24, 0.1, get), open: lerp(1.05, 1.18, get) * blink(t, 42.6), x: 0.2 * turn}, 1 - turn, turn);
    },
  },
  // ---- LOUD for you
  {
    t0: 44.14,
    enter: 'push',
    exit: 'whipR',
    cam: (t) => FRONT(t, 0.3, 2.2),
    set: (t, s) => {
      const p = inside(s, t, SHOTS[20].cam(t, s), {k: 1.3 * shake(t), wave: 1});
      faraway(s, p, t, {child: true});
      sit(p, {to: w(0.1, 1.26, 2.7), eyes: {...FEAR, size: 0.12}, side: 0.01 * n1(t * 14, 2)});
    },
  },
  // ---- Quiet... for HIM
  {
    t0: 45.36,
    enter: 'whipR',
    cam: (t) => {
      const up = eout(legs - 0.05, legs + 0.4, t);
      const x = ROAD.x - X;
      return {pos: w(x + 0.2, lerp(0.92, 1.0, up), lerp(-26.1, -26.4, up)), look: w(x + 0.03, lerp(1.03, 1.17, up), -24), fov: lerp(31 - 1.5 * (t - 45.3), 46 - 2.5 * (t - 46.2), up), focus: 2.15, blur: 5, shake: 0.5};
    },
    set: (t, s) => {
      const p = llanos(s);
      dark(s, p, t, SHOTS[21].cam(t, s));
      // he tries to hear it
      const ear = ss(45.5, 45.85, t);
      nico(s, p, t, {to: ROAD.clone().add(v(0.5, lerp(0.9, 1.35, ear), -1.6)), roll: 0.16 * ear, eyes: {size: 0.27, open: 1.04 * blink(t, 45.95), x: 0.25}, L: {to: [lerp(0.13, 0.2, ear), lerp(0.52, 1.06, ear), lerp(0.03, 0.07, ear)], dir: [0.1, 1, 0.1], palm: [-1, 0, 0.35], curl: lerp(0.9, 0.35, ear), pole: [0.9, -0.5, 0]}});
      // two posts at first; then what stands on them comes down
      const k = eout(legs - 0.02, legs + 0.5, t, 2.4);
      const q: Pose = {at: on(ROAD.x - X + 0.02, -23.1).toArray() as P3, yaw: Math.PI, lean: 1.15, curve: 0.9, head: [0.02 * n1(t * 0.9, 6), 0.3, 0.14], L: {to: [0.34, 1.0, 0.62], curl: 0.25, spread: 0.24}, R: {to: [-0.36, 1.05, 0.6], curl: 0.25, spread: 0.24}, foot: [[0.27, 0, 0.1], [-0.27, 0, 0]], knee: [0.5, 0, 1], eyes: {...HIS, size: 0.18, glow: 2}};
      putFace(p, q, ROAD.clone().add(v(0.02, lerp(2.5, 1.66, k), 0.42)), {sack: false, blow: 1});
      s.rim(MOON, 0.55, [p.him.f]);
      s.spot({from: w(ROAD.x - X + 0.1, 0.85, -24.9), to: w(ROAD.x - X + 0.02, 1.6, -23.6), color: '#9db6e6', power: 2.4 * k, angle: 0.4, soft: 1, radius: 2, bias: 0.02});
      return {exposure: 1.25};
    },
  },
  // ---- You type one word: RUN
  {
    t0: 47.14,
    enter: 'push',
    cam: (t) => ({pos: EYE, look: HELD.clone().add(v(0, 0.003 * jolt(t, [run]), 0)), fov: lerp(46, 42.5, ss(47.1, 49, t)) - 2 * hit(run, t, 0.3), focus: 0.19, blur: 10, shake: 1.1}),
    set: (t, s) => {
      reading(s, t, SHOTS[22].cam(t, s), 0.2);
      return {vignette: 0.7};
    },
  },
  // ---- "It's okay... it stopped."
  {
    t0: 49.86,
    enter: 'whipR',
    cam: (t) => {
      const x = ROAD.x - X;
      return {pos: w(x + 0.1, 1.07, -25.35), look: w(x + 0.125, 1.075, -24), fov: fit(lerp(0.84, 0.72, ss(49.9, 53.2, t)), 1.35), focus: 1.25, blur: 6, shake: 0.35};
    },
    set: (t, s) => {
      const p = llanos(s);
      dark(s, p, t, SHOTS[23].cam(t, s));
      const ok = ss(50.35, 50.5, t) * (1 - ss(52.5, 52.58, t));
      const feels = ss(52.5, 52.62, t); // somebody breathes on his ear
      nico(s, p, t, {to: mix(ROAD.clone().add(v(0, 0.8, -0.5)), ROAD.clone().add(v(0.06, 1.1, -1.3)), ss(50.05, 50.3, t)), eyes: {happy: ok, size: lerp(0.28, 0.15, feels), open: lerp(1.04, 1.16, feels), x: -0.85 * ss(52.66, 52.76, t)}});
      // His eyes are shut while he whistles. When it stops, they open.
      const open = ss(52.05, 52.13, t);
      const hand = ss(52.3, 52.75, t);
      const q: Pose = {at: on(ROAD.x - X + 0.3, -23).toArray() as P3, yaw: Math.PI + 0.12, lean: 1.6, curve: 0.6, R: {to: [-0.34, 0.9, 0.5], curl: 0.25, spread: 0.22}, L: {world: true, to: ROAD.clone().add(v(lerp(-0.4, -0.16, hand), lerp(0.55, 0.9, hand), lerp(0.4, 0.1, hand))).toArray() as P3, dir: [0.12, -0.25, -0.95], palm: [0.05, -1, 0.2], curl: lerp(0.05, 0.55, ss(52.7, 53.05, t)), spread: 0.2, pole: [0.9, -0.3, -0.5]}, foot: [[0.3, 0, 0.1], [-0.3, 0, 0.02]], knee: [0.5, 0, 1], head: [0.16, 0.06, 0.3 + 0.03 * n1(t * 0.9, 6)], eyes: {...HIS, open: 1.1 * open, size: 0.13, x: 0.5 * (1 - ss(52.9, 53.0, t))}};
      putFace(p, q, ROAD.clone().add(v(0.345, 1.27 - 0.03 * ss(50, 52, t), 0.06)), {sack: false, cloth: false, blow: 1 - ss(stopped - 0.05, stopped + 0.12, t)});
      s.rim(MOON, 0.45, [p.him.f]);
      s.spot({from: w(ROAD.x - X + 0.5, 0.95, -25), to: w(ROAD.x - X + 0.33, 1.25, -24), color: '#9db6e6', power: 2.6 * ss(50.2, 51.4, t), angle: 0.42, soft: 1, radius: 2, bias: 0.02});
      return {vignette: 0.6, exposure: 1.3};
    },
  },
  // ---- Whistle back...
  {
    t0: 53.24,
    enter: 'push',
    cam: (t) => ({pos: w(0.36, 1.36, -1.5), look: w(0.29, 1.34, 0.4), fov: fit(lerp(0.86, 0.76, ss(53.2, 54.4, t)), 1.9), focus: 1.9, blur: 5, shake: 0.5}),
    set: (t, s) => {
      const p = llanos(s);
      const c = SHOTS[24].cam(t, s);
      p.night(s, t, c, {at: w(0, 1, 0), light: v(0.5, 0.35, -1), k: 1.6, clear: [[0.3, -1.4, 1.6]]});
      p.window(s, t, 0);
      const lift = ss(53.3, 53.95, t);
      sit(p, {at: w(0.29, -0.33, 0.5), yaw: Math.PI, to: w(0.34, 1.33, -1.6), eyes: {...FEAR, size: 0.17, x: 0.1 * n1(t * 3, 2)}, R: {to: [lerp(-0.2, -0.05, lift), lerp(1.0, 1.43, lift), lerp(0.2, 0.25, lift)], dir: [0.45, 0.85, -0.25], palm: [0.3, 0.1, -1], curl: [0.9, 0.08, 0.1, 1.3, 1.35], spread: 0.05, pole: [-0.9, -0.7, 0.1]}, L: {to: [0.2, 0.95, 0.2], curl: 0.5}});
      s.spot({from: w(0.1, 1.45, -0.55), to: w(0.29, 1.33, 0.45), color: '#c7d6ff', power: 2.2, angle: 0.6, soft: 1, radius: 3.2, bias: 0.02});
      s.ambient('#6c86bd', '#4a3626', 0.5);
    },
  },
  // ---- and he leaves your brother
  {
    t0: 54.28,
    enter: 'whipL',
    cam: (t) => ({pos: w(1.3, 0.5, -18.6), look: w(ROAD.x - X - 0.1, 1.36 + 0.1 * ss(turned, 55.6, t), -23.6), fov: fit(lerp(2.65, 2.25, eout(turned, 55.7, t)), 5.05), focus: 5, blur: 5, shake: 0.5}),
    set: (t, s) => {
      const p = llanos(s);
      const c = SHOTS[25].cam(t, s);
      p.night(s, t, c, {at: ROAD, moon: v(0.03, 0.34, -1), size: 7.4, k: 2.2, light: v(0.2, 0.6, -1), house: false, clear: [[1.4, -20.6, 2]]});
      const up = eout(turned - 0.1, turned + 0.35, t, 2); // he lets go of him and straightens up
      nico(s, p, t, {yaw: Math.PI, at: on(ROAD.x - X - 0.5, -24), eyes: {size: 0.2}, roll: 0.05});
      const on2 = ss(turned + 0.02, turned + 0.1, t);
      const q: Pose = {at: on(ROAD.x - X + 0.1, -23.7).toArray() as P3, yaw: lerp(-0.9, 0, up), lean: lerp(0.95, 0.06, up), curve: 0.7, L: {to: [0.32, 1.1, 0.1], curl: 0.3}, R: {to: [-0.3, lerp(0.95, 1.1, up), lerp(0.5, 0.1, up)], curl: 0.4}, foot: [[0.14, 0, 0.1], [-0.14, 0, 0]], eyes: {...HIS, size: 0.17, glow: 2 * on2}};
      q.head = mix(v(-0.5, 0.25, 0), v(0.02, 0.1, 0.12), eout(turned, turned + 0.12, t)).toArray() as P3;
      p.him.pose(q, {t, blow: 0, sack: false});
      s.ambient('#5f79b0', '#1c2536', 0.34);
      s.rim(MOON, 0.6, [p.him.f, s.kid]);
    },
  },
  // ---- And comes for YOU
  {
    t0: closer[0] - 0.04,
    enter: 'push',
    cam: (t) => ({pos: w(0.1, 1.5, -0.75), look: w(lerp(lane(-14), 0.12, ss(closer[0] + 0.1, closer[1], t)), 1.56 - 0.8 * ss(closer[2] - 0.03, closer[2], t) + 0.02 * jolt(t, closer), -14), fov: 40 - 5 * ss(closer[2], 56.9, t), focus: [13, 4.6, 1.05][closer.filter((b) => t >= b).length - 1] ?? 13, blur: 6, shake: 0.9}),
    set: (t, s) => {
      const p = llanos(s);
      const c = SHOTS[26].cam(t, s);
      const n = closer.filter((b) => t >= b).length;
      const near = n >= 3;
      p.night(s, t, c, {at: near ? w(0.1, 1, -2) : w(0.4, 1, -7), moon: v(0.07, 0.09, -1), size: 5, k: 2.2, house: false, clear: [[0.3, -1.6, 2], [0.4, -5.5, 1.6]]});
      const go = (x: number, z: number, lean: number): Pose => ({at: on(x, z).toArray() as P3, yaw: 0, lean, curve: 0.7, L: {to: [0.5, 1.5, 0.8], curl: 0.2, spread: 0.3}, R: {to: [-0.5, 1.4, 0.75], curl: 0.2, spread: 0.3}, foot: [[0.15, 0, 0.4], [-0.15, 0, -0.35]], eyes: {...HIS, size: 0.15}});
      if (near) {
        const k = eout(closer[2], closer[2] + 0.4, t);
        const claw = (q: number): Hand => ({world: true, to: w(0.1 + q * 0.25, 1.2, lerp(-1.6, -1.42, k)).toArray() as P3, dir: [-q * 0.15, 0.55, 0.8], palm: [-q * 0.2, -0.75, 0.6], curl: lerp(0.15, 0.4, k), spread: 0.3, pole: [q, -0.2, -0.3]});
        const q: Pose = {...go(0.15, -2.9, 1.5), L: claw(1), R: claw(-1)};
        q.head = [0, 0.04, 0.14];
        putFace(p, q, w(0.12, 1.5, lerp(-2.05, -1.85, k)), {sack: false, cloth: false, blow: 1});
      } else {
        const q = n === 2 ? go(0.35, -5.7, 0.95) : go(lane(-14), -14, 0.14);
        q.head = facing(p.him.f, q, c.pos, 0.08);
        p.him.pose(q, {t, blow: 1, sack: false});
      }
      s.spot({from: w(0.3, 1.25, -0.8), to: w(0.12, 1.5, -1.9), color: '#e6dccb', power: near ? 2.4 : 0, angle: 0.5, soft: 1, shadow: false});
      s.ambient('#5f79b0', '#1c2536', 0.34);
      s.rim(MOON, 0.55, [p.him.f]);
      return {vignette: 0.7};
    },
  },
  // ---- Or stay quiet... and it stays loud
  {
    t0: 56.86,
    enter: 'whipR',
    cam: (t) => ({pos: w(0.7, 1.15, -7.4), look: w(1.05, 1.62, -16), fov: lerp(32, 36, ss(56.8, 59.8, t)), blur: 4, focus: 10, shake: 0.5}),
    set: (t, s) => {
      const p = llanos(s);
      const c = SHOTS[27].cam(t, s);
      const his = stalk(t, beatsFrom(56.3, 0.8, 7), on(0.75, -15.4), Math.PI - 0.1, 0.62, {lift: 0.16, half: 0.11, swing: 0.55});
      p.night(s, t, c, {at: v(...his.at), moon: v(0.045, 0.115, -1), size: 6.6, k: 2.3, house: false, clear: [[1, -9, 1.6]], wave: [v(...his.at), 1.1 * ss(at('stays') - 0.2, at('stays') + 0.3, t)]});
      const sway = Math.sin(((t - 56.3) * Math.PI) / 0.8);
      p.him.pose({...his, hip: [0, 1.7, 0], lean: 0.08, side: -0.03 * sway, head: [0, 0.05, 0], R: {to: [-0.4, 1.17, 0.02], curl: 0.5}, L: {to: [0.2, 2.44, 0.14], pole: [0.9, -0.9, 0.3], curl: 1}, eyes: HIS}, {t, sway, kick: 0.3});
      const hand = p.him.f.grips[1].getWorldPosition(v());
      const his2 = stalk(t, beatsFrom(56.1, 0.4, 14), on(1.46, -15.35), Math.PI - 0.1, 0.31, {lift: 0.06, half: 0.05, swing: 0.3});
      const back = ss(58.5, 58.75, t); // he looks back at you
      const q: Pose = {...his2, L: {world: true, to: hand.toArray() as P3, curl: 0.6}, R: {to: [-0.13, 0.52, 0.05]}, eyes: {size: 0.24, glow: 1.4}};
      q.head = [lerp(0, 2.5, back), 0, 0];
      s.kid.pose(q);
      p.dress.tie();
      s.ambient('#5f79b0', '#1c2536', 0.34);
      s.rim(MOON, 0.6, [p.him.f, s.kid]);
    },
  },
  // ---- Choose fast
  {
    t0: 59.66,
    enter: 'whipL',
    cam: (t) => FRONT(t, 0.22 * (1 - ss(59.7, END, t)), 0),
    set: (t, s) => {
      const p = inside(s, t, FRONT(t, 0), {k: 0.5 * shake(t) * (1 - ss(END - 0.7, END, t)) + 0.1, wave: 0.8});
      faraway(s, p, t - END, {child: true});
      const look = 0.5 * Math.sin((t - 59.7) * 1.9) * (1 - ss(END - 1, END - 0.2, t));
      sit(p, {to: w(0.1 + 0.6 * look, 1.28, 2.9), eyes: {size: lerp(0.15, 0.26, ss(END - 1, END - 0.1, t)), open: lerp(1.14, 1.06, ss(END - 1, END - 0.1, t)) * blink(t, 61.2), x: 0.5 * look}});
      return {vignette: 0.55};
    },
  },
];

// ---------------------------------------------------------------- pieces several shots share

/** Your eyes, and the phone in front of them. */
const EYE = w(-0.17, 1.36, 1.3);
const HELD = w(-0.1, 1.12, 1.62);
/** Your own hands and phone, seen through your eyes. */
const reading = (s: Stage, t: number, c: Cam, k: number) => {
  const p = inside(s, t, c, {k, amb: 0.5});
  faraway(s, p, t);
  chat(s, t);
  inHand(s, t, null, EYE, HELD, 0.19, -0.0145); // a little low: the clock stands above it
  s.phone.screen.color.setScalar(1.55);
};
/** You with the phone in both hands. `up` is how much you look at it. */
const texting = (s: Stage, t: number, c: Cam, eyes: Partial<Eyes>, up: number, turn = 0) => {
  const p = inside(s, t, c, {k: shake(t), wave: 0.8, lit: 0.55});
  faraway(s, p, t);
  chat(s, t);
  const phone = w(-0.12, 1.06, 1.5);
  const head = w(-0.17, 1.33, 1.2);
  const to = mix(mix(phone.clone().add(v(0.02, 0.1, 0.25)), w(-0.06, 1.3, 2.2), up), w(1.5, 1.36, 1.6), turn);
  sit(p, {to, ...holding(s, phone, head), eyes});
  s.spot({from: mix(phone, head, 0.15), to: head, color: SCREEN, power: 0.3, angle: 1.05, near: 0.02, radius: 3.2, bias: 0.02});
};
/** Night on the road, looking back at the house. */
const dark = (s: Stage, p: Llanos, t: number, c: Cam) => {
  p.night(s, t, c, {at: ROAD.clone().add(v(0, 0.8, 0)), light: v(0.55, 0.6, 0.8), k: 2.2, moon: v(0.5, 0.3, -1), clear: [[ROAD.x - X, -25.5, 1.4]]});
  s.point({at: w(0.05, 1.4, 1.2), color: '#ffab55', power: 26});
  p.lamp.flame.color.set('#ffb14d').multiplyScalar(8);
  s.ambient('#5f79b0', '#1c2536', 0.4);
  s.rim(MOON, 0.4, [s.kid]);
};
/** Thumbnail: you, and right behind you, him. */
export const COVER: Shot = {
  t0: 0,
  cam: () => ({pos: w(0.05, 1.42, 2.55), look: w(0.01, 1.23, 0.9), fov: 41, focus: 1.75, blur: 2.5, shake: 0}),
  set: (t, s) => {
    const c = COVER.cam(t, s);
    const p = inside(s, t, c, {k: 0, lit: 0.9});
    sit(p, {at: w(-0.16, -0.36, 1.05), to: w(0.12, 1.24, 2.6), eyes: {size: 0.13, open: 1.16, x: 0.85, y: 0.15}});
    const q: Pose = {at: w(1, 0, 0.3).toArray() as P3, yaw: -Math.PI / 2, hip: [0, 1.6, 0], lean: 1.7, curve: 0.3, foot: [[0.14, 0, 0.1], [-0.14, 0, -0.1]], eyes: {...HIS, size: 0.16}};
    q.head = facing(p.him.f, q, c.pos, -0.22);
    putFace(p, q, w(0.235, 1.52, 0.62), {sack: false, cloth: false, blow: 1});
    s.spot({from: w(0.5, 1.25, 1.9), to: w(0.2, 1.5, 0.6), color: '#ffe6cc', power: 3.4, angle: 0.4, radius: 2, bias: 0.02});
    s.rim(MOON, 0.5, [p.him.f]);
    return {vignette: 0.6};
  },
};
