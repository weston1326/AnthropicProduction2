import * as THREE from 'three';
import {jolt} from '../flight/shots';
import {gaze} from '../night2/shots';
import type {Eyes, Figure, Hand, Pose} from '../three/figure';
import {BED} from '../three/room';
import {blink, FEAR, inHand} from '../three/shots';
import type {Cam, Shot, Stage} from '../three/stage';
import {eout, hit, lerp, mix, n1, ss, v, V3} from '../three/util';
import {chat} from './screens';
import {set, type Print, type Set} from './set';
import type {Act, Silbon} from './silbon';
import {FAR, G, Z0} from './street';
import {ask, at, crack, drops, eyes, film, flip, lamps, light, LOOP, off, opens, rug, seen, shakes, steps, story, storyClock, whistles} from './timeline';

type P3 = [number, number, number];
const LAMP = '#ffbe7a';
const MOON = '#9dbcff';
const SCREEN = '#a9cbff';
const CLOCK = '#ff3a26';

/** When he whistles on the street, for the first and for the second time, and in your hall. Seconds of film, because the story nearly stands still there. */
const [W1, W2, W3] = whistles.map(([t]) => film(t));
/** How hard his whistle shakes the room. */
const shake = (t: number) => (t < 19 ? 0.3 : 0) + shakes.reduce((a, [x, long, k]) => a + (t < x ? 0 : k * hit(film(x) + long, Math.max(film(t), film(x) + long), 0.35)), 0);
/** Lamplight from the street, through your window, onto a point in the room. */
const lamplight = (s: Stage, to: V3, power: number) => {
  const w = v(-2.03, 1.77, Z0 + 0.29); // the middle of one pane: a bar across the eyes would look like a mask
  s.spot({from: w.clone().add(w.clone().sub(to).setLength(5)), to, color: LAMP, power, angle: 0.14, soft: 0.5, near: 3, radius: 3, bias: 0.04});
};
const rattle = (t: number, k = 1) => v(n1(film(t) * 41, 1), n1(film(t) * 47, 2), n1(film(t) * 44, 3)).multiplyScalar(k * shake(t));
/** How bright each street lamp still is, nearest first. */
const burning = (t: number) => lamps.map((x) => (t < x ? 1 : 0.35 * hit(x, t, 0.04)));

// ---------------------------------------------------------------- your room

interface Night {
  amb?: number;
  /** moonlight on the bed */
  moon?: number;
  /** 0 shut, 1 wide open */
  door?: number;
  /** pale light in the hall */
  hall?: number;
  street?: boolean;
  duvet?: 'made' | 'lie' | 'up';
  pull?: number;
  red?: number;
}
/** 3 AM: a little moon, the red clock, and the street lamps as long as they last. Leaves one spotlight, two while the door is shut. */
const night = (s: Stage, t: number, o: Night = {}) => {
  const p = set(s);
  const {room} = s;
  const c = storyClock(t);
  const on = burning(t);
  room.setClock(`${c.hh}:${c.mm}`, Math.floor(t * 2) % 2 === 0);
  room.standPhoto.visible = room.note.visible = room.nightSky.visible = false;
  room.door.rotation.y = 1.9 * (o.door ?? 0);
  room.wear(o.duvet ?? 'lie', o.pull);
  room.window.position.copy(v(-2.03, 1.5, Z0).add(rattle(t, 0.006)));
  room.window.rotation.set(0.006 * shake(t) * n1(t * 39, 7), 0, 0);
  if (o.street) p.street.show(film(t), on);
  p.pane.show(t, {on, shake: shake(t), crack: 0.34 * eout(crack, crack + 0.16, t) + 0.5 * eout(shakes[1][0], shakes[1][0] + 0.2, t) * (t > crack ? 1 : 0), lit: 0.1 + 0.25 * on[0]});
  s.ambient('#5f7ba6', '#10141c', o.amb ?? 0.12);
  if (o.moon !== 0) s.spot({from: v(-5.2, 3.7, -4.6), to: v(-0.7, 0.75, 1.2), color: MOON, power: 46 * (o.moon ?? 1), angle: 0.2, soft: 0.6, near: 2, radius: 3.2, bias: 0.03});
  if (o.door && o.hall !== 0) s.spot({from: v(1.0, 2.2, -6.6), to: v(0.9, 0.3, -1.6), color: '#8fb0e6', power: 34 * (o.hall ?? 1), angle: 0.42, soft: 0.8, beam: 0.3, radius: 4, bias: 0.03});
  s.point({at: v(0.13, 0.6, 1.8), color: CLOCK, power: 0.05 * (o.red ?? 1)});
  return p;
};

// ---------------------------------------------------------------- you

const PILLOW = v(BED.x + 0.02, 0.6, 1.3);
/** Head angles that make a figure look at a point, with its crown toward `up`. */
const toward = (f: Figure, p: Pose, to: V3, up: V3) => {
  f.pose(p);
  return gaze(f.group.quaternion, to.clone().sub(f.headWorld()), up);
};
interface Bed {
  to: V3;
  /** chest off the bed: 0.3 lying, 1.25 sitting up */
  up?: number;
  crown?: V3;
  eyes?: Partial<Eyes>;
  L?: Hand;
  R?: Hand;
  hip?: P3;
}
/** You in bed, feet toward the door. Your left is the window side. */
const lie = (p: Set, o: Bed) => {
  const a = o.up ?? 0.44;
  p.shield.visible = false;
  p.lying.shade(1);
  const [crown, front] = [v(0, Math.sin(a), Math.cos(a)), v(0, Math.cos(a), -Math.sin(a))];
  const q: Pose = {
    at: PILLOW.toArray() as P3,
    yaw: 0,
    quat: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(-1, 0, 0), crown, front)),
    hip: o.hip ?? [0, 0, 0],
    curve: 0,
    foot: [[0.08, -0.5, 0], [-0.08, -0.5, 0]],
    knee: [0, 0, 1],
    L: o.L,
    R: o.R,
    eyes: o.eyes,
  };
  q.head = toward(p.lying, q, o.to, o.crown ?? crown);
  p.lying.pose(q);
};
/** A phone in both hands, its screen toward the eyes that read it. */
const holding = (s: Stage, at: V3, to: V3): {L: Hand; R: Hand} => {
  const g = s.phone.group;
  g.visible = true;
  g.position.copy(at);
  g.lookAt(to);
  const [x, y, z] = [v(1, 0, 0), v(0, 1, 0), v(0, 0, 1)].map((a) => a.applyQuaternion(g.quaternion));
  const mixed = (a: number, b: number, c: number) => x.clone().multiplyScalar(a).addScaledVector(y, b).addScaledVector(z, c);
  const hand = (k: number): Hand => ({world: true, to: at.clone().add(mixed(k * 0.052, -0.085, -0.028)).toArray() as P3, dir: mixed(-k * 0.25, 0.95, 0.12).toArray() as P3, palm: mixed(-k * 0.35, 0.1, 1).toArray() as P3, curl: [0.5, 0.35, 0.35, 0.35, 0.4], pole: [-k * 0.8, -0.2, 0.1]});
  return {R: hand(1), L: hand(-1)};
};
/** You write to her, turned to the window, so that the door is behind your back. */
const PHONE = v(-1.0, 0.76, 1.33);
/** Lower, where the blanket hides the hands: from behind it only the glow on your face is left. */
const LAP = v(-1.0, 0.62, 1.6);
const write = (s: Stage, p: Set, t: number, o: {eyes?: Partial<Eyes>; to?: V3; at?: V3; glow?: number; down?: number} = {}) => {
  const {glow = 1, down = 0} = o;
  const at = (o.at ?? PHONE).clone().add(v(0, n1(t * 0.7, 21) * 0.004 - 0.2 * down, n1(t * 0.6, 22) * 0.004));
  const to = o.to ?? at.clone().add(v(-0.05, 0.08, 0.03));
  lie(p, {...holding(s, at, o.at ? v(-0.69, 0.99, 1.58) : v(-1.15, 1.0, 1.7)), up: lerp(0.7, 0.34, down), to: mix(to, v(-2, 0.9, 1.5), down), crown: mix(v(0, 1, 0.25), v(0, 0.3, 0.95), down), eyes: {size: 0.28, ...o.eyes}});
  if (glow) chat(s, t);
  else s.phone.page(storyClock(t), false, null);
  s.phone.screen.color.setScalar(1.5 * glow);
  if (!glow) return;
  s.point({at: at.clone().add(v(-0.02, 0.1, 0.09)), color: SCREEN, power: 0.05 * glow});
  s.spot({from: at.clone().add(v(0.02, 0.08, 0.02)), to: v(-0.7, 0.98, 1.58), color: SCREEN, power: 0.1 * glow, angle: 0.95, soft: 0.9, near: 0.02, radius: 3.2, bias: 0.025});
};

/** Your eyes on the phone, zooming from `a` to `b` degrees. Behind it is the window wall, never the door. Her name always stays right under the clock bar. */
const EYE = v(-0.63, 1.06, 1.62);
const WALL = v(-2.0, 0.76, 0.5);
const read = (t0: number, t1: number, a: number, b: number, o: {enter?: Shot['enter']; bumps?: number[]} = {}): Shot => {
  const fov = (t: number) => lerp(a, b, ss(t0, t1, t));
  return {
    t0,
    enter: o.enter,
    cam: (t) => ({pos: EYE, look: WALL, fov: fov(t), focus: 0.2, blur: 30, shake: 0.14, roll: 0.012 * jolt(t, o.bumps ?? [], 0.05)}),
    set: (t, s) => {
      night(s, t, {amb: 0.1, door: 1, hall: 0.3});
      inHand(s, t, null, EYE, WALL, 0.2, 0.13 * Math.tan((fov(t) * Math.PI) / 360) - 0.061, SCREEN);
      chat(s, t);
      return {exposure: 1.2, vignette: 0.42};
    },
  };
};

// ---------------------------------------------------------------- him

/** He holds the neck of the sack in his right fist. */
const pose = (h: Silbon, q: Pose, o: Omit<Act, 'sack' | 'grip'>, sack: {yaw: number; tip?: number} = {yaw: 2}) => {
  h.f.pose(q);
  h.pose(q, {...o, grip: ['claw', 'fist'], sack: {...sack, at: h.f.grips[1].getWorldPosition(v()).add(v(0, -0.09, 0))}});
};
/** Under the last street lamp. He never moves, except once: when the last note falls, his head sinks to one side with it. */
const faraway = (s: Stage, p: Set, t: number) => {
  pose(p.him, {at: FAR.toArray() as P3, yaw: Math.PI / 2, lean: 0.06, curve: 0.3, head: [0.04, 0.2, 0.06 + 0.42 * ss(W2 + 1.8, W2 + 3, film(t))], L: {to: [0.3, 0.98, 0.1], curl: 0.4}, R: {to: [-0.33, 0.9, 0.16], dir: [0, -1, 0.1], palm: [0.3, 0, -1]}}, {t: film(t), pupils: 0, sway: 0.15});
  s.spot({from: FAR.clone().add(v(1.3, 5.6, 0.1)), to: FAR.clone().add(v(0, 0.6, 0)), color: LAMP, power: 330 * burning(t)[4], angle: 0.5, soft: 0.8, radius: 3, near: 1});
};
/** He put the sack down on your bed and still holds its neck. */
const NECK: P3 = [-0.14, 1.06, 0.95];
/** Bent over your bed, the middle of his face exactly at `face`. His feet stay on the floor, his knees take up the rest. */
const over = (p: Set, t: number, face: V3, o: {yaw?: number; lean?: number; head?: P3; to?: V3; pupils?: number; look?: V3; L?: Hand; shade?: number} = {}) => {
  const q: Pose = {
    at: [0.45, 0, 1.28],
    yaw: o.yaw ?? -Math.PI / 2,
    hip: [0, 0.95, -0.1],
    foot: [[0.14, 0, -0.35], [-0.14, 0, -0.45]],
    knee: [0, 0, -1],
    lean: o.lean ?? 1.3,
    curve: 0.3,
    head: o.head ?? [0, 0.34, 0.05],
    L: o.L ?? {to: [0.3, 0.9, 0.5], curl: 0.4},
    R: {world: true, to: NECK, dir: [0, -1, 0.1], palm: [0.3, 0, -1]},
  };
  const {f} = p.him;
  for (let i = 0; i < 2; i++) {
    f.pose(q);
    if (o.to) q.head = gaze(f.group.quaternion, o.to.clone().sub(f.headWorld()), v(0, 1, 0));
    const d = face.clone().sub(f.headWorld());
    q.at = [q.at[0] + d.x, 0, q.at[2] + d.z];
    q.hip = [0, q.hip![1] + d.y, -0.1];
  }
  pose(p.him, q, {t, pupils: o.pupils ?? 0, look: o.look ?? o.to, shade: o.shade}, {yaw: 1.2});
};

// ---------------------------------------------------------------- cameras

/** Out of your window, beside the crack, to the last lamp. */
const OUT = v(-1.42, 1.72, -0.64);
const outside = (t: number, fov: number, up = 1.1, o: Partial<Cam> = {}): Cam => ({pos: OUT.clone().add(rattle(t, 0.0022)), look: FAR.clone().add(v(0, up, 0)), fov, focus: 60, blur: 9, shake: 0.12, ...o});
const view = (s: Stage, t: number, o: {glass?: boolean; on?: number[]} = {}) => {
  const p = night(s, t, {moon: 0, street: true});
  faraway(s, p, t);
  if (o.on) p.street.show(t, o.on);
  p.pane.mesh.visible = Boolean(o.glass);
  return p;
};
/** The same street with nothing of your house in front. He stands there like at the moment you first saw him. */
const LIT = [1, 1, 1, 1, 1];
const FIRST = 10.5;
const alone = (s: Stage, t: number) => {
  const p = view(s, FIRST, {on: LIT});
  p.street.show(t, LIT);
  s.room.group.visible = false;
};
/** Low on the wet road, twenty metres from him. */
const road = (k: number): Cam => ({pos: v(lerp(-46, -49.5, k), G + 0.5, Z0 + 0.3), look: FAR.clone().add(v(0, 1.5, 0)), fov: 17, focus: 19, blur: 10, shake: 0.5});
/** The clock with you behind it: the film starts here and ends here. */
const CLOCK_AT = v(0.06, 0.563, 1.9);
const bedside = (t: number, k = 0): Cam => ({pos: v(0.62, 0.69, 2.06).add(rattle(t, 0.003)), look: mix(v(-0.1, 0.67, 1.86), v(-0.56, 0.78, 1.62), k), fov: lerp(37, 23, k), focus: mix(CLOCK_AT, v(-0.55, 0.8, 1.6), ss(0.2, 0.8, k)), blur: 26, shake: 0.3});
const dresser = (s: Stage) => {
  s.room.clock.rotation.y = 1.24;
  s.room.glass.position.set(0.155, 0.52, -0.1);
};
const asleep = (p: Set, t: number) => lie(p, {up: 0.36, to: v(0.9, 0.72, 1.75), crown: v(-0.1, 0.55, 0.85), eyes: {open: 0.03 + 0.06 * Math.max(0, n1(t * 9, 4))}});
/** From behind the bed: you in front, the open door at your back. */
const behind = (k: number): Cam => {
  const pos = v(-1.6, 1.1, lerp(2.85, 2.72, k));
  return {pos, look: pos.clone().add(v(0.545, -0.05, -0.839)), fov: lerp(40, 37, k), focus: v(-0.69, 0.99, 1.58), blur: 15, shake: 0.5};
};
const fromBehind = (s: Stage, t: number, door: number, o: Night = {}) => {
  const p = night(s, t, {amb: 0.13, door, hall: 1.2, ...o});
  s.room.south.visible = s.room.headboard.visible = false;
  p.walk(t, ROOM.slice(0, 2));
  return p;
};
/** You at the window, hands on the glass. */
const atWindow = (p: Set, t: number, o: {z?: number; to?: V3; eyes?: Partial<Eyes>; rise?: number} = {}) => {
  const z = o.z ?? -0.06;
  const hand = (k: number): Hand => ({world: true, to: [-1.955, 1.0, z + k * 0.185], dir: [-0.15, 1, 0], palm: [-1, 0, 0], curl: 0.06, spread: 0.25, pole: [0, -1, 0.4 * k]});
  const q: Pose = {at: [-1.5, 0, z], yaw: -Math.PI / 2, hip: [0, 0.6 * (o.rise ?? 1), -0.12], lean: 0.25, curve: 0.3, foot: [[0.12, 0, 0.16], [-0.12, 0, -0.26]], L: hand(1), R: hand(-1), eyes: {...FEAR, size: 0.17, ...o.eyes}};
  q.head = toward(p.you, q, o.to ?? v(-12, 0.7, -0.9), v(0, 1, 0.04 * n1(t * 0.8, 3)));
  p.you.pose(q);
};
/** No shadows: the bars of the window would cut your face in half. */
const streetlight = (s: Stage, power: number) => s.spot({from: v(-8, 2.9, 3.2), to: v(-1.7, 1.24, -0.06), color: LAMP, power, angle: 0.13, soft: 0.7, shadow: false});

/** Where his feet were: down the hall to your door (in seconds of film), then across your room to the bed. */
const HALL: Print[] = steps.map((t0, i) => ({at: v(1 + (i % 2 ? 0.12 : -0.1), 0.004, -5.9 + i * 0.6), yaw: 0.04 - 0.08 * (i % 2), t0: film(t0), left: i % 2 === 1}));
const ROOM: Print[] = [
  {at: v(0.93, 0.019, -1.55), yaw: -0.2, t0: 26, left: false},
  {at: v(0.95, 0.019, -0.85), yaw: -0.24, t0: 26.3, left: true},
  {at: v(0.62, 0.004, -0.2), yaw: -0.3, t0: rug[0], left: false},
  {at: v(0.58, 0.004, 0.42), yaw: -0.45, t0: rug[1], left: true},
  {at: v(0.3, 0.004, 0.86), yaw: -1.5, t0: rug[2], left: false},
  {at: v(0.31, 0.004, 1.12), yaw: -1.62, t0: rug[2] + 0.12, left: true},
];

/** Your hall, from your door. */
const hall = (t: number, s: Stage) => {
  const p = set(s);
  s.room.runner.visible = false;
  s.room.farDoor.rotation.y = -1.95;
  s.room.farGlow.color.set('#6d93d6').multiplyScalar(0.12);
  s.ambient('#5f7ba6', '#0b0e14', 0.07);
  s.spot({from: v(1.0, 2.1, -10.3), to: v(1.0, 0.1, -3.6), color: '#9fc0f5', power: 72, angle: 0.3, soft: 0.6, beam: 0.05, radius: 4, bias: 0.03});
  p.walk(film(t), HALL, 0);
  return {exposure: 1.25, vignette: 0.5};
};

/** Him behind you, bent over your bed. `glow` is the phone, without it only the red clock is left.
 *  `low` is how far he has come down: 1 over you, 2 a hand's breadth from your face. `turn` 1 looks at you, 0 at the camera. */
const overYou = (s: Stage, t: number, glow: number, low: number, turn = 0, down = 0.3) => {
  const p = night(s, t, {amb: 0.06, moon: 0, door: 1, hall: 0, red: 1.3});
  s.room.clock.rotation.y = -1.82;
  s.room.glass.visible = false;
  const near = Math.max(0, low - 1);
  const face = mix(v(-0.33, lerp(1.45, 1.39, Math.min(1, low)), 1.45), v(-0.5, 1.13, 1.58), near);
  if (glow) s.spot({from: v(-0.98, 0.84, 1.2), to: v(-0.34, 1.32, 1.46), color: SCREEN, power: 15 * glow, angle: 0.95, soft: 0.9, near: 0.02, radius: 3.2, bias: 0.02});
  else {
    // one narrow light for his face, a weak one for yours
    s.spot({from: v(-1.02, 0.78, 1.24), to: face, color: CLOCK, power: lerp(6, 4, near), angle: 0.42, soft: 1, near: 0.1, radius: 3.2, bias: 0.02});
    s.spot({from: v(-1.2, 0.7, 1.9), to: v(-0.55, 0.98, 1.68), color: CLOCK, power: 0.8, angle: 0.95, soft: 1, shadow: false});
  }
  write(s, p, t, {glow, down: down * eout(off, off + 0.5, t), eyes: {...FEAR, size: 0.28, open: glow ? 1.12 * blink(t, 59.1) : 0.03}});
  p.shield.visible = true; // the lamp for him is far too much for a face this close: yours has its own
  if (glow) p.lying.skin.color.multiplyScalar(0.15);
  else p.lying.shade(0.5);
  over(p, t, face, {head: [0.5 * turn, lerp(0.34, 0.24, near) + 0.14 * turn, 0.05 + 0.1 * near + 0.05 * n1(t * 0.3, 8)], look: mix(v(-1.7, 0.86, 1.45), v(-0.66, 0.8, 1.76), turn), pupils: 1});
  return {exposure: 1.2, vignette: 0.5};
};
const WINDOW_SIDE = v(-1.88, 0.84, 1.38);
/** Low beside your pillow. */
const PILLOW_SIDE = v(-1.75, 0.72, 1.55);
/** His left hand hangs right above your blanket. */
const REACH: Hand = {world: true, to: [-0.24, 1.0, 1.4], dir: [-0.3, -1, 0.05], palm: [1, -0.3, 0.1], pole: [0.4, 0.2, 1]};
/** The way the light goes up him: his fingers, his sleeve, his coat, his face. */
const WAY: [number, V3][] = [[0, v(-0.3, 0.86, 1.4)], [0.35, v(-0.24, 1.02, 1.42)], [0.6, v(-0.14, 1.16, 1.4)], [1, v(-0.3, 1.39, 1.43)]];
const UP = (k: number) => {
  const i = Math.max(1, WAY.findIndex(([x]) => k <= x));
  const [[a, x], [b, y]] = [WAY[i - 1], WAY[i]];
  return mix(x, y, ss(a, b, k));
};

// ---------------------------------------------------------------- shots

/** Cuts in the middle of a whistle, in seconds of film: to the glass, to his head, down to the floor of the hall. */
const [GLASS, TILT, FLOOR] = [W1 + 1.7, W2 + 1.5, W3 + 1.1];

export const SHOTS: Shot[] = [
  {
    // 3:13. Then 3:14.
    t0: 0,
    cam: (t) => bedside(t, 0.12 * ss(0, flip, t) + 0.88 * ss(flip + 0.1, 1.15, t)),
    set: (t, s) => {
      const p = night(s, t, {amb: 0.22, moon: 1.8});
      dresser(s);
      s.room.glass.position.add(rattle(t, 0.0012));
      s.room.ripple(0.0024 * Math.min(1.3, shake(t)), film(t) * 34);
      asleep(p, t);
      return {exposure: 1.35, vignette: 0.45};
    },
  },
  {
    // You wake up.
    t0: 1.15,
    cam: (t, s) => {
      const w = eout(at('wake') + 0.05, at('wake') + 0.25, t, 4);
      const c = s.inFront(set(s).lying, lerp(0.92, 0.8, ss(1.15, 2.2, t)), 0.1, -0.06);
      return {pos: c.pos.add(rattle(t, 0.004)), look: c.look.add(v(0, 0.02, 0.03)), fov: lerp(33, 27, w), blur: 16, roll: -0.25 + 0.02 * jolt(t, [at('wake') + 0.05]), shake: 0.5};
    },
    set: (t, s) => {
      const p = night(s, t, {amb: 0.16, moon: 1.6});
      const open = eout(at('wake') + 0.05, at('wake') + 0.17, t, 2);
      const q = n1(t * 23, 5) * 0.012;
      lie(p, {up: 0.36, to: v(0.9, 0.72 + q, 1.75 + q), crown: v(-0.1, 0.55, 0.85), eyes: {...FEAR, open: lerp(0.03 + 0.07 * Math.max(0, n1(t * 12, 4)), 1.18, open), x: 0.2 * n1(t * 7, 6) * open}});
      s.spot({from: v(0.15, 0.78, 1.5), to: v(-0.63, 0.78, 1.62), color: CLOCK, power: 0.28, angle: 0.5, soft: 1, radius: 3.2, bias: 0.03});
      return {exposure: 1.3, vignette: 0.55};
    },
  },
  {
    // You sit up and listen. Then he whistles, and your hands fly to your ears.
    t0: 3.1,
    enter: 'push',
    cam: (t) => {
      const x = film(t);
      const k = ss(3.1, GLASS + 0.3, x);
      return {pos: v(lerp(-0.3, -0.42, k), 1.2, lerp(0.18, 0.34, k)).add(rattle(t, 0.008)), look: v(-0.6, 1.1, 1.45), fov: lerp(42, 39, eout(W1, W1 + 0.25, x)), focus: v(-0.63, 1.1, 1.35), blur: 13, shake: 0.7, roll: 0.03 * jolt(x, [W1])};
    },
    set: (t, s) => {
      const x = film(t);
      const up = eout(3.0, 3.35, t);
      const hurt = eout(W1 + 0.04, W1 + 0.3, x);
      const p = night(s, t, {amb: 0.16, moon: 0});
      const q = rattle(t, 0.012);
      const o: Bed = {up: lerp(0.5, 1.3, up), to: v(-0.75, 1.0 - 0.15 * hurt + q.x, -0.6), crown: v(0.1 * q.y, 1, 0), eyes: {...FEAR, size: lerp(0.15, 0.1, hurt), open: lerp(1.17, 0.05, eout(W1 + 0.02, W1 + 0.14, x) * (1 - eout(W1 + 0.42, W1 + 0.62, x)))}};
      lie(p, o);
      const hand = (k: number): Hand => {
        const go = (a: V3, b: V3) => mix(a, b, hurt).toArray() as P3;
        return {world: true, to: go(v(-0.63 - k * 0.17, 0.8, 1.22), p.lying.head.localToWorld(v(k * 0.168, -0.055 + q.y, 0))), dir: go(v(0, 0.1, -1), v(-k * 0.12, 1, 0.1)), palm: go(v(0, -1, 0), v(k, 0, 0)), curl: lerp(0.4, 0.12, hurt), pole: [-k, -0.3, -0.4]};
      };
      lie(p, {...o, L: hand(1), R: hand(-1)});
      lamplight(s, v(-0.63, 1.12, 1.42), 90);
      return {exposure: 1.25, vignette: 0.5};
    },
  },
  {
    // So loud that the water jumps.
    t0: story(GLASS),
    cam: (t) => ({pos: v(lerp(0.6, 0.5, ss(GLASS, film(6.3), film(t))), 0.8, 1.55).add(rattle(t, 0.002)), look: v(0.26, 0.585, 1.84), fov: 25, focus: v(0.28, 0.6, 1.82), blur: 24, shake: 0.3, roll: 0.02}),
    set: (t, s) => {
      night(s, t, {amb: 0.16});
      s.room.clock.rotation.y = 2.35;
      s.room.clock.position.set(-0.09, 0.52, 0.115);
      const creep = ss(GLASS, W1 + 3.3, film(t));
      s.room.glass.position.set(0.1 + 0.02 * creep, 0.52, -0.08 - 0.05 * creep).add(rattle(t, 0.0014));
      s.room.ripple(0.0034 * Math.min(1.3, shake(t) + 0.3), film(t) * 34);
      s.spot({from: v(-0.3, 1.2, 1.2), to: v(0.26, 0.58, 1.84), color: SCREEN, power: 0.6, angle: 0.5, soft: 1, radius: 6});
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // The glass cracks.
    t0: 6.3,
    enter: 'whipL',
    cam: (t) => {
      const k = eout(crack, crack + 0.5, t, 2);
      return {pos: v(lerp(0.3, -0.5, k), 1.5, lerp(-0.2, -0.22, k)).add(rattle(t, 0.012)), look: v(-2.05, lerp(1.45, 1.56, k), lerp(-0.34, -0.24, k)), fov: lerp(48, 44, k), focus: 30, blur: 4, shake: 0.8, roll: 0.02 * jolt(t, [crack, shakes[1][0]])};
    },
    set: (t, s) => {
      const p = night(s, t, {amb: 0.2, moon: 0, street: true});
      p.pane.show(t, {shake: shake(t), crack: 0.34 * eout(crack, crack + 0.16, t) + 0.3 * eout(shakes[1][0], shakes[1][0] + 0.15, t), lit: 0.9});
      return {exposure: 1.2, vignette: 0.5};
    },
  },
  {
    // You look outside.
    t0: 7.72,
    cam: (t) => ({pos: v(lerp(-4.1, -3.55, ss(7.72, 9.1, t)), 1.34, lerp(-0.75, -0.6, ss(7.72, 9.1, t))), look: v(-2.04, 1.36, -0.16), fov: 35, focus: v(-1.8, 1.24, -0.06), blur: 7, shake: 0.5}),
    set: (t, s) => {
      const p = night(s, t, {amb: 0.16, moon: 0, street: true});
      p.pane.show(t, {shake: shake(t), crack: 0.64, lit: 0.4, breath: [0.27, 0.13, 0.12, ss(8.0, 8.9, t)]});
      atWindow(p, t, {rise: lerp(0.75, 1, eout(7.72, 8.15, t)), eyes: {x: -0.25 * ss(8.2, 8.4, t), y: 0.05}});
      streetlight(s, 75);
      return {exposure: 1.15, vignette: 0.55};
    },
  },
  {
    // The end of the street.
    t0: 9.1,
    enter: 'push',
    cam: (t) => outside(t, lerp(46, 30, ss(9.1, 10.5, t)), lerp(3, 1.6, ss(9.1, 10.5, t))),
    set: (t, s) => {
      view(s, t, {glass: true});
      return {exposure: 1.2, vignette: 0.45};
    },
  },
  {
    // There's a man.
    t0: 10.5,
    cam: (t) => outside(t, lerp(17, 13, eout(10.5, 11.6, t, 2)), 1.9),
    set: (t, s) => {
      view(s, t);
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // A hat.
    t0: 11.66,
    enter: 'push',
    cam: (t) => outside(t, 6.4 - 0.5 * ss(11.66, 12.6, t), 1.98, {shake: 0.05}),
    set: (t, s) => {
      view(s, t);
      return {exposure: 1.4, vignette: 0.5};
    },
  },
  {
    // A sack.
    t0: 12.62,
    cam: (t) => {
      const k = eout(12.62, 12.95, t);
      return outside(t, 4.6 - 0.5 * ss(12.62, 13.6, t), 1, {shake: 0.04, look: FAR.clone().add(v(0, lerp(1.5, 0.72, k), 0.16 * k))});
    },
    set: (t, s) => {
      view(s, t);
      return {exposure: 1.4, vignette: 0.5};
    },
  },
  {
    // He isn't moving. He only whistles.
    t0: 13.68,
    cam: (t) => road(ss(film(13.4), TILT + 0.4, film(t))),
    set: (t, s) => {
      view(s, t);
      s.room.group.visible = false;
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // The last note falls, and his head sinks with it.
    t0: story(TILT),
    cam: (t) => ({...road(1), fov: lerp(8.5, 7.2, ss(TILT, film(15.25), film(t))), look: FAR.clone().add(v(0, 1.75, 0))}),
    set: (t, s) => {
      view(s, t);
      s.room.group.visible = false;
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // So far away: your window, seen from where he stands.
    t0: 15.25,
    enter: 'whipR',
    cam: (t) => ({pos: FAR.clone().add(v(-8.5, lerp(2.0, 2.1, ss(15.25, 17.05, t)), lerp(-1.1, -0.9, ss(15.25, 17.05, t)))), look: v(-2, 1.0, Z0 + 0.6), fov: lerp(15, 13, ss(15.25, 17.05, t)), focus: 60, blur: 7, shake: 0.35}),
    set: (t, s) => {
      const p = night(s, t, {amb: 0.16, moon: 0, street: true});
      atWindow(p, t);
      faraway(s, p, t);
      streetlight(s, 160);
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // How can it be this loud?
    t0: 17.05,
    cam: (t, s) => {
      const c = s.inFront(set(s).you, lerp(0.95, 0.74, ss(17.05, 18.95, t)), 0.18, 0.02);
      return {pos: c.pos.add(rattle(t, 0.002)), look: c.look, fov: lerp(27, 23, ss(17.05, 18.95, t)), blur: 9, shake: 0.5, roll: 0.03};
    },
    set: (t, s) => {
      const p = night(s, t, {amb: 0.14, moon: 0, street: true});
      p.pane.show(t, {shake: shake(t), crack: 0.64, lit: 0.3, breath: [0.27, 0.08, 0.1, 1]});
      atWindow(p, t, {eyes: {size: 0.15 + 0.02 * n1(t * 13, 8), open: 1.18 * blink(t, 17.9), x: 0.12 * n1(t * 5, 9)}});
      streetlight(s, 75);
      return {exposure: 1.2, vignette: 0.55};
    },
  },
  {
    // Under the blanket.
    t0: 18.95,
    enter: 'whipL',
    cam: (t) => {
      const k = ss(18.95, 20.85, t);
      return {pos: v(lerp(0.02, -0.2, k), lerp(1.42, 1.26, k), lerp(0.66, 0.9, k)), look: v(-0.62, 0.8, 1.52), fov: lerp(42, 37, k), focus: v(-0.62, 0.84, 1.55), blur: 16, roll: 0.05, shake: 0.6};
    },
    set: (t, s) => {
      const pull = ss(19.55, 20.15, t);
      const q = n1(t * 17, 5) * 0.006;
      const p = night(s, t, {amb: 0.2, duvet: 'lie', pull, moon: 0});
      const hand = (k: number): Hand => ({world: true, to: [-0.62 + k * 0.13, 0.83 + q, lerp(1.33, 1.56, pull)], dir: [0, 0.2, 1], palm: [0, -1, 0], curl: 0.9, pole: [k * 0.8, 0, -0.3]});
      lie(p, {up: lerp(0.5, 0.2, ss(18.95, 19.9, t)), to: v(0.5, 1.3 + q, -0.6), crown: v(0, 0.8, 0.6), L: hand(-1), R: hand(1), eyes: {...FEAR, x: 0.3 * n1(t * 3, 2)}});
      s.spot({from: v(-1.5, 2.1, 0.1), to: v(-0.6, 0.75, 1.35), color: MOON, power: 7, angle: 0.5, soft: 0.9, radius: 3.2, bias: 0.03});
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // You wait.
    t0: 20.85,
    cam: (t, s) => {
      const c = s.inFront(set(s).lying, lerp(0.56, 0.5, ss(20.85, 22.1, t)), -0.2, -0.12);
      return {pos: c.pos, look: c.look, fov: 44, blur: 12, roll: 0.06, shake: 0.6};
    },
    set: (t, s) => {
      const p = set(s);
      const q = n1(t * 15, 5) * 0.004;
      s.room.group.visible = false;
      p.tent.visible = true;
      p.tent.position.set(-0.63, 0.9, 1.36);
      p.tent.scale.setScalar(1.05 + 0.01 * Math.sin(t * 7));
      const look = Math.sin(t * 1.9) > 0 ? 0.75 : -0.55;
      lie(p, {up: 0.5, to: v(-0.5 + q, 1.05, 0.6), crown: v(0, 1, 0.4), eyes: {...FEAR, size: 0.17, x: look, y: 0.15, open: 1.12 * blink(t, 21.45)}});
      s.spot({from: v(-0.05, 1.2, 0.95), to: v(-0.62, 0.9, 1.55), color: MOON, power: 0.7, angle: 0.9, soft: 1, radius: 3.2, near: 0.1, bias: 0.03});
      s.ambient('#6d86b8', '#1b2336', 0.2);
      s.point({at: v(-0.5, 1.14, 1.1), color: MOON, power: 0.12});
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // The lamps go out, one after the other, toward your house.
    t0: 22.05,
    cam: (t) => ({pos: v(-2.4, 1.9, -0.2), look: v(-30, lerp(-0.6, -1.4, ss(22.05, 23.6, t)), -0.5), fov: lerp(40, 46, ss(22.05, 23.6, t)), focus: 30, blur: 6, shake: 0.3}),
    set: (t, s) => {
      const p = view(s, t);
      s.room.group.visible = false;
      if (t > lamps[4]) p.him.f.group.visible = p.him.sack.visible = false;
      return {exposure: 1.3, vignette: 0.45};
    },
  },
  {
    // Wet feet in your hall.
    t0: 23.62,
    cam: (t) => {
      const k = ss(film(23.62), FLOOR, film(t));
      return {pos: v(0.98, lerp(0.66, 0.5, k), lerp(-2.42, -2.55, k)), look: v(1.0, 0.1, -4.4), fov: 48, focus: lerp(3, 1.9, k), blur: 13, shake: 0.5};
    },
    set: hall,
  },
  {
    // One step for every note, right up to your door.
    t0: story(FLOOR),
    cam: (t) => {
      const k = ss(FLOOR, film(25.36), film(t));
      return {pos: v(1.03, lerp(0.46, 0.38, k), -2.34), look: v(1.05, 0, lerp(-3.15, -3.0, k)), fov: 50, focus: lerp(1.25, 0.72, ss(W3 + 2, W3 + 2.4, film(t))), blur: 13, shake: 0.5};
    },
    set: hall,
  },
  {
    // And your door.
    t0: 25.36,
    cam: (t) => ({pos: v(lerp(-1.25, -1.1, ss(25.36, 26.7, t)), 1.18, 2.0), look: v(0.45, 0.82, -1.4), fov: 47, focus: v(0.9, 1, -2.2), blur: 12, shake: 0.5}),
    set: (t, s) => {
      night(s, t, {amb: 0.2, duvet: 'lie', pull: 1, door: 0.72 * ss(opens, opens + 1.15, t), hall: 1.3, moon: 1.8});
      return {exposure: 1.25, vignette: 0.5};
    },
  },
  {
    // You can breathe again.
    t0: 26.68,
    cam: (t) => behind(ss(26.68, 28.4, t)),
    set: (t, s) => {
      const p = fromBehind(s, t, 0.72, {moon: 0});
      const sigh = ss(27.0, 27.9, t);
      lie(p, {up: lerp(0.8, 0.7, sigh), to: v(-1.9, lerp(1.35, 1.12, sigh), 1.95), crown: v(0, 1, 0.1), eyes: {size: lerp(0.18, 0.32, sigh), open: lerp(1.1, 0.5, sigh)}});
      s.spot({from: v(-1.95, 1.9, 1.7), to: v(-0.63, 1.0, 1.58), color: MOON, power: 2.2, angle: 0.5, soft: 1, radius: 3.2, bias: 0.03});
      return {exposure: 1.25, vignette: 0.5};
    },
  },
  {
    // You text your grandma.
    t0: 28.4,
    cam: (t, s) => {
      const c = s.inFront(set(s).lying, lerp(0.98, 0.9, ss(28.4, 29.75, t)), 0.3, 0.03);
      return {pos: c.pos, look: c.look.add(v(0, -0.045, -0.01)), fov: 31, focus: 0.8, blur: 12, shake: 0.5, roll: -0.03};
    },
    set: (t, s) => {
      const p = night(s, t, {amb: 0.12, moon: 0});
      write(s, p, t, {glow: ss(28.42, 28.55, t), eyes: {open: blink(t, 29.2)}});
      return {exposure: 1.25, vignette: 0.5};
    },
  },
  read(29.75, 31.55, 47, 45),
  // 3:16. Delivered. Seen.
  read(31.55, 33.4, 41, 38, {enter: 'push', bumps: [seen]}),
  // She answers.
  read(33.42, 34.45, 43, 41),
  {
    t0: 34.45,
    cam: (t) => behind(ss(34.45, 35.5, t)),
    set: (t, s) => {
      write(s, fromBehind(s, t, 0.72, {moon: 0}), t, {at: LAP, eyes: {open: 1.05, size: 0.24}});
      return {exposure: 1.25, vignette: 0.5};
    },
  },
  // Did he have a sack?
  read(35.48, 37.1, 42, 39, {enter: 'push'}),
  {
    // Yes. What's in it?
    t0: 37.08,
    cam: (t) => ({...behind(1), fov: lerp(36, 33, ss(37.08, 38.5, t)), focus: mix(v(-0.69, 0.99, 1.58), v(0.95, 1, -2.2), ss(37.5, 37.9, t))}),
    set: (t, s) => {
      write(s, fromBehind(s, t, 0.72 + 0.28 * ss(37.6, 38.5, t), {hall: 1.3, moon: 0}), t, {at: LAP, eyes: {...FEAR, size: 0.2}});
      return {exposure: 1.25, vignette: 0.5};
    },
  },
  // His father.
  read(38.5, 40.6, 42, 37),
  {
    // El Silbón.
    t0: 40.64,
    enter: 'push',
    cam: (t) => road(0.4 + 0.3 * ss(40.64, 42.2, t)),
    set: (t, s) => {
      alone(s, t);
      return {exposure: 1.3, sat: 0.75, vignette: 0.6};
    },
  },
  {
    // The whistler.
    t0: 42.16,
    cam: (t) => ({...road(1), fov: lerp(8.5, 7, ss(42.16, 43.4, t)), look: FAR.clone().add(v(0, 1.75, 0))}),
    set: (t, s) => {
      alone(s, t);
      return {exposure: 1.3, sat: 0.75, vignette: 0.6};
    },
  },
  // Rule 1.
  read(43.42, 44.75, 42, 39.5),
  {
    t0: 44.74,
    enter: 'whipR',
    cam: (t) => outside(20, lerp(14, 11.5, ss(44.74, 46.3, t)), 1.9),
    set: (t, s) => {
      view(s, FIRST, {on: LIT}).street.show(t, LIT);
      return {exposure: 1.3, sat: 0.75, vignette: 0.6};
    },
  },
  // Rule 2.
  read(46.3, 47.55, 42, 39.5, {enter: 'whipL'}),
  {
    // Wet feet, right up to your bed.
    t0: 47.52,
    cam: (t) => ({pos: v(lerp(0.66, 0.6, ss(47.52, 48.75, t)), lerp(0.5, 0.42, ss(47.52, 48.75, t)), 1.66), look: v(0.42, 0.0, 0.5), fov: 54, focus: lerp(1.5, 0.95, ss(47.9, 48.4, t)), blur: 12, shake: 0.5}),
    set: (t, s) => {
      const p = night(s, t, {amb: 0.13, door: 1, hall: 1.6, moon: 0});
      p.walk(t, ROOM);
      s.spot({from: v(-1.1, 1.35, 0.5), to: v(0.42, 0, 0.5), color: SCREEN, power: 4, angle: 0.6, soft: 1, radius: 4});
      return {exposure: 1.25, vignette: 0.5};
    },
  },
  {
    // It is quiet.
    t0: 48.72,
    cam: (t, s) => {
      const k = ss(48.72, 50.85, t);
      const c = s.inFront(set(s).lying, lerp(0.95, 0.78, k), 0.25, 0.02);
      return {pos: c.pos, look: c.look, fov: lerp(27, 23, k), blur: 12, shake: 0.35};
    },
    set: (t, s) => {
      const p = night(s, t, {amb: 0.1, moon: 0});
      const side = ss(49.35, 49.5, t);
      write(s, p, t, {at: v(-1.0, 0.66, 1.4), eyes: {...FEAR, x: 0.85 * side, y: 0.25 * side, open: 1.15 * blink(t, 49.1)}});
      return {exposure: 1.2, vignette: 0.6};
    },
  },
  // Water, from above you.
  read(50.84, 51.75, 39, 37, {bumps: drops}),
  {
    // The light goes up him.
    t0: light,
    cam: (t) => {
      const k = ss(light + 0.35, eyes - 0.1, t);
      return {pos: v(-0.74, 0.98, 1.6), look: UP(k), fov: lerp(50, 44, k), focus: UP(k), blur: 9, shake: 0.5};
    },
    set: (t, s) => {
      const p = night(s, t, {amb: 0.05, moon: 0, door: 1, hall: 0, red: 0.6});
      const k = ss(light + 0.15, eyes - 0.25, t);
      over(p, t, v(-0.32, 1.36, 1.44), {L: REACH, head: [0, 0.34, 0.05 + 0.13 * ss(eyes + 0.05, eyes + 0.65, t)], look: v(-0.74, 0.98, 1.6), pupils: ss(eyes, eyes + 0.45, t)});
      s.spot({from: v(-0.82, 0.84, 1.42), to: UP(k), color: SCREEN, power: lerp(4.6, 4, k), angle: lerp(0.5, 0.85, k), soft: 1, near: 0.02, radius: 3.2, bias: 0.02});
      return {exposure: 1.15, vignette: 0.6};
    },
  },
  // Don't let him know you're awake.
  read(55.95, 58.2, 41, 37),
  {
    // Your phone has been glowing this whole time.
    t0: 58.2,
    cam: (t) => {
      const k = ss(58.35, 60.6, t);
      return {pos: WINDOW_SIDE, look: mix(v(-1.0, 0.78, 1.36), v(-0.4, 1.06, 1.46), k), fov: lerp(17, 45, k), focus: lerp(0.9, 1.25, k), blur: lerp(5, 3, k), shake: 0.4};
    },
    set: (t, s) => overYou(s, t, t < off ? 1 : 0, ss(59.2, 61.7, t)),
  },
  {
    // Pretend you're asleep.
    t0: 62.46,
    cam: (t) => {
      const k = ss(62.46, 65.8, t);
      return {pos: PILLOW_SIDE, look: v(-0.5, lerp(1.01, 0.97, k), 1.68), fov: lerp(43, 37, k), focus: 1.25, blur: 5, shake: 0.35};
    },
    set: (t, s) => overYou(s, t, 0, lerp(1.45, 2, ss(62.5, 65.7, t)), ss(63.6, 65.4, t), 1),
  },
  {
    // Or run.
    t0: 65.86,
    enter: 'whipR',
    cam: (t) => {
      const k = ss(65.86, 68.3, t);
      return {pos: v(lerp(-0.5, -0.1, k), lerp(1.0, 1.1, k), lerp(1.5, 0.9, k)), look: v(0.98, 0.95, -2.3), fov: lerp(46, 38, k), focus: 3.6, blur: 10, shake: 1.2};
    },
    set: (t, s) => {
      const p = night(s, t, {amb: 0.1, moon: 0, door: 1, hall: 1.8});
      p.walk(t, ROOM);
      return {exposure: 1.25, vignette: 0.55};
    },
  },
  {
    // A or B. He turns to you, the viewer. At the very end the clock is the first picture again.
    t0: ask - 0.06,
    cam: (t) => (t < LOOP ? {pos: PILLOW_SIDE, look: v(-0.5, 1.11, 1.58), fov: lerp(37, 31, ss(ask, LOOP, t)), focus: 1.3, blur: 5, shake: 0.35} : bedside(t)),
    set: (t, s) => {
      if (t < LOOP) return overYou(s, t, 0, 1.9, 1 - ss(69.3, 70.5, t), 1);
      dresser(s);
      asleep(night(s, t, {amb: 0.22, moon: 1.8}), t);
      return {exposure: 1.35, vignette: 0.45};
    },
  },
];

/** Cover picture. */
export const COVER: Shot = {
  t0: 0,
  cam: () => ({pos: WINDOW_SIDE, look: v(-0.4, 1.23, 1.46), fov: 50, focus: 1.2, blur: 2.5, shake: 0}),
  set: (_, s) => overYou(s, 58, 1, 1),
};
