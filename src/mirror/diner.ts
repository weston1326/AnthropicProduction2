import * as THREE from 'three';
import type {Figure, Pose} from '../three/figure';
import {mesh, rbox, std, swingDoor} from '../three/room';
import type {Stage} from '../three/stage';
import * as T from '../three/textures';
import {rng} from '../three/util';
import {sheet, tiled} from './bath';
import {START} from './timeline';
import {Vest} from './vest';

// The Waffle House at night, in metres. The window is the plane z = 0, so `flip` also gives what it reflects.
// Booths stand along the window, then comes the aisle, then the stools and the counter. The restroom is at the far left end.

export const COUNTER = {y: 0.96, z0: 2.22, z1: 2.88};
/** The wall at the end of the aisle, and the middle of the restroom door in it. */
export const FAR = {x: -3.5, z: 1.3};
const GLASS = {y0: 0.84, y1: 2.45};

/** Yellow boxes with black letters. From in here you should see the back of them, but on your side of the mirror they read just fine. */
export const letters = () =>
  T.tex(1200, 400, (g, w, h) => {
    g.fillStyle = '#0b0906';
    g.fillRect(0, 0, w, h);
    g.textAlign = 'center';
    g.font = '172px Anton';
    ['WAFFLE', 'HOUSE'].forEach((word, row) =>
      [...word].forEach((c, i) => {
        const x = i * 200;
        g.fillStyle = '#ffc400';
        g.fillRect(x + 7, row * 200 + 7, 186, 186);
        g.fillStyle = '#0d0a05';
        g.fillText(c, x + 100, row * 200 + 171);
      }),
    );
  });

/** The road outside: nothing but lights that are too far away to help. */
const night = () =>
  T.tex(2048, 1024, (g, w, h) => {
    const R = rng(77);
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#04060c');
    sky.addColorStop(0.55, '#0a1020');
    sky.addColorStop(0.62, '#050608');
    sky.addColorStop(1, '#020203');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const dot = (x: number, y: number, r: number, c: string, a: number) => {
      const s = g.createRadialGradient(x, y, 0, x, y, r);
      s.addColorStop(0, `rgba(${c},${a})`);
      s.addColorStop(0.72, `rgba(${c},${a * 0.8})`);
      s.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = s;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    };
    for (let i = 0; i < 46; i++) {
      const c = ['255,176,84', '255,214,150', '150,186,255', '255,64,48'][Math.floor(R() * 4)];
      dot(R() * w, h * (0.42 + 0.2 * R()), 9 + 22 * R(), c, 0.16 + 0.5 * R());
    }
    for (let i = 0; i < 6; i++) dot((i + 0.5 + 0.4 * R()) * (w / 6), h * (0.3 + 0.08 * R()), 26 + 12 * R(), '255,190,104', 0.75);
  });

/** A man, a line, a woman: what hangs on every restroom door. */
const people = () =>
  T.tex(512, 512, (g, w) => {
    g.fillStyle = '#17305e';
    g.fillRect(0, 0, w, w);
    g.fillStyle = '#f2efe6';
    for (const [x, skirt] of [[148, 0], [364, 1]]) {
      g.beginPath();
      g.arc(x, 104, 36, 0, 7);
      g.fill();
      g.beginPath();
      if (skirt) {
        g.moveTo(x - 30, 156);
        g.lineTo(x + 30, 156);
        g.lineTo(x + 74, 330);
        g.lineTo(x - 74, 330);
      } else g.roundRect(x - 50, 154, 100, 168, 22);
      g.fill();
      for (const s of [-1, 1]) g.fillRect(x + s * 24 - 15, 300, 30, 150);
    }
    g.fillRect(w / 2 - 4, 84, 8, 366);
  });

export class Diner {
  readonly group = new THREE.Group();
  readonly vest: Vest;
  readonly bulbs = new THREE.MeshBasicMaterial();
  readonly sign: THREE.MeshBasicMaterial;
  readonly street: THREE.MeshBasicMaterial;

  constructor(s: Stage, you: Figure, pose: (t: number) => Pose) {
    const {env} = s.room;
    const g = this.group;
    s.extra.add(g);
    this.vest = new Vest(you, pose, START - 1.5, START + 3.6, [COUNTER.y, COUNTER.z0]);
    s.extra.add(this.vest.worn, this.vest.late);

    const tile = std({...tiled(12, 9, '#1c1009', (_i, _j, r) => [112 + 30 * r, 74 + 22 * r, 44 + 16 * r], 20), bumpScale: 1.4, roughness: 0.34, envMap: env, envMapIntensity: 0.16});
    const floor = std({...tiled(10, 17, '#120d09', (i, j, r) => ((i + j) % 2 ? [66 + 14 * r, 44 + 10 * r, 32 + 8 * r] : [150 + 30 * r, 130 + 28 * r, 102 + 24 * r])), bumpScale: 1.2, roughness: 0.3, envMap: env, envMapIntensity: 0.22});
    const paint = std({color: '#8c7350', bumpMap: T.grime(20, 6, [3, 1]), bumpScale: 0.7, roughness: 0.9});
    const lid = std({color: '#2a231b', roughness: 0.95});
    const vinyl = std({color: '#6a1c12', roughness: 0.38, envMap: env, envMapIntensity: 0.3});
    const top = std({color: '#b8a27c', roughness: 0.28, envMap: env, envMapIntensity: 0.22, bumpMap: T.grime(30, 3, [6, 1]), bumpScale: 0.15});
    const wood = std({map: T.planks([92, 58, 34], 31, [0.5, 1], 3), roughness: 0.5});
    const chrome = std({color: '#d6dadd', metalness: 1, roughness: 0.16, envMap: env, envMapIntensity: 1.1});
    const dark = std({color: '#17120e', roughness: 0.6});
    const red = std({color: '#a3150e', roughness: 0.3, envMap: env, envMapIntensity: 0.5});
    const syrup = std({color: '#3a1604', roughness: 0.1, envMap: env, envMapIntensity: 0.9});
    const china = std({color: '#e6dfcf', roughness: 0.25, envMap: env, envMapIntensity: 0.3});
    const lay = (geo: THREE.BufferGeometry, m: THREE.Material, at: [number, number, number], turn: [number, number, number]) => {
      const o = mesh(geo, m, g, at);
      o.rotation.set(...turn);
      return o;
    };
    const flat = -Math.PI / 2;

    lay(sheet(-3.5, 0, 2.6, 4.2, 1.5), floor, [0, 0, 4.2], [flat, 0, 0]);
    lay(new THREE.PlaneGeometry(6.4, 4.4), lid, [-0.4, 2.8, 2.1], [-flat, 0, 0]);

    // the window wall, and what is outside
    mesh(sheet(-3.5, 0, 2.6, GLASS.y0, 1.5), tile, g);
    mesh(new THREE.PlaneGeometry(6.1, 2.8 - GLASS.y1), paint, g, [-0.45, (2.8 + GLASS.y1) / 2, 0]);
    for (const y of [GLASS.y0, GLASS.y1]) mesh(rbox(6.1, 0.05, 0.09, 0.008), chrome, g, [-0.45, y, 0.02]);
    for (const x of [-2.7, -0.9, 0.9, 2.6]) mesh(rbox(0.05, GLASS.y1 - GLASS.y0, 0.07, 0.008), chrome, g, [x, (GLASS.y0 + GLASS.y1) / 2, 0.01]);
    this.street = new THREE.MeshBasicMaterial({map: night()});
    const road = new THREE.Mesh(new THREE.PlaneGeometry(16, 8), this.street);
    road.position.set(1.6, 1.9, -8);
    g.add(road);
    this.sign = new THREE.MeshBasicMaterial({map: letters()});
    mesh(rbox(0.84, 0.3, 0.05, 0.01), dark, g, [-0.15, 2.08, 0.05]);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.81, 0.27), this.sign);
    face.position.set(-0.15, 2.08, 0.077);
    g.add(face);

    // booths
    for (const x of [1.8, 0, -1.8]) {
      mesh(rbox(0.66, 0.035, 0.84, 0.012), top, g, [x, 0.75, 0.52]);
      mesh(rbox(0.67, 0.02, 0.85, 0.008), chrome, g, [x, 0.742, 0.52]);
      mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.73, 16), chrome, g, [x, 0.37, 0.5]);
      for (const e of [-1, 1]) {
        mesh(rbox(0.46, 0.14, 0.88, 0.05), vinyl, g, [x + e * 0.6, 0.42, 0.52]);
        mesh(rbox(0.46, 0.35, 0.84, 0.01), dark, g, [x + e * 0.6, 0.175, 0.52]);
        mesh(rbox(0.11, 0.7, 0.88, 0.05), vinyl, g, [x + e * 0.83, 0.8, 0.52]);
      }
    }
    // what stands on every table and along the counter: napkins, ketchup, syrup, salt
    const things = (x: number, y: number, z: number, turn = 0) => {
      const o = new THREE.Group();
      o.position.set(x, y, z);
      o.rotation.y = turn;
      g.add(o);
      mesh(rbox(0.1, 0.13, 0.08, 0.012), chrome, o, [0, 0.065, 0]);
      mesh(new THREE.CylinderGeometry(0.026, 0.031, 0.15, 20), red, o, [0.12, 0.075, 0.02]);
      mesh(new THREE.CylinderGeometry(0.006, 0.02, 0.05, 14), red, o, [0.12, 0.172, 0.02]);
      mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.11, 20), syrup, o, [-0.11, 0.055, 0.03]);
      mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.03, 20), chrome, o, [-0.11, 0.125, 0.03]);
      mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.07, 14), china, o, [0.06, 0.035, 0.09]);
    };
    for (const x of [1.8, 0, -1.8]) things(x, 0.768, 0.2, 0.2);

    // counter and stools
    const mid = (COUNTER.z0 + COUNTER.z1) / 2;
    mesh(rbox(4.9, 0.04, COUNTER.z1 - COUNTER.z0, 0.012), top, g, [-0.7, COUNTER.y - 0.02, mid]);
    mesh(rbox(4.92, 0.028, COUNTER.z1 - COUNTER.z0 + 0.02, 0.008), chrome, g, [-0.7, COUNTER.y - 0.026, mid]);
    mesh(rbox(4.8, 0.9, 0.46, 0.01), wood, g, [-0.7, 0.45, mid + 0.06]);
    for (let i = 0; i < 6; i++) {
      const x = 1.15 - i * 0.78;
      mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 16), chrome, g, [x, 0.3, 1.96]);
      mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.035, 32), chrome, g, [x, 0.6, 1.96]);
      mesh(new THREE.SphereGeometry(0.175, 32, 16), vinyl, g, [x, 0.635, 1.96]).scale.y = 0.3;
    }
    for (const x of [-1.15, -2.7]) things(x, COUNTER.y, 2.62, -0.3);
    mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.09, 28, 1, true), china, g, [-0.62, COUNTER.y + 0.045, 2.68]);

    // the far end: the restroom
    const end = new THREE.Group();
    end.position.set(FAR.x, 0, 0);
    end.rotation.y = Math.PI / 2;
    g.add(end); // its x runs along -z
    const [a, b] = [FAR.z - 0.42, FAR.z + 0.42];
    for (const [z0, z1] of [[0, a], [b, 4.2]]) {
      mesh(sheet(-z1, 0, -z0, 1.2, 1.5), tile, end);
      mesh(sheet(-z1, 1.2, -z0, 2.8, 1.25), paint, end);
    }
    mesh(sheet(-b, 2.05, -a, 2.8, 1.25), paint, end);
    for (const z of [a - 0.03, b + 0.03]) mesh(rbox(0.08, 2.1, 0.08, 0.008), dark, end, [-z, 1.05, 0.02]);
    mesh(rbox(0.98, 0.08, 0.08, 0.008), dark, end, [-FAR.z, 2.08, 0.02]);
    const door = swingDoor(wood, chrome, 0.82, 2.03);
    door.position.set(-a, 0.01, -0.02);
    end.add(door);
    const plate = mesh(rbox(0.3, 0.3, 0.012, 0.01), std({map: people(), roughness: 0.4}), end, [-FAR.z, 1.62, 0.02]);
    plate.castShadow = false;

    // glass globes, each on its own rod
    for (const [x, y, z] of [[0.62, 2.02, 0.6], [-1.2, 2.02, 0.6], [-3.0, 2.02, 0.6], [0.7, 2.1, 2.5], [-1.45, 2.1, 2.5], [-2.7, 2.1, 2.5]]) {
      mesh(new THREE.SphereGeometry(0.105, 32, 20), this.bulbs, g, [x, y, z], false);
      mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.05, 20), chrome, g, [x, y + 0.115, z]);
      mesh(new THREE.CylinderGeometry(0.006, 0.006, 2.8 - y - 0.13, 8), chrome, g, [x, (2.8 + y + 0.13) / 2, z]);
    }
  }
}

const built = new WeakMap<Stage, Diner>();
/** The set, built the first time a shot needs it. `pose` is what Jim does in there; the vest needs to know. */
export const diner = (s: Stage, you: Figure, pose: (t: number) => Pose): Diner => {
  let d = built.get(s);
  if (!d) {
    built.set(s, (d = new Diner(s, you, pose)));
    for (const o of s.extra.children) o.visible = false;
  }
  return d;
};
