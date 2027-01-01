import * as THREE from 'three';
import {Tube} from '../three/figure';
import {mesh, rbox, std} from '../three/room';
import type {Cam, Stage} from '../three/stage';
import * as T from '../three/textures';
import {clamp, fbm, lerp, n1, rng, ss, v, V3} from '../three/util';
import {makeYou, wardrobe, Whistler} from './people';

/** Middle of this set. It stands far from the others, so that they never light each other. */
export const X = 200;
/** A point in this set: x to the right, z toward you, the plain at negative z. */
export const w = (x: number, y: number, z: number) => v(X + x, y, z);
/** The window, seen from inside: its middle, and how wide and high the hole is. */
const WIN = {x: 0.05, y0: 0.85, y1: 2.02, half: 0.5};
export const SILL = v(0, WIN.y0 + 0.012, -0.07);

/** Where the dirt road runs, out to the spot where he stands. */
export const lane = (z: number) => 2.2 + 1.6 * Math.sin(z * 0.11);
/** Height of the ground. Flat around the house. */
export const land = (x: number, z: number) => {
  const road = 1 - ss(0.6, 1.3, Math.abs(x - lane(z)));
  const out = ss(-1, -7, z);
  return out * (0.5 * (fbm(x * 0.11 + 9, z * 0.11, 3) - 0.5) * (1 - 0.8 * road) + 0.07 * (fbm(x * 1.6, z * 1.6, 7) - 0.5)) - 0.05 * road * out - 0.04;
};

const h2 = (i: number, j: number, s: number) => {
  const a = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453;
  return a - Math.floor(a);
};

const grassMaterial = (u: Record<string, THREE.IUniform>) => {
  const m = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide});
  m.userData.carved = true; // it bends in its own shader
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uT; uniform vec4 uWave;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <project_vertex>', `
vec4 mvPosition = instanceMatrix*vec4(transformed, 1.0);
{ vec2 at = instanceMatrix[3].xz; float up = transformed.y*transformed.y*length(instanceMatrix[1].xyz);
  float wind = 0.05 + 0.05*sin(uT*1.7 + at.x*0.55 + at.y*0.35) + 0.018*sin(uT*4.1 + at.x*2.3);
  vec2 d = at - uWave.xy; float r = length(d); // his whistle runs through the grass in rings
  float ring = pow(max(0.0, sin((r - uT*uWave.z)*0.9)), 5.0)*uWave.w;
  vec2 push = vec2(wind, wind*0.4) + d/max(r, 0.01)*ring*0.55;
  mvPosition.xz += push*up; mvPosition.y -= ring*up*0.22; }
mvPosition = modelViewMatrix*mvPosition;
gl_Position = projectionMatrix*mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  return m;
};
/** One tuft: `n` thin blades that lean outward. */
const tuft = (n: number, seed: number) => {
  const R = rng(seed);
  const pos: number[] = [];
  const col: number[] = [];
  const ix: number[] = [];
  const [root, tip] = [new THREE.Color('#151a12'), new THREE.Color('#a79f74')];
  for (let b = 0; b < n; b++) {
    const a = R() * Math.PI * 2;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const [lean, h, half, r] = [0.1 + 0.42 * R() * R(), 0.5 + 0.5 * R(), 0.007 + 0.006 * R(), 0.09 * R()];
    const tone = 0.7 + 0.5 * R();
    const at = pos.length / 3;
    for (let k = 0; k < 4; k++) {
      const u = k / 3;
      const c = root.clone().lerp(tip, u ** 1.3).multiplyScalar(tone);
      for (const side of k < 3 ? [-1, 1] : [0]) {
        pos.push(dx * (r + lean * h * u * u) - dz * half * side * (1 - 0.5 * u), h * (u - 0.12 * lean * u * u), dz * (r + lean * h * u * u) + dx * half * side * (1 - 0.5 * u));
        col.push(c.r, c.g, c.b);
      }
    }
    for (const q of [0, 2]) ix.push(at + q, at + q + 1, at + q + 2, at + q + 1, at + q + 3, at + q + 2);
    ix.push(at + 4, at + 5, at + 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix);
  return g;
};
const MOST = 5200;

export const lantern = () => {
  const g = new THREE.Group();
  const iron = std({color: '#2b2f33', roughness: 0.45, metalness: 0.6});
  const flame = new THREE.MeshBasicMaterial({color: '#fff'});
  mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.045, 28), iron, g, [0, 0.0225, 0]);
  mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.02, 24), iron, g, [0, 0.054, 0]);
  mesh(new THREE.CylinderGeometry(0.018, 0.046, 0.045, 24), iron, g, [0, 0.196, 0]);
  const glass = new THREE.LatheGeometry([[0.03, 0.06], [0.05, 0.09], [0.053, 0.12], [0.044, 0.155], [0.032, 0.178]].map(([a, b]) => new THREE.Vector2(a, b)), 32);
  mesh(glass, new THREE.MeshStandardMaterial({color: '#ffdca8', transparent: true, opacity: 0.16, roughness: 0.08, side: THREE.DoubleSide, depthWrite: false}), g, [0, 0, 0], false);
  mesh(new THREE.SphereGeometry(1, 16, 20), flame, g, [0, 0.105, 0], false).scale.set(0.0125, 0.03, 0.0125);
  for (const k of [-1, 1]) mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.16, 8), iron, g, [k * 0.059, 0.115, 0]);
  const ring = mesh(new THREE.TorusGeometry(0.052, 0.003, 8, 32, Math.PI), iron, g, [0, 0.2, 0]);
  ring.scale.y = 1.35;
  return {group: g, flame};
};

/** How the night is set up for one shot. */
export interface Night {
  /** Where the moon stands, as a direction from the camera, and how big it is. */
  moon?: V3;
  size?: number;
  /** Where its light comes from (a cheat: higher than the moon itself), how strong, and the spot that needs sharp shadows. */
  light?: V3;
  k?: number;
  at?: V3;
  /** Spots without grass: x, z and radius. */
  clear?: [number, number, number][];
  /** Who whistles, and how hard the grass bends. */
  wave?: [V3, number];
  fog?: number;
  mist?: number;
  palms?: boolean;
  house?: boolean;
}

export class Llanos {
  /** Always visible: lights and all, so that no shot has to rebuild the materials. */
  readonly out = new THREE.Group();
  readonly house = new THREE.Group();
  readonly roof = new THREE.Group();
  /** From far away the window is one warm square. */
  private home!: THREE.Mesh;
  /** Things on and around the window sill. */
  readonly sashes: THREE.Group[] = [];
  readonly ristra = new THREE.Group();
  readonly lamp = lantern();
  readonly his = lantern();
  readonly breath: THREE.MeshBasicMaterial;
  /** Nico's phone, seen from both sides, and the leash without a dog. */
  readonly nicoPhone = new THREE.Group();
  readonly nicoScreen = new THREE.MeshBasicMaterial();
  readonly leash: THREE.Mesh;
  private line = new Tube(26, 8);
  readonly hat: THREE.Object3D;
  readonly you = makeYou();
  readonly him: Whistler;
  readonly dress: ReturnType<typeof wardrobe>;
  private puffs: THREE.Mesh[] = [];
  private drops: THREE.Mesh[] = [];
  private sky = new THREE.Group();
  private disc: THREE.Mesh;
  private halo: THREE.Mesh;
  private sun = new THREE.DirectionalLight('#a9c6ff', 1);
  private grass: THREE.InstancedMesh;
  private wind = {uT: {value: 0}, uWave: {value: new THREE.Vector4()}};
  private mist: THREE.Mesh[] = [];
  private palms: THREE.Group;
  private fog = new THREE.FogExp2('#1b2c4d', 0.02);

  constructor(s: Stage) {
    const {env} = s.room;
    this.out.position.x = X;
    s.extra.add(this.out);
    this.out.add(this.house, this.sky);
    this.him = new Whistler(s.real);
    this.dress = wardrobe(s.kid, s.dad);
    s.extra.add(this.you.group, this.him.f.group);
    this.buildGround();
    this.grass = new THREE.InstancedMesh(tuft(11, 4), grassMaterial(this.wind), MOST);
    this.grass.frustumCulled = false;
    this.grass.receiveShadow = true;
    this.out.add(this.grass);
    [this.disc, this.halo] = this.buildSky();
    this.palms = this.buildPalms();
    this.breath = this.buildHouse(env, s.room.glass);

    const slab = std({color: '#101318', roughness: 0.35});
    mesh(rbox(0.07, 0.145, 0.009, 0.004), slab, this.nicoPhone);
    mesh(new THREE.PlaneGeometry(0.064, 0.136), this.nicoScreen, this.nicoPhone, [0, 0, 0.0052], false);
    this.leash = mesh(this.line.geo, std({color: '#7a2f1c', roughness: 0.8}), s.extra);
    this.leash.frustumCulled = false;
    // what is left of the man who whistled back
    this.hat = s.dad.head.children[s.dad.head.children.length - 1].clone();
    s.extra.add(this.nicoPhone, this.his.group, this.hat);
    for (const k of [1.0, 0.8, 1.2, 0.9, 1.1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.14 * k, 0.14 * k), new THREE.MeshBasicMaterial({map: soft(k), transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending}));
      this.puffs.push(p);
      s.extra.add(p);
    }
    // built in the middle of a frame, after the stage hid everything
    for (const o of s.extra.children) o.visible = false;
  }

  // ---------------------------------------------------------------- the plain

  private buildGround() {
    const geo = new THREE.PlaneGeometry(64, 60, 256, 240).rotateX(-Math.PI / 2).translate(0, 0, -22);
    const p = geo.attributes.position;
    const col = new Float32Array(p.count * 3);
    const [dirt, dry, deep] = [new THREE.Color('#a48b63'), new THREE.Color('#5d5a3c'), new THREE.Color('#2b2f20')];
    for (let i = 0; i < p.count; i++) {
      const [x, z] = [p.getX(i), p.getZ(i)];
      p.setY(i, land(x, z));
      const off = Math.abs(x - lane(z));
      const ruts = 0.72 + 0.28 * ss(0.05, 0.28, Math.abs(off - 0.42));
      const c = deep.clone().lerp(dry, fbm(x * 0.5, z * 0.5, 2)).lerp(dirt.clone().multiplyScalar(ruts), 1 - ss(0.6, 1.1, off + 0.5 * (fbm(x * 1.3, z * 1.3, 8) - 0.5)));
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    mesh(geo, std({vertexColors: true, roughness: 1, bumpMap: T.grime(18, 5, [34, 32]), bumpScale: 2.4}), this.out, [0, 0, 0], false);
  }

  private buildSky(): [THREE.Mesh, THREE.Mesh] {
    const flat = (o: THREE.MeshBasicMaterialParameters) => new THREE.MeshBasicMaterial({fog: false, ...o});
    const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 48).scale(-1, 1, 1), flat({map: T.tex(16, 1024, (c, _, h) => {
      const s = c.createLinearGradient(0, 0, 0, h);
      s.addColorStop(0.1, '#04070f');
      s.addColorStop(0.32, '#0a1222');
      s.addColorStop(0.42, '#12203c');
      s.addColorStop(0.47, '#1d3054');
      s.addColorStop(0.5, '#2c446f');
      c.fillStyle = s;
      c.fillRect(0, 0, 16, h);
    })}));
    const R = rng(77);
    const stars: number[] = [];
    for (let i = 0; i < 900; i++) {
      const [a, y] = [R() * Math.PI * 2, 0.06 + 0.94 * R()];
      const r = Math.sqrt(1 - y * y);
      stars.push(49 * r * Math.cos(a), 49 * y, 49 * r * Math.sin(a));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
    this.sky.add(dome, new THREE.Points(g, new THREE.PointsMaterial({color: '#9fb4d8', size: 2.4, sizeAttenuation: false, fog: false, transparent: true})));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1, 96), flat({map: T.tex(512, 512, (c, n) => {
      c.fillStyle = '#f4ecd6';
      c.fillRect(0, 0, n, n);
      const im = c.getImageData(0, 0, n, n);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const k = 1 - 0.34 * ss(0.47, 0.66, fbm(x / 92, y / 92, 21, 5)) - 0.1 * fbm(x / 18, y / 18, 5, 3);
          for (let q = 0; q < 3; q++) im.data[(y * n + x) * 4 + q] *= k;
        }
      c.putImageData(im, 0, 0);
    })}));
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flat({map: soft(1), color: '#5f7fb8', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    this.sky.add(disc, halo);
    const m = this.sun;
    m.castShadow = true;
    m.shadow.mapSize.set(2048, 2048);
    m.shadow.normalBias = 0.03;
    m.shadow.radius = 3;
    this.out.add(m, m.target);
    for (let i = 0; i < 5; i++) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(26, 2.6), new THREE.MeshBasicMaterial({map: drift(i), color: '#7f9fd6', transparent: true, depthWrite: false, fog: false}));
      p.renderOrder = 2;
      this.mist.push(p);
      this.out.add(p);
    }
    return [disc, halo];
  }

  /** Moriche palms, the trees of the Llanos. */
  private buildPalms() {
    const g = new THREE.Group();
    const bark = std({color: '#241f1a', roughness: 1});
    const leaf = new THREE.MeshLambertMaterial({color: '#182418', side: THREE.DoubleSide});
    const R = rng(12);
    const fan: number[] = [];
    for (let f = 0; f < 17; f++) {
      const a = (f / 17) * Math.PI * 2 + R() * 0.3;
      const [lift, long] = [0.9 - 1.5 * R(), 1.5 + 0.6 * R()];
      const spine = (u: number) => v(Math.cos(a) * long * u * (1 - 0.16 * u), long * (lift * u - 0.85 * u * u) * 0.75, Math.sin(a) * long * u * (1 - 0.16 * u));
      const side = v(-Math.sin(a), 0, Math.cos(a));
      for (let k = 2; k < 15; k++)
        for (const q of [-1, 1]) {
          const [b, c] = [spine(k / 15), spine((k + 0.8) / 15)];
          const end = spine(Math.min(1, (k + 2.6) / 15)).addScaledVector(side, q * 0.34 * Math.sin((Math.PI * (k + 1)) / 16)).add(v(0, -0.13, 0));
          fan.push(...b.toArray(), ...c.toArray(), ...end.toArray());
        }
    }
    const crown = new THREE.BufferGeometry();
    crown.setAttribute('position', new THREE.Float32BufferAttribute(fan, 3));
    crown.computeVertexNormals();
    for (const [x, z, h] of [[-9.5, -33, 6.2], [-11.4, -35, 7.4], [-7.6, -37, 5.2], [13.5, -31, 7], [15.5, -34, 5.8], [-15, -18, 7.2], [17, -14, 6.6], [-19, -26, 6]] as const) {
      const t = new Tube(12, 8);
      const bow = 0.5 * (h2(x, z, 1) - 0.5);
      t.set(Array.from({length: 12}, (_, i) => v(x + bow * (i / 11) ** 2, land(x, z) - 0.2 + h * (i / 11), z)), (u) => 0.15 - 0.05 * u);
      mesh(t.geo, bark, g, [0, 0, 0], false);
      const top = mesh(crown, leaf, g, [x + bow, land(x, z) - 0.2 + h, z], false);
      top.rotation.y = x * 1.7;
      top.scale.setScalar(0.85 + 0.3 * h2(x, z, 2));
    }
    this.out.add(g);
    return g;
  }

  /** Puts grass wherever the camera looks: every tuft always grows in the same spot, so nothing moves with the camera. */
  private plant(c: Cam, clear: [number, number, number][]) {
    const [ex, ez] = [c.pos.x - X, c.pos.z];
    const d = c.look.clone().sub(c.pos);
    const aim = Math.atan2(d.x, d.z);
    const tilt = Math.cos(Math.min(1.3, Math.abs(Math.atan2(d.y, Math.hypot(d.x, d.z))) + (c.fov * Math.PI) / 360));
    const half = Math.min(Math.PI, Math.atan(Math.tan((c.fov * Math.PI) / 360) * 0.5625) / Math.max(0.12, tilt) + 0.16);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = v(0, 1, 0);
    let n = 0;
    const field = (step: number, reach: number, size: number, seed: number) => {
      const k = Math.ceil(reach / step);
      const [ci, cj] = [Math.round(ex / step), Math.round(ez / step)];
      for (let i = ci - k; i <= ci + k; i++)
        for (let j = cj - k; j <= cj + k; j++) {
          const x = (i + 0.9 * h2(i, j, seed) - 0.45) * step;
          const z = (j + 0.9 * h2(i, j, seed + 1) - 0.45) * step;
          const r = Math.hypot(x - ex, z - ez);
          if (r > reach || r < 0.25 || n >= MOST) continue;
          if (r > 0.9 && Math.abs(Math.atan2(Math.sin(Math.atan2(x - ex, z - ez) - aim), Math.cos(Math.atan2(x - ex, z - ez) - aim))) > half) continue;
          const off = Math.abs(x - lane(z));
          if (off < 0.62 || z > 14 || (z > -0.75 && Math.abs(x) < 3.4)) continue;
          let grow = size * (0.55 + 0.75 * h2(i, j, seed + 2)) * ss(0.55, 1.5, off) * (1 - ss(reach * 0.8, reach, r)) * ss(-0.5, -2.4, Math.min(z, -Math.abs(x) + 3));
          for (const [cx, cz, cr] of clear) grow *= ss(cr * 0.6, cr * 1.25, Math.hypot(x - cx, z - cz));
          if (grow < 0.12) continue;
          q.setFromAxisAngle(up, h2(i, j, seed + 3) * 6.28);
          this.grass.setMatrixAt(n++, m.compose(v(x, land(x, z) - 0.03, z), q, v(1.35, grow, 1.35)));
        }
    };
    field(0.24, 8.5, 0.72, 1);
    field(0.52, 34, 0.9, 11);
    this.grass.count = n;
    this.grass.instanceMatrix.needsUpdate = true;
  }

  /** The night for one shot, seen by the camera `c`. */
  night(s: Stage, t: number, c: Cam, o: Night = {}) {
    const {moon = v(0.095, 0.064, -1), size = 3.9, light = v(0.35, 0.62, -1), k = 1.5, at = w(0, 0, -1), clear = [], fog = 0.02} = o;
    s.room.group.visible = false;
    this.out.visible = true;
    this.house.visible = o.house ?? true;
    this.palms.visible = o.palms ?? true;
    this.home.visible = c.pos.z < -10;
    s.scene.fog = this.fog;
    this.fog.density = fog;
    this.sky.position.set(c.pos.x - X, c.pos.y, c.pos.z);
    const dir = moon.clone().normalize();
    for (const [m, r, r1] of [[this.disc, 46, size], [this.halo, 46.5, size * 3.4]] as const) {
      m.position.copy(dir).multiplyScalar(r);
      m.scale.set(r1, r1, 1);
      m.lookAt(c.pos);
    }
    (this.disc.material as THREE.MeshBasicMaterial).color.setScalar(1.25);
    const l = this.sun;
    l.intensity = k;
    l.target.position.set(at.x - X, at.y, at.z);
    l.position.copy(l.target.position).addScaledVector(light.clone().normalize(), 20);
    const d = c.look.clone().sub(c.pos);
    const a = Math.atan2(d.x, d.z);
    this.mist.forEach((p, i) => {
      const r = 6.5 + i * 5.5;
      p.position.set(c.pos.x - X + Math.sin(a) * r, 0.75 + 0.1 * i, c.pos.z + Math.cos(a) * r);
      p.rotation.y = a + Math.PI;
      p.translateX(2.2 * Math.sin(t * 0.11 + i * 1.9) + i * 2 - 4);
      (p.material as THREE.MeshBasicMaterial).opacity = (0.1 + 0.03 * i) * (o.mist ?? 1);
    });
    this.wind.uT.value = t;
    this.wind.uWave.value.set((o.wave?.[0].x ?? X) - X, o.wave?.[0].z ?? 0, 13, o.wave?.[1] ?? 0);
    this.plant(c, clear);
  }

  // ---------------------------------------------------------------- the house

  private buildHouse(env: THREE.Texture | null, water: THREE.Group) {
    const p = this.house;
    const clay = std({color: '#a8815a', roughness: 0.95, bumpMap: T.grime(7, 11, [1.1, 1.1]), bumpScale: 3});
    const wood = std({color: '#4b3523', roughness: 0.75, bumpMap: T.grime(30, 6, [0.5, 3]), bumpScale: 0.5});
    const paint = std({color: '#3c6a66', roughness: 0.6, bumpMap: T.grime(22, 9, [1, 3]), bumpScale: 0.6});
    const {x, y0, y1, half} = WIN;
    const front = new THREE.Shape([[-2.3, -0.2], [2.3, -0.2], [2.3, 2.75], [-2.3, 2.75]].map(([a, b]) => new THREE.Vector2(a, b)));
    front.holes.push(new THREE.Path([[x - half, y0], [x + half, y0], [x + half, y1], [x - half, y1]].map(([a, b]) => new THREE.Vector2(a, b))));
    mesh(new THREE.ExtrudeGeometry(front, {depth: 0.34, bevelEnabled: true, bevelSize: 0.014, bevelThickness: 0.014, bevelSegments: 3}), clay, p, [0, 0, -0.34]);
    for (const k of [-1, 1]) mesh(new THREE.BoxGeometry(0.3, 2.95, 4.4), clay, p, [k * 2.15, 1.275, 2.0]);
    mesh(new THREE.BoxGeometry(4.6, 2.95, 0.3), clay, p, [0, 1.275, 4.2]);
    mesh(new THREE.BoxGeometry(4.6, 0.1, 4.5), std({color: '#5b4632', roughness: 1}), p, [0, -0.05, 2]);
    // a thatched roof
    p.add(this.roof);
    const straw = std({color: '#6d5b3a', roughness: 1, bumpMap: T.grime(40, 2, [6, 1]), bumpScale: 3, side: THREE.DoubleSide});
    for (const k of [-1, 1]) {
      const r = mesh(new THREE.BoxGeometry(5.4, 0.2, 3.25), straw, this.roof, [0, 3.35, 2 + k * 1.3]);
      r.rotation.x = k * 0.5;
    }
    for (let i = 0; i < 5; i++) mesh(new THREE.CylinderGeometry(0.055, 0.065, 4.6, 12), wood, this.roof, [-1.7 + i * 0.85, 2.55, 2]).rotation.x = Math.PI / 2;

    // the window: a frame, and two sashes that are loose enough to rattle
    for (const k of [-1, 1]) mesh(rbox(0.05, y1 - y0, 0.07, 0.006), paint, p, [x + k * (half - 0.025), (y0 + y1) / 2, -0.2]);
    for (const y of [y0 + 0.02, y1 - 0.025]) mesh(rbox(half * 2, 0.05, 0.07, 0.006), paint, p, [x, y, -0.2]);
    const pane = new THREE.MeshStandardMaterial({color: '#9db8d8', transparent: true, opacity: 0.05, roughness: 1, depthWrite: false, side: THREE.DoubleSide}); // smooth glass shows the lamps as white dots next to his face
    const [sw, sh] = [half - 0.055, y1 - y0 - 0.1];
    for (const k of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(x + k * (half - 0.05), (y0 + y1) / 2, -0.2);
      for (const e of [0, 1]) mesh(rbox(0.036, sh, 0.034, 0.005), paint, g, [-k * (0.018 + e * (sw - 0.036)), 0, 0]);
      for (const y of [-sh / 2 + 0.018, 0.34, sh / 2 - 0.018]) mesh(rbox(sw, y === 0.34 ? 0.024 : 0.036, 0.03, 0.005), paint, g, [-k * (sw / 2), y, 0]);
      mesh(new THREE.PlaneGeometry(sw, sh), pane, g, [-k * (sw / 2), 0, 0], false);
      p.add(g);
      this.sashes.push(g);
    }
    mesh(rbox(half * 2 + 0.16, 0.035, 0.27, 0.01), wood, p, [x, y0 - 0.002, 0]);
    p.add(water);
    for (const o of water.children) ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).envMapIntensity *= 2.2; // it has to show in the dark
    for (let i = 0; i < 9; i++) this.drops.push(mesh(new THREE.SphereGeometry(0.0016 + 0.0009 * (i % 3), 12, 10), new THREE.MeshStandardMaterial({color: '#dbe8ff', emissive: '#6f8fc4', emissiveIntensity: 0.5, roughness: 0.05, envMap: env, envMapIntensity: 3, transparent: true, opacity: 0.5}), water, [0, 0, 0], false));

    this.home = mesh(new THREE.PlaneGeometry(half * 2, y1 - y0), new THREE.MeshBasicMaterial({color: new THREE.Color('#ffa033').multiplyScalar(1.3), side: THREE.DoubleSide, fog: false}), p, [x, (y0 + y1) / 2, 0.02], false);

    // chilies, to keep him away
    const R = rng(6);
    const pod = new THREE.LatheGeometry([[0, 0], [0.008, -0.002], [0.0125, -0.014], [0.0115, -0.034], [0.0072, -0.058], [0.0015, -0.076]].map(([a, b]) => new THREE.Vector2(a, b)), 12);
    const pods = new THREE.InstancedMesh(pod, std({color: '#c0230f', roughness: 0.32, envMap: env, envMapIntensity: 0.5}), 66);
    const m = new THREE.Matrix4();
    const e = new THREE.Euler();
    for (let i = 0; i < 66; i++) {
      const a = i * 2.4;
      const y = -0.05 - (i / 66) * 0.4;
      e.set(0.5 + 0.35 * R(), a, 0, 'YXZ');
      pods.setMatrixAt(i, m.compose(v(Math.sin(a) * 0.016, y, Math.cos(a) * 0.016), new THREE.Quaternion().setFromEuler(new THREE.Euler(-e.x, a, 0, 'YXZ')), v(1, 0.9 + 0.5 * R(), 1)));
    }
    pods.castShadow = true;
    this.ristra.add(pods);
    mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.46, 6), std({color: '#8a7a55'}), this.ristra, [0, -0.23, 0]);
    this.ristra.position.set(x - half + 0.075, y1 + 0.06, 0.05);
    p.add(this.ristra, this.lamp.group);

    // his breath on the glass
    const fog = new THREE.MeshBasicMaterial({map: soft(1), color: '#b9cbe6', transparent: true, depthWrite: false, fog: false, opacity: 0});
    mesh(new THREE.PlaneGeometry(0.26, 0.2), fog, p, [0.27, 1.34, -0.19], false);
    return fog;
  }

  /** The window at `t`: how hard it rattles, and how far the lamp and the chilies swing. */
  window(s: Stage, t: number, k: number, lit = 1) {
    this.sashes.forEach((g, i) => {
      g.rotation.y = 0.02 * k * n1(t * 27, 3 + i);
      g.position.y = (WIN.y0 + WIN.y1) / 2 + 0.005 * k * n1(t * 31, 7 + i);
      g.position.z = -0.2 + 0.008 * k * n1(t * 29, 11 + i);
    });
    this.ristra.rotation.set(0.03 * Math.sin(t * 2.3) + 0.08 * k * n1(t * 5, 4), 0, 0.03 * Math.sin(t * 1.9 + 1) + 0.13 * k * Math.sin(t * 7));
    const a = 0.03 * Math.sin(t * 2.1) + 0.14 * k * Math.sin(t * 6.3);
    const g = this.lamp.group;
    g.position.copy(LAMP).add(v(Math.sin(a) * 0.27, 0.27 - Math.cos(a) * 0.27, 0));
    g.rotation.z = a;
    const f = lit * (1 + 0.07 * n1(t * 9, 2) + 0.05 * n1(t * 17, 3));
    this.lamp.flame.color.set('#ffb14d').multiplyScalar(5.5 * f);
    s.point({at: g.position.clone().add(v(X, 0.1, 0.05)), color: '#ffab55', power: 1.5 * f});
    s.room.glass.position.set(0.33, SILL.y, SILL.z);
    s.room.ripple(0.0014 * Math.min(1, k * 1.4), t * 34);
    // the water jumps
    this.drops.forEach((d, i) => {
      const u = ((t + i * 0.037) % 0.33) / 0.33;
      const [a, up] = [i * 2.4 + Math.floor((t + i * 0.037) / 0.33) * 1.3, 0.07 * k * (0.5 + 0.5 * ((i * 7) % 5) / 4)];
      d.visible = up > 0.016;
      d.position.set(Math.cos(a) * 0.021 * (0.4 + 0.7 * u), 0.078 + up * 4 * u * (1 - u), Math.sin(a) * 0.021 * (0.4 + 0.7 * u));
    });
    this.breath.opacity = 0;
  }

  /** What comes out of his lips. `at` is his mouth, `to` the way he blows. */
  blow(t: number, at: V3, to: V3, c: V3, k: number) {
    this.puffs.forEach((p, i) => {
      const u = (t * 1.5 + i * 0.2) % 1;
      p.visible = k > 0.02;
      p.position.copy(at).addScaledVector(to, 0.02 + 0.34 * u).add(v(0.03 * n1(i * 3 + t, 2) * u, 0.05 * u * u, 0));
      p.scale.setScalar(0.16 + 1.5 * u);
      p.lookAt(c);
      p.rotateZ(i * 2 + t * 0.4);
      (p.material as THREE.MeshBasicMaterial).color.set('#7f97c4').multiplyScalar(0.5 * k * Math.sin(Math.PI * Math.sqrt(u)));
    });
  }

  /** The leash hangs from his hand, and there is no dog on it. */
  hang(from: V3, t: number) {
    this.leash.visible = true;
    const floor = land(from.x - X, from.z) + 0.02;
    const pts = Array.from({length: 26}, (_, i) => {
      const u = i / 25;
      const y = lerp(from.y, floor, clamp(u * 1.9) ** 0.9);
      return v(from.x + 0.03 * Math.sin(t * 1.9 + u * 3) * u + 0.28 * ss(0.5, 1, u), y, from.z + 0.05 * Math.sin(u * 9) * ss(0.45, 0.7, u) - 0.1 * u);
    });
    this.line.set(pts, () => 0.0055);
  }
}
/** The hook the lantern hangs from. */
const LAMP = v(0.44, 1.6, 0.36);

/** A soft round blot. */
const soft = (seed: number) =>
  T.tex(128, 128, (g, n) => {
    const im = g.createImageData(n, n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const r = Math.hypot(x - n / 2, y - n / 2) / (n / 2);
        const k = ss(1, 0, r) ** 1.6 * (0.72 + 0.56 * (fbm(x / 26, y / 26, seed * 10, 3) - 0.5));
        im.data.set([255, 255, 255, 255 * clamp(k)], (y * n + x) * 4);
      }
    g.putImageData(im, 0, 0);
  });
/** A bank of ground mist. */
const drift = (seed: number) =>
  T.tex(512, 64, (g, nx, ny) => {
    const im = g.createImageData(nx, ny);
    for (let y = 0; y < ny; y++)
      for (let x = 0; x < nx; x++) {
        const edge = Math.sin((Math.PI * (x + 0.5)) / nx) ** 0.6 * Math.sin((Math.PI * (y + 0.5)) / ny) ** 1.4;
        im.data.set([255, 255, 255, 255 * clamp(edge * ss(0.22, 0.75, fbm(x / 70, y / 22, 40 + seed, 4)) * 1.5)], (y * nx + x) * 4);
      }
    g.putImageData(im, 0, 0);
  });

const made = new WeakMap<Stage, Llanos>();
export const llanos = (s: Stage) => {
  let p = made.get(s);
  if (!p) made.set(s, (p = new Llanos(s)));
  return p;
};
