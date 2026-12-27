import * as THREE from 'three';
import {bend, DAD, Figure, KID, limbMaterial, Tube, UNKNOWN, type Build, type Pose} from '../three/figure';
import {mesh, std} from '../three/room';
import type {Stage} from '../three/stage';
import * as T from '../three/textures';
import {clamp, lerp, n1, rng, ss, v, V3} from '../three/util';

// Who is on board: her, him, and the people who drank theirs. Nobody has a mouth.

export const HER: Build = {color: '#efebe4', head: [0.15, 0.196, 0.153], neck: 0.13, torso: 0.54, hip: 1.03, thigh: 0.51, shin: 0.51, upper: 0.36, fore: 0.37, hand: 0.1, finger: 1.4, shoulder: 0.13, r: 0.0275, eye: [0.27, 0.4, 0.08]};
const HIM: Build = {...UNKNOWN, color: '#8d8890', head: [0.142, 0.206, 0.152], neck: 0.12, torso: 0.6, hip: 1.05, thigh: 0.53, shin: 0.53, upper: 0.46, fore: 0.47, hand: 0.112, finger: 1.75, shoulder: 0.17, r: 0.0285, eye: [0.31, 0.4, 0.05]};
const PAX: Build[] = [
  {...DAD, torso: 0.46, color: '#e2ddd4'},
  {...DAD, torso: 0.42, head: [0.17, 0.168, 0.165], color: '#d6d2cc', eye: [0.3, 0.42, 0.04]},
  {...DAD, torso: 0.5, head: [0.146, 0.186, 0.155], color: '#e8e2d6', eye: [0.27, 0.36, 0.08]},
  {...KID, torso: 0.36, color: '#dfe0df'},
  {...DAD, torso: 0.44, head: [0.16, 0.18, 0.163], color: '#cfcdcb', eye: [0.29, 0.39, 0.05]},
];

type Env = THREE.Texture | null;
const NAVY = '#141d33';
const WAX = '#a40d14';

/** Smooth line through (position, value) points. */
const keys = (...k: [number, number][]) => (t: number) => {
  let i = 0;
  while (i < k.length - 2 && t > k[i + 1][0]) i++;
  return lerp(k[i][1], k[i + 1][1], ss(k[i][0], k[i + 1][0], t));
};
const cloth = () => ({bumpMap: T.weave([3, 9]), bumpScale: 0.35});
const put = (o: THREE.Object3D, at: V3, up: V3, fwd: V3) => {
  const x = v().crossVectors(up, fwd).normalize();
  o.position.copy(at);
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, v().crossVectors(x, up)));
};

/** A jacket whose sleeves follow the arms: used by both of them. */
class Jacket {
  private body = new Tube(26, 32);
  private sleeve = [new Tube(26, 18), new Tube(26, 18)];
  private cuff = [new Tube(5, 32), new Tube(5, 32)];
  private stripes: Tube[][] = [];
  readonly girth: (t: number) => number;
  constructor(readonly f: Figure, color: string, env: Env, private o: {body: [number, number][]; arm: number; cuffs: string; stripes?: number}) {
    const wool = std({color, roughness: 0.62, envMap: env, envMapIntensity: 0.16, ...cloth()});
    this.girth = keys(...o.body);
    const add = (t: Tube, m: THREE.Material) => (mesh(t.geo, m, f.group).frustumCulled = false);
    add(this.body, wool);
    for (const i of [0, 1]) {
      add(this.sleeve[i], wool);
      add(this.cuff[i], std({color: o.cuffs, roughness: 0.7}));
      this.stripes.push(Array.from({length: o.stripes ?? 0}, () => new Tube(4, 18)));
      this.stripes[i].forEach((t) => add(t, std({color: '#d6a845', roughness: 0.32, metalness: 0.75, envMap: env, envMapIntensity: 0.7})));
    }
  }
  follow() {
    const {hip, mid, top, up, S, E, H} = this.f.bones;
    this.body.set(bend(hip.clone().addScaledVector(up, 0.01), mid, top.clone().addScaledVector(up, -0.012), 26, 0.9), this.girth);
    const w = this.o.arm;
    for (const i of [0, 1]) {
      const d = H[i].clone().sub(E[i]);
      const on = (k: number) => E[i].clone().addScaledVector(d, k);
      this.sleeve[i].set(bend(S[i], E[i], on(0.83), 26), (t) => w * lerp(1.16, 0.86, t));
      this.cuff[i].set([0, 1, 2, 3, 3.1].map((k) => on(0.86 + k * 0.016)), (k) => (k < 1 ? w * 0.83 : 0.001)); // cut off flat
      this.stripes[i].forEach((s, k) => s.set([0, 1, 2, 3].map((j) => on(0.76 - k * 0.052 + j * 0.006)), () => w * 0.905));
    }
  }
}

// ---------------------------------------------------------------- the smile

const SW = 1024;
const SH = 640;
/** Middle line of the smile, x -1..1, in canvas pixels. */
const lipLine = (x: number): [number, number] => [SW / 2 + x * SW * 0.4, SH * (0.69 - 0.52 * Math.pow(Math.abs(x), 1.9))];
const fat = (x: number) => 64 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x), 3.2)), 0.6) + 5;

/** Lipstick on bare skin. `smear` 0..1 is how far a finger has dragged it. `bump` paints height instead of colour. */
const paintSmile = (g: CanvasRenderingContext2D, smear: number, bump: boolean, rough: number) => {
  const R = rng(5);
  g.clearRect(0, 0, SW, SH);
  if (bump) {
    g.fillStyle = '#000';
    g.fillRect(0, 0, SW, SH);
  }
  g.lineCap = g.lineJoin = 'round';
  const stroke = (off: number, x0: number, x1: number, width: number, color: string, wob: number, seed: number) => {
    g.strokeStyle = color;
    g.lineWidth = width;
    g.beginPath();
    for (let i = 0; i <= 40; i++) {
      const x = lerp(x0, x1, i / 40);
      const [a, b] = lipLine(x);
      const y = b + off * fat(x) + n1(x * 5, seed) * wob;
      if (i) g.lineTo(a, y);
      else g.moveTo(a, y);
    }
    g.stroke();
  };
  for (let i = 0; i < 74; i++) {
    const off = lerp(-0.86, 0.9, R());
    const reach = Math.sqrt(1 - Math.min(1, off * off) * 0.72);
    const a = -reach * lerp(0.9, 1.02, R());
    const b = reach * lerp(0.9, 1.02, R());
    const q = R();
    const tone = bump ? `rgba(255,255,255,${0.2 + 0.25 * R()})` : q < 0.2 ? '#7c070d' : q < 0.72 ? '#a20d15' : q < 0.94 ? '#b9131b' : '#cf2a2c';
    stroke(off, a, b, lerp(5, 15, R()), tone, rough * lerp(1, 5, R()), i);
  }
  // where the lips would meet
  stroke(-0.06, -0.93, 0.93, 6, bump ? '#000' : '#3d0206', rough * 3, 90);
  if (!bump) {
    g.globalCompositeOperation = 'destination-out'; // skin showing through, where the stick skipped
    for (let i = 0; i < 46 * rough; i++) {
      const x = lerp(-0.96, 0.96, R());
      const [a, b] = lipLine(x);
      g.globalAlpha = 0.25 + 0.6 * R();
      g.beginPath();
      g.ellipse(a, b + lerp(-0.95, 0.95, R()) * fat(x), 3 + 16 * R(), 1 + 1.6 * R(), -x * 0.8, 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  if (smear <= 0 || bump) return; // too thin to stand up from the skin
  // the finger drags it from the middle out to one cheek: wide soft bands first, streaks on top
  for (let i = 0; i < 76; i++) {
    const soft = i < 34;
    const x0 = lerp(-0.05, 0.8, R());
    const [a, b] = lipLine(x0);
    const y = b + lerp(-0.6, 0.8, R()) * fat(x0);
    const run = 390 * smear * lerp(soft ? 0.45 : 0.6, 1, R()) * (1 - 0.62 * Math.max(0, x0));
    const end = y - (105 + 60 * (R() - 0.5)) * smear;
    const alpha = soft ? 0.24 + 0.16 * R() : 0.12 + 0.26 * R();
    const fade = g.createLinearGradient(a, y, a + run + 1, end);
    const c = `${150 + 36 * R()},${12 + 12 * R()},${20 + 8 * R()}`;
    fade.addColorStop(0, `rgba(${c},${alpha})`);
    fade.addColorStop(0.72, `rgba(${c},${alpha * 0.8})`);
    fade.addColorStop(1, `rgba(${c},0)`);
    g.strokeStyle = fade;
    g.lineWidth = soft ? lerp(34, 62, R()) : lerp(5, 18, R() * R());
    g.filter = `blur(${soft ? 9 : 2.5}px)`;
    g.beginPath();
    g.moveTo(a, y);
    g.quadraticCurveTo(a + run * 0.6, y + 14 * smear, a + run, end);
    g.stroke();
  }
  g.filter = 'none';
};

/** A smile that sits on somebody's skin. */
export class Smile {
  readonly mesh: THREE.Mesh;
  private c: [CanvasRenderingContext2D, THREE.CanvasTexture][] = [];
  private key = '';
  constructor(f: Figure, env: Env, private rough = 1, width = 0.86) {
    for (let i = 0; i < 2; i++) {
      const c = document.createElement('canvas');
      c.width = SW;
      c.height = SH;
      const t = new THREE.CanvasTexture(c);
      t.anisotropy = 8;
      if (!i) t.colorSpace = THREE.SRGBColorSpace;
      this.c.push([c.getContext('2d')!, t]);
    }
    const geo = new THREE.SphereGeometry(1, 64, 40, Math.PI / 2 - width, width * 2, Math.PI / 2 + 0.16, 0.86);
    this.mesh = mesh(geo, new THREE.MeshStandardMaterial({map: this.c[0][1], bumpMap: this.c[1][1], bumpScale: 2.2, transparent: true, depthWrite: false, roughness: 0.3, envMap: env, envMapIntensity: 0.4}), f.head, [0, 0, 0], false);
    this.mesh.scale.set(...f.b.head).multiplyScalar(1.011);
    this.set(0);
  }
  set(smear: number) {
    const key = smear.toFixed(3);
    this.mesh.visible = true;
    if (key === this.key) return;
    this.key = key;
    this.c.forEach(([g, t], i) => {
      paintSmile(g, smear, i === 1, this.rough);
      t.needsUpdate = true;
    });
  }
}

// ---------------------------------------------------------------- the crew

export class Crew {
  readonly her = new Figure(HER);
  readonly him = new Figure(HIM);
  readonly pax = PAX.map((b) => new Figure(b, 0.6));
  readonly smile: Smile;
  readonly smiles: Smile[];
  private herJacket: Jacket;
  private hisJacket: Jacket;
  private skirt = new Tube(40, 32);
  private scarf = new THREE.Group();
  private tails = [new Tube(12, 12), new Tube(12, 12)];
  private pin = new THREE.Group();
  private buttons: THREE.Mesh[] = [];
  private shoes: THREE.Group[] = [];
  private shirt = new THREE.Group();
  readonly cap = new THREE.Group();
  private suit: {m: THREE.MeshStandardMaterial; color: THREE.Color; env: number}[] = [];

  constructor(s: Stage) {
    const {env} = s.room;
    for (const f of [this.her, this.him, ...this.pax]) {
      f.glasses.visible = f.hat.visible = f.crack.visible = false;
      s.extra.add(f.group);
    }
    const gold = std({color: '#d9ab4a', roughness: 0.25, metalness: 0.95, envMap: env, envMapIntensity: 0.9});
    const red = std({color: '#8e0f18', roughness: 0.5, envMap: env, envMapIntensity: 0.25, bumpMap: T.weave([2, 2]), bumpScale: 0.2});

    // her uniform
    const {her} = this;
    this.herJacket = new Jacket(her, NAVY, env, {body: [[0, 0.079], [0.18, 0.077], [0.46, 0.053], [0.78, 0.069], [0.92, 0.063], [1, 0.03]], arm: 0.0345, cuffs: '#e9e7e2'});
    const wool = std({color: NAVY, roughness: 0.62, envMap: env, envMapIntensity: 0.16, ...cloth()});
    mesh(this.skirt.geo, wool, her.group).frustumCulled = false;
    her.group.add(this.scarf, this.pin);
    const roll = mesh(new THREE.TorusGeometry(0.0375, 0.0165, 14, 40).rotateX(Math.PI / 2), red, this.scarf);
    roll.scale.y = 1.15;
    mesh(new THREE.SphereGeometry(0.019, 20, 14), red, this.scarf, [0.03, -0.004, 0.044]).scale.set(1, 1.15, 0.8);
    for (const t of this.tails) mesh(t.geo, red, this.scarf).frustumCulled = false;
    this.tails[0].set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => v(0.032 + i * 0.0036, -0.01 - i * 0.0086, 0.049 + 0.008 * Math.sin(i * 0.4))), keys([0, 0.007], [0.8, 0.0155], [1, 0.009]));
    this.tails[1].set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => v(0.026 - i * 0.0012, -0.012 - i * 0.0074, 0.051 + 0.007 * Math.sin(i * 0.5))), keys([0, 0.006], [0.8, 0.0135], [1, 0.008]));
    for (const x of [-1, 1]) {
      const w = mesh(new THREE.SphereGeometry(1, 20, 10), gold, this.pin, [x * 0.0165, 0.001, 0]);
      w.scale.set(0.0145, 0.0042, 0.0018);
      w.rotation.z = x * 0.16;
    }
    mesh(new THREE.SphereGeometry(0.0055, 16, 12), gold, this.pin).scale.z = 0.5;
    for (let i = 0; i < 3; i++) this.buttons.push(mesh(new THREE.SphereGeometry(0.0062, 16, 12), gold, her.group));
    const patent = std({color: '#0a0a0d', roughness: 0.16, envMap: env, envMapIntensity: 0.7});
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group();
      const shoe = new Tube(18, 18);
      shoe.set(bend(v(0, 0.018, -0.026), v(0, -0.026, 0.05), v(0, -0.053, 0.135), 18, 0.7), keys([0, 0.03], [0.35, 0.029], [0.75, 0.031], [1, 0.014]));
      mesh(shoe.geo, patent, g).frustumCulled = false;
      const spike = mesh(new THREE.CylinderGeometry(0.013, 0.0055, 0.088, 16), patent, g, [0, -0.034, -0.036]);
      spike.rotation.x = -0.1;
      her.group.add(g);
      this.shoes.push(g);
      her.feet[i].visible = false;
    }
    this.hair(env);
    this.smile = new Smile(her, env, 0.7);
    this.smiles = this.pax.map((f, i) => new Smile(f, env, 1.5, 0.8 + 0.05 * (i % 3)));

    // his
    const {him} = this;
    this.hisJacket = new Jacket(him, '#0d1220', env, {body: [[0, 0.088], [0.3, 0.083], [0.6, 0.09], [0.85, 0.1], [0.94, 0.085], [1, 0.036]], arm: 0.039, cuffs: '#d9d7d2', stripes: 4});
    him.group.add(this.shirt);
    const white = std({color: '#cfcdc8', roughness: 0.75});
    const collar = mesh(new THREE.TorusGeometry(0.04, 0.0135, 12, 36).rotateX(Math.PI / 2), white, this.shirt, [0, 0.012, 0]);
    collar.scale.y = 1.5;
    const front = (top: number, end: number, lift: number, m: THREE.Material) => {
      const g = new THREE.PlaneGeometry(1, 1, 12, 14);
      const a = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        const k = 0.5 - a.getY(i); // 0 at the collar, 1 at the point
        const y = -0.006 - 0.2 * k;
        const r = this.hisJacket.girth(1 + y / HIM.torso) + lift;
        const th = a.getX(i) * 2 * lerp(top, end, k);
        a.setXYZ(i, Math.sin(th) * r, y, Math.cos(th) * r);
      }
      g.computeVertexNormals();
      mesh(g, m, this.shirt, [0, 0, 0], false);
    };
    front(0.72, 0.03, 0.0035, white);
    front(0.12, 0.1, 0.007, std({color: '#07080b', roughness: 0.42, envMap: env, envMapIntensity: 0.3}));
    him.head.add(this.cap);
    this.peaked(env, std({color: '#d9ab4a', roughness: 0.25, metalness: 0.95, envMap: env, envMapIntensity: 0.9}));
    for (const f of [her, him, s.kid, this.pax[2]]) f.refine(); // everyone who gets a close-up
    // his fingertips are the colour of her lipstick, from the first picture on
    const stained = limbMaterial(HIM.color, him.rim);
    stained.vertexColors = true;
    stained.roughness = 0.5;
    const tint = new THREE.Color(WAX).multiplyScalar(1.25);
    for (const g of him.grips)
      for (const f of g.children.slice(1) as THREE.Mesh[]) {
        const uv = f.geometry.attributes.uv as THREE.BufferAttribute;
        const c = new Float32Array(uv.count * 3);
        for (let i = 0; i < uv.count; i++) {
          const k = ss(0.6, 0.76, uv.getY(i) + 0.03 * Math.sin(uv.getX(i) * 12.6));
          c.set([lerp(1, tint.r * 1.7, k), lerp(1, tint.g * 1.7, k), lerp(1, tint.b * 1.7, k)], i * 3);
        }
        f.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3));
        f.material = stained;
      }

    him.group.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m?.isMeshStandardMaterial && m !== him.skin && !m.userData.carved && !this.suit.some((x) => x.m === m)) this.suit.push({m, color: m.color.clone(), env: m.envMapIntensity});
    });
    for (const x of s.extra.children) x.visible = false;
  }

  /** Black hair, pulled back hard. It dips under the skin at the hairline. */
  private hair(env: Env) {
    const [hx, hy, hz] = HER.head;
    const strands = T.tex(1024, 256, (g, w, h) => {
      g.fillStyle = '#777';
      g.fillRect(0, 0, w, h);
      const R = rng(8);
      for (let i = 0; i < 1500; i++) {
        g.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '0,0,0'},${0.1 + 0.4 * R()})`;
        g.fillRect(R() * w, 0, 0.6 + 2 * R(), h);
      }
    }, false);
    const m = std({color: '#0b090c', roughness: 0.36, bumpMap: strands, bumpScale: 1.4, envMap: env, envMapIntensity: 0.55});
    const geo = new THREE.SphereGeometry(1, 144, 96);
    const a = geo.attributes.position as THREE.BufferAttribute;
    const line = keys([0, 0.66], [0.5, 0.56], [1.0, 0.2], [1.5, -0.14], [2.0, -0.4], [3.15, -0.62]);
    const p = v();
    const seen: boolean[] = [];
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i);
      const phi = Math.abs(Math.atan2(p.x, p.z));
      const k = ss(-0.05, 0.075, p.y - line(phi) - 0.012 * n1(Math.atan2(p.x, p.z) * 9, 3));
      const r = lerp(0.955, 1.046, k);
      seen.push(k > 0);
      a.setXYZ(i, p.x * r * hx, p.y * r * hy, p.z * r * hz);
    }
    geo.computeVertexNormals();
    // the rest would show through her eye sockets
    const ix = Array.from(geo.index!.array);
    geo.setIndex(ix.filter((_, i) => [0, 1, 2].some((j) => seen[ix[i - (i % 3) + j]])));
    mesh(geo, m, this.her.head);
    const bun = mesh(new THREE.SphereGeometry(0.066, 48, 32), m, this.her.head, [0, hy * 1.14, -hz * 0.5]);
    bun.scale.set(1, 0.82, 1);
    bun.rotation.x = -0.5;
    const band = mesh(new THREE.TorusGeometry(0.043, 0.0115, 12, 40), std({color: '#8e0f18', roughness: 0.5}), this.her.head, [0, hy * 0.985, -hz * 0.42]);
    band.rotation.x = Math.PI / 2 - 0.5;
  }

  private peaked(env: Env, gold: THREE.Material) {
    const [hx, hy, hz] = HIM.head;
    const c = this.cap;
    const white = std({color: '#d8d8d6', roughness: 0.7, bumpMap: T.weave([8, 8]), bumpScale: 0.25});
    const black = std({color: '#0a0b0f', roughness: 0.6});
    const gloss = std({color: '#08090b', roughness: 0.2, envMap: env, envMapIntensity: 0.3, side: THREE.DoubleSide});
    const band = mesh(new THREE.CylinderGeometry(1, 1, 0.052, 56, 1, true), black, c, [0, 0, 0]);
    band.scale.set(hx * 1.02, 1, hz * 1.03);
    (band.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    const crown = mesh(
      new THREE.LatheGeometry([[1.0, 0.012], [1.2, 0.03], [1.29, 0.043], [1.27, 0.05], [1.05, 0.066], [0.5, 0.079], [0.0, 0.082]].map(([x, y]) => new THREE.Vector2(x, y)), 64),
      white,
      c,
    );
    crown.scale.set(hx * 1.02, 1, hz * 1.03);
    crown.rotation.x = -0.06;
    // visor: a tongue that starts at the band and dips over the eyes
    const n = 40;
    const pos: number[] = [];
    const ix: number[] = [];
    for (let i = 0; i <= n; i++) {
      const th = lerp(-1.08, 1.08, i / n);
      const w = Math.pow(Math.cos((th / 1.08) * Math.PI * 0.5), 0.62);
      for (let j = 0; j <= 6; j++) {
        const r = 1.02 + 0.52 * w * (j / 6);
        pos.push(Math.sin(th) * hx * r, -0.02 - 0.035 * w * Math.pow(j / 6, 1.3), Math.cos(th) * hz * r);
        if (i < n && j < 6) {
          const k = i * 7 + j;
          ix.push(k, k + 1, k + 7, k + 1, k + 8, k + 7);
        }
      }
    }
    const vg = new THREE.BufferGeometry();
    vg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    vg.setIndex(ix);
    vg.computeVertexNormals();
    mesh(vg, gloss, c);
    const braid = new Tube(30, 8);
    braid.set(Array.from({length: 30}, (_, i) => {
      const th = lerp(-1.05, 1.05, i / 29);
      return v(Math.sin(th) * hx * 1.06, -0.014, Math.cos(th) * hz * 1.07);
    }), () => 0.0042);
    mesh(braid.geo, gold, c).frustumCulled = false;
    const badge = mesh(new THREE.SphereGeometry(1, 24, 16), gold, c, [0, 0.026, hz * 1.12]);
    badge.scale.set(0.017, 0.02, 0.007);
    for (const x of [-1, 1]) {
      const w = mesh(new THREE.SphereGeometry(1, 20, 10), gold, c, [x * 0.028, 0.025, hz * 1.1]);
      w.scale.set(0.02, 0.0062, 0.0035);
      w.rotation.set(0, x * 0.25, x * 0.22);
    }
    c.position.set(0, hy * 0.62, 0.0);
    c.rotation.x = 0.03;
  }

  /** Her, in uniform. `smear` is how far the smile has been wiped; `null` leaves her without one. */
  hostess(p: Pose, smear: number | null = 0) {
    const {her} = this;
    her.pose(p);
    this.herJacket.follow();
    const {hip, mid, top, up, K, F} = her.bones;
    const fwd = v(0, -up.z, up.y).normalize();
    const knees = K[0].clone().add(K[1]).multiplyScalar(0.5);
    const drop = knees.sub(hip);
    this.skirt.set(Array.from({length: 40}, (_, i) => hip.clone().addScaledVector(up, 0.03).addScaledVector(drop, (i / 39) * 1.02)), keys([0, 0.06], [0.12, 0.081], [0.4, 0.092], [0.97, 0.083], [0.975, 0.083], [1, 0.004]));
    put(this.scarf, top.clone().addScaledVector(up, 0.012), up, fwd);
    const chest = mid.clone().lerp(top, 0.52);
    put(this.pin, chest.clone().addScaledVector(fwd, 0.0655).add(v(0.03, 0, 0)), up, fwd.clone().add(v(0.45, 0, 0)).normalize());
    this.buttons.forEach((b, i) => {
      const k = 0.24 + i * 0.13;
      b.position.copy(hip).lerp(mid, clamp(k * 2)).lerp(top, clamp(k * 2 - 1)).addScaledVector(fwd, [0.07, 0.058, 0.055][i]);
    });
    this.shoes.forEach((g, i) => g.position.copy(F[i]).add(v(0, 0.0, 0)));
    if (smear === null) this.smile.mesh.visible = false;
    else this.smile.set(smear);
  }

  /** `lit` is how much light he lets fall on himself, `hands` the same for his hands. */
  captain(p: Pose, lit = 1, hands = lit) {
    const {him} = this;
    him.pose(p);
    this.hisJacket.follow();
    const {top, up} = him.bones;
    put(this.shirt, top.clone().addScaledVector(up, 0.0), up, v(0, -up.z, up.y).normalize());
    him.shade(lit);
    him.skin.color.set(HIM.color).multiplyScalar(hands);
    for (const x of this.suit) {
      const k = x.m.vertexColors ? hands : lit;
      x.m.color.copy(x.color).multiplyScalar(k);
      x.m.envMapIntensity = x.env * k;
    }
  }

  passenger(i: number, p: Pose, smile = true) {
    const f = this.pax[i];
    f.pose(p);
    this.smiles[i].mesh.visible = smile;
  }
}

const made = new WeakMap<Stage, Crew>();
export const crew = (s: Stage) => {
  let c = made.get(s);
  if (!c) made.set(s, (c = new Crew(s)));
  return c;
};
