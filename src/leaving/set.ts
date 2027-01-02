import * as THREE from 'three';
import {Figure, KID, type Build} from '../three/figure';
import type {Stage} from '../three/stage';
import * as T from '../three/textures';
import {eout, n1, rng, V3} from '../three/util';
import {Silbon} from './silbon';
import {Pane, Street} from './street';

/** You: nothing on, no glasses, no hat. */
const YOU: Build = {color: '#e9e4da', head: [0.152, 0.17, 0.156], neck: 0.06, torso: 0.5, hip: 0.94, thigh: 0.47, shin: 0.47, upper: 0.32, fore: 0.3, hand: 0.098, finger: 1, shoulder: 0.1, r: 0.03, eye: [0.29, 0.39, 0.05]};
const plain = (b: Build) => {
  const f = new Figure(b);
  f.refine();
  f.glasses.visible = f.crack.visible = f.hat.visible = false;
  return f;
};

/** A wet bare foot, long and narrow. Toes up. */
const sole = () =>
  T.tex(256, 768, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.filter = 'blur(3px)';
    const blob = (x: number, y: number, rx: number, ry: number, a = 0) => {
      g.beginPath();
      g.ellipse(x, y, rx, ry, a, 0, 7);
      g.fill();
    };
    // heel, outer edge, ball, arch
    g.beginPath();
    g.moveTo(120, 742);
    g.bezierCurveTo(190, 744, 200, 640, 190, 545);
    g.bezierCurveTo(192, 450, 238, 390, 232, 300);
    g.bezierCurveTo(224, 222, 150, 212, 92, 218);
    g.bezierCurveTo(28, 226, 18, 300, 42, 372);
    g.bezierCurveTo(74, 450, 116, 500, 78, 580);
    g.bezierCurveTo(38, 650, 52, 740, 120, 742);
    g.fill();
    [[62, 144, 36, 58], [122, 116, 21, 52], [163, 128, 18, 46], [198, 156, 16, 40], [227, 196, 14, 30]].forEach(([x, y, a, b], i) => blob(x, y, a, b, 0.07 * i - 0.08));
    // drops that fell off him
    const R = rng(4);
    for (let i = 0; i < 16; i++) blob(R() * w, R() * h, 3 + R() * 7, 3 + R() * 8);
  });

export interface Print {
  at: V3;
  yaw: number;
  t0: number;
  left: boolean;
}

/** Everything this video adds to the stage. */
export class Set {
  readonly street = new Street();
  readonly pane = new Pane();
  readonly him = new Silbon();
  readonly you = plain(YOU);
  /** You in bed: the same head on a small body, because nobody sees what is under the blanket. */
  readonly lying = plain({...KID, color: YOU.color, head: YOU.head, eye: YOU.eye});
  /** Keeps the lamp that is meant for him off your head. Only its shadow exists. */
  readonly shield: THREE.Mesh;
  /** The inside of your blanket. */
  readonly tent: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private prints: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>[];

  constructor(s: Stage) {
    const foot = sole();
    this.prints = Array.from({length: 8}, () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.4), new THREE.MeshStandardMaterial({color: '#06080b', roughness: 0.14, metalness: 0.1, transparent: true, depthWrite: false, alphaMap: foot, map: foot, envMap: s.room.env, envMapIntensity: 1.1}));
      m.receiveShadow = true;
      return m;
    });
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(1.3, 40, 30), new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, transparent: true, shadowSide: THREE.FrontSide}));
    this.shield.scale.set(...YOU.head);
    this.shield.castShadow = true;
    this.lying.head.add(this.shield);
    const g = new THREE.SphereGeometry(0.62, 120, 80);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const a = Math.atan2(z, x);
      const k = 1 + 0.1 * n1(a * 2.3 + y * 2, 3) + 0.05 * n1(a * 7 + y * 5, 6) + 0.02 * Math.sin(a * 17 + y * 22);
      p.setXYZ(i, x * k, y * 0.5 * k, z * k);
    }
    g.computeVertexNormals();
    this.tent = new THREE.Mesh(g, new THREE.MeshStandardMaterial({color: '#46536e', roughness: 1, side: THREE.BackSide, bumpMap: T.weave([30, 16]), bumpScale: 1.2}));
    s.extra.add(this.street.group, this.pane.mesh, this.him.f.group, this.him.sack, this.you.group, this.lying.group, this.tent, ...this.prints);
    for (const o of s.extra.children) o.visible = false; // built in the middle of a frame, after the stage hid everything
  }

  /** Wet footprints. Each one is there from its `t0` on. `shine` is how much of your warm room they mirror. */
  walk(t: number, list: Print[], shine = 1.1) {
    list.forEach(({at, yaw, t0, left}, i) => {
      const m = this.prints[i];
      m.visible = t >= t0;
      const k = eout(t0, t0 + 0.14, t);
      m.position.copy(at);
      m.rotation.set(-Math.PI / 2, 0, yaw + Math.PI);
      m.scale.set((left ? -1 : 1) * (0.86 + 0.14 * k), 0.9 + 0.1 * k, 1);
      m.material.side = THREE.DoubleSide;
      m.material.opacity = 0.9 * k;
      m.material.envMapIntensity = shine;
    });
  }
}

const made = new WeakMap<Stage, Set>();
/** Builds this video's set the first time a shot asks for it. */
export const set = (s: Stage) => {
  let p = made.get(s);
  if (!p) made.set(s, (p = new Set(s)));
  return p;
};
