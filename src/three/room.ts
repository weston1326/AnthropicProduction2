import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as T from './textures';
import {clamp, fbm, lerp, n2, rng, ss, v} from './util';

// The house, in metres. +x is right when you stand at the bed and face the door, -z is toward the door.
// Bedroom: x -2..2, z -2.25..2.25. Hall: z -2.37..-7.9. Dad's room is at the far end of the hall.

export const DOOR = {x0: 0.55, x1: 1.45, h: 2.05, z: -2.25};
export const HALL_END = -7.9;
export const BED = {x: -0.65, w: 1.1, z0: 0.15, z1: 2.15, top: 0.52};
export const SWITCH = v(0.3, 1.16, -2.24);
export const LAMP = v(0.1, 2.02, -0.3);

export const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({roughness: 0.8, ...o});

export const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, at: [number, number, number] = [0, 0, 0], shadow = true) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...at);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};
export const rbox = (w: number, h: number, d: number, r = 0.01) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

/** Tiny coloured bulbs on a sagging wire. */
export const fairyLights = (pts: THREE.Vector3[], n: number, seed: number, size = 0.014) => {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(pts);
  const wire = new THREE.Mesh(new THREE.TubeGeometry(curve, n * 3, 0.0028, 5), std({color: '#0f2015'}));
  g.add(wire);
  const mat = new THREE.MeshBasicMaterial({color: '#fff'});
  const im = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 10, 8), mat, n);
  const R = rng(seed);
  const pal = ['#ffc47a', '#ffb45e', '#ff4a38', '#ffd9a0', '#58a8ff', '#ffb45e', '#5fdc7a'];
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) {
    const p = curve.getPointAt((i + 0.5) / n);
    im.setMatrixAt(i, m.makeTranslation(p.x + (R() - 0.5) * 0.03, p.y - 0.02 + (R() - 0.5) * 0.03, p.z + 0.012));
    im.setColorAt(i, new THREE.Color(pal[Math.floor(R() * pal.length)]));
  }
  g.add(im);
  return {group: g, level: (k: number) => mat.color.setScalar(Math.max(0.015, k * 5))};
};

/** A duvet over the bed. `top` is where its upper edge lies, `body` how much of a sleeper it covers. */
const duvet = (top: number, body: number, seed: number) => {
  const NX = 96;
  const NZ = 120;
  const half = BED.w / 2;
  const over = 0.34;
  const g = new THREE.PlaneGeometry(1, 1, NX, NZ);
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = g.attributes.uv as THREE.BufferAttribute;
  const zf = BED.z0;
  for (let j = 0; j <= NZ; j++)
    for (let i = 0; i <= NX; i++) {
      const s = lerp(-half - over, half + over, i / NX);
      const q = lerp(top, zf - over, j / NZ);
      let x = s;
      let z = q;
      const cx = clamp(s, -half, half);
      const cz = Math.max(q, zf);
      // sleeper: chest, raised knees, feet
      const lx = Math.abs(cx - 0.02) / 0.19;
      const ridge = Math.exp(-Math.pow(lx, 2.6));
      const legs = Math.exp(-Math.pow(Math.abs(cx - 0.02) / 0.24, 3));
      const prof = 0.17 * ss(zf + 0.28, zf + 1.1, cz) + 0.05 * ss(zf + 0.2, zf + 0.5, cz);
      const knee = 0.13 * Math.exp(-Math.pow((cz - (zf + 0.92)) / 0.24, 2));
      const feet = 0.11 * Math.exp(-Math.pow((cz - (zf + 0.36)) / 0.12, 2));
      let y = 0.05 + body * (prof * ridge + (knee + feet) * legs);
      // folds: long soft creases running out from the body, plus small crumple
      const f1 = Math.pow(1 - Math.abs(2 * n2(s * 2.2 + q * 1.6, q * 3.4 - s * 1.1, seed) - 1), 3);
      const f2 = Math.pow(1 - Math.abs(2 * n2(s * 6 - q * 2.5, q * 5.5, seed + 3) - 1), 3);
      y += 0.028 * f1 + 0.011 * f2 + 0.012 * fbm(s * 5, q * 5, seed + 7, 3);
      const dx = Math.max(0, Math.abs(s) - half);
      const dz = Math.max(0, zf - q);
      const drop = Math.max(dx, dz);
      if (drop > 0) {
        const rr = 0.07;
        const a = Math.min(drop / rr, Math.PI / 2);
        const outw = rr * Math.sin(a) * 0.8;
        const fall = drop < (rr * Math.PI) / 2 ? rr * (1 - Math.cos(a)) : rr + (drop - (rr * Math.PI) / 2);
        const wave = 0.022 * Math.sin((dx > dz ? q : s) * 17 + 3 * n2(q * 3, s * 3, seed)) * clamp(drop / 0.2);
        if (dx >= dz) x = Math.sign(s) * (half + outw + wave);
        if (dz > dx) z = zf - outw - wave;
        y -= fall;
      }
      // rounded front hem
      const hem = clamp((top - q) / 0.035);
      y -= (1 - Math.sqrt(1 - (1 - hem) * (1 - hem))) * (y - 0.004 - body * 0.16 * ridge) * 0.8;
      p.setXYZ(j * (NX + 1) + i, BED.x + x, BED.top + y, z);
      uv.setXY(j * (NX + 1) + i, s / 0.62, q / 0.62);
    }
  g.computeVertexNormals();
  return g;
};

export const pillowGeo = () => {
  const g = new THREE.SphereGeometry(1, 48, 32);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const a = v().fromBufferAttribute(p, i);
    const sq = (t: number, e: number) => Math.sign(t) * Math.pow(Math.abs(t), e);
    const x = sq(a.x, 0.55) * 0.34;
    const z = sq(a.z, 0.6) * 0.215;
    const edge = 1 - Math.pow(Math.max(Math.abs(x) / 0.34, Math.abs(z) / 0.215), 3) * 0.75;
    let y = sq(a.y, 0.8) * 0.085 * edge;
    if (a.y > 0) y -= 0.035 * Math.exp(-(x * x) / 0.018 - (z * z) / 0.014); // head dent
    y += 0.006 * (n2(x * 16, z * 16, 9) - 0.5) * 2;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
};

export const swingDoor = (mat: THREE.Material, brass: THREE.Material, w: number, h: number) => {
  // Origin at the hinge; the slab runs toward -x.
  const g = new THREE.Group();
  mesh(rbox(w, h, 0.042, 0.004), mat, g, [-w / 2, h / 2, 0]);
  for (const zz of [-1, 1]) {
    for (const [py, ph] of [[0.5, 0.62], [1.42, 0.84]] as const)
      for (const px of [-w * 0.28, -w * 0.72]) {
        const fr = mesh(rbox(w * 0.34, ph, 0.014, 0.006), mat, g, [px, py, zz * 0.022]);
        fr.scale.z = 1;
        mesh(rbox(w * 0.34 - 0.07, ph - 0.07, 0.016, 0.007), mat, g, [px, py, zz * 0.024]);
      }
    const k = mesh(new THREE.SphereGeometry(0.03, 20, 14), brass, g, [-w + 0.07, 1.0, zz * 0.062]);
    k.scale.z = 0.8;
    const st = mesh(new THREE.CylinderGeometry(0.011, 0.022, 0.05, 14), brass, g, [-w + 0.07, 1.0, zz * 0.038]);
    st.rotation.x = Math.PI / 2;
  }
  return g;
};

export class Room {
  readonly group = new THREE.Group();
  readonly door: THREE.Group;
  readonly farDoor: THREE.Group;
  readonly lampBulb: THREE.MeshBasicMaterial;
  readonly toggle: THREE.Mesh;
  readonly lights: ReturnType<typeof fairyLights>;
  readonly south = new THREE.Group();
  readonly headboard: THREE.Mesh;
  /** The carpet in the hall. */
  readonly runner: THREE.Mesh;
  readonly bed = new THREE.Group();
  private legs: THREE.Mesh[] = [];
  readonly duvets: Record<'made' | 'lie' | 'up', THREE.Mesh>;
  readonly duvetGlow = {pos: {value: v()}, color: {value: new THREE.Color(0, 0, 0)}, r: {value: 0.2}};
  readonly pillow: THREE.Mesh;
  readonly stand = new THREE.Group();
  readonly clockFace: THREE.CanvasTexture;
  readonly clock = new THREE.Group();
  readonly glass = new THREE.Group();
  /** Frame, panes and curtains, so that they can rattle. */
  readonly window = new THREE.Group();
  readonly water: THREE.Mesh;
  readonly photos: THREE.MeshStandardMaterial[] = [];
  readonly spill: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly strip: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly farGlow: THREE.MeshBasicMaterial;
  readonly nightSky: THREE.MeshBasicMaterial;
  private clockCanvas: CanvasRenderingContext2D;
  private water0: Float32Array;
  readonly env: THREE.Texture | null;

  constructor(env: THREE.Texture | null) {
    this.env = env;
    const g = this.group;
    const bump = T.grime(16, 2, [3, 2]);
    const wall = std({map: T.wallpaper('#c2b69d', '#b3a68c', [2.6, 1]), bumpMap: bump, bumpScale: 0.6, roughness: 0.92});
    const hallWall = std({map: T.wallpaper('#7d7468', '#73695d', [5, 1]), bumpMap: bump, bumpScale: 0.6, roughness: 0.92});
    const ceil = std({color: '#b9b6ae', bumpMap: bump, bumpScale: 0.8, roughness: 0.95});
    const floorT = T.planks([118, 78, 48], 11, [1.8, 2]);
    const floor = std({map: floorT, bumpMap: floorT, bumpScale: 1.2, roughness: 0.52, envMap: env, envMapIntensity: 0.12});
    const trim = std({color: '#d5d0c5', roughness: 0.5});
    const paint = std({color: '#cfcac0', roughness: 0.48, bumpMap: T.grime(24, 6, [1, 2]), bumpScale: 0.25});
    const brass = std({color: '#b08a4a', roughness: 0.28, metalness: 0.9, envMap: env, envMapIntensity: 0.7});
    const wood = std({map: T.planks([112, 70, 42], 31, [0.5, 1], 3), roughness: 0.55});
    const linen = std({color: '#dcd8cf', bumpMap: T.weave([10, 10]), bumpScale: 0.5, roughness: 0.95});

    const wallBox = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, parent: THREE.Object3D = g) => mesh(new THREE.BoxGeometry(w, h, d), m, parent, [x, y, z]);
    const H = 2.6;
    // bedroom shell
    mesh(new THREE.BoxGeometry(4.2, 0.1, 4.7), floor, g, [0, -0.05, 0]);
    mesh(new THREE.BoxGeometry(4.2, 0.1, 4.7), ceil, g, [0, H + 0.05, 0]);
    const {x0, x1, h, z} = DOOR;
    const zc = z - 0.06;
    const north = (x: number, y: number, w: number, hh: number, m: THREE.Material) => wallBox(w, hh, 0.12, x, y, zc, m);
    north((-2.06 + x0) / 2, H / 2, x0 + 2.06, H, wall);
    north((x1 + 2.06) / 2, H / 2, 2.06 - x1, H, wall);
    north((x0 + x1) / 2, (H + h) / 2, x1 - x0, H - h, wall);
    wallBox(0.12, H, 4.7, 2.06, H / 2, 0, wall);
    // west wall with a window z -0.95..0.25, y 0.95..2.05
    const wz0 = -0.95;
    const wz1 = 0.25;
    wallBox(0.12, H, wz0 + 2.35, -2.06, H / 2, (wz0 - 2.35) / 2, wall);
    wallBox(0.12, H, 2.35 - wz1, -2.06, H / 2, (wz1 + 2.35) / 2, wall);
    wallBox(0.12, 0.95, wz1 - wz0, -2.06, 0.475, (wz0 + wz1) / 2, wall);
    wallBox(0.12, H - 2.05, wz1 - wz0, -2.06, (H + 2.05) / 2, (wz0 + wz1) / 2, wall);
    wallBox(4.2, H, 0.12, 0, H / 2, 2.31, wall, this.south);
    g.add(this.south);
    // skirting and door casing
    for (const [w, x, zz, ry] of [[x0 + 2, (x0 - 2) / 2, z + 0.01, 0], [2 - x1, (x1 + 2) / 2, z + 0.01, 0], [4.5, -1.99, 0, 1], [4.5, 1.99, 0, 1]] as const) {
      const b = mesh(rbox(w, 0.12, 0.022, 0.006), trim, g, [x, 0.06, zz]);
      if (ry) b.rotation.y = Math.PI / 2;
    }
    for (const side of [z + 0.012, z - 0.132]) {
      mesh(rbox(0.09, h + 0.09, 0.026, 0.006), trim, g, [x0 - 0.045, (h + 0.09) / 2, side]);
      mesh(rbox(0.09, h + 0.09, 0.026, 0.006), trim, g, [x1 + 0.045, (h + 0.09) / 2, side]);
      mesh(rbox(x1 - x0 + 0.2, 0.09, 0.03, 0.006), trim, g, [(x0 + x1) / 2, h + 0.045, side]);
    }
    for (const xx of [x0 + 0.004, x1 - 0.004]) mesh(new THREE.BoxGeometry(0.012, h, 0.13), trim, g, [xx, h / 2, zc]);
    mesh(new THREE.BoxGeometry(x1 - x0, 0.012, 0.13), trim, g, [(x0 + x1) / 2, h - 0.004, zc]);

    this.door = swingDoor(paint, brass, x1 - x0 - 0.02, h - 0.025);
    this.door.position.set(x1 - 0.01, 0.012, z - 0.03);
    g.add(this.door);

    // window
    const win = this.window;
    win.position.set(-2.03, 1.5, (wz0 + wz1) / 2);
    g.add(win);
    const ww = wz1 - wz0;
    for (const zz of [-ww / 2, 0, ww / 2]) mesh(rbox(0.05, 1.12, zz ? 0.06 : 0.035, 0.006), trim, win, [0, 0, zz]);
    for (const yy of [-0.55, 0, 0.55]) mesh(rbox(0.05, yy ? 0.06 : 0.035, ww, 0.006), trim, win, [0, yy, 0]);
    mesh(rbox(0.16, 0.035, ww + 0.16, 0.008), trim, win, [0.06, -0.585, 0]);
    this.nightSky = new THREE.MeshBasicMaterial({map: T.tex(256, 256, (c, w, hh) => {
      const s = c.createLinearGradient(0, 0, 0, hh);
      s.addColorStop(0, '#0d1626');
      s.addColorStop(0.62, '#23364f');
      s.addColorStop(1, '#4a6078');
      c.fillStyle = s;
      c.fillRect(0, 0, w, hh);
      c.fillStyle = '#dfe9f7';
      c.beginPath();
      c.arc(92, 70, 15, 0, 7);
      c.fill();
      c.fillStyle = '#121a26';
      for (const [x, y, ww2] of [[0, 190, 90], [80, 172, 70], [160, 196, 96]]) {
        c.beginPath();
        c.moveTo(x, y + 26);
        c.lineTo(x + ww2 / 2, y);
        c.lineTo(x + ww2, y + 26);
        c.lineTo(x + ww2, hh);
        c.lineTo(x, hh);
        c.fill();
      }
    })});
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), this.nightSky);
    sky.position.set(-3.6, 1.5, -0.35);
    sky.rotation.y = Math.PI / 2;
    g.add(sky);
    const drape = std({color: '#4a5364', roughness: 0.95, side: THREE.DoubleSide, bumpMap: T.weave([6, 14]), bumpScale: 0.4});
    for (const s of [-1, 1]) {
      const c = new THREE.PlaneGeometry(0.36, 1.62, 40, 8);
      const p = c.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) p.setZ(i, 0.036 * Math.sin(p.getX(i) * 62 + p.getY(i) * 1.4) + 0.012 * Math.sin(p.getX(i) * 131));
      c.computeVertexNormals();
      const m = mesh(c, drape, win, [0.12, -0.12, s * (ww / 2 + 0.06)]);
      m.rotation.y = Math.PI / 2;
    }
    const rod = mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.9, 10), brass, win, [0.12, 0.71, 0]);
    rod.rotation.x = Math.PI / 2;

    // bed
    const {bed} = this;
    g.add(bed);
    mesh(rbox(BED.w + 0.08, 0.16, BED.z1 - BED.z0 + 0.06, 0.02), wood, bed, [BED.x, 0.26, (BED.z0 + BED.z1) / 2]);
    for (const [lx, lz] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) this.legs.push(mesh(rbox(0.07, 0.3, 0.07, 0.01), wood, bed, [BED.x + lx * (BED.w / 2), 0.13, lz ? BED.z1 - 0.03 : BED.z0 + 0.03]));
    this.headboard = mesh(rbox(BED.w + 0.12, 0.62, 0.05, 0.03), wood, bed, [BED.x, 0.78, BED.z1 + 0.05]);
    mesh(rbox(BED.w, 0.2, BED.z1 - BED.z0, 0.06), linen, bed, [BED.x, BED.top - 0.1, (BED.z0 + BED.z1) / 2]);
    this.pillow = mesh(pillowGeo(), linen, bed, [BED.x, BED.top + 0.085, 1.9]);
    const cloth = std({map: T.plaid([1, 1]), bumpMap: T.weave([5, 5]), bumpScale: 0.35, roughness: 0.96, side: THREE.DoubleSide});
    cloth.onBeforeCompile = (s) => {
      s.uniforms.uGP = this.duvetGlow.pos;
      s.uniforms.uGC = this.duvetGlow.color;
      s.uniforms.uGR = this.duvetGlow.r;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGW;').replace('#include <project_vertex>', '#include <project_vertex>\nvGW = (modelMatrix*vec4(transformed,1.0)).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGW; uniform vec3 uGP; uniform vec3 uGC; uniform float uGR;')
        .replace('#include <emissivemap_fragment>', 'vec3 gd = vGW - uGP; totalEmissiveRadiance += uGC*exp(-dot(gd,gd)/(uGR*uGR))*(0.35 + 1.1*diffuseColor.rgb);');
    };
    const mk = (geo: THREE.BufferGeometry) => mesh(geo, cloth, bed);
    const lie = duvet(1.5, 1, 5);
    const up = duvet(1.71, 1, 6);
    lie.morphAttributes = {position: [up.attributes.position], normal: [up.attributes.normal]};
    this.duvets = {made: mk(duvet(1.62, 0, 4)), lie: mk(lie), up: mk(up)};

    // nightstand
    const st = this.stand;
    st.position.set(0.16, 0, 1.92);
    g.add(st);
    mesh(rbox(0.42, 0.44, 0.38, 0.012), wood, st, [0, 0.27, 0]);
    mesh(rbox(0.46, 0.028, 0.42, 0.01), wood, st, [0, 0.505, 0]);
    mesh(rbox(0.36, 0.15, 0.02, 0.006), wood, st, [0, 0.38, -0.192]);
    mesh(new THREE.SphereGeometry(0.014, 12, 10), brass, st, [0, 0.38, -0.21]);
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(rbox(0.035, 0.06, 0.035, 0.004), wood, st, [lx * 0.18, 0.03, lz * 0.16]);

    const cc = document.createElement('canvas');
    cc.width = 640;
    cc.height = 280;
    this.clockCanvas = cc.getContext('2d')!;
    this.clockFace = new THREE.CanvasTexture(cc);
    this.clockFace.colorSpace = THREE.SRGBColorSpace;
    this.clockFace.anisotropy = 8;
    const shell = std({color: '#0c0c0e', roughness: 0.3, envMap: env, envMapIntensity: 0.5});
    mesh(rbox(0.17, 0.078, 0.06, 0.012), shell, this.clock, [0, 0.043, 0]);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.0656), new THREE.MeshBasicMaterial({map: this.clockFace}));
    (face.material as THREE.MeshBasicMaterial).color.setScalar(2.6);
    face.position.set(0, 0.043, 0.0305);
    this.clock.add(face);
    this.clock.position.set(-0.1, 0.52, -0.02);
    st.add(this.clock);

    // water glass
    const gm = new THREE.MeshStandardMaterial({color: '#cfe0ee', roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.16, envMap: env, envMapIntensity: 1.6, side: THREE.DoubleSide, depthWrite: false});
    const prof = [[0, 0.006], [0.027, 0.006], [0.0285, 0.012], [0.033, 0.115], [0.0318, 0.1155], [0.0275, 0.014], [0, 0.012]].map(([a, b]) => new THREE.Vector2(a, b));
    mesh(new THREE.LatheGeometry(prof, 48), gm, this.glass, [0, 0, 0], false);
    const wg = new THREE.CircleGeometry(0.0304, 64, 0, Math.PI * 2);
    const rings = new THREE.RingGeometry(0.0001, 0.0304, 64, 40);
    wg.dispose();
    this.water0 = (rings.attributes.position.array as Float32Array).slice();
    const wm = new THREE.MeshStandardMaterial({color: '#0b1a26', roughness: 0.03, metalness: 0.55, transparent: true, opacity: 0.72, envMap: env, envMapIntensity: 2.4, side: THREE.DoubleSide});
    this.water = mesh(rings, wm, this.glass, [0, 0.078, 0], false);
    this.water.rotation.x = -Math.PI / 2;
    mesh(new THREE.CylinderGeometry(0.0302, 0.0276, 0.064, 40, 1, true), new THREE.MeshStandardMaterial({color: '#8fb4cc', transparent: true, opacity: 0.2, roughness: 0.05, envMap: env, envMapIntensity: 1.2, depthWrite: false}), this.glass, [0, 0.046, 0], false);
    this.glass.position.set(0.1, 0.52, -0.08);
    st.add(this.glass);

    // framed photo of the two of them (texture filled in by the stage)
    const framed = (w: number, hh: number) => {
      const f = new THREE.Group();
      mesh(rbox(w + 0.036, hh + 0.036, 0.016, 0.005), std({color: '#2a1c12', roughness: 0.4}), f);
      const pm = std({color: '#fff', roughness: 0.22, envMap: env, envMapIntensity: 0.25});
      this.photos.push(pm);
      mesh(new THREE.PlaneGeometry(w, hh), pm, f, [0, 0, 0.0085]);
      return f;
    };
    const p1 = framed(0.12, 0.15);
    p1.position.set(0.1, 0.61, 0.1);
    p1.rotation.set(-0.16, 0.25, 0);
    st.add(p1);
    this.standPhoto = p1;

    // switch, note, photo beside the door
    const plate = mesh(rbox(0.075, 0.12, 0.01, 0.004), std({color: '#ece7da', roughness: 0.35}), g, [SWITCH.x, SWITCH.y, SWITCH.z]);
    plate.castShadow = false;
    this.toggle = mesh(rbox(0.014, 0.034, 0.03, 0.004), std({color: '#f3eee2', roughness: 0.3}), g, [SWITCH.x, SWITCH.y, SWITCH.z + 0.012]);
    const paper = new THREE.PlaneGeometry(0.2, 0.25, 12, 12);
    const pp = paper.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) pp.setZ(i, 0.004 + 0.012 * Math.pow(clamp((-pp.getY(i) + 0.02) / 0.14), 2) + 0.003 * Math.sin(pp.getX(i) * 30));
    paper.computeVertexNormals();
    this.note = mesh(paper, std({map: T.note(), roughness: 0.95, side: THREE.DoubleSide}), g, [SWITCH.x - 0.24, SWITCH.y + 0.1, z + 0.002]);
    this.note.rotation.z = 0.035;
    const tape = mesh(new THREE.PlaneGeometry(0.075, 0.026), std({color: '#d9cfa4', transparent: true, opacity: 0.75, roughness: 0.4}), g, [SWITCH.x - 0.243, SWITCH.y + 0.224, z + 0.008], false);
    tape.rotation.z = -0.06;
    this.tags = [1, 2].map((n) => {
      const tag = mesh(new THREE.PlaneGeometry(0.062, 0.021), std({map: T.ruleTag(n), roughness: 0.55}), g, [0, 0, 0], false);
      tag.rotation.z = 0.12;
      return tag;
    });
    const p2 = framed(0.26, 0.325);
    p2.position.set(SWITCH.x - 0.62, 1.52, z + 0.012);
    g.add(p2);

    // posters, shelf, rug, lamp
    const pos = mesh(new THREE.PlaneGeometry(0.5, 0.7), std({map: T.poster(), roughness: 0.6}), g, [-1.35, 1.55, z + 0.004]);
    pos.rotation.z = -0.012;
    const shelf = new THREE.Group();
    shelf.position.set(1.83, 0, 0.35);
    g.add(shelf);
    mesh(rbox(0.3, 0.03, 1.3, 0.005), wood, shelf, [0, 0.86, 0]);
    mesh(rbox(0.3, 0.03, 1.3, 0.005), wood, shelf, [0, 0.46, 0]);
    mesh(rbox(0.3, 0.03, 1.3, 0.005), wood, shelf, [0, 0.06, 0]);
    for (const zz of [-0.65, 0.65]) mesh(rbox(0.3, 0.88, 0.03, 0.005), wood, shelf, [0, 0.44, zz]);
    const R = rng(44);
    const bookCols = ['#7b2f2a', '#2f4460', '#b89a5c', '#41523d', '#d8cfbd', '#5a3b52', '#23303f'];
    for (const y of [0.075, 0.475, 0.875]) {
      let zz = -0.6;
      while (zz < (y > 0.8 ? -0.1 : 0.55)) {
        const t = 0.02 + R() * 0.03;
        const hh = 0.2 + R() * 0.12;
        const b = mesh(rbox(0.17 + R() * 0.04, hh, t, 0.003), std({color: bookCols[Math.floor(R() * bookCols.length)], roughness: 0.75}), shelf, [-0.02, y + hh / 2, zz + t / 2]);
        if (R() > 0.86) b.rotation.x = 0.16;
        zz += t + 0.003;
      }
    }
    const rm = mesh(new THREE.CylinderGeometry(0.85, 0.86, 0.016, 64), std({color: '#8b7a60', roughness: 1}), g, [0.75, 0.008, -0.75]);
    const rugTop = mesh(new THREE.CircleGeometry(0.85, 64), std({map: T.rug(), bumpMap: T.weave([26, 26]), bumpScale: 1.2, roughness: 1}), g, [0.75, 0.0172, -0.75]);
    rugTop.rotation.x = -Math.PI / 2;
    rm.castShadow = false;
    const cord = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.42, 6), std({color: '#141414'}), g, [LAMP.x, 2.39, LAMP.z]);
    cord.castShadow = false;
    const shade = new THREE.Mesh(new THREE.LatheGeometry([[0.03, 0.17], [0.045, 0.165], [0.2, 0.0], [0.196, 0.0], [0.04, 0.155]].map(([a, b]) => new THREE.Vector2(a, b)), 48), std({color: '#28313c', roughness: 0.5, side: THREE.DoubleSide}));
    shade.position.set(LAMP.x, LAMP.y + 0.01, LAMP.z);
    g.add(shade);
    this.lampBulb = new THREE.MeshBasicMaterial({color: '#000'});
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 16), this.lampBulb);
    bulb.position.set(LAMP.x, LAMP.y + 0.035, LAMP.z);
    g.add(bulb);

    this.lights = fairyLights([v(-1.98, 2.34, z + 0.03), v(-1.4, 2.16, z + 0.05), v(-0.8, 2.36, z + 0.03), v(-0.15, 2.16, z + 0.05), v(0.45, 2.32, z + 0.04), v(1.0, 2.2, z + 0.05), v(1.55, 2.34, z + 0.04), v(1.97, 2.2, z + 0.05)], 64, 3);
    g.add(this.lights.group);

    // hall
    const hl = DOOR.z - 0.12 - HALL_END;
    const hz = (DOOR.z - 0.12 + HALL_END) / 2;
    const hfT = T.planks([92, 60, 38], 17, [0.7, 2.6]);
    mesh(new THREE.BoxGeometry(1.6, 0.1, hl), std({map: hfT, bumpMap: hfT, bumpScale: 1, roughness: 0.42, envMap: env, envMapIntensity: 0.15}), g, [1, -0.05, hz]);
    mesh(new THREE.BoxGeometry(1.6, 0.1, hl), ceil, g, [1, H - 0.05, hz]);
    wallBox(0.1, H, hl, 0.2, H / 2, hz, hallWall);
    wallBox(0.1, H, hl, 1.8, H / 2, hz, hallWall);
    for (const xx of [0.26, 1.74]) {
      const b = mesh(rbox(hl, 0.13, 0.02, 0.005), trim, g, [xx, 0.065, hz]);
      b.rotation.y = Math.PI / 2;
    }
    const runner = this.runner = mesh(new THREE.BoxGeometry(0.78, 0.012, hl - 0.7), std({map: T.plaid([1, 6]), color: '#8c5a52', roughness: 1}), g, [1, 0.006, hz]);
    runner.castShadow = false;
    for (const [zz, xx, ry] of [[-3.7, 0.262, 1], [-4.9, 1.738, -1], [-6.3, 0.262, 1]] as const) {
      const f = framed(0.3, 0.375);
      f.position.set(xx, 1.55, zz);
      f.rotation.y = (ry * Math.PI) / 2;
      g.add(f);
    }
    const end = HALL_END;
    wallBox(0.35, H, 0.1, 0.375, H / 2, end, hallWall);
    wallBox(0.35, H, 0.1, 1.625, H / 2, end, hallWall);
    wallBox(0.9, H - h, 0.1, 1, (H + h) / 2, end, hallWall);
    for (const xx of [x0 - 0.04, x1 + 0.04]) mesh(rbox(0.08, h + 0.08, 0.024, 0.005), trim, g, [xx, (h + 0.08) / 2, end + 0.06]);
    mesh(rbox(x1 - x0 + 0.16, 0.08, 0.026, 0.005), trim, g, [1, h + 0.04, end + 0.06]);
    this.farDoor = swingDoor(paint, brass, x1 - x0 - 0.02, h - 0.02);
    this.farDoor.position.set(x1 - 0.01, 0.01, end);
    g.add(this.farDoor);
    // Dad's room: a warm, bare box seen through the gap
    const dr = std({color: '#a08a6c', roughness: 0.95});
    mesh(new THREE.BoxGeometry(3.4, 0.1, 2.8), std({color: '#5d4630', roughness: 0.7}), g, [1, -0.05, end - 1.45]);
    wallBox(3.4, H, 0.1, 1, H / 2, end - 2.85, dr);
    wallBox(0.1, H, 2.8, -0.7, H / 2, end - 1.45, dr);
    wallBox(0.1, H, 2.8, 2.7, H / 2, end - 1.45, dr);
    mesh(new THREE.BoxGeometry(3.4, 0.1, 2.8), dr, g, [1, H - 0.05, end - 1.45]);
    this.farGlow = new THREE.MeshBasicMaterial({color: '#000'});
    const fg = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.5), this.farGlow);
    fg.position.set(1, 1.27, end - 2.75);
    g.add(fg);

    // light leaking under the closed door, with the shadows of whoever stands there
    const leak = (frag: string) =>
      new THREE.ShaderMaterial({
        uniforms: {uC: {value: new THREE.Color(0, 0, 0)}, uF: {value: [0, 1, 2, 3].map(() => new THREE.Vector2(-9, 0.05))}},
        vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: `varying vec2 vP; uniform vec3 uC; uniform vec2 uF[4]; ${frag}`,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      });
    this.spill = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.5),
      leak(`void main(){ float d = 0.75 + vP.y; float x = vP.x; float w = 0.43 + d*0.55; float a = smoothstep(w, w*0.45, abs(x))*exp(-d*2.6)*(0.25 + 0.75*smoothstep(0.0,0.02,d));
        for (int i=0;i<4;i++){ float px = uF[i].x*(1.0 + d*0.5); float sw = uF[i].y*(1.0 + d*0.9); float e = 0.006 + d*0.10; a *= 1.0 - 0.97*smoothstep(sw+e, sw-e, abs(x-px)); }
        gl_FragColor = vec4(uC*a, 1.0); }`),
    );
    this.spill.rotation.set(-Math.PI / 2, 0, Math.PI);
    this.spill.position.set((x0 + x1) / 2, 0.0185, z + 0.74);
    g.add(this.spill);
    this.strip = new THREE.Mesh(
      new THREE.PlaneGeometry(x1 - x0 - 0.02, 0.016),
      leak(`void main(){ float a = 1.0; for (int i=0;i<4;i++) a *= 1.0 - 0.985*smoothstep(uF[i].y+0.008, uF[i].y-0.008, abs(-vP.x-uF[i].x)); gl_FragColor = vec4(uC*a*9.0, 1.0); }`),
    );
    this.strip.position.set((x0 + x1) / 2, 0.009, z + 0.002);
    g.add(this.strip);
  }

  readonly note: THREE.Mesh;
  private tags: THREE.Mesh[];

  /** Slaps the RULE 1 / RULE 2 stickers onto the note: 0 hidden, 1 stuck down. */
  stamp(a: number, b: number) {
    this.tags.forEach((tag, i) => {
      const k = i ? b : a;
      tag.visible = k > 0;
      tag.scale.setScalar(2.4 - 1.4 * k);
      tag.position.set(SWITCH.x - 0.24 - 0.086, SWITCH.y + 0.1 + (i ? -0.032 : 0.05), DOOR.z + 0.014 + 0.12 * (1 - k));
    });
  }

  readonly standPhoto: THREE.Group;

  /** Stands the bed on legs that are `h` metres longer. */
  raise(h: number) {
    this.bed.position.y = h;
    for (const l of this.legs) {
      l.scale.y = (0.3 + h) / 0.3;
      l.position.y = 0.13 - h / 2;
    }
  }

  setClock(hhmm: string, colon: boolean) {
    const c = this.clockCanvas.canvas;
    T.drawClock(this.clockCanvas, c.width, c.height, hhmm, colon);
    this.clockFace.needsUpdate = true;
  }

  /** Concentric ripples; `a` is height in metres, `ph` the running phase. */
  ripple(a: number, ph: number) {
    const p = this.water.geometry.attributes.position as THREE.BufferAttribute;
    const o = this.water0;
    for (let i = 0; i < p.count; i++) {
      const r = Math.hypot(o[i * 3], o[i * 3 + 1]) / 0.0304;
      p.setZ(i, a * (Math.cos(r * 13 - ph) * (1 - r * 0.45) + 0.3 * Math.cos(r * 24 - ph * 1.7)));
    }
    p.needsUpdate = true;
    this.water.geometry.computeVertexNormals();
  }

  /** Feet outside the door: x offsets from the door's centre. */
  feet(xs: number[], half = 0.045) {
    for (const m of [this.spill, this.strip]) (m.material.uniforms.uF.value as THREE.Vector2[]).forEach((f, i) => f.set(xs[i] ?? -9, half));
  }

  leak(color: THREE.Color) {
    this.spill.material.uniforms.uC.value.copy(color);
    this.strip.material.uniforms.uC.value.copy(color);
  }

  /** Which duvet is on the bed. `pull` drags the 'lie' one up to where 'up' lies. */
  wear(k: 'made' | 'lie' | 'up', pull = 0) {
    this.duvets.lie.morphTargetInfluences![0] = pull;
    for (const n of ['made', 'lie', 'up'] as const) this.duvets[n].visible = n === k;
  }
}
