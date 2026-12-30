import * as THREE from 'three';
import {facing, fit, jolt, snap} from '../flight/shots';
import {walk} from '../night2/shots';
import type {Eyes, Hand, Pose} from '../three/figure';
import {blink, inHand} from '../three/shots';
import type {Shot, Stage} from '../three/stage';
import {clamp, ein, eout, hit, lerp, mix, n1, rng, ss, v, V3} from '../three/util';
import {chat, SENT} from './screens';
import {ACROSS, BASE, EDGE, HOLE, hook, LOT, lot, POOLS, slot, store, WALL, type Store} from './store';
import {ask, at, buzz, coming, dots, END, eye, found, it, lamps, names, nolight, passing, photo, seen, tag, write, wrote} from './timeline';

type P3 = [number, number, number];
const WARM = '#ffdcae';
const NIGHT = '#86a8ff';
const SCREEN = '#a9cbff';
const RED = '#ff2a1c';
const FEAR: Partial<Eyes> = {size: 0.15, open: 1.14};

// ---------------------------------------------------------------- hands

type Grip = {to: P3; pole: P3; dir: P3; palm: P3; curl: number; spread: number};
const P = (a: P3, b: P3, k: number): P3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const blend = (a: Grip, b: Grip, k: number): Grip => ({to: P(a.to, b.to, k), pole: P(a.pole, b.pole, k), dir: P(a.dir, b.dir, k), palm: P(a.palm, b.palm, k), curl: lerp(a.curl, b.curl, k), spread: lerp(a.spread, b.spread, k)});
const neg = (p: P3): P3 => [-p[0], p[1], p[2]];
/** The same grip for the left hand. */
const left = (g: Grip): Grip => ({...g, to: neg(g.to), pole: neg(g.pole), dir: neg(g.dir), palm: neg(g.palm)});

// The big one's right hand. It counts with its hands over the face it does not have.
const COUNT: Grip = {to: [-0.12, 2.26, 0.27], pole: [-1, -0.5, 0.25], dir: [0.16, 1, -0.02], palm: [0.15, 0, -1], curl: 0.22, spread: 0.05};
const HANG: Grip = {to: [-0.4, 1.1, 0.1], pole: [-1, 0, -0.4], dir: [0.05, -1, 0.12], palm: [1, 0, 0.1], curl: 0.45, spread: 0.1};
const GRAB: Grip = {to: [-0.34, 1.9, 0.86], pole: [-1, -0.2, 0], dir: [0.1, 0.25, 1], palm: [0.25, -1, 0.2], curl: 0.35, spread: 0.3};

/** Everything made of wood moves in stop motion: `n` pictures a second, counted from `t0`. */
const wooden = (t: number, t0 = 0, n = 10) => Math.floor((t - t0) * n + 1e-4) / n + t0;

/** The phone in both hands, its screen toward the eyes that read it. */
const holding = (s: Stage, p: V3, eyes: V3, taps = 0, t = 0): {L: Hand; R: Hand} => {
  const g = s.phone.group;
  g.visible = true;
  g.position.copy(p);
  g.lookAt(eyes);
  const [X, Y, Z] = [v(1, 0, 0), v(0, 1, 0), v(0, 0, 1)].map((a) => a.applyQuaternion(g.quaternion));
  const mixed = (x: number, y: number, z: number) => X.clone().multiplyScalar(x).addScaledVector(Y, y).addScaledVector(Z, z);
  const hand = (k: number): Hand => {
    const press = taps * Math.max(0, Math.sin(t * 17 + k * 1.7)) ** 6;
    return {world: true, to: p.clone().add(mixed(k * 0.052, -0.085, -0.028)).toArray(), dir: mixed(-k * 0.25, 0.95, 0.12).toArray(), palm: mixed(-k * 0.35, 0.1, 1).toArray(), curl: [0.5 + 0.55 * press, 0.35, 0.35, 0.35, 0.4], pole: [-k * 0.8, -0.2, 0.1]};
  };
  return {R: hand(1), L: hand(-1)};
};
/** What the screen throws on the face in front of it. */
const glow = (s: Stage, eyes: V3, k = 1) => s.spot({from: mix(s.phone.group.position, eyes, 0.1), to: eyes, color: SCREEN, power: 0.2 * k, angle: 1.1, near: 0.02, radius: 3.2, bias: 0.02});

// ---------------------------------------------------------------- the store, by day and after closing

/** Tidies the store up and puts the lights where they are at `t`. */
const begin = (s: Stage, t: number) => {
  const b = store(s);
  s.room.group.visible = false;
  for (const g of [b.aisle, b.west, b.east, b.across]) g.visible = true;
  for (const c of b.coats) c.visible = false;
  b.see();
  b.open();
  b.slant();
  b.watch(0, []);
  b.tags.forEach((x, i) => {
    x.group.visible = true;
    x.swing(t, i * 2.7);
  });
  b.yours.group.visible = false;
  b.side.left.castShadow = true;
  b.you.head.visible = true;
  b.lamps.forEach((m, i) => m.color.setScalar(t < lamps[i] ? 7 : 0.01));
  b.sign.color.setScalar(t < lamps[2] ? 1.1 : 0.012);
  b.exit.color.setScalar(t < lamps[0] ? 0.7 : 1.5);
  return b;
};
/** Opening hours. The lamp next to you comes first, because the first light has the finest shadows. */
const shop = (s: Stage, t: number, power = 62, beam = 0) => {
  [2, 1, 0].forEach((i) => s.spot({from: v(POOLS[i], 3.15, 1.2), to: v(POOLS[i], 0, 1.05), color: WARM, power: t < lamps[i] ? power : 0, angle: 0.95, radius: 3, bias: 0.03, beam: i ? beam : 0}));
  s.ambient('#a9bbdc', '#40372a', 0.16);
};
/** The same light, falling in through your slats. */
const stripes = (s: Stage, power = 62, beam = 0.22) => s.spot({from: v(-0.62, 2.95, 2.2), to: v(-0.12, 1.62, -0.3), color: WARM, power, angle: 0.34, near: 0.5, radius: 1.8, bias: 0.012, beam});
/** After closing: the sign at the far end, and a little blue. */
const night = (s: Stage, k = 1) => {
  s.ambient('#6f8fd0', '#1a1210', 0.2 * k);
  s.point({at: v(-10.6, 2.3, 1.4), color: RED, power: 11 * k});
};

// ---------------------------------------------------------------- you, in there

interface You {
  to: V3;
  roll?: number;
  eyes?: Partial<Eyes>;
  yaw?: number;
  at?: P3;
  hip?: number;
  lean?: number;
  L?: Hand;
  R?: Hand;
}
/** You turn your body to the right-hand wall, because that is where the camera looks in from. */
const inside = (b: Store, o: You) => {
  const p: Pose = {at: o.at ?? [-0.2, BASE, -0.29], yaw: o.yaw ?? Math.PI / 2, lean: o.lean ?? 0.05, curve: 0.5, L: o.L, R: o.R, eyes: {...FEAR, ...o.eyes}, foot: [[0.07, 0, 0.04], [-0.07, 0, -0.03]]};
  if (o.hip) p.hip = [0, o.hip, 0];
  p.head = facing(b.you, p, o.to, o.roll);
  b.you.pose(p);
};
/** Where your eyes are when you stand there. */
const EYES = v(-0.05, 1.75, -0.29);
const PHONE = v(0.16, 1.5, -0.27);
/** He stands on the other side with his left eye at the hole. */
const neighbour = (b: Store, t: number, o: Partial<Pose> & {open?: number; look?: P3} = {}) => {
  const {open = 1, look = [0, 0, 0], ...rest} = o;
  const flat = (k: number): Hand => ({to: [k * 0.13, 1.42 + 0.03 * k, 0.17], pole: [k * 0.8, -1, -0.2], dir: [k * 0.1, 1, 0.1], palm: [0, 0, 1], curl: 0.1, spread: 0.26});
  b.erik.pose({at: [-0.696, BASE, HOLE.z + 0.055], yaw: Math.PI / 2, head: look, L: flat(1), R: flat(-1), eyes: {size: 0.3, open: open * blink(t, 24.62, 27.1, 29.2, 38.7, 68.35), x: 0.12 * n1(t * 1.7, 3), glow: 1.5}, ...rest});
};
/** Your own hands and phone, seen through your eyes. */
const reading = (s: Stage, b: Store, t: number, dist: number) => {
  chat(s, b, t);
  inHand(s, t, null, EYE, SCREEN_AT, dist, -0.075 * dist); // a little low: the clock stands above it
};
const EYE = v(-0.05, 1.76, -0.3);
const SCREEN_AT = v(0.36, 1.46, -0.17);

// ---------------------------------------------------------------- the seeker

const doll = (b: Store, x: number, z: number, yaw: number, t: number, o: Partial<Pose> = {}, drawn = false) => b.doll.pose({at: [x, 0, z], yaw, L: left(HANG), R: HANG, foot: [[0.11, 0, 0.03], [-0.11, 0, -0.02]], ...o}, t, drawn);
const rimmed = (s: Stage, b: Store, color: string, k: number) => s.rim(color, k, [b.doll.f]);

/** Eyes in every piece of furniture: a few at first, then all at once. */
const kept = (() => {
  const R = rng(14);
  const out: {x: number; y: number; z?: number; t: number}[] = [];
  const all = names + 1.96;
  for (let i = -12; i <= 3; i++) {
    const soon = [-3, -2, -4, -1, -6].indexOf(i);
    const t = soon < 0 ? all + 0.05 * R() : names + 0.35 + soon * 0.27;
    if (i === -3) out.push({x: -3.0, y: 1.3, z: -0.03, t});
    else if (i !== 0) out.push({x: i + (R() > 0.5 ? 0.25 : -0.25), y: slot(5 + Math.floor(R() * 8)), z: 0.02, t});
    out.push({x: i + 0.5 + (R() > 0.5 ? 0.25 : -0.25), y: slot(4 + Math.floor(R() * 9)), z: ACROSS - 0.02, t: all + 0.1 * R()});
  }
  return out;
})();

/** The camera on its way back down that row. */
const row = (t: number) => {
  const k = ss(50.6, 52.6, t);
  const out = eout(names + 1.92, names + 2.3, t);
  return {pos: v(lerp(lerp(-2.5, -1.3, k), 1.1, out), lerp(1.34, 1.75, out), lerp(1.2, 1.5, k)), look: v(lerp(-3.05, -4.6, k), lerp(1.3, 1.36, k), lerp(0, 0.95, k)), fov: lerp(36, 54, k)};
};

// ---------------------------------------------------------------- the tag you get

/** The card in your left hand, seen from above, and the frame it lies in. */
const CARD_AT = v(0.17, 1.4, -0.3);
const VIEW = v(-0.04, 1.71, -0.3);
const desk = () => {
  const f = CARD_AT.clone().sub(VIEW).normalize();
  const X = v().crossVectors(f, v(0, 1, 0)).normalize();
  const Y = v().crossVectors(X, f);
  const Z = f.clone().negate();
  return {X, Y, Z, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)), on: (x: number, y: number, z = 0) => CARD_AT.clone().addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(Z, z)};
};
/** Your right hand around the pencil. `y` is where the fingers go, `z` where the palm looks; the pencil runs out of the web of the thumb. */
const grip = (tip: V3, y: V3, z: V3): {R: Hand; d: V3} => {
  const x = v().crossVectors(y, z);
  const on = (a: number, b: number, c: number) => v().addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, c);
  return {d: on(-0.03, 0.51, 0.857), R: {world: true, to: tip.clone().sub(on(0.032, 0.105, 0.078)).toArray(), dir: y.toArray(), palm: z.toArray(), curl: [1.2, 0.75, 0.95, 1.15, 1.3], spread: 0, pole: [-0.9, -0.6, -0.1]}};
};
/** Both of your hands: the card in one, the pencil in the other, its point `up` metres above (x, y) on the card. */
const writing = (b: Store, x: number, y: number, up: number) => {
  const {X, Y, Z, q, on} = desk();
  const card = (a: number, c: number, e: number) => v().addScaledVector(X, a).addScaledVector(Y, c).addScaledVector(Z, e).normalize();
  const g = b.loose.group;
  g.visible = true;
  g.quaternion.copy(q);
  g.position.copy(on(0, 0.1305));
  const tip = on(x, y, 0.002 + up);
  const fingers = card(-0.5, 0.8, 0);
  const {R, d} = grip(tip, fingers, card(-0.4, -0.25, -0.88));
  b.pencil.visible = true;
  b.pencil.position.copy(tip);
  b.pencil.quaternion.setFromUnitVectors(v(0, -1, 0), d);
  b.you.pose({
    at: [-0.24, BASE, -0.3],
    yaw: Math.PI / 2,
    L: {world: true, to: on(-0.13, -0.15, -0.02).toArray(), dir: card(0.75, 0.66, 0).toArray(), palm: card(0, 0, 1).toArray(), curl: [0.55, 0.1, 0.1, 0.12, 0.16], spread: 0.08, pole: [0.8, -0.6, -0.2]},
    R,
  });
  b.you.head.visible = false;
};
/** The light on it comes from the left, so that no hand stands in it. */
const page = (s: Stage) => {
  s.spot({from: v(-0.1, 1.86, -0.56), to: CARD_AT, color: SCREEN, power: 1.1, angle: 0.7, near: 0.03, radius: 3, bias: 0.004});
  s.ambient('#6f8fd0', '#1a1210', 0.2);
};

// ---------------------------------------------------------------- who is in the photo

const inPhoto = (s: Stage, t: number, tap: number, from = -0.05) => {
  const b = begin(s, 0);
  b.across.visible = false;
  b.party(tap);
  const flash = 1 + 5 * hit(at('photo') + 1.25, t, 0.07);
  s.spot({from: v(from, 1.74, 3.7), to: v(-0.1, 1.35, 1), color: '#fff4e4', power: 40 * flash, angle: 0.5, radius: 2.4, bias: 0.02});
  s.ambient('#aebfda', '#3b3428', 0.22);
  return b;
};
/** From friend to friend. */
const among = (t: number) => snap(t, -0.86, [69.15, -0.42], [69.55, 0.6]);
/** On the way to the car: everybody at the same step, one of them a little too stiff. */
const home = (s: Stage, t: number, turn: number) => {
  const b = store(s);
  s.room.group.visible = false;
  b.lot.visible = true;
  b.bigSign.color.set('#ffd21a').multiplyScalar(1.1);
  b.heads.color.setRGB(9, 8.6, 7.6);
  const beats = (o: number) => Array.from({length: 13}, (_, i) => 32.6 + o + i * 0.46);
  const go = (x: number, o: number, T = t) => {
    const w = walk(T, beats(o), v(LOT + x, 0, 1.7), v(LOT + x * 0.8, 0, 5.3), 0.07);
    return w;
  };
  const [sam, mia, leo] = b.friends;
  const bob = (o: number) => 0.012 * Math.sin((t - 32.6 - o) * (Math.PI * 2) / 0.46);
  const swing = (o: number, k: number): Hand => ({to: [k * 0.17, 0.9, 0.16 * k * Math.sin(((t - 32.6 - o) * Math.PI) / 0.46)]});
  sam.pose({...go(-0.1, 0), hip: [0, 0.915 + bob(0), 0], head: [0.1, 0.02, -0.06], L: swing(0, 1), R: swing(0, -1), eyes: {happy: 1}});
  mia.pose({...go(-0.75, 0.1), hip: [0, 0.915 + bob(0.1), 0], head: [0.5, 0, 0.06], L: swing(0.1, 1), R: swing(0.1, -1), eyes: {happy: 1}});
  leo.pose({...go(1.05, 0.2), hip: [0, 0.915 + bob(0.2), 0], head: [-0.4, 0.02, 0], L: swing(0.2, 1), R: swing(0.2, -1), eyes: {happy: 1}});
  b.copy.pose({...go(0.44, 0, wooden(t, 32.6, 9)), hip: [0, 0.915, 0], head: [turn, 0, 0.03], R: {to: [-0.42, 1.5, -0.02], pole: [-0.3, -1, -0.5], dir: [-0.62, -0.62, 0.5], palm: [0.55, -0.75, -0.3], curl: 0.45}, eyes: {size: 0.13, open: 1.1}});
  b.copyHands[1].pose(0.6, 0.1);
  b.copyHands[0].pose(0.3);
  mia.glasses.visible = true;
  b.dress();
  return b;
};

export const SHOTS: Shot[] = [
  // ---- Imagine if THIS is why IKEA banned hide and seek
  {
    t0: 0,
    exit: 'whipR',
    cam: (t) => ({pos: v(0.09, 1.24, 1.34), look: v(-0.095, 1.13 + 0.004 * jolt(t, dots), 0.03), fov: fit(lerp(0.56, 0.465, eout(-0.2, 1.3, t)), 1.33), focus: v(-0.03, 1.17, 0.05), blur: 7, shake: 0.5}),
    set: (t, s) => {
      const b = begin(s, t);
      const n = dots.filter((d) => t >= d - 0.02).length;
      b.yours.group.visible = true;
      (b.yours.card.material as THREE.MeshStandardMaterial).map = b.forms[n];
      b.yours.swing(t, 1, 0.08 * (hit(dots[0], t, 0.08) + hit(dots[1], t, 0.08)) + 0.34 * hit(1.0, t, 0.5) * Math.sin((t - 1.0) * 12));
      b.you.pose({at: [-0.2, BASE, -0.41], yaw: 0, hip: [0, 0.537, 0], knee: [0.2, 0, 1], head: [0.1, 0.05, 0], eyes: {...FEAR, size: 0.3, x: 0.55, y: -0.3, open: 1.14 * blink(t, 1.12)}});
      // two taps make a product name of it
      const [d1, d2] = [v(-0.035, 1.199, 0.05), v(-0.018, 1.198, 0.05)];
      const T = wooden(t, 0, 15);
      const lift = v(0.03, 0.018, 0.05);
      const tip = T < dots[0] ? mix(d1.clone().add(v(0.16, 0.07, 0.16)), d1, ein(0.05, dots[0], T, 2.2)) : T < dots[1] ? mix(d1, d2, ss(dots[0], dots[1], T)).addScaledVector(lift, Math.sin(clamp((T - dots[0]) / (dots[1] - dots[0])) * Math.PI)) : mix(d2, d2.clone().add(v(0.42, 0.12, 0.2)), ein(0.88, 1.42, T, 2));
      b.paw.pose([0.9, 0.16, 0.95, 1.12, 1.25], 0.05);
      b.paw.reachTo(tip, v(-0.8, -0.14, -0.58), v(-0.35, -0.85, 0.4));
      s.spot({from: v(-1.15, 2.55, 1.9), to: v(-0.08, 1.16, 0), color: WARM, power: 40, angle: 0.3, radius: 2.4, bias: 0.006, near: 0.4});
      s.ambient('#9db4e0', '#3a3026', 0.3);
      return {vignette: 0.6};
    },
  },
  {
    t0: 1.58,
    enter: 'whipR',
    exit: 'whipL',
    cam: (t) => ({pos: v(lerp(1.9, 0.9, ss(1.4, 3.7, t)), lerp(1.3, 1.5, ss(1.4, 3.7, t)), 1.5), look: v(-5, 2.12, 1.22), fov: 44, focus: 7, blur: 7, shake: 0.7}),
    set: (t, s) => {
      const b = begin(s, t);
      const T = wooden(t, 0, 10);
      const k = 1 - ss(2.62, 2.95, T);
      doll(b, -5.7, 1.32, Math.PI / 2, t, {L: left(blend(HANG, COUNT, k)), R: blend(HANG, COUNT, k), head: [0, lerp(-0.06, 0.12, k), snap(T, 0, [3.12, 0.38])]});
      b.lamps[0].color.setScalar(0.01); // or it shines out from behind its head
      // its head is taller than the lamps reach, so it gets a light of its own
      s.spot({from: v(-3.3, 2.9, 2.5), to: v(-5.7, 1.9, 1.3), color: WARM, power: 52, angle: 0.5, radius: 2.4, bias: 0.02});
      s.spot({from: v(-7.6, 3.15, 1.2), to: v(-7.6, 0, 1.05), color: WARM, power: 80, angle: 0.95, radius: 3, bias: 0.03, beam: 0.03});
      s.spot({from: v(-1.6, 3.15, 1.2), to: v(-1.6, 0, 1.05), color: WARM, power: 50, angle: 0.95, radius: 3, bias: 0.03});
      s.point({at: v(-4.05, 1.15, 1.32), color: WARM, power: 2.4}); // or the shadow of its arms looks like a hole in its chest
      s.ambient('#a9bbdc', '#40372a', 0.16);
      rimmed(s, b, WARM, 0.25);
    },
  },
  // ---- You're hiding in a wardrobe
  {
    t0: 3.55,
    enter: 'whipL',
    cam: (t) => ({pos: v(lerp(1.3, 1.0, ss(3.4, 5.4, t)), 1.6, -0.3), look: v(-0.2, 1.62, -0.29), fov: fit(0.6, 1.35), focus: v(-0.06, 1.72, -0.25), blur: 12}),
    set: (t, s) => {
      const b = begin(s, t);
      b.east.visible = false;
      b.see({right: true});
      b.coats[0].visible = true;
      b.coats[0].position.set(-0.42, 2.04, -0.3);
      chat(s, b, t);
      const h = holding(s, v(0.02, 1.36, -0.36), v(0.1, 1.8, -0.3));
      inside(b, {to: v(lerp(0.35, 0.12, ss(4.0, 4.3, t)), 1.62, 0.6), L: h.L, R: {world: true, to: [-0.1, 1.42, -0.09], dir: [0, 1, 0.1], palm: [0, 0, 1], curl: 0.1, spread: 0.22, pole: [-0.6, -1, 0]}, eyes: {open: 1.14 * blink(t, 4.15), x: -0.3}});
      stripes(s, 80, 0.3);
      s.ambient('#9db4e0', '#3a3026', 0.2);
      s.point({at: v(0.75, 1.95, 0.0), color: '#c9d8ff', power: 0.34});
      s.point({at: v(0.1, 1.42, -0.33), color: SCREEN, power: 0.02});
    },
  },
  // ---- "Found you."
  {
    t0: 5.25,
    enter: 'push',
    cam: (t) => ({pos: EYE, look: SCREEN_AT.clone().add(v(0, 0.004 * jolt(t, [found]), 0)), fov: lerp(46, 41, eout(found - 0.05, found + 0.3, t)), focus: 0.2, blur: 12, shake: 0.5}),
    set: (t, s) => {
      const b = begin(s, t);
      reading(s, b, t, 0.2);
      stripes(s, 60);
      s.ambient('#9db4e0', '#3a3026', 0.2);
    },
  },
  // ---- But you're STILL hiding
  {
    t0: 7.6,
    enter: 'whipR',
    cam: (t) => ({pos: v(0.72, 1.66, -0.24), look: v(-0.1, 1.715, -0.27), fov: fit(lerp(0.4, 0.33, eout(8.3, 8.7, t)), 0.8), focus: EYES, blur: 14}),
    set: (t, s) => {
      const b = begin(s, t);
      b.east.visible = false;
      b.see({right: true});
      b.coats[1].visible = true;
      b.coats[1].position.set(-0.42, 2.04, -0.3);
      chat(s, b, t);
      const look = ss(8.3, 8.42, t);
      inside(b, {to: mix(PHONE, v(0.4, 1.7, 0.5), look), ...holding(s, PHONE, EYES), eyes: {open: 1.14 * blink(t, 8.36), x: -0.55 * look, size: lerp(0.2, 0.13, look)}});
      glow(s, EYES, 0.9);
      stripes(s, 46, 0.12);
      s.ambient('#9db4e0', '#3a3026', 0.12);
    },
  },
  // ---- They send a photo
  {
    t0: 9.55,
    enter: 'whipL',
    exit: 'push',
    cam: (t) => ({pos: EYE, look: SCREEN_AT.clone().add(v(0, 0.012 * ss(photo, photo + 0.5, t), 0)), fov: lerp(46, 40, ss(photo, 11, t)), focus: 0.18, blur: 12, shake: 0.5}),
    set: (t, s) => {
      const b = begin(s, t);
      reading(s, b, t, 0.18);
      stripes(s, 60);
      s.ambient('#9db4e0', '#3a3026', 0.2);
    },
  },
  // ---- Everyone's in it. Even you. Look at your hand
  {
    t0: 10.95,
    enter: 'push',
    exit: 'whipL',
    cam: (t) => {
      const near = eout(12.6, 12.8, t);
      const down = ss(14.2, 14.72, t);
      const wide = {pos: v(-0.12 + 0.05 * (t - 11.6), 1.5, 3.75), look: v(-0.12, 1.2, 1.1), w: 1.86 - 0.05 * (t - 11)};
      const face = v(0.1, 1.64, 1.22);
      const hand = v(-0.3, 1.43, 1.2);
      const look = mix(mix(wide.look, face, near), hand, down);
      const pos = mix(mix(wide.pos, v(0.16, 1.62, 2.6), near), v(-0.2, 1.6, 2.2), down);
      const w = lerp(lerp(wide.w, 0.62 - 0.05 * (t - 12.8), near), 0.42 - 0.05 * ss(15, 16.6, t), down);
      return {pos, look, fov: fit(w, pos.distanceTo(look)), blur: 8, shake: 0.4, roll: 0.05 * down};
    },
    set: (t, s) => {
      const T = wooden(t, 0, 12);
      inPhoto(s, t, [15.86, 16.1].reduce((a, x) => a + Math.sin(clamp((T - x + 0.09) / 0.17) * Math.PI), 0));
    },
  },
  // ---- You type
  {
    t0: 16.55,
    enter: 'whipL',
    exit: 'push',
    cam: (t) => ({pos: v(0.98, 1.5, -0.4), look: v(-0.06, 1.63, -0.29), fov: fit(lerp(0.52, 0.46, ss(16.5, 19, t)), 1.05), focus: EYES, blur: 11}),
    set: (t, s) => {
      const b = begin(s, t);
      b.east.visible = false;
      b.see({right: true});
      b.coats[1].visible = true;
      b.coats[1].position.set(-0.43, 2.04, -0.3);
      chat(s, b, t);
      inside(b, {to: PHONE, ...holding(s, PHONE, EYES, t < SENT ? 1 : 0, t), lean: 0.09, eyes: {size: 0.18, open: 1.1 * blink(t, 17.2, 18.75), x: 0.14 * Math.sin(t * 5), y: -0.2}});
      glow(s, EYES, 1.1);
      stripes(s, 40, 0.12);
      s.ambient('#9db4e0', '#3a3026', 0.12);
    },
  },
  // ---- Sam sees it. No reply
  {
    t0: 18.95,
    enter: 'push',
    cam: (t) => ({pos: EYE, look: SCREEN_AT.clone().add(v(0, 0.01, -0.006)), fov: lerp(45, 41, eout(seen - 0.05, seen + 0.35, t)) - 1.2 * ss(20.2, 21.5, t), focus: 0.18, blur: 12, shake: 0.5}),
    set: (t, s) => {
      const b = begin(s, t);
      reading(s, b, t, 0.18);
      stripes(s, 60);
      s.ambient('#9db4e0', '#3a3026', 0.2);
    },
  },
  // ---- Nine o'clock
  {
    t0: 21.4,
    enter: 'whipR',
    cam: (t) => ({pos: v(1.75, 1.62, 1.45), look: v(-5, lerp(1.95, 2.1, ss(21.4, 23, t)) + 0.05 * jolt(t, lamps), 1.2), fov: 46, focus: t < lamps[1] ? 7 : 3, blur: 6, shake: 0.8}),
    set: (t, s) => {
      const b = begin(s, t);
      const stage = lamps.filter((l) => t >= l).length;
      const near: Partial<Pose>[] = [
        {L: left(COUNT), R: COUNT, head: [0, 0.12, 0]},
        {head: [0.05, 0, 0.42]},
        {lean: 0.34, head: [-0.05, 0.02, -0.3], L: left(HANG), R: GRAB},
      ];
      if (stage < 3) doll(b, [-8.3, -4.6, -0.95][stage], 1.25, Math.PI / 2, t, near[stage]);
      shop(s, t, 80, 0.06);
      rimmed(s, b, WARM, 0.12);
      night(s, stage === 3 ? 0.5 : 0.15);
    },
  },
  // ---- "They found me, too."
  {
    t0: 23.25,
    enter: 'push',
    cam: (t) => ({pos: v(0.86, 1.66, -0.33), look: v(-0.3, 1.71, -0.335), fov: fit(lerp(0.52, 0.4, ss(23.6, 25.4, t)), 1.05), focus: mix(EYES, v(-0.48, HOLE.y, HOLE.z), ss(23.7, 24.1, t) * (1 - ss(24.5, 24.7, t))), blur: 13}),
    set: (t, s) => {
      const b = begin(s, t);
      b.east.visible = false;
      b.see({right: true});
      chat(s, b, t);
      const heard = ss(24.05, 24.15, t);
      const turn = eout(24.62, 24.95, t);
      inside(b, {at: [-0.2, BASE, -0.24], to: mix(v(0.6, 1.62, 0.1), v(0.2, 1.72, -1.1), turn), ...holding(s, PHONE.clone().add(v(0, 0, 0.05)), EYES), eyes: {open: 1.14 * blink(t, 24.6), x: lerp(-0.25, 0.8, heard) * (1 - 0.4 * turn), size: 0.14}});
      neighbour(b, t, {open: eout(eye - 0.05, eye + 0.1, t)});
      glow(s, EYES.clone().add(v(0, 0, 0.03)), 1.1);
      s.ambient('#6f8fd0', '#1a1210', 0.16);
      s.point({at: v(0.1, 1.86, -0.52), color: SCREEN, power: 0.09});
    },
  },
  // ---- It's coming from the wardrobe next to yours
  {
    t0: 25.4,
    enter: 'whipL',
    cam: (t) => {
      const k = ss(25.9, 27.3, t);
      const x = lerp(-0.04, -0.33, k);
      return {pos: v(x, 1.42, 2.4), look: v(x, 1.4, -0.3), fov: fit(lerp(0.92, 1.42, k) - 0.12 * ss(27.3, 28.2, t), 2.7), focus: 2.65, blur: 6};
    },
    set: (t, s) => {
      const b = begin(s, t);
      b.across.visible = false;
      b.see({doors: true, his: true});
      b.tags[0].group.visible = false;
      chat(s, b, t);
      const EY = v(-0.02, 1.74, -0.3);
      inside(b, {at: [0.13, BASE, -0.3], yaw: -Math.PI / 2, to: v(-0.5, HOLE.y, -0.42), ...holding(s, v(-0.17, 1.42, -0.3), EY), eyes: {size: 0.13, open: 1.14 * blink(t, 26.2)}});
      neighbour(b, t);
      glow(s, EY, 2.6);
      s.spot({from: v(-2.7, 2.7, 2.0), to: v(-0.85, 1.45, -0.35), color: RED, power: 60, angle: 0.3, near: 0.5, radius: 1.8, bias: 0.012});
      s.point({at: v(0.3, 1.95, -0.1), color: SCREEN, power: 0.35});
      s.point({at: v(-0.95, 1.95, -0.1), color: NIGHT, power: 0.35});
      s.ambient('#6f8fd0', '#1a1210', 0.2);
    },
  },
  // ---- "In 2015."
  {
    t0: 28.2,
    enter: 'push',
    cam: (t) => ({pos: v(0.2, lerp(1.66, 1.7, ss(28.2, 30.2, t)), -0.36), look: v(-0.55, 1.735, -0.405), fov: fit(lerp(0.42, 0.33, ss(28.1, 30.4, t)), 0.75), focus: v(-0.55, 1.75, -0.4), blur: 12}),
    set: (t, s) => {
      const b = begin(s, t);
      b.east.visible = false;
      b.see({right: true, left: true});
      b.side.left.castShadow = false;
      neighbour(b, t, {look: [0.02, 0.02, 0.1 * ss(28.4, 29.6, t)]});
      s.spot({from: v(-0.05, 1.35, -0.15), to: v(-0.6, 1.74, -0.4), color: SCREEN, power: 1.15, angle: 0.8, near: 0.02, radius: 3, bias: 0.02});
      s.point({at: v(-1.2, 2.0, -0.15), color: NIGHT, power: 0.12});
      s.ambient('#6f8fd0', '#1a1210', 0.12);
    },
  },
  // ---- The year IKEA banned hide and seek
  {
    t0: 30.2,
    enter: 'whipL',
    exit: 'whipR',
    cam: (t) => ({pos: v(WALL + 0.42, 1.45, 2.5), look: v(WALL + lerp(-0.02, 0.27, ss(30.9, 32.2, t)), 1.4, 0), fov: fit(lerp(1.3, 1.46, ss(30.6, 32.2, t)), 2.5), focus: 2.5, blur: 6}),
    set: (t, s) => {
      const b = begin(s, t);
      b.aisle.visible = false;
      b.wall.visible = true;
      const T = wooden(t, 0, 9);
      const out = eout(31.55, 32.5, T, 2);
      const grip = eout(31.1, 31.5, T, 2);
      b.doll.pose(
        {at: [WALL + EDGE - 0.22, -0.5, -0.5], yaw: -0.1, side: lerp(-0.1, 0.36, out), lean: 0.1, head: [-0.12, 0.05, lerp(0, -0.42, out)],
          L: {world: true, to: [WALL + EDGE + lerp(0.23, 0.04, grip), 1.42, -0.17], pole: [1, -0.6, -0.4], dir: [0.02, 0.12, 1], palm: [-1, 0, 0.05], curl: lerp(0.1, 0.95, grip), spread: 0.1}},
        t,
      );
      s.spot({from: v(WALL - 0.9, 3.1, 2.4), to: v(WALL + 0.15, 1.5, 0), color: WARM, power: 44, angle: 0.42, radius: 3, bias: 0.02});
      s.spot({from: v(WALL + 2.2, 2.4, -1.0), to: v(WALL + 0.8, 1.9, -0.4), color: RED, power: 9, angle: 0.5, radius: 1.8});
      s.ambient('#8fa6d6', '#2c2620', 0.2);
    },
  },
  // ---- "It sends a copy home."
  {
    t0: 33.0,
    enter: 'whipR',
    exit: 'whipL',
    cam: (t) => ({pos: lot(lerp(1.35, 1.0, ss(33, 35.3, t)), 1.12, 7.9), look: lot(0.3, 1.78, 1), fov: 45, focus: 4.8, blur: 7, shake: 0.7}),
    set: (t, s) => {
      home(s, t, 0);
      s.spot({from: lot(0.1, 0.75, 8.3), to: lot(0, 1.25, 0), color: '#fff0d8', power: 130, angle: 0.62, radius: 2.4, bias: 0.03, near: 0.4});
      s.ambient('#5a78b8', '#101014', 0.3);
      s.point({at: lot(0, 3.4, -1.2), color: '#ffd21a', power: 5});
    },
  },
  // ---- "So nobody comes looking."
  {
    t0: 35.3,
    enter: 'whipL',
    cam: (t) => {
      const z = lerp(3.3, 4.8, clamp((t - 35.3) / 2.3));
      return {pos: lot(0.95, 1.5, z - lerp(2.2, 1.55, ss(35.3, 37.6, t))), look: lot(0.26, 1.5, z), fov: 36, focus: lot(0.36, 1.6, z), blur: 12, shake: 0.6};
    },
    set: (t, s) => {
      const T = wooden(t, 0, 10);
      const b = home(s, t, Math.PI * 0.97 * ss(35.75, 36.7, T));
      s.spot({from: lot(-0.62, 0.75, 8.4), to: lot(0.3, 1.2, 2), color: '#fff0d8', power: 130, angle: 0.5, radius: 2.4, bias: 0.03, near: 0.4, beam: 0.005});
      s.spot({from: lot(0.62, 0.75, 8.4), to: lot(0.6, 1.2, 2), color: '#fff0d8', power: 130, angle: 0.5, radius: 2.4, bias: 0.03, near: 0.4, beam: 0.005});
      s.ambient('#5a78b8', '#101014', 0.34);
      s.point({at: lot(0.9, 2.3, 1.2), color: NIGHT, power: 7});
      s.rim('#ffe9c8', 0.35, [b.copy, ...b.friends]);
    },
  },
  // ---- Rule one: no light
  {
    t0: 37.6,
    enter: 'push',
    cam: (t) => ({pos: v(0.8, 1.62, -0.36), look: v(-0.2, 1.7, -0.32), fov: fit(lerp(0.44, 0.39, ss(37.6, 40, t)), 0.95), focus: mix(EYES, v(-0.48, HOLE.y, HOLE.z), ss(37.7, 37.95, t) * (1 - ss(38.5, 38.8, t))), blur: 13}),
    set: (t, s) => {
      const b = begin(s, t);
      b.east.visible = false;
      b.see({right: true});
      const on = 1 - ss(nolight, nolight + 0.05, t);
      if (on > 0) chat(s, b, t);
      const back = ss(38.45, 38.75, t);
      inside(b, {at: [-0.2, BASE, -0.25], to: mix(v(0.25, 1.72, -0.95), PHONE, back), ...holding(s, PHONE.clone().add(v(0, 0, 0.04)), EYES), eyes: {size: 0.14, open: 1.14 * blink(t, 38.55, 39.5), x: 0.5 * (1 - back) - 0.6 * ss(39.9, 40.05, t)}});
      s.phone.screen.color.setScalar(on);
      neighbour(b, t);
      if (on > 0) glow(s, EYES.clone().add(v(0, 0, 0.03)), 1.1 * on);
      s.ambient('#6f8fd0', '#1a1210', lerp(0.13, 0.17, 1 - on));
      s.point({at: v(0.25, 1.6, -0.45), color: SCREEN, power: 0.035 * on});
      s.point({at: v(-0.1, 1.9, 0.9), color: NIGHT, power: 0.5 * (1 - on)});
    },
  },
  // ---- Rule two: never give it a name
  {
    t0: 40.3,
    enter: 'whipR',
    cam: (t) => ({pos: v(lerp(0.2, 0.1, ss(40.3, 43.8, t)), 1.52, -1.25), look: v(0.02, 1.7, 0.6), fov: 44, focus: 1.8, blur: 7, shake: 0.7, roll: 0.01 * jolt(t, passing)}),
    set: (t, s) => {
      const b = begin(s, t);
      b.see({back: true});
      const T = wooden(t, passing[0], 12);
      const w = walk(T, [40.3, ...passing, 44.2], v(-0.95, 0, 0.62), v(1.05, 0, 0.62), 0.11);
      const x = w.at[0];
      inside(b, {at: [-0.15, BASE, -0.42], yaw: 0, hip: 0.62, to: v(clamp(x, -0.9, 0.9), 1.9, 0.6), eyes: {}, L: {to: [0.16, 1.0, 0.12]}, R: {to: [-0.16, 1.0, 0.12]}});
      b.doll.pose(
        {...w, hip: [0, 1.02, 0], lean: 0.3, head: [snap(T, 0.15, [42.0, 1.25], [43.4, 0.6]), 0.2, 0.12],
          L: {world: true, to: [x + 0.2, 1.6 - 0.02 * Math.sin(T * 9), 0.27], pole: [-0.2, -1, -0.6], dir: [0.3, 0.1, -1], palm: [0.2, -1, 0], curl: [0.5, 0.18, 0.12, 0.2, 0.3], spread: 0.32}, R: HANG},
        t,
      );
      s.spot({from: v(1.6, 2.9, 0.9), to: v(-0.1, 1.5, ACROSS), color: NIGHT, power: 90, angle: 0.75, radius: 2, bias: 0.03});
      s.spot({from: v(2.4, 2.5, 0.42), to: v(-0.2, 1.9, 0.6), color: '#b4c8ff', power: 26, angle: 0.4, radius: 1.8, bias: 0.02});
      s.spot({from: v(-4.4, 2.3, 0.8), to: v(0, 1.8, 0.62), color: RED, power: 70, angle: 0.3, radius: 1.8, bias: 0.02});
      s.point({at: v(-0.5, 1.9, -0.95), color: NIGHT, power: 0.3});
      s.ambient('#6f8fd0', '#1a1210', 0.12);
    },
  },
  // ---- Then you see the tag on that door
  {
    t0: 43.8,
    enter: 'whipL',
    cam: (t) => ({pos: v(lerp(-1.96, -1.88, ss(43.8, 46, t)), 1.22, 0.42), look: v(-0.5, 1.1, lerp(0.1, 0.0, ss(44.4, 45.0, t))), fov: 37, focus: mix(v(-0.05, 1.3, 0.1), hook(-1).add(v(0, -0.1, 0)), ss(44.6, 44.95, t)), blur: 10}),
    set: (t, s) => {
      const b = begin(s, t);
      b.open(0, 0.62 * eout(43.6, 44.3, t));
      const out = eout(43.7, 44.5, t);
      inside(b, {at: [0.16, BASE, lerp(-0.28, 0.0, out)], yaw: -0.5, hip: 0.56, lean: 0.24 * out, to: mix(v(-3, 1.5, 1.2), hook(-1), ss(44.5, 44.7, t)), eyes: {size: 0.14, open: 1.14 * blink(t, 44.55)}, L: {world: true, to: [0.2, 1.0, 0.02], dir: [0.1, 1, 0.1], palm: [0.4, 0, 1], curl: 0.4}});
      b.tags[0].swing(t, 0.4);
      b.tags[0].group.rotation.y = -0.5 + 0.05 * Math.sin(t * 2.2); // any further and its edge goes into the door
      s.spot({from: v(-3.4, 2.7, 2.2), to: v(-0.7, 1.35, 0), color: NIGHT, power: 26, angle: 0.4, radius: 2.4, bias: 0.02, beam: 0.05});
      s.spot({from: v(2.4, 2.3, 1.5), to: v(0, 1.5, 0), color: RED, power: 7, angle: 0.4, radius: 1.8});
      s.ambient('#6f8fd0', '#1a1210', 0.2);
    },
  },
  // ---- Erik. Klara. Billy
  {
    t0: 46.0,
    enter: 'push',
    cam: (t) => {
      const x = snap(t, -1.06, [47.2, -1.94], [49.52, -2.97]);
      const [a, y] = [ss(46, 47.2, t), snap(t, 1.12, [49.52, 1.06])];
      return {pos: v(x + 0.12, y + 0.05, 1.0 - 0.06 * a), look: v(x, y, 0.03), fov: fit(snap(t, 0.5, [47.2, 0.52], [49.52, 0.5]) - 0.03 * a, 1), blur: 9, shake: 0.6};
    },
    set: (t, s) => {
      const b = begin(s, t);
      b.tags.slice(0, 3).forEach((x, i) => x.swing(t, i, 0.22 * hit([46.1, 48.3, 49.7][i], t, 0.6) * Math.sin((t - 46) * 9)));
      b.watch(t, [{x: -1.2, y: slot(5), t: 46.5}, {x: -1.83, y: slot(5), t: 48.5}, {x: -3.0, y: 1.3, z: -0.03, t: 49.95}]);
      const x = snap(t, -1, [47.2, -2], [49.52, -3]);
      s.spot({from: v(x + 1.1, 2.5, 1.9), to: v(x, 1.2, 0), color: '#c3d3ff', power: 34, angle: 0.4, radius: 2.4, bias: 0.012});
      s.spot({from: v(x - 1.6, 1.6, 1.2), to: v(x, 1.2, 0), color: RED, power: 3, angle: 0.5, radius: 1.8});
      s.ambient('#6f8fd0', '#1a1210', 0.22);
    },
  },
  // ---- Ever wonder why the furniture has names?
  {
    t0: 50.6,
    cam: (t) => ({...row(t), focus: lerp(1.4, 5, ss(50.6, 52.6, t)), blur: 6, shake: 0.7}),
    set: (t, s) => {
      const b = begin(s, t);
      b.watch(t, kept, row(t).pos);
      s.spot({from: v(1.8, 3.0, 2.2), to: v(-3.4, 1.0, 0.8), color: NIGHT, power: 70, angle: 0.5, radius: 2.4, bias: 0.03, beam: 0.03});
      s.point({at: v(-10.6, 2.3, 1.4), color: RED, power: 26});
      s.ambient('#6f8fd0', '#1a1210', 0.16);
    },
  },
  // ---- It comes back
  {
    t0: 53.9,
    enter: 'whipR',
    cam: (t) => ({pos: v(1.2, 0.11, 2.05), look: v(-0.06, 0.45, 0.5), fov: 46, focus: v(0, 0.1, 0.62), blur: 9, shake: 0.6, roll: 0.012 * jolt(t, coming)}),
    set: (t, s) => {
      const b = begin(s, t);
      const T = wooden(t, coming[0], 12);
      const w = walk(T, [53.45, ...coming], v(-1.5, 0, 0.66), v(0.06, 0, 0.66), 0.12);
      const turn = ss(55.42, 55.7, T);
      b.doll.pose({...w, yaw: Math.PI / 2 + (Math.PI / 2) * turn, L: left(HANG), R: HANG}, t);
      s.spot({from: v(-3.6, 1.5, 1.9), to: v(0, 0.2, 0.5), color: RED, power: 34, angle: 0.4, radius: 2.4, bias: 0.02, beam: 0.08});
      s.spot({from: v(2.2, 1.9, 2.4), to: v(0, 0.35, 0.5), color: '#a9c0ff', power: 26, angle: 0.4, radius: 2, bias: 0.02});
      s.ambient('#6f8fd0', '#1a1210', 0.12);
    },
  },
  // ---- Your phone lights up
  {
    t0: 55.9,
    exit: 'push',
    cam: (t) => ({pos: v(0.78, 1.6, -0.36), look: v(-0.2, 1.69, -0.33), fov: fit(lerp(0.5, 0.42, eout(buzz, buzz + 0.25, t)), 0.95), focus: EYES, blur: 11, shake: 0.6 + 1.4 * hit(buzz, t, 0.3)}),
    set: (t, s) => {
      const b = begin(s, t);
      b.east.visible = false;
      b.see({right: true});
      const on = ss(buzz, buzz + 0.06, t);
      if (on > 0) chat(s, b, t);
      inside(b, {at: [-0.2, BASE, -0.25], to: mix(v(0.3, 1.6, 0.7), PHONE, ss(buzz + 0.12, buzz + 0.3, t)), ...holding(s, PHONE.clone().add(v(0, 0.012 * hit(buzz, t, 0.2) * Math.sin(t * 90), 0.04)), EYES), eyes: {size: 0.12, open: 1.16 * blink(t, buzz + 0.16), x: -0.5 * (1 - on)}});
      s.phone.screen.color.setScalar(on);
      neighbour(b, t, {open: 1 - ss(buzz + 0.28, buzz + 0.36, t)});
      if (on > 0) glow(s, EYES.clone().add(v(0, 0, 0.03)), 1.5 * on);
      s.ambient('#6f8fd0', '#1a1210', 0.14);
      s.point({at: v(0.25, 1.6, -0.45), color: SCREEN, power: 0.05 * on});
      s.point({at: v(-0.1, 1.9, 0.9), color: NIGHT, power: 0.5 * (1 - on)});
    },
  },
  {
    t0: 57.5,
    enter: 'push',
    cam: (t) => ({pos: EYE, look: SCREEN_AT.clone().add(v(0, 0.0095, 0)), fov: lerp(46, 41, eout(wrote[0] - 0.05, wrote[0] + 0.3, t)), focus: 0.18, blur: 12, shake: 0.9}),
    set: (t, s) => {
      const b = begin(s, t);
      reading(s, b, t, 0.18);
      s.ambient('#6f8fd0', '#1a1210', 0.2);
      s.point({at: v(0.3, 1.7, -0.2), color: SCREEN, power: 0.05});
    },
  },
  // ---- Sam wrote yours
  {
    t0: 60.6,
    enter: 'whipR',
    cam: (t) => ({pos: v(0.2, 1.62, -0.55), look: v(0.235, 1.615 + 0.012 * jolt(t, [it], 0.14), 0), fov: lerp(56, 50, ss(60.6, 61.7, t)) - 5 * eout(it, it + 0.12, t), focus: lerp(0.56, 0.68, ss(it, it + 0.05, t)), blur: 8, shake: 0.8}),
    set: (t, s) => {
      const b = begin(s, t);
      const come = eout(it - 0.04, it + 0.06, t);
      b.slant(0.12 * ss(61.2, 61.6, t) + 0.88 * ein(it - 0.14, it + 0.05, t, 2));
      const T = wooden(t, it, 10);
      if (t > it - 0.05) {
        const x = 0.235;
        b.doll.pose(
          {at: [x, -0.92, lerp(0.75, 0.3, come)], yaw: Math.PI, lean: 0.1, head: [0, 0.02, snap(T, -0.2, [62.3, 0.1], [62.85, 0.34])],
            L: {world: true, to: [x - 0.3, 1.78, 0.16], pole: [1, -0.6, -0.5], dir: [0.1, 0.5, -1], palm: [0.2, -1, -0.3], curl: 0.6, spread: 0.2}, R: {world: true, to: [x + 0.32, 1.5, 0.16], pole: [-1, -0.6, -0.5], dir: [-0.1, 0.3, -1], palm: [-0.2, -1, -0.3], curl: 0.6, spread: 0.2}},
          t,
          true,
        );
      }
      const flick = t > it ? 1 : 0.9 + 0.1 * n1(t * 9, 2);
      s.spot({from: v(0.12, 1.4, -0.5), to: v(0.24, 1.62, 0.1), color: SCREEN, power: lerp(1.5, 2.8, come) * flick, angle: 0.95, near: 0.03, radius: 2.4, bias: 0.006});
      s.spot({from: v(1.3, 2.7, 1.6), to: v(0.24, 1.7, 0.3), color: NIGHT, power: 5, angle: 0.4, radius: 1.8});
      s.ambient('#6f8fd0', '#1a1210', 0.08);
    },
  },
  // ---- Now it's your turn
  {
    t0: 63.2,
    enter: 'push',
    cam: (t) => ({pos: v(0.16, 1.62, -0.5), look: v(0.235, 1.355, -0.04), fov: lerp(50, 44, ss(63.2, 65.2, t)), focus: v(0.235, 1.4, -0.06), blur: 8, shake: 0.6}),
    set: (t, s) => {
      const b = begin(s, t);
      const T = wooden(t, tag, 9);
      const k = eout(tag - 0.2, tag + 0.75, T, 2);
      const tip = v(0.24, slot(6), lerp(0.05, -0.075, k));
      b.paw.pose([0.5, 0.05, 0.02, 0.1, 0.16], 0.02);
      b.paw.reachTo(tip, v(0.02, 0, -1), v(0, -1, 0));
      const g = b.loose.group;
      g.visible = true;
      g.rotation.set(-Math.PI / 2 + lerp(0.02, 0.32, k), 0, 0, 'YXZ');
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(-1, 0, 0), v(0, 0.1 * k, 1).normalize(), v(0, 1, -0.1 * k).normalize()));
      g.position.copy(tip).add(v(-0.018, 0.019, 0.05));
      b.pencil.visible = true;
      b.pencil.position.copy(tip).add(v(-0.055, 0.024, -0.08));
      b.pencil.quaternion.setFromUnitVectors(v(0, 1, 0), v(0.06, 0, 1).normalize());
      s.spot({from: v(0.05, 1.8, -0.5), to: v(0.24, 1.38, -0.02), color: SCREEN, power: 1.3, angle: 0.95, near: 0.03, radius: 2.4, bias: 0.004});
      s.ambient('#6f8fd0', '#1a1210', 0.14);
    },
  },
  // ---- So who do you write down?
  {
    t0: 65.2,
    enter: 'whipL',
    cam: (t) => ({pos: VIEW, look: CARD_AT.clone().add(v(0, 0.012, 0)), fov: lerp(46, 42, ss(ask, 67.6, t)), focus: CARD_AT, blur: 9, shake: 0.9}),
    set: (t, s) => {
      const b = begin(s, t);
      writing(b, 0.012 + 0.004 * n1(t * 1.4, 4), 0.035 + 0.004 * n1(t * 1.3, 5), 0.03 + 0.006 * n1(t * 2, 6));
      page(s);
    },
  },
  {
    t0: 67.6,
    enter: 'push',
    cam: (t) => ({pos: v(0.74, 1.64, -0.36), look: v(-0.2, 1.71, -0.34), fov: fit(lerp(0.42, 0.36, ss(67.6, 68.9, t)), 0.92), focus: EYES, blur: 12}),
    set: (t, s) => {
      const b = begin(s, t);
      b.east.visible = false;
      b.see({right: true});
      chat(s, b, t);
      inside(b, {at: [-0.2, BASE, -0.25], to: mix(PHONE, v(0.7, 1.7, -0.34), eout(67.95, 68.15, t)), ...holding(s, PHONE.clone().add(v(0, -0.03, 0.04)), EYES), eyes: {size: 0.14, open: 1.14 * blink(t, 68.0)}});
      neighbour(b, t, {open: ss(67.8, 67.95, t)});
      glow(s, EYES.clone().add(v(0, 0, 0.03)), 1.3);
      s.ambient('#6f8fd0', '#1a1210', 0.14);
      s.point({at: v(0.25, 1.6, -0.45), color: SCREEN, power: 0.04});
    },
  },
  {
    t0: 68.8,
    enter: 'whipL',
    exit: 'whipL',
    cam: (t) => ({pos: v(among(t) * 0.8, 1.6, 2.7), look: v(among(t), 1.6, 1.1), fov: fit(0.66, 1.6), blur: 8, shake: 0.5}),
    set: (t, s) => {
      inPhoto(s, 20, 0, among(t) * 0.8);
    },
  },
  // ---- Comment a name
  {
    t0: 70.0,
    enter: 'whipL',
    cam: (t) => {
      // it ends with the tag where the first picture has it, at the same size
      const k = ss(70.2, 72.2, t);
      const {X, Y, Z} = desk();
      const o = CARD_AT.clone().addScaledVector(X, -0.072 * k).addScaledVector(Y, lerp(0.01, -0.026, k));
      return {pos: o.clone().addScaledVector(Z, lerp(0.374, 0.72, k)), look: o, fov: lerp(46, 60.2, k), focus: CARD_AT, blur: 8, shake: 0.6 * (1 - ss(71.8, END, t))};
    },
    set: (t, s) => {
      const b = begin(s, t);
      writing(b, lerp(0.012, -0.03, ss(70.6, write - 0.1, t)), lerp(0.03, 0.02, ss(70.6, write - 0.1, t)), 0.026 * (1 - ein(write - 0.5, write, t, 2)));
      page(s);
    },
  },
];

/** Thumbnail: it counts, and they all hide. */
export const COVER: Shot = {
  t0: 0,
  cam: () => ({pos: v(0.9, 1.42, 1.42), look: v(-5, 2.17, 1.22), fov: 44, focus: 3.6, blur: 5}),
  set: (_, s) => {
    const b = begin(s, 0);
    // its feet are out of the picture, so it may stand lower: the logo stays readable
    doll(b, -2.75, 1.25, Math.PI / 2, 0, {at: [-2.75, -0.32, 1.25], L: left(COUNT), R: {...COUNT, to: [-0.15, 2.23, 0.27]}, head: [0, 0.12, 0.05]});
    b.watch(5, [[-1.72, 9], [-2.75, 6], [-3.72, 10]].map(([x, i]) => ({x, y: slot(i), z: 0.03, t: 0})), v(0.9, 1.42, 1.42));
    s.spot({from: v(-0.4, 3.0, 2.7), to: v(-2.75, 1.9, 1.25), color: WARM, power: 60, angle: 0.5, radius: 2.4, bias: 0.02});
    s.spot({from: v(-5.2, 3.15, 1.2), to: v(-5.2, 0, 1.05), color: WARM, power: 80, angle: 0.95, radius: 3, bias: 0.03, beam: 0.05});
    s.point({at: v(-1.1, 1.15, 1.25), color: WARM, power: 1.6}); // or the shadow of its arms looks like a hole in its chest
    s.ambient('#a9bbdc', '#40372a', 0.16);
    rimmed(s, b, WARM, 0.3);
    return {vignette: 0.6, grain: 0.02};
  },
};
