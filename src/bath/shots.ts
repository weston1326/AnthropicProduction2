import {jolt} from '../flight/shots';
import {gaze} from '../night2/shots';
import type {Eyes, Figure, Hand, Pose} from '../three/figure';
import {blink, FEAR, inHand} from '../three/shots';
import type {Cam, Shot, Stage} from '../three/stage';
import {clamp, eout, hit, lerp, mix, n1, ss, v, V3} from '../three/util';
import {LAMP} from './bath';
import type {Act} from './her';
import type {Shine} from './pane';
import {STONE} from './river';
import {chat, dots, locked} from './screens';
import {set, type Set} from './set';
import {ask, at, buzz, dies, END, hush, jaw, knocks, lift, lock, LOOP, opens, quiet, rise, slap, sob, tap} from './timeline';

type P3 = [number, number, number];
const WARM = '#ffb265';
const FIRE = '#ff8a3a';
const PHONE = '#a9cbff';
const MOONLIGHT = '#b9d2ff';

// ---------------------------------------------------------------- the hall, with the door shut

interface Night extends Partial<Omit<Shine, 'her'>> {
  eye: V3;
  /** She is behind the glass. */
  her?: boolean;
  /** light of the glass on walls and floor */
  spill?: number;
  /** the candles in the hall: how much light they give, 0 leaves their lamp for the phone */
  altar?: number;
  amb?: number;
}
/** All light comes through the frosted glass, and from the candles on the altar until they go out. Leaves two spotlights and one point light. */
const night = (s: Stage, t: number, o: Night) => {
  const p = set(s);
  const {eye, her = true, spill = 1, altar = 1, amb = 0.06, ...shine} = o;
  s.room.group.visible = false;
  p.hall.group.visible = true;
  p.hall.door.rotation.y = p.hall.handle.rotation.z = 0;
  const lamp = o.lamp ?? v(0, 1.5, -2.6);
  const power = o.power ?? 1;
  p.hall.pane.shine(s, t, {...shine, lamp, her: her ? p.her : null});
  p.her.f.group.visible = her;
  const lit = p.hall.altar.candles.burn(t, eye, dies);
  s.spot({from: lamp, to: v(0, 0.5, 1.2), color: WARM, power: 16 * power * spill, angle: 0.5, radius: 5, soft: 0.4, beam: 0.35, near: 1.5}); // near: finer shadow depths, or it shines through the thin edges of the door
  s.point({at: v(0, 1.15, 0.45), color: '#ff9a4a', power: 0.5 * power * spill});
  if (altar) s.point({at: p.hall.altar.at, color: FIRE, power: 0.32 * altar * lit});
  s.ambient('#6f8fc4', '#141a26', amb);
  return p;
};

// ---------------------------------------------------------------- her, behind the glass

const SIT: Pose = {
  at: [0.27, 0, -0.42], yaw: -1.25, hip: [0, 0.5, 0], lean: 0.42, curve: 0.55, head: [0, 0.75, 0], foot: [[0.12, 0.02, -0.55], [-0.12, 0.02, -0.55]], knee: [0, 0, 1],
  L: {to: [0.045, 1.0, 0.56], dir: [-0.15, 0.95, -0.25], palm: [-0.1, 0.1, -1], pole: [0.6, -1, 0.1]},
  R: {to: [-0.045, 1.0, 0.56], dir: [0.15, 0.95, -0.25], palm: [0.1, 0.1, -1], pole: [-0.6, -1, 0.1]},
};
const SEATED = v(0, 1.5, -2.6); // the lamp that goes with it
/** On the edge of the tub, her head in her hands. She shakes with every sob; `up` 0..1 is her head coming up, `turn` is it turning to the door. */
const weep = (p: Set, t: number, up = 0, turn = 0) => {
  const {f} = p.her;
  const k = t < hush ? sob(t) : sob(hush - 0.08); // frozen in the middle of it
  const q = t < hush ? Math.sin(t * 31) * k : 0;
  f.pose(SIT);
  const rest = f.head.position.clone();
  const pose: Pose = {
    ...SIT,
    at: [lerp(0.27, 0.16, up), 0, -0.42],
    lean: lerp(0.42 + 0.06 * k + 0.013 * q, 0.05, up),
    curve: lerp(0.55 + 0.1 * k, 0.15, up),
    head: [1.25 * turn, lerp(0.75 + 0.07 * k + 0.03 * q, -0.02, up), 0.16 * turn],
  };
  f.pose(pose);
  const d = f.head.position.clone().sub(rest).multiplyScalar(1 - up);
  // her hands stay at her face, then sink into her lap
  const hand = (h: Hand, x: number): Hand => {
    const a = v(...h.to).add(d);
    const b = v(x * 0.16, 0.6, 0.3);
    const m = mix(a, b, ss(0, 0.8, up));
    const w = ss(0.1, 0.9, up);
    return {...h, to: m.toArray() as P3, dir: mix(v(...h.dir!), v(0, -0.35, 1), w).toArray() as P3, palm: mix(v(...h.palm!), v(0, -1, -0.3), w).toArray() as P3};
  };
  p.her.pose({...pose, L: hand(SIT.L!, 1), R: hand(SIT.R!, -1)}, {t, sway: t < hush ? 0.35 : 0.12, wind: v(0, 0, -0.1 * k)});
};
/** From the edge of the tub to her full height: up to where Mom would end, a moment of nothing, then the rest of her. */
const rising = (p: Set, t: number, bend = 0) => {
  const a = ss(rise, rise + 0.75, t);
  const b = ss(rise + 1.05, rise + 2.2, t);
  const k = 0.36 * a + 0.64 * b;
  p.her.pose(
    {at: [lerp(0.16, 0.03, a), 0, lerp(-0.42, -0.5, k)], yaw: lerp(-1.25, 0, ss(0, 0.9, a)), hip: [0, lerp(0.5, 1.2, k), 0], lean: 0.05 + 0.3 * bend, curve: 0.2 + 0.35 * bend, head: [1.25 * (1 - ss(0, 0.9, a)) + 0.06 * bend, 0.08 + 0.3 * bend, 0.16 + 0.2 * bend],
      L: {to: [0.27, lerp(0.62, 1.08, k), 0.1], dir: [0.05, -1, 0.1], palm: [-1, 0, 0.2]}, R: {to: [-0.27, lerp(0.62, 1.08, k), 0.1], dir: [-0.05, -1, 0.1], palm: [1, 0, 0.2]}},
    {t, sway: 0.5, hem: 0.02},
  );
};
const STANDING = v(0, 2.0, -2.6);
/** Too tall for the glass, so she bends down to look at you through it. `read` 0..1: she looks down at something in her hands. */
const loom = (p: Set, t: number, read = 0) => {
  const b = 0.02 * Math.sin(t * 0.9);
  const low = ss(0, 1, read);
  const hand = (k: number): Hand => ({to: [lerp(k * 0.26, k * 0.045, low), lerp(1.0, 1.3, low), lerp(0.12, 0.27, low)], dir: [-k * 0.25 * low, lerp(-1, 0.5, low), lerp(0.1, 0.35, low)], palm: [lerp(-k, -k * 0.4, low), 0.3 * low, lerp(0.2, -0.9, low)], pole: [k, -0.6, -0.5]});
  p.her.pose({at: [0.04 + b, 0, -0.5], yaw: 0, hip: [0, 1.09, -0.08], lean: 0.2, curve: 0.45, head: [0.05 + 2 * b, 0.28 + 0.34 * low, 0.24 - 0.1 * low], L: hand(1), R: hand(-1)}, {t, sway: 0.4});
};
/** Her phone, seen through frosted glass while she types. */
const typed = (t: number): [number, number, number, number] => [0.04, 1.46, 0.17, dots(t) ? 0.32 * (0.85 + 0.15 * n1(t * 9, 3)) : 0];
/** In front of the tub, one hand in the water, rocking to her own song. */
const bathing = (p: Set, t: number, still = 0) => {
  const a = Math.min(t, still || t) * ((Math.PI * 2) / 3.1);
  const up = still ? ss(still + 0.16, still + 0.52, t) : 0;
  p.her.pose(
    {at: [0.2, 0, -0.8], yaw: -1.25, hip: [0, 0.56, 0], lean: lerp(0.34 + 0.09 * Math.sin(a), 0.08, up), side: 0, curve: 0.5, head: [1.25 * up, lerp(0.55 + 0.07 * Math.sin(a + 0.6), 0.02, up), lerp(0.06 * Math.sin(a), 0.3, up)], foot: [[0.12, 0.02, -0.5], [-0.12, 0.02, -0.5]], knee: [0, 0, 1],
      L: {to: [0.05 + 0.05 * Math.sin(t * 1.9), 0.62, 0.55 + 0.05 * Math.cos(t * 1.9)], dir: [0, -0.8, 0.5], palm: [-0.3, -0.2, -1], pole: [0.5, -0.6, -0.5]}, R: {to: [-0.15, 0.6, 0.34], dir: [0, -0.4, 1], palm: [0, -1, -0.3], pole: [-0.8, -0.4, -0.5]}},
    {t, sway: 0.5},
  );
};

// ---------------------------------------------------------------- you

/** Head angles that make a figure look at a point. */
const toward = (f: Figure, p: Pose, to: V3, up: V3 = v(0, 1, 0)) => {
  f.pose(p);
  return gaze(f.group.quaternion, to.clone().sub(f.headWorld()), up);
};
const GLASS_EYES = v(0, 1.25, 0);
/** You in the hall, facing the door. */
const stand = (p: Set, t: number, o: {x?: number; z: number; turn?: number; to?: V3; eyes?: Partial<Eyes>; L?: Hand; R?: Hand; lean?: number; low?: number; foot?: [P3, P3]; tilt?: number}) => {
  const q: Pose = {at: [o.x ?? 0, 0, o.z], yaw: Math.PI + (o.turn ?? 0), hip: [0, 0.935 - (o.low ?? 0) + 0.003 * Math.sin(t * 2.4), 0], lean: o.lean ?? 0.05, curve: 0.35, L: o.L, R: o.R, foot: o.foot, eyes: {size: 0.26, ...o.eyes}};
  q.head = toward(p.you, q, o.to ?? GLASS_EYES, v(o.tilt ?? 0, 1, 0));
  p.you.pose(q);
};
/** You walk to the door. `steps`: when a foot lands and where (z), left and right in turn. */
const walk = (p: Set, t: number, x: number, z0: number, steps: [number, number][], o: {to?: V3; eyes?: Partial<Eyes>} = {}) => {
  const foot = (side: number) => {
    let from = z0;
    for (let i = side; i < steps.length; i += 2) {
      const [when, z] = steps[i];
      if (t < when) {
        const u = clamp((t - when + 0.46) / 0.46);
        return {z: lerp(from, z, u * u * (3 - 2 * u)), y: 0.055 * Math.sin(Math.PI * u)};
      }
      from = z;
    }
    return {z: from, y: 0};
  };
  const [l, r] = [foot(0), foot(1)];
  const z = (l.z + r.z) / 2;
  const swing = (r.z - l.z) * 0.42;
  stand(p, t, {x, z, low: 0.012 + 0.03 * Math.abs(l.z - r.z), to: o.to ?? v(0, 1.3, 0), eyes: {...FEAR, size: 0.24, ...o.eyes}, lean: 0.1, foot: [[0.07, l.y, z - l.z], [-0.07, r.y, z - r.z]], L: {to: [0.2, 0.86, 0.06 - swing]}, R: {to: [-0.2, 0.86, 0.06 + swing]}});
};
/** A phone in both hands, its screen toward the eyes that read it. */
const holding = (s: Stage, from: V3, to: V3): {L: Hand; R: Hand} => {
  const g = s.phone.group;
  g.visible = true;
  g.position.copy(from);
  g.lookAt(to);
  const [x, y, z] = [v(1, 0, 0), v(0, 1, 0), v(0, 0, 1)].map((a) => a.applyQuaternion(g.quaternion));
  const mixed = (a: number, b: number, c: number) => x.clone().multiplyScalar(a).addScaledVector(y, b).addScaledVector(z, c);
  const hand = (k: number): Hand => ({world: true, to: from.clone().add(mixed(k * 0.052, -0.085, -0.028)).toArray() as P3, dir: mixed(-k * 0.25, 0.95, 0.12).toArray() as P3, palm: mixed(-k * 0.35, 0.1, 1).toArray() as P3, curl: [0.5, 0.35, 0.35, 0.35, 0.4], pole: [-k * 0.8, -0.2, 0.1]});
  return {R: hand(1), L: hand(-1)};
};

// ---------------------------------------------------------------- your phone, and what is behind it

const EYE = v(0, 1.64, 2.25);
const down = (from: V3, pitch: number, side = 0) => from.clone().add(v(Math.tan(side), Math.sin(pitch), -Math.cos(pitch)));
/** You read the phone and see the door past it. `far` 0..1 takes your eyes from the phone to the door. */
const pov = (s: Stage, t: number, o: {d?: number; at?: number; read?: number; screen?: 'chat' | 'lock'; blue?: boolean; drop?: number} = {}) => {
  const p = set(s);
  loom(p, t, o.read ?? 0);
  night(s, t, {eye: EYE, lamp: STANDING, altar: 0, amb: 0.04, spill: 0.6, blue: o.blue ? typed(t) : undefined});
  inHand(s, t, null, EYE, down(EYE, o.at ?? -0.36), o.d ?? 0.185, o.drop ?? 0, PHONE);
  if (o.screen === 'lock') locked(s, t, p.face);
  else chat(s, t, p.face);
  return p;
};
const reading = (pitch: number, fov: number, far = 0, o: Partial<Cam> = {}, side = 0): Cam => ({pos: EYE, look: down(EYE, pitch, side), fov, focus: lerp(0.185, 2.25, far), blur: 30, shake: 0.14, ...o});

// ---------------------------------------------------------------- the river

const RIVER = {exposure: 1.25, vignette: 0.55};
/** She wades away from you. `turn` is her head coming round. */
const river = (s: Stage, t: number, o: {at: P3; yaw?: number; turn?: number; down?: number; wide?: number; hem?: number; train?: number; mist?: number; key?: number; weep?: number}) => {
  const p = set(s);
  s.room.group.visible = false;
  const k = o.weep ? Math.max(0, Math.sin(t * 2.3)) * o.weep : 0;
  const q = 0.012 * k * Math.sin(t * 31);
  const step = 0.02 * Math.sin(t * 3.4);
  p.her.pose(
    {at: [o.at[0] + step, o.at[1], o.at[2]], yaw: o.yaw ?? 3.05, lean: 0.07 + 0.05 * k + q, curve: 0.25 + 0.15 * k, head: [(o.turn ?? 0) + 0.05 * Math.sin(t * 0.8), (o.down ?? 0.28) + 0.1 * k, 0.08],
      L: {to: [0.3, 1.0, 0.1 + 2 * step], dir: [0.1, -1, 0.1], palm: [-1, 0, 0]}, R: {to: [-0.3, 0.98, 0.1 - 2 * step], dir: [-0.1, -1, 0.1], palm: [1, 0, 0]}},
    {t, hem: o.hem ?? -0.03, wide: o.wide ?? 0.3, train: o.train ?? 0.5, sway: 0.6, wind: v(0.06 + 0.04 * n1(t * 0.7, 2), 0, 0)},
  );
  const here = v(...o.at);
  p.river.show(t, {wade: here, mist: o.mist});
  s.spot({from: here.clone().add(v(-2.2, 5.2, -7)), to: here.clone().add(v(0, 1.2, 0)), color: MOONLIGHT, power: 150 * (o.key ?? 1), angle: 0.3, soft: 0.8, radius: 2, near: 1, bias: 0.03});
  s.ambient('#7fa0d8', '#0c1018', 0.14);
  return p;
};

// ---------------------------------------------------------------- the bathroom, with the door open

/** Behind the full tub. `up` 0 she looks into the water, 1 she looks at you. `offer` holds out a hand, `read` her phone. */
const atTub = (p: Set, t: number, o: {up?: number; offer?: number; read?: number; jaw?: number; head?: P3} = {}) => {
  const {up = 1, offer = 0, read = 0} = o;
  const c = Math.cos(t * 1.7) * (1 - offer);
  const q = Math.sin(t * 1.7) * (1 - offer);
  const wet = v(-0.2 + 0.045 * c, 0.52, -1.74 + 0.03 * q); // her hand in the water
  const out = mix(wet, v(-0.13, 0.98, -1.42), offer);
  const b = 0.008 * Math.sin(t * 1.3);
  const act: Act = {t, jaw: o.jaw ?? 0, hem: 0.02, sway: 0.25};
  const L: Hand = read
    ? {world: true, to: [0.07, 1.08, -1.84], dir: [-0.25, 0.75, 0.3], palm: [-0.2, 0.3, -1], pole: [0.6, -0.4, -0.8]}
    : {world: true, to: [0.27, 0.62, -1.9], dir: [0.1, -0.8, 0.6], palm: [0, -0.6, -0.8], pole: [0.6, -0.4, -0.8]};
  const R: Hand = read
    ? {world: true, to: [-0.06, 1.08, -1.84], dir: [0.25, 0.75, 0.3], palm: [0.2, 0.3, -1], pole: [-0.6, -0.4, -0.8]}
    : {world: true, to: out.toArray() as P3, dir: mix(v(0.1, -1, 0.35), v(0.12, -0.1, 1), offer).toArray() as P3, palm: mix(v(0.2, -0.3, -1), v(0.1, 1, 0.15), offer).toArray() as P3, pole: [-0.5, -0.5, -0.8]};
  p.her.pose(
    {at: [0.03, 0, -2.2], yaw: 0, hip: [0, 0.62, 0], lean: lerp(0.42, 0.3, up) + b, curve: 0.3, head: o.head ?? [lerp(0, 0.02, up), lerp(0.82, 0.07, up), lerp(0.02, 0.12, up)], foot: [[0.12, 0.02, -0.5], [-0.12, 0.02, -0.5]], knee: [0, 0, 1], L, R},
    act,
  );
  return offer > 0.02 ? undefined : v(wet.x, 0.5, wet.z + 0.02);
};
interface Inside {
  eye: V3;
  hand?: V3;
  /** your phone's light on her: how strong, how wide, and where it comes from */
  key?: number;
  cone?: number;
  from?: V3;
  /** the lamp behind her and the candles */
  lamp?: number;
  /** the same lamp on her hair */
  rim?: number;
  fire?: number;
  mist?: number;
  door?: number;
  points?: boolean;
}
const inside = (s: Stage, t: number, o: Inside) => {
  const p = set(s);
  const {lamp = 1, rim = lamp, fire = 1} = o;
  s.room.group.visible = false;
  p.hall.group.visible = true;
  p.hall.door.rotation.y = o.door ?? 1.5;
  p.her.f.group.visible = true;
  const lit = p.bath.show(t, o.eye, {hand: o.hand, mist: (o.mist ?? 0.8) * (0.3 + 0.7 * lamp), lamp}) * fire;
  p.hall.pane.shine(s, t, {lamp: v(0, 1.7, -2.6), power: 0.2 * lamp, leak: 0, mirror: 0, water: 2.4});
  // soft shadows: a hard one under her chin looks like a second mouth
  s.spot({from: o.from ?? o.eye.clone().add(v(-0.34, 0.34, 0.1)), to: v(0.02, 1.15, -2.1), color: '#c4d6ff', power: o.key ?? 4.5, angle: o.cone ?? 0.32, soft: 1, radius: 10, bias: 0.02});
  s.spot({from: LAMP.clone().add(v(0, 0.02, 0.1)), to: v(0, 0.7, -1.0), color: '#ffa552', power: 1.9 * rim, angle: 1.05, soft: 0.7, beam: 0.8, near: 0.1, radius: 2.4, bias: 0.03});
  s.spot({from: v(0.02, 0.66, -1.2), to: v(0.02, 1.35, -2.1), color: FIRE, power: 0.32 * lit, angle: 0.8, soft: 1, shadow: false});
  if (o.points !== false) {
    s.point({at: v(0, 0.78, -1.1), color: '#ff8f3c', power: 0.11 * lit});
    s.point({at: LAMP.clone().add(v(0, 0, 0.16)), color: '#ff8a38', power: 0.045 * lamp});
  }
  s.ambient('#7fa4d8', '#1a1a20', 0.03);
  return p;
};

// ---------------------------------------------------------------- shots

/** Away from the glass, down the dark hall, past your shoulder. The film also ends on its first picture. */
const away = (t: number): Cam => {
  const k = 0.3 * clamp(t / 3.7) + 0.7 * ss(0.1, 3.7, t);
  return {pos: v(lerp(0.0, -0.16, k), lerp(1.14, 1.5, k), lerp(1.62, 5.35, k)), look: v(0, lerp(1.1, 1.18, k), 0), fov: lerp(40, 43, k), focus: v(0, 1.15, 0), blur: 12, shake: lerp(0.3, 0.6, k)};
};
const opening = (t: number, s: Stage) => {
  const p = set(s);
  weep(p, t);
  night(s, t, {eye: away(t).pos, lamp: SEATED, size: 0.1, power: 0.95});
  stand(p, t, {x: 0.31, z: 3.2, turn: 0.06, lean: 0.08, low: 0.01});
  return {exposure: 1.25, vignette: 0.55};
};
const STEPS: [number, number][] = [[3.95, 3.15], [4.5, 2.62], [5.05, 2.1], [5.6, 1.6]];
const CLOSER: [number, number][] = [[6.02, 1.32], [6.6, 0.96], [7.2, 0.8]];
/** When feet land, for the sound. */
export const FEET = [...STEPS, ...CLOSER].map(([a]) => a);

/** While "Mom" types, your eyes go from the phone to the glass and back. */
const glance = (t: number) => ss(27.75, 28.2, t) * (1 - ss(28.95, 29.25, t));
const ALTAR_VIEW = v(0.6, 1.09, 3.36);

export const SHOTS: Shot[] = [
  {
    // 3:12. Somebody cries behind the bathroom door.
    t0: 0,
    cam: away,
    set: opening,
    exit: 'whipL',
  },
  {
    // Past Mom's pictures to the door.
    t0: 3.7,
    enter: 'whipL',
    cam: (t) => ({pos: v(0.5, 1.5, lerp(3.55, 3.0, ss(3.7, 5.55, t))), look: v(lerp(-0.68, -0.5, ss(3.7, 5.55, t)), 1.46, 0.7), fov: 46, focus: v(-0.7, 1.55, 1.5), blur: 15, shake: 0.7}),
    set: (t, s) => {
      const p = set(s);
      weep(p, t);
      night(s, t, {eye: v(0.5, 1.5, 3.4), lamp: SEATED, size: 0.1, power: 0.95, amb: 0.14, altar: 2.2});
      walk(p, t, -0.06, 3.5, STEPS);
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // Light under the door. Your feet.
    t0: 5.5,
    cam: (t) => ({pos: v(0.22, 0.085, lerp(1.98, 1.7, ss(5.5, 7.6, t))), look: v(0.02, lerp(0.3, 0.38, ss(5.5, 7.6, t)), 0), fov: 42, focus: v(0, 0.1, 0.5), blur: 20, shake: 0.4}),
    set: (t, s) => {
      const p = set(s);
      weep(p, t);
      night(s, t, {eye: v(0.2, 0.1, 1.9), lamp: SEATED, size: 0.1, power: 0.95, leak: 1, hem: [0.12, 0.13]});
      walk(p, t, 0.06, 1.6, CLOSER);
      return {exposure: 1.25, vignette: 0.55};
    },
  },
  {
    // You knock.
    t0: 7.6,
    cam: (t) => ({pos: v(-0.3, 1.45, lerp(1.52, 1.42, ss(7.6, 9.35, t))).add(v(0, 0, 0.004 * jolt(t, knocks))), look: v(0.13, 1.27, 0), fov: 43, focus: v(0.3, 1.38, 0.04), blur: 12, shake: 0.5}),
    set: (t, s) => {
      const p = set(s);
      weep(p, t);
      night(s, t, {eye: v(-0.3, 1.45, 1.5), lamp: SEATED, size: 0.1, power: 0.95});
      const d = Math.min(...knocks.map((k) => Math.abs(t - k)));
      const near = ss(at('knock') - 0.3, knocks[0] - 0.12, t) * (1 - ss(knocks[2] + 0.1, knocks[2] + 0.45, t));
      const z = lerp(0.3, 0.05 + 0.055 * ss(0, 0.115, d), near);
      stand(p, t, {x: 0.3, z: 0.7, turn: -0.1, R: {world: true, to: [0.352, 1.38, z + 0.05], dir: [-0.05, 0.62, -0.78], palm: [-0.15, -0.78, -0.6], curl: [0.9, 1.5, 1.5, 1.5, 1.5], pole: [-0.35, -0.9, -0.2]}});
      return {exposure: 1.25, vignette: 0.5};
    },
  },
  {
    // "Mom? Are you okay?"
    t0: 9.35,
    cam: (t) => ({pos: v(-0.27, 1.66, lerp(0.12, 0.25, ss(9.35, 11.5, t))), look: v(-0.06, 1.57, 1.0), fov: 46, focus: v(-0.12, 1.66, 0.88), blur: 14, shake: 0.5}),
    set: (t, s) => {
      const p = set(s);
      weep(p, t);
      night(s, t, {eye: v(0.3, 1.5, 0.1), lamp: SEATED, power: 0.95, spill: 0.16});
      stand(p, t, {x: -0.12, z: 1.0, to: v(-0.13, 1.34 + 0.03 * n1(t * 1.4, 4), 0), tilt: 0.1, lean: 0.1, eyes: {size: 0.3, tall: 1.1, open: 1.05 * blink(t, 10.15), y: -0.1}});
      s.spot({from: v(0.1, 1.2, 0.1), to: v(-0.12, 1.62, 0.94), color: WARM, power: 0.85 * (0.9 + 0.1 * sob(t)), angle: 0.7, soft: 1, radius: 6, near: 0.03, bias: 0.02});
      return {exposure: 1.2, vignette: 0.5};
    },
  },
  {
    // It stops. In the middle of a sob.
    t0: hush,
    cam: (t) => ({pos: v(-0.03, 1.1, lerp(1.72, 1.36, ss(hush, 14.4, t))), look: v(0, lerp(1.04, 1.1, ss(hush, 14.4, t)), 0), fov: 41, focus: v(0, 1.1, 0), blur: 10, shake: 0.35}),
    set: (t, s) => {
      const p = set(s);
      weep(p, t, ss(lift, lift + 0.95, t));
      night(s, t, {eye: v(0, 1.1, 1.5), lamp: SEATED, size: 0.1, power: 0.95});
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // She listens. Then she faces you.
    t0: 14.4,
    cam: (t) => ({pos: v(0.12, 1.02, lerp(1.22, 1.06, ss(14.4, 16.6, t))), look: v(0.075, lerp(1.05, 1.08, ss(14.4, 16.6, t)), 0), fov: 35, focus: v(0.1, 1.1, 0), blur: 10, shake: 0.4}),
    set: (t, s) => {
      const p = set(s);
      weep(p, t, 1, eout(15.55, 15.85, t));
      night(s, t, {eye: v(0.1, 1.0, 0.9), lamp: SEATED, size: 0.1, power: 0.95});
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // She gets up. And up. The candles go out.
    t0: 16.6,
    cam: (t) => ({pos: ALTAR_VIEW.clone().add(v(0, 0, -0.16 * ss(16.6, 18.8, t))), look: v(0.15, lerp(1.1, 1.2, ss(17, 18.8, t)), 0), fov: 50, focus: lerp(3.3, 1.5, 0.25 * hit(dies[0], t, 0.5)), blur: 15, shake: 0.45}),
    set: (t, s) => {
      const p = set(s);
      rising(p, t);
      night(s, t, {eye: ALTAR_VIEW, lamp: mix(SEATED, STANDING, ss(rise, rise + 2, t)), size: 0.1, power: 0.95, amb: 0.08});
      return {exposure: 1.3, vignette: 0.5};
    },
  },
  {
    // Mom is a head shorter than you. This is not.
    t0: 18.8,
    cam: (t) => ({pos: v(0.14, 2.02, lerp(2.95, 2.7, ss(18.8, 20.6, t))), look: v(0.01, 1.34, 0), fov: 46, focus: v(0, 1.6, 0.3), blur: 12, shake: 0.45}),
    set: (t, s) => {
      const p = set(s);
      rising(p, t, ss(19.05, 20.2, t));
      night(s, t, {eye: v(0.1, 2, 2.8), lamp: STANDING, size: 0.1, power: 0.95});
      stand(p, t, {x: -0.03, z: 0.86 + 0.16 * ss(19.4, 20.4, t), to: v(0, lerp(1.5, 1.85, ss(18.8, 19.8, t)), 0), lean: lerp(0.02, -0.06, ss(19.4, 20.4, t))});
      return {exposure: 1.25, vignette: 0.55};
    },
  },
  {
    // Your phone.
    t0: buzz,
    cam: (t) => ({pos: v(0.15, 1.46, 0.5), look: v(0.0, lerp(1.59, 1.5, ss(buzz + 0.12, buzz + 0.5, t)), 1.24), fov: lerp(46, 42, ss(buzz, 22.2, t)), focus: v(0, 1.64, 1.14), blur: 15, shake: 0.5, roll: 0.014 * jolt(t, [buzz + 0.02, buzz + 0.16])}),
    set: (t, s) => {
      const p = set(s);
      const on = eout(buzz, buzz + 0.1, t);
      loom(p, t);
      night(s, t, {eye: v(0.1, 1.4, 0.5), lamp: STANDING, size: 0.1, spill: 0.12, altar: 0});
      const ph = v(0.02, 1.3 + 0.002 * n1(t * 60, 2) * hit(buzz + 0.3, t, 0.2), 0.94);
      const look = ss(buzz + 0.12, buzz + 0.42, t);
      stand(p, t, {...holding(s, ph, v(0, 1.66, 1.22)), x: 0, z: 1.3, to: mix(v(0, 1.8, 0), ph, look), eyes: {...FEAR, size: 0.2, open: 1.1 * blink(t, buzz + 0.28)}});
      locked(s, t, p.face);
      s.phone.screen.color.setScalar(1.5);
      s.point({at: ph.clone().add(v(0, 0.06, 0.08)), color: PHONE, power: 0.04 * on});
      s.spot({from: ph.clone().add(v(0, 0.05, 0.03)), to: v(0, 1.63, 1.2), color: PHONE, power: 0.34 * on, angle: 0.95, soft: 0.9, near: 0.02, radius: 3.2, bias: 0.025});
      return {exposure: 1.2, vignette: 0.5};
    },
    exit: 'push',
  },
  {
    // Mom. But not in the bathroom.
    t0: 22.2,
    cam: (t) => reading(-0.3, lerp(41, 37, ss(22.2, 23.2, t)), 0, {roll: 0.015}),
    set: (t, s) => {
      pov(s, t, {at: -0.3, d: 0.2, screen: 'lock'});
      return {exposure: 1.2, vignette: 0.45};
    },
  },
  {
    // Still at work. And behind the phone somebody stands at the door.
    t0: 23.2,
    cam: (t) => reading(-0.13, lerp(46, 43, ss(23.2, 25.7, t))),
    set: (t, s) => {
      pov(s, t, {at: -0.37});
      return {exposure: 1.2, vignette: 0.45};
    },
  },
  {
    // Then who is in our bathroom?
    t0: 25.7,
    cam: (t) => reading(lerp(-0.334, -0.32, ss(25.7, 27.35, t)), lerp(37, 33, ss(25.7, 27.35, t)), 0, {roll: -0.02}, -0.035),
    set: (t, s) => {
      pov(s, t, {at: -0.37});
      return {exposure: 1.2, vignette: 0.45};
    },
  },
  {
    // "Mom" types. Look at the glass.
    t0: 27.35,
    cam: (t) => reading(lerp(-0.12, -0.19, glance(t)), lerp(46, 42, glance(t)), glance(t)),
    set: (t, s) => {
      pov(s, t, {at: -0.38 - 0.15 * glance(t), blue: true, read: ss(27.4, 27.75, t)});
      return {exposure: 1.2, vignette: 0.45};
    },
  },
  {
    // "Did you say anything to her?" You never said it was a woman.
    t0: 29.25,
    enter: 'push',
    cam: (t) => reading(lerp(-0.318, -0.3, ss(29.25, 31.95, t)), lerp(37, 32, ss(29.25, 31.95, t)), 0, {roll: lerp(0.05, 0.02, ss(29.25, 31.95, t))}, -0.03),
    set: (t, s) => {
      pov(s, t, {at: -0.37, d: 0.18});
      return {exposure: 1.2, vignette: 0.5};
    },
  },
  {
    // Nine minutes.
    t0: 31.95,
    cam: (t) => reading(-0.13, lerp(46, 42, ss(31.95, 35.3, t)), 0),
    set: (t, s) => {
      pov(s, t, {at: -0.37, blue: true, read: dots(t) ? 1 : 0.3});
      return {exposure: 1.2, vignette: 0.45};
    },
  },
  {
    // Do what she says.
    t0: 35.3,
    cam: (t) => reading(lerp(-0.14, -0.08, ss(36.9, 37.7, t)), lerp(44, 38, ss(36.5, 37.75, t)), ss(36.9, 37.35, t)),
    set: (t, s) => {
      pov(s, t, {at: lerp(-0.37, -0.55, ss(36.9, 37.6, t))});
      return {exposure: 1.2, vignette: 0.45};
    },
  },
  {
    // Her hand on the glass.
    t0: 37.75,
    cam: (t) => ({pos: v(0.09, 1.55, lerp(0.9, 0.76, ss(37.75, 39.1, t))).add(v(0, 0, -0.01 * jolt(t, [slap], 0.1))), look: v(-0.03, 1.5, 0), fov: 36, focus: v(-0.05, 1.5, 0), blur: 10, shake: 0.4, roll: 0.012 * jolt(t, [slap], 0.12)}),
    set: (t, s) => {
      const p = set(s);
      const k = 1 - Math.pow(clamp((t - slap + 0.13) / 0.13), 2);
      p.her.pose({at: [0.3, 0, -0.55], yaw: -0.5, lean: 0.1, head: [0, 0.2, 0.1], R: {to: [-0.06 - 0.02 * k, 1.47 + 0.1 * k, -0.045 - 0.26 * k], world: true, dir: [-0.42, 0.9, 0.03 - 0.3 * k], palm: [0, 0, 1], pole: [0.2, -1, -0.3]}, L: {to: [0.3, 1.0, 0.1], dir: [0.05, -1, 0.1], palm: [-1, 0, 0.2]}}, {t, grip: ['rest', 'flat'], sway: 0.4});
      const run = (x: number, y: number, speed: number, w: number, wait: number): [number, number, number, number] => [x, y, y - speed * Math.max(0, t - slap - wait) ** 0.8, t > slap + wait ? w : 0];
      night(s, t, {eye: v(0.1, 1.4, 0.8), lamp: v(-0.25, 1.7, -2.6), altar: 0, front: 0.5, power: 1 - 0.3 * hit(slap, t, 0.1), frost: 0.3, runs: [run(-0.05, 1.47, 0.13, 0.0032, 0.05), run(-0.021, 1.46, 0.09, 0.0024, 0.16), run(-0.083, 1.49, 0.07, 0.0022, 0.25), run(-0.066, 1.46, 0.19, 0.0028, 0.3)]});
      return {exposure: 1.25, vignette: 0.55};
    },
    exit: 'push',
  },
  {
    // The river.
    t0: 39.1,
    enter: 'push',
    cam: (t) => ({pos: v(lerp(0.62, 0.4, ss(39.1, 41.4, t)), lerp(0.4, 0.62, ss(39.1, 41.4, t)), lerp(2.5, 1.7, ss(39.1, 41.4, t))), look: v(-0.3, 2.35, -14), fov: 42, focus: 9, blur: 12, shake: 0.5}),
    set: (t, s) => {
      river(s, t, {at: [-0.42, 0, lerp(-7.0, -7.5, (t - 39.1) / 2.3)], yaw: 3.0});
      s.spot({from: v(-2.0, 2.8, 3.2), to: v(-0.4, 1.2, -7.5), color: '#8fb0e8', power: 30, angle: 0.5, soft: 1, radius: 3});
      return RIVER;
    },
  },
  {
    // La Llorona, the moon behind her head.
    t0: 41.4,
    cam: (t) => {
      const k = ss(41.4, 44.1, t);
      const pos = v(0.25, lerp(0.66, 0.78, k), lerp(-1.3, -2.1, k));
      return {pos, look: pos.clone().add(v(-0.061, 0.155, -1)), fov: 30, focus: 5.2, blur: 12, shake: 0.35};
    },
    set: (t, s) => {
      const k = ss(41.4, 44.1, t);
      const cam = v(0.25, lerp(0.66, 0.78, k), lerp(-1.3, -2.1, k));
      // always on the line from the camera to the moon
      const z = -6.9;
      river(s, t, {at: [cam.x - 0.0585 * (cam.z - z), (cam.y + 0.2295 * (cam.z - z)) - 1.975, z], down: 0.1});
      s.spot({from: v(-2.0, 2.6, -0.6), to: v(-0.1, 1.2, z), color: '#8fb0e8', power: 16, angle: 0.5, soft: 1, radius: 3});
      return RIVER;
    },
  },
  {
    // Two small pairs of shoes.
    t0: 44.1,
    cam: (t) => ({pos: v(lerp(1.62, 1.46, ss(44.1, 46.3, t)), 0.36, lerp(-1.52, -1.62, ss(44.1, 46.3, t))), look: v(1.44, lerp(0.21, 0.185, ss(44.1, 46.3, t)), -2.6), fov: 40, focus: STONE.clone().add(v(0, 0.03, 0.05)), blur: 15, shake: 0.4}),
    set: (t, s) => {
      river(s, t, {at: [lerp(1.95, 0.55, (t - 44.1) / 2.2), 0, -3.75], yaw: -Math.PI / 2, wide: 0.2, hem: -0.16, train: 0.1});
      s.spot({from: STONE.clone().add(v(-1.6, 1.9, -2.6)), to: STONE, color: MOONLIGHT, power: 46, angle: 0.3, soft: 0.8, radius: 2, near: 0.5});
      return RIVER;
    },
  },
  {
    // She stops. She has heard you.
    t0: 46.3,
    exit: 'push',
    cam: (t) => ({pos: v(0.42, lerp(1.62, 1.72, ss(46.3, 49.5, t)), lerp(-1.25, -2.05, ss(46.3, 49.5, t))), look: v(-0.18, 1.88, -3.5), fov: lerp(38, 33, ss(46.3, 49.5, t)), focus: v(-0.25, 1.9, -3.4), blur: 14, shake: 0.5}),
    set: (t, s) => {
      const k = ss(48.15, 49.4, t);
      river(s, t, {at: [-0.25, 0, -3.4], turn: -0.92 * k, down: lerp(0.3, 0.06, k), weep: 1 - ss(47.7, 48.1, t)});
      s.spot({from: v(-2.3, 3.2, -1.2), to: v(-0.25, 1.4, -3.4), color: '#8fb0e8', power: 5, angle: 0.5, soft: 1, radius: 3});
      return RIVER;
    },
  },
  {
    // And you called her Mom.
    t0: 49.5,
    enter: 'push',
    exit: 'whipR',
    cam: (t, s) => {
      const c = s.inFront(set(s).you, lerp(0.8, 0.46, ss(49.5, 52.2, t)), -0.14, -0.05);
      return {pos: c.pos, look: c.look.add(v(0, 0.012, 0)), fov: 34, blur: 14, shake: 0.5};
    },
    set: (t, s) => {
      const p = set(s);
      loom(p, t);
      night(s, t, {eye: v(0, 1.6, 0.5), lamp: STANDING, spill: 0.1, altar: 0});
      const shock = eout(at('called') + 0.72, at('called') + 0.84, t);
      stand(p, t, {x: 0, z: 1.3, to: v(0, 1.7, 0), eyes: {...FEAR, size: lerp(0.24, 0.12, shock), open: lerp(1.05, 1.22, shock) * blink(t, 50.25)}, tilt: 0.05});
      s.spot({from: v(0.35, 1.5, 0.25), to: v(0, 1.66, 1.2), color: WARM, power: 0.85, angle: 0.6, soft: 1, radius: 5, near: 0.03, bias: 0.02});
      s.spot({from: v(-0.16, 1.3, 0.9), to: v(0, 1.64, 1.18), color: PHONE, power: 0.1, angle: 0.9, soft: 1, radius: 3.2, near: 0.02, bias: 0.025});
      return {exposure: 1.2, vignette: 0.6};
    },
  },
  {
    // She walks away from the door. The tap. Water.
    t0: 52.2,
    enter: 'whipR',
    cam: (t) => ({pos: v(0.17, lerp(0.16, 0.36, ss(52.9, 54.6, t)), lerp(1.55, 1.68, ss(52.9, 54.6, t))), look: v(0.0, lerp(0.36, 0.02, ss(52.9, 54.6, t)), lerp(0, 0.25, ss(52.9, 54.6, t))), fov: 44, focus: v(0, 0.05, lerp(0.05, 0.6, ss(53.6, 54.8, t))), blur: 14, shake: 0.4}),
    set: (t, s) => {
      const p = set(s);
      const go = ss(at('behind') - 0.1, tap - 0.25, t);
      p.her.pose({at: [lerp(0.02, 0.25, go), 0, lerp(-0.5, -1.25, go)], yaw: lerp(0, 2.4, go), lean: 0.05, head: [0, 0.1, 0.1]}, {t, hem: 0.01, wide: 0.17, train: 0.1 + 0.3 * go});
      const water = t < tap + 0.3 ? 0 : 0.02 + 0.78 * (t - tap - 0.3);
      night(s, t, {eye: v(0.2, 0.1, 1.4), lamp: STANDING, altar: 0, mirror: 1.5, leak: 1, soft: 0.03 * go, hem: [lerp(0.02, 0.5, go), lerp(0.2, 0.3, go) * (1 - ss(0.8, 1, go))], water});
      stand(p, t, {x: -0.06, z: 0.48, to: v(0, 0.1, 0.2)});
      return {exposure: 1.25, vignette: 0.55};
    },
  },
  {
    // She hums.
    t0: 55.55,
    cam: (t) => ({pos: v(lerp(-0.12, 0.08, ss(55.2, 58, t)), 1.02, lerp(1.72, 1.45, ss(55.2, 58, t))), look: v(0, 1.02, 0), fov: 40, focus: v(0, 1.05, 0), blur: 10, shake: 0.35, roll: 0.014 * Math.sin(t * 2.03)}),
    set: (t, s) => {
      const p = set(s);
      bathing(p, t);
      night(s, t, {eye: v(0, 1, 1.6), lamp: SEATED, size: 0.12, soft: 0.01, altar: 0, water: 1.6});
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // The whole hall is wet. Then she stops, and it is quiet.
    t0: 58,
    cam: (t) => ({pos: v(-0.3, lerp(0.5, 0.58, ss(58, 61.3, t)), lerp(3.9, 3.35, ss(58, 61.3, t))), look: v(0.05, 0.86, 0), fov: 44, focus: v(0, 0.9, 0.3), blur: 12, shake: 0.4}),
    set: (t, s) => {
      const p = set(s);
      bathing(p, t, quiet);
      night(s, t, {eye: v(-0.3, 0.5, 3.6), lamp: SEATED, size: 0.12, soft: 0.01, altar: 0, water: lerp(3.0, 5.2, ss(58, 61, t)), mirror: 1.5});
      stand(p, t, {x: 0.44, z: 1.1, turn: 0.1, low: 0.01, to: v(0, 1.1, 0)});
      return {exposure: 1.25, vignette: 0.55};
    },
  },
  {
    // The handle moves on its own.
    t0: lock,
    cam: (t) => ({pos: v(lerp(0.2, 0.24, ss(lock, opens, t)), 1.07, lerp(0.36, 0.3, ss(lock, opens, t))), look: v(0.335, 0.995, 0.02), fov: 32, focus: v(0.345, 1.0, 0.05), blur: 16, shake: 0.35}),
    set: (t, s) => {
      const p = set(s);
      const turned = ss(lock + 1.28, lock + 1.75, t);
      atTub(p, t, {up: 0});
      night(s, t, {eye: v(0.2, 1.1, 0.4), lamp: v(-0.2, 1.5, -2.6), her: false, altar: 0, spill: 0.25, water: 5, amb: 0.1});
      p.hall.handle.rotation.z = 0.62 * turned + 0.05 * hit(lock + 0.36, t, 0.06) * Math.sin(t * 90);
      s.spot({from: v(-0.35, 1.35, 0.55), to: v(0.34, 1.0, 0.03), color: WARM, power: 2.4, angle: 0.4, soft: 1, radius: 4, near: 0.05, bias: 0.008});
      return {exposure: 1.2, vignette: 0.6};
    },
  },
  {
    // The door opens.
    t0: opens - 0.05,
    cam: (t) => ({pos: v(0.1, 1.5, lerp(1.75, 1.45, ss(opens, 65, t))), look: v(lerp(0.02, 0.0, ss(opens, 65, t)), lerp(1.12, 1.0, ss(opens, 65, t)), -0.6), fov: 50, focus: lerp(1.9, 3.2, ss(opens + 0.4, 64.8, t)), blur: 14, shake: 0.5}),
    set: (t, s) => {
      const p = set(s);
      const hand = atTub(p, t, {up: 0});
      inside(s, t, {eye: v(0.1, 1.5, 1.6), hand, door: 1.5 * ss(opens, 65.1, t), mist: 1.5, key: 1.2, cone: 0.24});
      return {exposure: 1.25, vignette: 0.55};
    },
  },
  {
    // Your bath is ready. She has not looked up yet.
    t0: 64.85,
    cam: (t) => {
      const k = ss(64.6, 66.6, t);
      return {pos: v(0.04, lerp(1.36, 1.24, k), lerp(0.55, -0.02, k)), look: v(0.02, lerp(0.98, 1.06, k), -2.0), fov: lerp(46, 42, k), focus: v(0, 1.1, -1.95), blur: 12, shake: 0.5};
    },
    set: (t, s) => {
      const p = set(s);
      const hand = atTub(p, t, {up: 0.62 * ss(at('m-mijo') - 0.1, 66.6, t), jaw: 0.5 * jaw(t)});
      inside(s, t, {eye: v(0.04, 1.3, 0.3), hand, key: 6, cone: 0.3});
      return {exposure: 1.25, vignette: 0.6};
    },
  },
  {
    // Her face.
    t0: at('m-bath') - 0.12,
    cam: (t) => {
      const k = ss(66.4, 68.5, t);
      return {pos: v(0, lerp(1.1, 1.12, k), lerp(-0.62, -0.84, k)), look: v(-0.015, lerp(1.3, 1.315, k), -2.1), fov: 27, focus: v(0.02, 1.35, -1.96), blur: 15, shake: 0.4};
    },
    set: (t, s) => {
      const p = set(s);
      const k = ss(66.35, 67.5, t);
      const hand = atTub(p, t, {up: lerp(0.62, 1, k), head: [lerp(0.01, 0.0, k), lerp(0.36, 0.02, k), lerp(0.08, 0.17, k)], jaw: jaw(t)});
      inside(s, t, {eye: v(0, 1.2, -0.7), from: v(-0.12, 1.36, -0.62), hand, key: 3.2, cone: 0.34, lamp: 0.5, rim: 0.07, fire: 0.12, mist: 0.5});
      return {exposure: 1.3, vignette: 0.65};
    },
  },
  {
    // You write to Mom. Something lights up at the tub.
    t0: 68.35,
    cam: (t) => ({pos: v(0.02, 1.6, 0.9), look: down(v(0.02, 1.6, 0.9), -0.33), fov: lerp(46, 44, ss(68.35, 70.85, t)), focus: 0.185, blur: lerp(30, 9, ss(70.1, 70.4, t)), shake: 0.14}), // she gets sharper, and your message stays so
    set: (t, s) => {
      const p = set(s);
      const eye = v(0.02, 1.6, 0.9);
      const read = dots(t) ? 1 : 0;
      const q = ss(69.95, 70.15, t) * (1 - ss(70.9, 71.05, t));
      const hand = atTub(p, t, {up: 1 - 0.55 * q, read: q > 0.02 ? 1 : 0, head: [0, lerp(0.07, 0.5, q), lerp(0.14, 0.06, q)]});
      inside(s, t, {eye, hand, key: 3.2, cone: 0.24, lamp: 0.7, fire: 0.7, points: false, from: v(-0.3, 1.9, 0.6)});
      inHand(s, t, null, eye, down(eye, -0.6), 0.185, 0, PHONE);
      chat(s, t, p.face);
      s.point({at: v(0.01, 1.17, -1.74), color: '#5f95ff', power: 0.035 * read * (0.85 + 0.15 * n1(t * 9, 3))});
      return {exposure: 1.2, vignette: 0.5};
    },
  },
  {
    // Get in.
    t0: 70.85,
    enter: 'push',
    exit: 'push',
    cam: (t) => reading(lerp(-0.325, -0.3, ss(70.85, 72.5, t)), lerp(37, 33, ss(70.85, 72.5, t)), 0, {roll: lerp(-0.05, -0.02, ss(70.85, 72.5, t))}, -0.028),
    set: (t, s) => {
      pov(s, t, {at: -0.37, d: 0.18});
      return {exposure: 1.2, vignette: 0.55};
    },
  },
  {
    // She waits.
    t0: ask,
    enter: 'push',
    exit: 'push',
    cam: (t) => {
      const k = ss(ask, END, t);
      return {pos: v(0.03, lerp(1.34, 1.28, k), lerp(0.35, -0.2, k)), look: v(0.01, 1.36, -2.0), fov: 46, focus: v(0, 1.3, -1.95), blur: 13, shake: 0.5};
    },
    set: (t, s) => {
      const p = set(s);
      const hand = atTub(p, t, {offer: ss(ask + 0.1, ask + 2.2, t), head: [0.02 * n1(t * 0.5, 7), 0.05, lerp(0.12, 0.3, ss(ask + 1, END - 1, t))]});
      inside(s, t, {eye: v(0.03, 1.3, 0.1), hand, key: 4.6, cone: 0.28, lamp: 0.8});
      return {exposure: 1.1, vignette: 0.7};
    },
  },
  {
    // The first picture again, so that the film runs in a circle.
    t0: LOOP,
    cam: (t) => away(t - END),
    set: (t, s) => opening(t - END, s),
  },
];

/** The thumbnail: she looks at you over the full tub. */
export const COVER: Shot = {
  t0: 0,
  cam: () => ({pos: v(0.02, 1.38, -0.2), look: v(0.02, 1.02, -2.0), fov: 46, focus: v(0, 1.3, -1.96), blur: 9, shake: 0}),
  set: (_, s) => {
    const t = 67.9;
    const p = set(s);
    const hand = atTub(p, t, {up: 1, head: [0, 0.02, 0.14]});
    inside(s, t, {eye: v(0, 1.2, -0.25), hand, key: 8, cone: 0.36, lamp: 0.7, mist: 0.6});
    return {exposure: 1.35, vignette: 0.5};
  },
};
